import { randomUUID } from 'node:crypto';
import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { cleanString } from '../../utils/helpers.js';

function isSafeHttpUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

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

  const name = cleanString(req.body?.name, 150) || `${business.business_name} Menu`;
  const description = cleanString(req.body?.description, 400) || 'Freshly prepared dishes & beverages';
  const currency = cleanString(req.body?.currency, 10) || 'INR';
  const language = cleanString(req.body?.language, 10) || 'en';
  const logoUrl = cleanString(req.body?.logoUrl || req.body?.logo_url, 500) || '';
  const qrCodeId = cleanString(req.body?.qrCodeId || req.body?.qr_code_id, 80) || '';
  const themeJson = JSON.stringify(req.body?.theme || { background_color: '#111827', accent_color: '#BEF264' });
  if (logoUrl && !isSafeHttpUrl(logoUrl)) {
    return res.status(400).json({ success: false, code: 'INVALID_LOGO_URL', error: 'Logo links must use a valid http or https URL.' });
  }

  const id = randomUUID();
  const nowIso = new Date().toISOString();

  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare(`SELECT id FROM business_profiles WHERE id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(business.id);
    const eligibility = await checkQrEligibility(db, req.userId);
    const plan = getPlanById(eligibility.plan_id);
    const countRow = await db.prepare("SELECT COUNT(*) AS total FROM menus WHERE business_id = ? AND status != 'archived'").get(business.id);
    if (Number(countRow?.total || 0) >= (plan.menuLimit || 1)) {
      await db.exec('ROLLBACK');
      return res.status(403).json({
        success: false,
        code: 'MENU_LIMIT_REACHED',
        error: `Your ${plan.name} plan allows up to ${plan.menuLimit} digital menu(s). Upgrade to create more.`,
      });
    }

    if (qrCodeId) {
      const qr = await db.prepare(`
        SELECT id FROM qr_codes WHERE id = ? AND business_id = ? AND is_archived = 0
        ${db.isPostgres ? 'FOR UPDATE' : ''}
      `).get(qrCodeId, business.id);
      if (!qr) {
        await db.exec('ROLLBACK');
        return res.status(404).json({ success: false, code: 'QR_NOT_FOUND', error: 'Choose an active QR code from this business.' });
      }
      const linkedMenu = await db.prepare("SELECT id FROM menus WHERE qr_code_id = ? AND status != 'archived'").get(qrCodeId);
      if (linkedMenu) {
        await db.exec('ROLLBACK');
        return res.status(409).json({ success: false, code: 'QR_ALREADY_HAS_MENU', error: 'This QR code is already linked to a menu.' });
      }
    }

    await db.prepare(`
      INSERT INTO menus (id, business_id, qr_code_id, name, description, currency, language, logo_url, theme_json, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
    `).run(id, business.id, qrCodeId, name, description, currency, language, logoUrl, themeJson, nowIso, nowIso);

    const defaultCats = ['Pizza', 'Burger', 'Beverages', 'Desserts'];
    for (let i = 0; i < defaultCats.length; i += 1) {
      await db.prepare('INSERT INTO menu_categories (id, menu_id, name, description, sort_order, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
        .run(randomUUID(), id, defaultCats[i], '', i + 1, nowIso);
    }
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }

  return res.status(201).json({
    success: true,
    message: 'Menu created successfully',
    data: { id, name, description, currency, language, logoUrl, qrCodeId, status: 'active' },
  });
};

export const linkMenuQr = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const qrCodeId = cleanString(req.body?.qrCodeId || req.body?.qr_code_id, 80);
  if (!qrCodeId) return res.status(400).json({ success: false, error: 'Choose a QR code to link.' });

  await db.exec('BEGIN IMMEDIATE');
  try {
    const menu = await db.prepare("SELECT id, qr_code_id AS qrCodeId FROM menus WHERE id = ? AND business_id = ? AND status != 'archived'")
      .get(req.params.id, business.id);
    if (!menu) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Menu not found.' });
    }

    const qr = await db.prepare(`
      SELECT q.id, q.status, q.is_archived AS isArchived, COALESCE(c.content_type, 'offer') AS contentType
      FROM qr_codes q LEFT JOIN qr_contents c ON c.qr_id = q.id
      WHERE q.id = ? AND q.business_id = ?
    `).get(qrCodeId, business.id);
    if (!qr || qr.status !== 'active' || Number(qr.isArchived || 0) !== 0) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Choose an active QR code from this business.' });
    }
    if (qr.contentType !== 'menu') {
      await db.exec('ROLLBACK');
      return res.status(400).json({ success: false, error: 'Only a menu QR code can be linked to a digital menu.' });
    }

    const alreadyLinked = await db.prepare("SELECT id FROM menus WHERE qr_code_id = ? AND status != 'archived' AND id != ?")
      .get(qrCodeId, menu.id);
    if (alreadyLinked) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, error: 'This QR code is already linked to another menu.' });
    }
    if (menu.qrCodeId && menu.qrCodeId !== qrCodeId) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, error: 'This menu is already linked to a different QR code.' });
    }

    await db.prepare('UPDATE menus SET qr_code_id = ?, updated_at = ? WHERE id = ? AND business_id = ?')
      .run(qrCodeId, new Date().toISOString(), menu.id, business.id);
    await db.exec('COMMIT');
    return res.json({ success: true, data: { menuId: menu.id, qrCodeId } });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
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

  const menu = await db.prepare('SELECT id FROM menus WHERE id = ? AND business_id = ? AND status != \'archived\'').get(req.params.id, business.id);
  if (!menu) return res.status(404).json({ error: 'Menu not found.' });

  const name = cleanString(req.body?.name, 100);
  if (!name) return res.status(400).json({ error: 'Category name is required.' });

  const id = randomUUID();
  const nowIso = new Date().toISOString();
  await db.exec('BEGIN IMMEDIATE');
  try {
    const lockedMenu = await db.prepare(`SELECT id FROM menus WHERE id = ? AND business_id = ? AND status != 'archived' ${db.isPostgres ? 'FOR UPDATE' : ''}`)
      .get(menu.id, business.id);
    if (!lockedMenu) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Menu not found.' });
    }

    const eligibility = await checkQrEligibility(db, req.userId);
    const plan = getPlanById(eligibility.plan_id);
    const countRow = await db.prepare('SELECT COUNT(*) AS total FROM menu_categories WHERE menu_id = ?').get(menu.id);
    const categoryCount = Number(countRow?.total || 0);
    if (categoryCount >= (plan.categoriesPerMenu || 5)) {
      await db.exec('ROLLBACK');
      return res.status(403).json({
        success: false,
        code: 'CATEGORY_LIMIT_REACHED',
        error: `Your ${plan.name} plan allows up to ${plan.categoriesPerMenu} categories per menu.`,
      });
    }

    const duplicate = await db.prepare('SELECT id FROM menu_categories WHERE menu_id = ? AND LOWER(name) = LOWER(?)')
      .get(menu.id, name);
    if (duplicate) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'CATEGORY_ALREADY_EXISTS', error: 'A category with this name already exists in the menu.' });
    }

    await db.prepare('INSERT INTO menu_categories (id, menu_id, name, description, sort_order, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
      .run(id, menu.id, name, cleanString(req.body?.description, 250), categoryCount + 1, nowIso);
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }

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
  if (!Number.isFinite(price) || price < 0 || price > 1_000_000_000) return res.status(400).json({ error: 'Enter a valid non-negative item price.' });
  if (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0 || salePrice > price)) {
    return res.status(400).json({ error: 'Discount price must be between 0 and regular price.' });
  }

  const allowedTypes = new Set(['veg', 'non_veg', 'vegan', 'egg']);
  const requestedFoodType = body.foodType || body.food_type || 'veg';
  if (!allowedTypes.has(requestedFoodType)) return res.status(400).json({ error: 'Choose a supported food type.' });
  const foodType = requestedFoodType;
  const imageUrl = cleanString(body.imageUrl || body.image_url, 500);
  if (imageUrl && !isSafeHttpUrl(imageUrl)) return res.status(400).json({ error: 'Item images must use a valid http or https URL.' });
  const variantsJson = JSON.stringify(Array.isArray(body.variants) ? body.variants.slice(0, 50) : []);
  const addonsJson = JSON.stringify(Array.isArray(body.addons) ? body.addons.slice(0, 50) : []);
  if (variantsJson.length > 20_000 || addonsJson.length > 20_000) return res.status(413).json({ error: 'Menu item options are too large.' });
  const id = randomUUID();
  const nowIso = new Date().toISOString();

  await db.exec('BEGIN IMMEDIATE');
  try {
    const lockedMenu = await db.prepare(`SELECT id FROM menus WHERE id = ? AND business_id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`)
      .get(menu.id, business.id);
    if (!lockedMenu) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Menu not found.' });
    }
    const category = await db.prepare('SELECT id FROM menu_categories WHERE id = ? AND menu_id = ? AND is_active = 1')
      .get(categoryId, menu.id);
    if (!category) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Choose an active category from this menu.' });
    }
    const eligibility = await checkQrEligibility(db, req.userId);
    const plan = getPlanById(eligibility.plan_id);
    const countRow = await db.prepare('SELECT COUNT(*) AS total FROM menu_items WHERE menu_id = ?').get(menu.id);
    if (Number(countRow?.total || 0) >= (plan.itemsPerMenu || 15)) {
      await db.exec('ROLLBACK');
      return res.status(403).json({
        success: false,
        code: 'MENU_ITEM_LIMIT_REACHED',
        error: `Your ${plan.name} plan allows up to ${plan.itemsPerMenu} food items per menu. Upgrade your plan to add more.`,
        data: { plan_id: plan.id, plan_name: plan.name, items_per_menu: plan.itemsPerMenu, show_upgrade_modal: true },
      });
    }
    await db.prepare(`
      INSERT INTO menu_items (
        id, menu_id, category_id, name, description, price, sale_price, food_type,
        image_url, is_available, is_bestseller, variants_json, addons_json, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, menu.id, categoryId, name, cleanString(body.description, 400), price, salePrice, foodType, imageUrl,
      body.isAvailable === false || body.is_available === false ? 0 : 1,
      body.isBestseller || body.is_bestseller ? 1 : 0,
      variantsJson, addonsJson, Number(countRow?.total || 0) + 1, nowIso, nowIso
    );
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }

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

  if (!Number.isFinite(price) || price < 0 || price > 1_000_000_000) {
    return res.status(400).json({ error: 'Enter a valid non-negative item price.' });
  }
  if (salePrice !== null && (!Number.isFinite(Number(salePrice)) || Number(salePrice) < 0 || Number(salePrice) > price)) {
    return res.status(400).json({ error: 'Discount price must be between 0 and regular price.' });
  }
  if (!new Set(['veg', 'non_veg', 'vegan', 'egg']).has(foodType)) {
    return res.status(400).json({ error: 'Choose a supported food type.' });
  }
  const category = await db.prepare('SELECT id FROM menu_categories WHERE id = ? AND menu_id = ? AND is_active = 1')
    .get(categoryId, item.menu_id);
  if (!category) return res.status(404).json({ error: 'Choose an active category from this menu.' });
  if (imageUrl && !isSafeHttpUrl(imageUrl)) return res.status(400).json({ error: 'Item images must use a valid http or https URL.' });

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

  const price = Number(req.body?.price ?? 0);
  const saleRaw = req.body?.salePrice ?? req.body?.sale_price;
  const salePrice = saleRaw !== undefined && saleRaw !== null && saleRaw !== '' ? Number(saleRaw) : null;
  if (!Number.isFinite(price) || price < 0 || price > 1_000_000_000) {
    return res.status(400).json({ error: 'Enter a valid non-negative item price.' });
  }
  if (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0 || salePrice > price)) {
    return res.status(400).json({ error: 'Discount price must be between 0 and regular price.' });
  }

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
