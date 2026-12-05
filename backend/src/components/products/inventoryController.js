import {
  addProductActivity,
  cleanText,
  getMerchantContext,
  makeProductError,
  milliToQuantity,
  newId,
  nowIso,
  quantityToMilli,
  sendProductError,
  withImmediateTransaction,
} from './productHelpers.js';

const STOCK_SQL = `
  SELECT p.id AS productId,p.name,p.sku,p.category,p.unit,p.track_inventory AS trackInventory,
    p.low_stock_threshold_milli AS lowStockThresholdMilli,p.cost_price_minor AS costPriceMinor,
    p.selling_price_minor AS sellingPriceMinor,
    CASE WHEN EXISTS (SELECT 1 FROM inventory_balances x WHERE x.business_id=p.business_id AND x.product_id=p.id)
      THEN COALESCE((SELECT SUM(x.available_milli) FROM inventory_balances x WHERE x.business_id=p.business_id AND x.product_id=p.id),0)
      ELSE p.stock*1000 END AS availableMilli,
    COALESCE((SELECT v.id FROM product_variants v WHERE v.product_id=p.id AND v.is_active=1 ORDER BY v.created_at LIMIT 1),'') AS firstVariantId
  FROM products p
`;

export const inventoryOverview = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const rows = await db.prepare(`${STOCK_SQL} WHERE p.business_id=? AND p.is_archived=0`).all(context.business.id);
    const inventoryProducts = rows.filter((row) => Boolean(row.trackInventory));
    const totalUnitsMilli = inventoryProducts.reduce((total, row) => total + Number(row.availableMilli || 0), 0);
    const lowStock = inventoryProducts.filter((row) => Number(row.availableMilli) > 0 && Number(row.availableMilli) <= Number(row.lowStockThresholdMilli)).length;
    const outOfStock = inventoryProducts.filter((row) => Number(row.availableMilli) <= 0).length;
    const inventoryCostMinor = inventoryProducts.reduce((total, row) => total + Math.round(Number(row.costPriceMinor || 0) * Number(row.availableMilli || 0) / 1000), 0);
    const potentialSalesMinor = inventoryProducts.reduce((total, row) => {
      const product = rows.find((item) => item.productId === row.productId);
      const selling = awaitableNumber(product?.sellingPriceMinor);
      return total + Math.round(selling * Number(row.availableMilli || 0) / 1000);
    }, 0);
    const recentMovements = await db.prepare(`
      SELECT m.id,p.name AS productName,p.sku,v.sku AS variantSku,m.movement_type AS movementType,
        m.quantity_change_milli AS quantityChangeMilli,m.previous_quantity_milli AS previousQuantityMilli,
        m.new_quantity_milli AS newQuantityMilli,m.reason,m.reference_number AS referenceNumber,
        m.created_at AS createdAt
      FROM inventory_movements m JOIN inventory_balances i ON i.id=m.inventory_id
      JOIN products p ON p.id=i.product_id LEFT JOIN product_variants v ON v.id=i.variant_id
      WHERE i.business_id=? ORDER BY m.created_at DESC LIMIT 8
    `).all(context.business.id);
    return res.json({ success: true, data: {
      total_units: milliToQuantity(totalUnitsMilli),
      stock_cost_value: inventoryCostMinor / 100,
      potential_sales_value: potentialSalesMinor / 100,
      in_stock_products: inventoryProducts.filter((row) => Number(row.availableMilli) > 0).length,
      low_stock_products: lowStock,
      out_of_stock_products: outOfStock,
      recent_movements: recentMovements.map((row) => ({
        ...row, quantityChange: milliToQuantity(row.quantityChangeMilli),
        previousQuantity: milliToQuantity(row.previousQuantityMilli), newQuantity: milliToQuantity(row.newQuantityMilli),
      })),
    } });
  } catch (error) { return sendProductError(res, error); }
};

function awaitableNumber(value) { return Number(value || 0); }

