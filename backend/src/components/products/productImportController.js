import ExcelJS from 'exceljs';
import {
  addProductActivity,
  cleanText,
  getMerchantContext,
  makeProductError,
  moneyToMinor,
  newId,
  nowIso,
  quantityToMilli,
  sendProductError,
  withImmediateTransaction,
} from './productHelpers.js';
import { lockBusinessNamespace } from '../../utils/databaseLocks.js';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 2000;
const HEADER_ALIASES = {
  name: ['name', 'product', 'product_name', 'product name'],
  sku: ['sku', 'product_code', 'product code'],
  barcode: ['barcode', 'ean', 'upc'],
  description: ['description', 'details'],
  brand: ['brand', 'manufacturer'],
  mrp: ['mrp', 'list_price', 'list price'],
  selling_price: ['selling_price', 'selling price', 'price', 'sale_price', 'sale price'],
  cost_price: ['cost_price', 'cost price', 'purchase_price', 'purchase price'],
  category: ['category', 'subcategory', 'sub_category', 'sub category'],
  stock: ['stock', 'quantity', 'opening_stock', 'opening stock'],
  unit: ['unit', 'uom'],
  low_stock_threshold: ['low_stock_threshold', 'low stock threshold', 'reorder_level', 'reorder level'],
  status: ['status', 'visibility'],
};

function normalizeHeader(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') { value += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else value += char;
      continue;
    }
    if (char === '"' && value === '') quoted = true;
    else if (char === ',') { row.push(value); value = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(value); value = '';
      if (row.some((cell) => String(cell).trim() !== '')) rows.push(row);
      row = [];
    } else value += char;
  }
  if (quoted) throw makeProductError(400, 'INVALID_IMPORT_FILE', 'The CSV contains an unfinished quoted field.');
  row.push(value);
  if (row.some((cell) => String(cell).trim() !== '')) rows.push(row);
  return rows;
}

function cellText(cell) {
  const value = cell?.value;
  if (value == null) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    if ('formula' in value || 'sharedFormula' in value) return '';
    if (Array.isArray(value.richText)) return value.richText.map((part) => part.text || '').join('');
    if (typeof value.text === 'string') return value.text;
    return '';
  }
  return String(value);
}

async function parseWorkbook(base64, fileName) {
  if (typeof base64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length < 8) {
    throw makeProductError(400, 'INVALID_IMPORT_FILE', 'Choose a valid CSV or XLSX file.');
  }
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length || buffer.length > MAX_IMPORT_BYTES) throw makeProductError(413, 'IMPORT_FILE_TOO_LARGE', 'Import files must be smaller than 5 MB.');
  const extension = String(fileName || '').split('.').pop().toLowerCase();
  if (!['csv', 'xlsx'].includes(extension)) throw makeProductError(415, 'IMPORT_FORMAT_UNSUPPORTED', 'Choose a CSV or XLSX file.');
  let matrix;
  if (extension === 'csv') {
    matrix = parseCsv(buffer.toString('utf8'));
  } else {
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const worksheet = workbook.worksheets[0];
      if (!worksheet) throw new Error('No worksheet');
      matrix = [];
      worksheet.eachRow({ includeEmpty: false }, (sheetRow) => {
        matrix.push(Array.from({ length: sheetRow.cellCount }, (_unused, column) => cellText(sheetRow.getCell(column + 1))));
      });
    } catch {
      throw makeProductError(400, 'INVALID_IMPORT_FILE', 'The selected file could not be read. Export it as CSV or XLSX and try again.');
    }
  }
  if (!matrix.length) throw makeProductError(400, 'IMPORT_EMPTY', 'The selected file has no worksheet data.');
  if (matrix.length < 2) throw makeProductError(400, 'IMPORT_EMPTY', 'Add a header row and at least one product row.');
  if (matrix.length - 1 > MAX_IMPORT_ROWS) throw makeProductError(413, 'IMPORT_TOO_MANY_ROWS', `Import up to ${MAX_IMPORT_ROWS} product rows at a time.`);
  const headerIndexes = new Map();
  const normalizedHeaders = matrix[0].map(normalizeHeader);
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const aliasesNormalized = aliases.map(normalizeHeader);
    const column = normalizedHeaders.findIndex((header) => aliasesNormalized.includes(header));
    if (column >= 0) headerIndexes.set(field, column);
  }
  if (!headerIndexes.has('name') || !headerIndexes.has('sku') || !headerIndexes.has('selling_price')) {
    throw makeProductError(400, 'IMPORT_HEADERS_MISSING', 'Required columns: name, SKU, and selling price.');
  }
  return matrix.slice(1).map((cells, index) => {
    const row = { rowNumber: index + 2 };
    for (const [field, column] of headerIndexes.entries()) row[field] = String(cells[column] ?? '').trim();
    return row;
  }).filter((row) => Object.entries(row).some(([key, value]) => key !== 'rowNumber' && value));
}

