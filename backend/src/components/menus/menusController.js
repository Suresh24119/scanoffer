import { randomUUID } from 'node:crypto';
import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { cleanString } from '../../utils/helpers.js';

function safeJson(str, fallback = []) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

function mapItem(row) {
  return {
    id: row.id,
    menuId: row.menuId,
    categoryId: row.categoryId,
    categoryName: row.categoryName || '',
    name: row.name,
    description: row.description || '',
    price: Number(row.price || 0),
    salePrice: row.salePrice !== null && row.salePrice !== undefined ? Number(row.salePrice) : null,
    foodType: row.foodType || 'veg',
    imageUrl: row.imageUrl || '',
    isAvailable: Boolean(row.isAvailable),
    isBestseller: Boolean(row.isBestseller),
    variants: safeJson(row.variantsJson, []),
    addons: safeJson(row.addonsJson, []),
    sortOrder: Number(row.sortOrder || 0),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const listMenus = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const rows = await db
    .prepare(`
      SELECT m.id, m.name, m.description, m.currency, m.language, m.logo_url AS logoUrl,
             m.qr_code_id AS qrCodeId, m.status, m.created_at AS createdAt, m.updated_at AS updatedAt,
             (SELECT COUNT(*) FROM menu_categories c WHERE c.menu_id = m.id) AS totalCategories,
             (SELECT COUNT(*) FROM menu_items i WHERE i.menu_id = m.id) AS totalItems
      FROM menus m
      WHERE m.business_id = ? AND m.status != 'archived'
      ORDER BY m.created_at DESC
    `)
    .all(business.id);

  return res.json({ success: true, data: rows });
};

export const createMenu = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id, business_name FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);
  const countRow = await db.prepare("SELECT COUNT(*) AS total FROM menus WHERE business_id = ? AND status != 'archived'").get(business.id);
  if (Number(countRow?.total || 0) >= (plan.menuLimit || 1)) {
    return res.status(403).json({
      success: false,
      code: 'MENU_LIMIT_REACHED',
      error: `Your ${plan.name} plan allows up to ${plan.menuLimit} digital menu(s). Upgrade to create more.`,
    });
  }

  const name = cleanString(req.body?.name, 150) || `${business.business_name} Menu`;
  const description = cleanString(req.body?.description, 400) || 'Freshly prepared dishes & beverages';
  const currency = cleanString(req.body?.currency, 10) || 'INR';
  const language = cleanString(req.body?.language, 10) || 'en';
  const logoUrl = cleanString(req.body?.logoUrl || req.body?.logo_url, 500) || '';
  const qrCodeId = cleanString(req.body?.qrCodeId || req.body?.qr_code_id, 80) || '';
  const themeJson = JSON.stringify(req.body?.theme || { background_color: '#111827', accent_color: '#BEF264' });

  const id = randomUUID();
  const nowIso = new Date().toISOString();

  await db
    .prepare(`
      INSERT INTO menus (id, business_id, qr_code_id, name, description, currency, language, logo_url, theme_json, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
    `)
    .run(id, business.id, qrCodeId, name, description, currency, language, logoUrl, themeJson, nowIso, nowIso);

  // Seed default categories so merchant can start adding items right away
  const defaultCats = ['Pizza', 'Burger', 'Beverages', 'Desserts'];
  for (let i = 0; i < defaultCats.length; i += 1) {
    await db
      .prepare('INSERT INTO menu_categories (id, menu_id, name, description, sort_order, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
      .run(randomUUID(), id, defaultCats[i], '', i + 1, nowIso);
  }

  return res.status(201).json({
    success: true,
    message: 'Menu created successfully',
    data: { id, name, description, currency, language, logoUrl, qrCodeId, status: 'active' },
  });
};

export const getMenuDetails = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const menu = await db
    .prepare(`
      SELECT id, name, description, currency, language, logo_url AS logoUrl, qr_code_id AS qrCodeId,
             theme_json AS themeJson, status, created_at AS createdAt, updated_at AS updatedAt
      FROM menus
      WHERE id = ? AND business_id = ?
    `)
    .get(req.params.id, business.id);
  if (!menu) return res.status(404).json({ error: 'Menu not found.' });

  const categories = await db
    .prepare('SELECT id, menu_id AS menuId, name, description, sort_order AS sortOrder, is_active AS isActive FROM menu_categories WHERE menu_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(menu.id);

  const items = await db
    .prepare(`
      SELECT i.id, i.menu_id AS menuId, i.category_id AS categoryId, c.name AS categoryName,
             i.name, i.description, i.price, i.sale_price AS salePrice, i.food_type AS foodType,
             i.image_url AS imageUrl, i.is_available AS isAvailable, i.is_bestseller AS isBestseller,
             i.variants_json AS variantsJson, i.addons_json AS addonsJson,
             i.sort_order AS sortOrder, i.created_at AS createdAt, i.updated_at AS updatedAt
      FROM menu_items i
      LEFT JOIN menu_categories c ON c.id = i.category_id
      WHERE i.menu_id = ?
      ORDER BY i.sort_order ASC, i.created_at DESC
    `)
    .all(menu.id);

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);

  return res.json({
    success: true,
    menu: { ...menu, theme: safeJson(menu.themeJson, {}) },
    categories: categories.map((c) => ({ ...c, isActive: Boolean(c.isActive) })),
    items: items.map(mapItem),
    limits: {
      categoriesPerMenu: plan.categoriesPerMenu || 5,
      itemsPerMenu: plan.itemsPerMenu || 20,
    },
  });
};