export const listInventory = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const filter = cleanText(req.query?.filter, 20);
    const search = cleanText(req.query?.search, 100);
    const conditions = ['p.business_id=?','p.is_archived=0','p.track_inventory=1'];
    const values = [context.business.id];
    if (search) { conditions.push('(p.name LIKE ? OR p.sku LIKE ?)'); values.push(`%${search}%`,`%${search}%`); }
    const stockExpression = `CASE WHEN EXISTS (SELECT 1 FROM inventory_balances x WHERE x.business_id=p.business_id AND x.product_id=p.id) THEN COALESCE((SELECT SUM(x.available_milli) FROM inventory_balances x WHERE x.business_id=p.business_id AND x.product_id=p.id),0) ELSE p.stock*1000 END`;
    if (filter === 'low_stock') conditions.push(`${stockExpression} > 0 AND ${stockExpression} <= p.low_stock_threshold_milli`);
    if (filter === 'out_of_stock') conditions.push(`${stockExpression} <= 0`);
    if (filter === 'in_stock') conditions.push(`${stockExpression} > p.low_stock_threshold_milli`);
    const rows = await db.prepare(`${STOCK_SQL} WHERE ${conditions.join(' AND ')} ORDER BY availableMilli ASC,p.name COLLATE NOCASE`).all(...values);
    return res.json({ success: true, data: rows.map((row) => ({
      productId: row.productId, name: row.name, sku: row.sku, category: row.category, unit: row.unit,
      availableQuantity: milliToQuantity(row.availableMilli), lowStockThreshold: milliToQuantity(row.lowStockThresholdMilli),
      availability: Number(row.availableMilli) <= 0 ? 'out_of_stock' : Number(row.availableMilli) <= Number(row.lowStockThresholdMilli) ? 'low_stock' : 'in_stock',
      hasVariants: Boolean(row.firstVariantId),
    })) });
  } catch (error) { return sendProductError(res, error); }
};

export const listInventoryMovements = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const productId = cleanText(req.query?.product_id || req.query?.productId, 80);
    const limit = Math.min(200, Math.max(1, Math.trunc(Number(req.query?.limit) || 50)));
    const rows = await db.prepare(`
      SELECT m.id,m.inventory_id AS inventoryId,i.product_id AS productId,i.variant_id AS variantId,
        p.name AS productName,p.sku,v.sku AS variantSku,m.movement_type AS movementType,
        m.quantity_change_milli AS quantityChangeMilli,m.previous_quantity_milli AS previousQuantityMilli,
        m.new_quantity_milli AS newQuantityMilli,m.reason,m.reference_number AS referenceNumber,
        m.performed_by AS performedBy,m.created_at AS createdAt
      FROM inventory_movements m JOIN inventory_balances i ON i.id=m.inventory_id
      JOIN products p ON p.id=i.product_id LEFT JOIN product_variants v ON v.id=i.variant_id
      WHERE i.business_id=? AND (?='' OR i.product_id=?) ORDER BY m.created_at DESC LIMIT ?
    `).all(context.business.id, productId, productId, limit);
    return res.json({ success: true, data: rows.map((row) => ({ ...row,
      quantityChange: milliToQuantity(row.quantityChangeMilli), previousQuantity: milliToQuantity(row.previousQuantityMilli), newQuantity: milliToQuantity(row.newQuantityMilli),
    })) });
  } catch (error) { return sendProductError(res, error); }
};