function normalizeRow(row, seenSkus) {
  const errors = [];
  const name = cleanText(row.name, 200);
  const sku = cleanText(row.sku, 100).toUpperCase();
  const unit = cleanText(row.unit, 30).toLowerCase() || 'piece';
  const mrpMinor = moneyToMinor(row.mrp === '' || row.mrp === undefined ? row.selling_price : row.mrp);
  const sellingPriceMinor = moneyToMinor(row.selling_price);
  const costPriceMinor = row.cost_price ? moneyToMinor(row.cost_price) : 0;
  const stockMilli = quantityToMilli(row.stock || '0', unit);
  const thresholdMilli = quantityToMilli(row.low_stock_threshold || '0', unit);
  const status = ['draft', 'published', 'hidden'].includes(String(row.status || '').toLowerCase()) ? String(row.status).toLowerCase() : 'draft';
  if (!name) errors.push({ field: 'name', code: 'NAME_REQUIRED', message: 'Product name is required.' });
  if (!sku) errors.push({ field: 'sku', code: 'SKU_REQUIRED', message: 'SKU is required.' });
  if (!Number.isSafeInteger(sellingPriceMinor) || sellingPriceMinor < 0) errors.push({ field: 'selling_price', code: 'INVALID_PRICE', message: 'Enter a valid selling price.' });
  if (!Number.isSafeInteger(mrpMinor) || mrpMinor < sellingPriceMinor) errors.push({ field: 'mrp', code: 'INVALID_MRP', message: 'MRP must be at least the selling price.' });
  if (!Number.isSafeInteger(costPriceMinor) || costPriceMinor < 0) errors.push({ field: 'cost_price', code: 'INVALID_COST', message: 'Enter a valid cost price.' });
  if (!Number.isSafeInteger(stockMilli) || stockMilli < 0) errors.push({ field: 'stock', code: 'INVALID_STOCK', message: 'Opening stock must be zero or greater and match the selected unit precision.' });
  if (!Number.isSafeInteger(thresholdMilli) || thresholdMilli < 0) errors.push({ field: 'low_stock_threshold', code: 'INVALID_THRESHOLD', message: 'Low stock threshold must be zero or greater.' });
  if (sku && seenSkus.has(sku)) errors.push({ field: 'sku', code: 'DUPLICATE_FILE_SKU', message: 'SKU appears more than once in this file.' });
  if (sku) seenSkus.add(sku);
  return {
    rowNumber: row.rowNumber,
    errors,
    product: {
      name, sku, barcode: cleanText(row.barcode, 100), description: cleanText(row.description, 4000),
      brand: cleanText(row.brand, 150), category: cleanText(row.category, 150) || 'General',
      mrpMinor: Number.isSafeInteger(mrpMinor) ? mrpMinor : 0,
      sellingPriceMinor: Number.isSafeInteger(sellingPriceMinor) ? sellingPriceMinor : 0,
      costPriceMinor: Number.isSafeInteger(costPriceMinor) ? costPriceMinor : 0,
      stockMilli: Number.isSafeInteger(stockMilli) ? stockMilli : 0,
      lowStockThresholdMilli: Number.isSafeInteger(thresholdMilli) ? thresholdMilli : 0,
      unit, status,
    },
  };
}

function canImport(context) {
  if (!context.plan.canBulkImportProducts) throw makeProductError(403, 'IMPORT_PLAN_REQUIRED', 'Bulk import is available on the Business and Enterprise plans.', { show_upgrade_modal: true });
}