export const createCategory = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const menu = await db.prepare('SELECT id FROM menus WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!menu) return res.status(404).json({ error: 'Menu not found.' });

  const name = cleanString(req.body?.name, 100);
  if (!name) return res.status(400).json({ error: 'Category name is required.' });

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);
  const countRow = await db.prepare('SELECT COUNT(*) AS total FROM menu_categories WHERE menu_id = ?').get(menu.id);
  if ((countRow?.total || 0) >= (plan.categoriesPerMenu || 5)) {
    return res.status(403).json({
      success: false,
      code: 'CATEGORY_LIMIT_REACHED',
      error: `Your ${plan.name} plan allows up to ${plan.categoriesPerMenu} categories per menu.`,
    });
  }

  const id = randomUUID();
  const nowIso = new Date().toISOString();
  await db
    .prepare('INSERT INTO menu_categories (id, menu_id, name, description, sort_order, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
    .run(id, menu.id, name, cleanString(req.body?.description, 250), (countRow?.total || 0) + 1, nowIso);

  return res.status(201).json({ success: true, data: { id, menuId: menu.id, name, isActive: true } });
};

export const deleteCategory = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const cat = await db
    .prepare('SELECT c.id FROM menu_categories c JOIN menus m ON m.id = c.menu_id WHERE c.id = ? AND m.business_id = ?')
    .get(req.params.catId, business.id);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });

  await db.prepare('DELETE FROM menu_categories WHERE id = ?').run(cat.id);
  return res.json({ success: true, message: 'Category deleted.' });
};

