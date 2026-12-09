import {
  cleanText,
  getMerchantContext,
  makeProductError,
  newId,
  nowIso,
  sendProductError,
  withImmediateTransaction,
} from './productHelpers.js';
import { lockBusinessNamespace } from '../../utils/databaseLocks.js';

export const listCategories = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const includeArchived = req.query?.status === 'archived';
    const rows = await db.prepare(`
      SELECT c.id, c.parent_id AS parentId, p.name AS parentName, c.name, c.description,
        c.image_url AS imageUrl, c.sort_order AS sortOrder, c.is_active AS isActive,
        c.is_archived AS isArchived, c.created_at AS createdAt, c.updated_at AS updatedAt,
        (SELECT COUNT(*) FROM products pr WHERE pr.category_id = c.id AND pr.is_archived = 0) AS productCount
      FROM product_categories c LEFT JOIN product_categories p ON p.id = c.parent_id
      WHERE c.business_id = ? AND c.is_archived = ?
      ORDER BY c.parent_id IS NOT NULL, c.sort_order, LOWER(c.name)
    `).all(context.business.id, includeArchived ? 1 : 0);
    return res.json({ success: true, data: rows.map((row) => ({ ...row, isActive: Boolean(row.isActive), isArchived: Boolean(row.isArchived), productCount: Number(row.productCount || 0) })) });
  } catch (error) { return sendProductError(res, error); }
};

export const createCategory = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const name = cleanText(req.body?.name, 150);
    const description = cleanText(req.body?.description, 1000);
    const parentId = cleanText(req.body?.parent_id || req.body?.parentId, 80) || null;
    if (!name) throw makeProductError(400, 'CONTENT_INVALID', 'Category name is required.');
    const count = await db.prepare('SELECT COUNT(*) AS total FROM product_categories WHERE business_id = ? AND is_archived = 0').get(context.business.id);
    if (Number(count?.total || 0) >= context.plan.productCategoryLimit) throw makeProductError(403, 'CATEGORY_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productCategoryLimit} categories.`, { show_upgrade_modal: true });
    if (parentId) {
      const parent = await db.prepare('SELECT id FROM product_categories WHERE id = ? AND business_id = ? AND is_archived = 0').get(parentId, context.business.id);
      if (!parent) throw makeProductError(400, 'CATEGORY_NOT_FOUND', 'Choose a parent category from this business.');
    }
    const duplicate = await db.prepare('SELECT id FROM product_categories WHERE business_id = ? AND LOWER(name) = LOWER(?) AND is_archived = 0').get(context.business.id, name);
    if (duplicate) throw makeProductError(409, 'DUPLICATE_CATEGORY', 'A category with this name already exists.');
    const archivedDuplicate = await db.prepare('SELECT id FROM product_categories WHERE business_id = ? AND LOWER(name) = LOWER(?) AND is_archived = 1').get(context.business.id, name);
    if (archivedDuplicate) throw makeProductError(409, 'CATEGORY_ARCHIVED', 'A matching archived category exists. Restore it before creating another.');
    const now = nowIso();
    const id = newId();
    await withImmediateTransaction(db, async () => {
      await lockBusinessNamespace(db, context.business.id, 'category-names');
      const latestCount = await db.prepare('SELECT COUNT(*) AS total FROM product_categories WHERE business_id=? AND is_archived=0').get(context.business.id);
      if (Number(latestCount?.total || 0) >= context.plan.productCategoryLimit) throw makeProductError(403, 'CATEGORY_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productCategoryLimit} categories.`, { show_upgrade_modal: true });
      if (await db.prepare('SELECT id FROM product_categories WHERE business_id=? AND LOWER(name)=LOWER(?) AND is_archived=0').get(context.business.id, name)) throw makeProductError(409, 'DUPLICATE_CATEGORY', 'A category with this name already exists.');
      if (await db.prepare('SELECT id FROM product_categories WHERE business_id=? AND LOWER(name)=LOWER(?) AND is_archived=1').get(context.business.id, name)) throw makeProductError(409, 'CATEGORY_ARCHIVED', 'A matching archived category exists. Restore it before creating another.');
      await db.prepare(`INSERT INTO product_categories (id,business_id,parent_id,name,description,image_url,sort_order,is_active,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`)
        .run(id, context.business.id, parentId, name, description, cleanText(req.body?.image_url || req.body?.imageUrl, 500), Math.max(0, Math.trunc(Number(req.body?.sort_order) || 0)), 1, now, now);
    });
    return res.status(201).json({ success: true, message: 'Category created successfully.', data: { id, name, parentId, isActive: true } });
  } catch (error) { return sendProductError(res, error); }
};