async function validateExistingSkus(db, businessId, rows) {
  const skus = [...new Set(rows.filter((row) => row.product.sku).map((row) => row.product.sku))];
  if (!skus.length) return;
  const placeholders = skus.map(() => '?').join(',');
  const normalizedSkus = skus.map((sku) => sku.toLowerCase());
  const existing = await db.prepare(`
    SELECT sku FROM (
      SELECT LOWER(sku) AS sku FROM products WHERE business_id=? AND is_archived=0
      UNION
      SELECT LOWER(v.sku) AS sku FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.business_id=? AND p.is_archived=0 AND v.is_active=1
    ) AS existing_skus
    WHERE sku IN (${placeholders})
  `).all(businessId, businessId, ...normalizedSkus);
  const existingSkus = new Set(existing.map((row) => String(row.sku).toLowerCase()));
  for (const row of rows) {
    if (existingSkus.has(row.product.sku.toLowerCase())) row.errors.push({ field: 'sku', code: 'SKU_EXISTS', message: 'This SKU already exists in your catalogue.' });
  }
}

export const previewImport = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    canImport(context);
    const sourceRows = await parseWorkbook(req.body?.base64, cleanText(req.body?.file_name || req.body?.fileName, 160));
    const seenSkus = new Set();
    const preview = sourceRows.map((row) => normalizeRow(row, seenSkus));
    await validateExistingSkus(db, context.business.id, preview);
    const categoryRows = await db.prepare('SELECT name FROM product_categories WHERE business_id=? AND is_archived=0').all(context.business.id);
    const knownCategories = new Set(categoryRows.map((row) => String(row.name).toLowerCase()));
    const newCategoryNames = [...new Set(preview.filter((row) => !row.errors.length && !knownCategories.has(row.product.category.toLowerCase())).map((row) => row.product.category.toLowerCase()))];
    const categorySlots = Math.max(0, Number(context.plan.productCategoryLimit) - categoryRows.length);
    const allowedNewCategories = new Set(newCategoryNames.slice(0, categorySlots));
    for (const row of preview) {
      const category = row.product.category.toLowerCase();
      if (!knownCategories.has(category) && !allowedNewCategories.has(category)) {
        row.errors.push({ field: 'category', code: 'CATEGORY_LIMIT_REACHED', message: 'This category exceeds your plan limit. Choose an existing category first.' });
      }
    }
    const activeCount = await db.prepare('SELECT COUNT(*) AS total FROM products WHERE business_id=? AND is_archived=0').get(context.business.id);
    const available = Math.max(0, Number(context.plan.productLimit) - Number(activeCount?.total || 0));
    let remainingSlots = available;
    for (const row of preview) {
      if (!row.errors.length && remainingSlots > 0) remainingSlots -= 1;
      else if (!row.errors.length) row.errors.push({ field: '', code: 'PRODUCT_LIMIT_REACHED', message: 'This row exceeds your current product plan limit.' });
    }
    const idempotencyKey = cleanText(req.body?.idempotency_key || req.body?.idempotencyKey, 120) || newId();
    const existing = await db.prepare('SELECT id,status,total_rows AS totalRows,valid_rows AS validRows,invalid_rows AS invalidRows,preview_json AS previewJson FROM product_import_jobs WHERE business_id=? AND user_id=? AND idempotency_key=? ORDER BY created_at DESC LIMIT 1')
      .get(context.business.id, req.userId, idempotencyKey);
    if (existing) {
      let rows = [];
      try { rows = JSON.parse(existing.previewJson || '[]'); } catch { rows = []; }
      return res.json({ success: true, data: { ...existing, rows, truncated: false, reused: true } });
    }
    const id = newId();
    const now = nowIso();
    const validRows = preview.filter((row) => row.errors.length === 0).length;
    const invalidRows = preview.length - validRows;
    await withImmediateTransaction(db, async () => {
      await db.prepare(`INSERT INTO product_import_jobs (id,business_id,user_id,status,total_rows,valid_rows,invalid_rows,preview_json,idempotency_key,created_at,updated_at) VALUES (?,?,?,'preview',?,?,?,?,?,?,?)`)
        .run(id, context.business.id, req.userId, preview.length, validRows, invalidRows, JSON.stringify(preview), idempotencyKey, now, now);
      for (const row of preview) for (const error of row.errors) {
        await db.prepare('INSERT INTO product_import_errors (id,job_id,row_number,field_name,error_code,message) VALUES (?,?,?,?,?,?)')
          .run(newId(), id, row.rowNumber, error.field, error.code, error.message);
      }
    });
    return res.status(201).json({ success: true, data: { id, status: 'preview', totalRows: preview.length, validRows, invalidRows, rows: preview, truncated: false, productLimit: context.plan.productLimit, remainingProductSlots: available } });
  } catch (error) { return sendProductError(res, error); }
};