export const adjustInventory = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const body = req.body || {};
    const productId = cleanText(body.product_id || body.productId, 80);
    const variantId = cleanText(body.variant_id || body.variantId, 80) || null;
    const movementType = cleanText(body.movement_type || body.movementType, 30).toLowerCase();
    const idempotencyKey = cleanText(req.get?.('Idempotency-Key') || body.idempotency_key || body.idempotencyKey, 150);
    const reason = cleanText(body.reason, 300);
    const referenceNumber = cleanText(body.reference_number || body.referenceNumber, 150);
    if (!productId || !idempotencyKey) throw makeProductError(400, 'INVALID_REQUEST', 'Product ID and Idempotency-Key are required.');
    if (!['stock_in','stock_out','sale','return','damage','adjustment'].includes(movementType)) throw makeProductError(400, 'INVALID_MOVEMENT_TYPE', 'Choose a supported inventory movement type.');
    if (!reason) throw makeProductError(400, 'INVALID_REQUEST', 'Enter a reason for the stock movement.');
    const product = await db.prepare(`SELECT id,name,unit,track_inventory AS trackInventory,has_variants AS hasVariants,low_stock_threshold_milli AS threshold FROM products WHERE id=? AND business_id=? AND is_archived=0`).get(productId, context.business.id);
    if (!product) return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' });
    if (!product.trackInventory) throw makeProductError(409, 'INVENTORY_NOT_TRACKED', 'Enable stock tracking before changing inventory.');
    if (product.hasVariants && !variantId) throw makeProductError(400, 'VARIANT_REQUIRED', 'Choose a product variant for this stock adjustment.');
    if (variantId && !await db.prepare('SELECT id FROM product_variants WHERE id=? AND product_id=? AND is_active=1').get(variantId, productId)) throw makeProductError(404, 'VARIANT_NOT_FOUND', 'Active product variant not found.');
    const quantityInput = body.quantity_change ?? body.quantityChange ?? body.quantity;
    let quantityChange = quantityToMilli(Math.abs(Number(quantityInput)), product.unit);
    if (!Number.isSafeInteger(quantityChange) || quantityChange <= 0) throw makeProductError(400, 'INVALID_QUANTITY', `Enter a positive quantity${product.unit === 'piece' ? ' with no decimals' : ''}.`);
    if (movementType === 'adjustment' && Number(quantityInput) < 0) quantityChange *= -1;
    else if (['stock_out','sale','damage'].includes(movementType)) quantityChange *= -1;
    const now = nowIso();
    const result = await withImmediateTransaction(db, async () => {
      const balance = variantId
        ? await db.prepare('SELECT id,available_milli AS availableMilli FROM inventory_balances WHERE business_id=? AND product_id=? AND variant_id=?').get(context.business.id, productId, variantId)
        : await db.prepare('SELECT id,available_milli AS availableMilli FROM inventory_balances WHERE business_id=? AND product_id=? AND variant_id IS NULL').get(context.business.id, productId);
      const inventoryId = balance?.id || newId();
      const replay = await db.prepare('SELECT id,new_quantity_milli AS quantity FROM inventory_movements WHERE inventory_id=? AND idempotency_key=?').get(inventoryId, idempotencyKey);
      if (replay) return { replay: true, movementId: replay.id, previousMilli: Number(replay.quantity) - quantityChange, newMilli: Number(replay.quantity), changeMilli: quantityChange };
      const previousMilli = Number(balance?.availableMilli || 0);
      const newMilli = previousMilli + quantityChange;
      if (newMilli < 0) throw makeProductError(409, 'INSUFFICIENT_STOCK', 'This adjustment would create negative inventory.', { available_quantity: milliToQuantity(previousMilli) });
      if (!balance) await db.prepare('INSERT INTO inventory_balances (id,business_id,product_id,variant_id,available_milli,updated_at) VALUES (?,?,?,?,?,?)').run(inventoryId, context.business.id, productId, variantId, previousMilli, now);
      await db.prepare('UPDATE inventory_balances SET available_milli=?,updated_at=? WHERE id=?').run(newMilli, now, inventoryId);
      const movementId = newId();
      await db.prepare(`INSERT INTO inventory_movements (id,inventory_id,movement_type,quantity_change_milli,previous_quantity_milli,new_quantity_milli,reason,reference_number,idempotency_key,performed_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
        .run(movementId, inventoryId, movementType, quantityChange, previousMilli, newMilli, reason, referenceNumber, idempotencyKey, req.userId, now);
      const aggregate = await db.prepare('SELECT COALESCE(SUM(available_milli),0) AS total FROM inventory_balances WHERE product_id=?').get(productId);
      await db.prepare('UPDATE products SET stock=?,version=version+1,updated_at=? WHERE id=?').run(Math.floor(Number(aggregate?.total || 0) / 1000), now, productId);
      await addProductActivity(db, context.business.id, req.userId, 'inventory_adjusted', productId, { variant_id: variantId, movement_type: movementType, quantity_change: milliToQuantity(quantityChange) });
      if (Number(product.threshold || 0) > 0 && previousMilli > Number(product.threshold) && newMilli <= Number(product.threshold)) {
        const owner = await db.prepare('SELECT user_id FROM business_profiles WHERE id=?').get(context.business.id);
        if (owner?.user_id) await db.prepare('INSERT INTO notifications (id,user_id,title,body,data,is_read,sent_at) VALUES (?,?,?,?,?,0,?)')
          .run(newId(), owner.user_id, 'Low stock alert', `${product.name} is at ${milliToQuantity(newMilli)} ${product.unit}.`, JSON.stringify({ type: 'low_stock', productId }), now);
      }
      return { replay: false, movementId, previousMilli, newMilli, changeMilli: quantityChange };
    });
    return res.json({ success: true, idempotent_replay: result.replay, message: result.replay ? 'This stock movement was already recorded.' : 'Stock updated successfully.', data: {
      movement_id: result.movementId, previous_stock: milliToQuantity(result.previousMilli), quantity_change: milliToQuantity(result.changeMilli), available_stock: milliToQuantity(result.newMilli),
    } });
  } catch (error) { return sendProductError(res, error); }
};