export const updateCategory = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const current = await db.prepare('SELECT id,name,parent_id AS parentId,description,image_url AS imageUrl,sort_order AS sortOrder FROM product_categories WHERE id = ? AND business_id = ? AND is_archived = 0').get(req.params.id, context.business.id);
    if (!current) return res.status(404).json({ success: false, code: 'CATEGORY_NOT_FOUND', error: 'Category not found.' });
    const name = req.body?.name === undefined ? current.name : cleanText(req.body.name, 150);
    const description = req.body?.description === undefined ? current.description : cleanText(req.body.description, 1000);
    const parentId = req.body?.parent_id === undefined && req.body?.parentId === undefined ? current.parentId : (cleanText(req.body?.parent_id || req.body?.parentId, 80) || null);
    if (!name) throw makeProductError(400, 'CONTENT_INVALID', 'Category name is required.');
    if (parentId) {
      const parent = await db.prepare('SELECT id FROM product_categories WHERE id = ? AND business_id = ? AND is_archived = 0').get(parentId, context.business.id);
      if (!parent) throw makeProductError(400, 'CATEGORY_NOT_FOUND', 'Choose a parent category from this business.');
      if (parentId === current.id) throw makeProductError(400, 'CATEGORY_HIERARCHY_INVALID', 'A category cannot be its own parent.');
      const cycle = await db.prepare(`
        WITH RECURSIVE descendants(id) AS (
          SELECT id FROM product_categories WHERE parent_id = ? AND business_id = ?
          UNION ALL SELECT c.id FROM product_categories c JOIN descendants d ON c.parent_id = d.id WHERE c.business_id = ?
        ) SELECT id FROM descendants WHERE id = ? LIMIT 1
      `).get(current.id, context.business.id, context.business.id, parentId);
      if (cycle) throw makeProductError(400, 'CATEGORY_HIERARCHY_INVALID', 'This parent would create a circular category hierarchy.');
    }
    const now = nowIso();
    await withImmediateTransaction(db, async () => {
      await lockBusinessNamespace(db, context.business.id, 'category-names');
      const duplicate = await db.prepare('SELECT id,is_archived AS isArchived FROM product_categories WHERE business_id = ? AND LOWER(name) = LOWER(?) AND id <> ?').get(context.business.id, name, current.id);
      if (duplicate) {
        if (Number(duplicate.isArchived)) throw makeProductError(409, 'CATEGORY_ARCHIVED', 'A matching archived category exists. Restore it before renaming this category.');
        throw makeProductError(409, 'DUPLICATE_CATEGORY', 'A category with this name already exists.');
      }
      await db.prepare('UPDATE product_categories SET name=?,parent_id=?,description=?,image_url=?,sort_order=?,updated_at=? WHERE id=? AND business_id=?')
        .run(name, parentId, description, req.body?.image_url ?? req.body?.imageUrl ?? current.imageUrl, Math.max(0, Math.trunc(Number(req.body?.sort_order ?? current.sortOrder) || 0)), now, current.id, context.business.id);
      await db.prepare('UPDATE products SET category=? WHERE category_id=? AND business_id=?').run(name, current.id, context.business.id);
    });
    return res.json({ success: true, data: { id: current.id, name, parentId } });
  } catch (error) { return sendProductError(res, error); }
};

export const archiveCategory = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const category = await db.prepare('SELECT id FROM product_categories WHERE id = ? AND business_id = ? AND is_archived = 0').get(req.params.id, context.business.id);
    if (!category) return res.status(404).json({ success: false, code: 'CATEGORY_NOT_FOUND', error: 'Category not found.' });
    const usage = await db.prepare('SELECT COUNT(*) AS total FROM products WHERE category_id = ? AND is_archived = 0').get(category.id);
    if (Number(usage?.total || 0) > 0) throw makeProductError(409, 'CATEGORY_IN_USE', 'Move the products to another category before archiving this category.');
    const childCount = await db.prepare('SELECT COUNT(*) AS total FROM product_categories WHERE parent_id = ? AND is_archived = 0').get(category.id);
    if (Number(childCount?.total || 0) > 0) throw makeProductError(409, 'CATEGORY_HAS_SUBCATEGORIES', 'Archive or move its subcategories first.');
    await db.prepare('UPDATE product_categories SET is_archived=1,is_active=0,updated_at=? WHERE id=? AND business_id=?').run(nowIso(), category.id, context.business.id);
    return res.json({ success: true, message: 'Category archived.' });
  } catch (error) { return sendProductError(res, error); }
};

export const restoreCategory = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const row = await db.prepare('SELECT id,name FROM product_categories WHERE id = ? AND business_id = ? AND is_archived = 1').get(req.params.id, context.business.id);
    if (!row) return res.status(404).json({ success: false, code: 'CATEGORY_NOT_FOUND', error: 'Archived category not found.' });
    await withImmediateTransaction(db, async () => {
      await lockBusinessNamespace(db, context.business.id, 'category-names');
      const duplicate = await db.prepare('SELECT id FROM product_categories WHERE business_id = ? AND LOWER(name) = LOWER(?) AND is_archived = 0').get(context.business.id, row.name);
      if (duplicate) throw makeProductError(409, 'DUPLICATE_CATEGORY', 'An active category with this name already exists.');
      const count = await db.prepare('SELECT COUNT(*) AS total FROM product_categories WHERE business_id=? AND is_archived=0').get(context.business.id);
      if (Number(count?.total || 0) >= context.plan.productCategoryLimit) throw makeProductError(403, 'CATEGORY_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productCategoryLimit} categories.`, { show_upgrade_modal: true });
      await db.prepare('UPDATE product_categories SET is_archived=0,is_active=1,updated_at=? WHERE id=? AND business_id=?').run(nowIso(), row.id, context.business.id);
    });
    return res.json({ success: true, data: { id: row.id, name: row.name } });
  } catch (error) { return sendProductError(res, error); }
};