export const getImportJob = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const job = await db.prepare(`SELECT id,status,total_rows AS totalRows,valid_rows AS validRows,invalid_rows AS invalidRows,created_at AS createdAt,updated_at AS updatedAt FROM product_import_jobs WHERE id=? AND business_id=? AND user_id=?`)
      .get(req.params.jobId, context.business.id, req.userId);
    if (!job) return res.status(404).json({ success: false, code: 'IMPORT_NOT_FOUND', error: 'Import preview not found.' });
    const errors = await db.prepare('SELECT row_number AS rowNumber,field_name AS field, error_code AS code,message FROM product_import_errors WHERE job_id=? ORDER BY row_number').all(job.id);
    return res.json({ success: true, data: { ...job, errors } });
  } catch (error) { return sendProductError(res, error); }
};

export const confirmImport = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    canImport(context);
    const jobId = cleanText(req.body?.job_id || req.body?.jobId, 80);
    if (!jobId) throw makeProductError(400, 'IMPORT_NOT_FOUND', 'Choose a valid import preview.');
    let imported = 0;
    let skipped = 0;
    await withImmediateTransaction(db, async () => {
      const job = await db.prepare('SELECT * FROM product_import_jobs WHERE id=? AND business_id=? AND user_id=?').get(jobId, context.business.id, req.userId);
      if (!job) throw makeProductError(404, 'IMPORT_NOT_FOUND', 'Import preview not found.');
      if (job.status === 'completed') { imported = Number(job.valid_rows || 0); return; }
      if (job.status !== 'preview') throw makeProductError(409, 'IMPORT_ALREADY_PROCESSING', 'This import is already being processed. Refresh the import status.');
      const rows = JSON.parse(job.preview_json || '[]');
      await lockBusinessNamespace(db, context.business.id, 'catalogue-identifiers');
      await lockBusinessNamespace(db, context.business.id, 'category-names');
      const activeCount = await db.prepare('SELECT COUNT(*) AS total FROM products WHERE business_id=? AND is_archived=0').get(context.business.id);
      let slots = Math.max(0, Number(context.plan.productLimit) - Number(activeCount?.total || 0));
      const now = nowIso();
      await db.prepare("UPDATE product_import_jobs SET status='processing',updated_at=? WHERE id=? AND status='preview'").run(now, job.id);
      for (const row of rows) {
        if (row.errors?.length || slots <= 0) { skipped += 1; continue; }
        const product = row.product;
        const duplicate = await db.prepare(`
          SELECT id FROM products WHERE business_id=? AND LOWER(sku)=LOWER(?) AND is_archived=0
          UNION ALL SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id
            WHERE p.business_id=? AND p.is_archived=0 AND v.is_active=1 AND LOWER(v.sku)=LOWER(?)
          LIMIT 1
        `).get(context.business.id, product.sku, context.business.id, product.sku);
        if (duplicate) { skipped += 1; continue; }
        let category = await db.prepare('SELECT id,name FROM product_categories WHERE business_id=? AND LOWER(name)=LOWER(?) AND is_archived=0').get(context.business.id, product.category);
        if (!category) {
          const categoryCount = await db.prepare('SELECT COUNT(*) AS total FROM product_categories WHERE business_id=? AND is_archived=0').get(context.business.id);
          if (Number(categoryCount?.total || 0) >= context.plan.productCategoryLimit) { skipped += 1; continue; }
          category = { id: newId(), name: product.category };
          await db.prepare('INSERT INTO product_categories (id,business_id,name,created_at,updated_at) VALUES (?,?,?,?,?)').run(category.id, context.business.id, category.name, now, now);
        }
        const id = newId();
        const trackInventory = 1;
        await db.prepare(`INSERT INTO products (id,business_id,name,sku,barcode,description,brand,price,sale_price,category,category_id,stock,image_url,is_available,mrp_minor,selling_price_minor,cost_price_minor,currency,unit,tax_rate,track_inventory,low_stock_threshold_milli,is_featured,has_variants,status,version,is_archived,idempotency_key,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'INR',?,0,?,?,0,0,?,1,0,?,?,?)`)
          .run(id, context.business.id, product.name, product.sku, product.barcode, product.description, product.brand,
            product.mrpMinor / 100, product.sellingPriceMinor / 100, category.name, category.id, Math.trunc(product.stockMilli / 1000), '', product.status === 'published' ? 1 : 0,
            product.mrpMinor, product.sellingPriceMinor, product.costPriceMinor, product.unit, trackInventory, product.lowStockThresholdMilli, product.status,
            `${job.id}:${row.rowNumber}`, now, now);
        const inventoryId = newId();
        await db.prepare('INSERT INTO inventory_balances (id,business_id,product_id,available_milli,updated_at) VALUES (?,?,?,?,?)').run(inventoryId, context.business.id, id, product.stockMilli, now);
        if (product.stockMilli > 0) await db.prepare(`INSERT INTO inventory_movements (id,inventory_id,movement_type,quantity_change_milli,previous_quantity_milli,new_quantity_milli,reason,reference_number,idempotency_key,performed_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
          .run(newId(), inventoryId, 'opening_stock', product.stockMilli, 0, product.stockMilli, 'Bulk import opening stock', job.id, `import:${job.id}:${row.rowNumber}`, req.userId, now);
        await addProductActivity(db, context.business.id, req.userId, 'product_imported', id, { import_job_id: job.id, row_number: row.rowNumber });
        imported += 1;
        slots -= 1;
      }
      await db.prepare("UPDATE product_import_jobs SET status='completed',valid_rows=?,invalid_rows=?,updated_at=? WHERE id=?")
        .run(imported, Number(job.total_rows) - imported, nowIso(), job.id);
    });
    return res.json({ success: true, message: 'Import completed. Existing rows were kept unchanged.', data: { job_id: jobId, imported, skipped, status: 'completed' } });
  } catch (error) { return sendProductError(res, error); }
};

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export const exportProducts = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    if (!context.plan.canExportProducts) throw makeProductError(403, 'EXPORT_PLAN_REQUIRED', 'Product export is available on the Business and Enterprise plans.', { show_upgrade_modal: true });
    const rows = await db.prepare(`SELECT p.name,p.sku,p.barcode,p.description,p.brand,p.mrp_minor AS mrp,p.selling_price_minor AS sellingPrice,p.cost_price_minor AS costPrice,p.currency,COALESCE(c.name,p.category,'General') AS category,p.unit,p.stock,p.status,p.track_inventory AS trackInventory,p.low_stock_threshold_milli AS lowStockThreshold FROM products p LEFT JOIN product_categories c ON c.id=p.category_id WHERE p.business_id=? ORDER BY p.created_at DESC`).all(context.business.id);
    const records = rows.map((row) => ({ ...row, mrp: Number(row.mrp || 0) / 100, selling_price: Number(row.sellingPrice || 0) / 100, cost_price: Number(row.costPrice || 0) / 100, low_stock_threshold: Number(row.lowStockThreshold || 0) / 1000, track_inventory: Boolean(row.trackInventory) }));
    const format = String(req.query?.format || 'csv').toLowerCase();
    const filename = `scanoffer-products-${new Date().toISOString().slice(0, 10)}`;
    if (format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Products');
      const keys = records.length ? Object.keys(records[0]) : ['name','sku','barcode','description','brand','mrp','selling_price','cost_price','currency','category','unit','stock','status','track_inventory','low_stock_threshold'];
      worksheet.columns = keys.map((key) => ({ header: key, key, width: Math.min(40, Math.max(14, key.length + 4)) }));
      worksheet.addRows(records);
      const output = Buffer.from(await workbook.xlsx.writeBuffer());
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);
      return res.status(200).send(output);
    }
    const keys = records.length ? Object.keys(records[0]) : ['name','sku','barcode','description','brand','mrp','selling_price','cost_price','currency','category','unit','stock','status','track_inventory','low_stock_threshold'];
    const csv = [keys.map(csvCell).join(','), ...records.map((row) => keys.map((key) => csvCell(row[key])).join(','))].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    return res.status(200).send(`\uFEFF${csv}`);
  } catch (error) { return sendProductError(res, error); }
};