export const addMenuItem = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const menu = await db.prepare('SELECT id FROM menus WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!menu) return res.status(404).json({ error: 'Menu not found.' });

  const body = req.body || {};
  const name = cleanString(body.name, 150);
  const categoryId = cleanString(body.categoryId || body.category_id, 80);
  const price = Number(body.price ?? 0);
  const salePriceRaw = body.salePrice ?? body.sale_price;
  const salePrice = salePriceRaw !== undefined && salePriceRaw !== null && salePriceRaw !== '' ? Number(salePriceRaw) : null;

  if (!name) return res.status(400).json({ error: 'Food item name is required.' });
  if (!categoryId) return res.status(400).json({ error: 'Category is required.' });
  if (price < 0) return res.status(400).json({ error: 'Price cannot be negative.' });
  if (salePrice !== null && (salePrice < 0 || salePrice > price)) {
    return res.status(400).json({ error: 'Discount price must be between 0 and regular price.' });
  }

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);
  const countRow = await db.prepare('SELECT COUNT(*) AS total FROM menu_items WHERE menu_id = ?').get(menu.id);
  if (Number(countRow?.total || 0) >= (plan.itemsPerMenu || 15)) {
    return res.status(403).json({
      success: false,
      code: 'MENU_ITEM_LIMIT_REACHED',
      error: `Your ${plan.name} plan allows up to ${plan.itemsPerMenu} food items per menu. Upgrade your plan to add more.`,
      data: {
        plan_id: plan.id,
        plan_name: plan.name,
        items_per_menu: plan.itemsPerMenu,
        show_upgrade_modal: true,
      },
    });
  }

  const allowedTypes = new Set(['veg', 'non_veg', 'vegan', 'egg']);
  const foodType = allowedTypes.has(body.foodType || body.food_type) ? (body.foodType || body.food_type) : 'veg';
  const id = randomUUID();
  const nowIso = new Date().toISOString();

  await db
    .prepare(`
      INSERT INTO menu_items (
        id, menu_id, category_id, name, description, price, sale_price, food_type,
        image_url, is_available, is_bestseller, variants_json, addons_json, sort_order, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      menu.id,
      categoryId,
      name,
      cleanString(body.description, 400),
      price,
      salePrice,
      foodType,
      cleanString(body.imageUrl || body.image_url, 500),
      body.isAvailable === false || body.is_available === false ? 0 : 1,
      body.isBestseller || body.is_bestseller ? 1 : 0,
      JSON.stringify(Array.isArray(body.variants) ? body.variants : []),
      JSON.stringify(Array.isArray(body.addons) ? body.addons : []),
      (countRow?.total || 0) + 1,
      nowIso,
      nowIso
    );

  const inserted = await db
    .prepare(`
      SELECT i.id, i.menu_id AS menuId, i.category_id AS categoryId, c.name AS categoryName,
             i.name, i.description, i.price, i.sale_price AS salePrice, i.food_type AS foodType,
             i.image_url AS imageUrl, i.is_available AS isAvailable, i.is_bestseller AS isBestseller,
             i.variants_json AS variantsJson, i.addons_json AS addonsJson,
             i.sort_order AS sortOrder, i.created_at AS createdAt, i.updated_at AS updatedAt
      FROM menu_items i
      LEFT JOIN menu_categories c ON c.id = i.category_id
      WHERE i.id = ?
    `)
    .get(id);

  return res.status(201).json({ success: true, message: 'Food item added successfully', data: mapItem(inserted) });
};

export const updateMenuItem = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const item = await db
    .prepare('SELECT i.* FROM menu_items i JOIN menus m ON m.id = i.menu_id WHERE i.id = ? AND m.business_id = ?')
    .get(req.params.itemId, business.id);
  if (!item) return res.status(404).json({ error: 'Menu item not found.' });

  const body = req.body || {};
  const name = cleanString(body.name, 150) || item.name;
  const description = body.description !== undefined ? cleanString(body.description, 400) : item.description;
  const categoryId = cleanString(body.categoryId || body.category_id, 80) || item.category_id;
  const price = body.price !== undefined ? Number(body.price) : Number(item.price);
  const salePriceRaw = body.salePrice !== undefined ? body.salePrice : body.sale_price;
  const salePrice =
    salePriceRaw !== undefined
      ? salePriceRaw === null || salePriceRaw === '' ? null : Number(salePriceRaw)
      : item.sale_price;
  const foodType = body.foodType || body.food_type || item.food_type;
  const imageUrl = body.imageUrl !== undefined ? cleanString(body.imageUrl, 500) : item.image_url;
  const isAvailable =
    body.isAvailable !== undefined ? (body.isAvailable ? 1 : 0) : item.is_available;
  const isBestseller =
    body.isBestseller !== undefined ? (body.isBestseller ? 1 : 0) : item.is_bestseller;

  await db
    .prepare(`
      UPDATE menu_items
      SET category_id = ?, name = ?, description = ?, price = ?, sale_price = ?, food_type = ?,
          image_url = ?, is_available = ?, is_bestseller = ?, updated_at = ?
      WHERE id = ?
    `)
    .run(categoryId, name, description, price, salePrice, foodType, imageUrl, isAvailable, isBestseller, new Date().toISOString(), item.id);

  return res.json({ success: true, message: 'Food item updated.' });
};

export const toggleItemAvailability = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const item = await db
    .prepare('SELECT i.id FROM menu_items i JOIN menus m ON m.id = i.menu_id WHERE i.id = ? AND m.business_id = ?')
    .get(req.params.itemId, business.id);
  if (!item) return res.status(404).json({ error: 'Menu item not found.' });

  const isAvailable = req.body?.is_available === false || req.body?.isAvailable === false ? 0 : 1;
  await db
    .prepare('UPDATE menu_items SET is_available = ?, updated_at = ? WHERE id = ?')
    .run(isAvailable, new Date().toISOString(), item.id);

  return res.json({
    success: true,
    data: {
      id: item.id,
      is_available: Boolean(isAvailable),
      display_status: isAvailable ? 'available' : 'sold_out',
    },
  });
};

export const updateItemPrice = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const item = await db
    .prepare('SELECT i.id FROM menu_items i JOIN menus m ON m.id = i.menu_id WHERE i.id = ? AND m.business_id = ?')
    .get(req.params.itemId, business.id);
  if (!item) return res.status(404).json({ error: 'Menu item not found.' });

  const price = Math.max(0, Number(req.body?.price ?? 0));
  const saleRaw = req.body?.salePrice ?? req.body?.sale_price;
  const salePrice = saleRaw !== undefined && saleRaw !== null && saleRaw !== '' ? Math.max(0, Number(saleRaw)) : null;

  await db
    .prepare('UPDATE menu_items SET price = ?, sale_price = ?, updated_at = ? WHERE id = ?')
    .run(price, salePrice, new Date().toISOString(), item.id);

  return res.json({ success: true, data: { id: item.id, price, sale_price: salePrice } });
};

export const deleteMenuItem = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const item = await db
    .prepare('SELECT i.id FROM menu_items i JOIN menus m ON m.id = i.menu_id WHERE i.id = ? AND m.business_id = ?')
    .get(req.params.itemId, business.id);
  if (!item) return res.status(404).json({ error: 'Menu item not found.' });

  await db.prepare('DELETE FROM menu_items WHERE id = ?').run(item.id);
  return res.json({ success: true, message: 'Food item removed.' });
};
