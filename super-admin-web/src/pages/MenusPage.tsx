import { useState } from 'react';
import {
  addAdminMenuItem,
  createAdminMenu,
  deleteAdminMenu,
  deleteAdminMenuItem,
  getAdminBusinesses,
  getAdminMenuItems,
  updateAdminMenu,
  updateAdminMenuItem,
  updateAdminMenuStatus,
} from '../services/api/admin';
import type { AdminBusiness, AdminMenu, AdminMenuItem, AdminMenuItemsData } from '../types/admin';

interface MenusPageProps {
  menus: AdminMenu[];
  onReload: (search?: string) => void;
}

export default function MenusPage({ menus, onReload }: MenusPageProps) {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<AdminBusiness[]>([]);
  const [businessId, setBusinessId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [savingMenu, setSavingMenu] = useState(false);
  const [formError, setFormError] = useState('');

  const [activeMenuData, setActiveMenuData] = useState<AdminMenuItemsData | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('Popular');
  const [itemPrice, setItemPrice] = useState('');
  const [itemSalePrice, setItemSalePrice] = useState('');
  const [itemFoodType, setItemFoodType] = useState('veg');
  const [itemDesc, setItemDesc] = useState('');
  const [savingItem, setSavingItem] = useState(false);

  const openCreate = async () => {
    setEditingMenuId(null);
    setName('');
    setDescription('');
    setCurrency('INR');
    setFormError('');
    setShowForm((v) => !v);
    if (businesses.length === 0) {
      const res = await getAdminBusinesses().catch(() => ({ data: [] as AdminBusiness[] }));
      const list = res.data || [];
      setBusinesses(list);
      if (list[0]?.id) setBusinessId(list[0].id);
    }
  };

  const openEditMenu = (m: any) => {
    setEditingMenuId(m.id);
    setName(m.name || '');
    setDescription(m.description || '');
    setCurrency(m.currency || 'INR');
    setFormError('');
    setShowForm(true);
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSavingMenu(true);
    try {
      if (editingMenuId) {
        await updateAdminMenu(editingMenuId, { name, description, currency });
      } else {
        await createAdminMenu({ businessId, name, description, currency });
      }
      setName('');
      setDescription('');
      setEditingMenuId(null);
      setShowForm(false);
      onReload(search);
    } catch (err: any) {
      setFormError(err?.message || 'Could not save menu.');
    } finally {
      setSavingMenu(false);
    }
  };

  const openMenuItems = async (menuId: string) => {
    const res = await getAdminMenuItems(menuId);
    setActiveMenuData(res.data);
  };

  const resetItemForm = () => {
    setEditingItemId(null);
    setItemName('');
    setItemCategory('Popular');
    setItemPrice('');
    setItemSalePrice('');
    setItemFoodType('veg');
    setItemDesc('');
  };

  const openEditItem = (item: AdminMenuItem) => {
    setEditingItemId(item.id);
    setItemName(item.name || '');
    setItemCategory(item.categoryName || 'Popular');
    setItemPrice(String(item.price ?? 0));
    setItemSalePrice(item.salePrice !== null && item.salePrice !== undefined ? String(item.salePrice) : '');
    setItemFoodType(item.foodType || 'veg');
    setItemDesc(item.description || '');
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMenuData?.menu?.id) return;
    setSavingItem(true);
    try {
      if (editingItemId) {
        await updateAdminMenuItem(activeMenuData.menu.id, editingItemId, {
          name: itemName,
          price: Number(itemPrice || 0),
          salePrice: itemSalePrice ? Number(itemSalePrice) : null,
          foodType: itemFoodType,
          description: itemDesc,
        });
      } else {
        await addAdminMenuItem(activeMenuData.menu.id, {
          name: itemName,
          categoryName: itemCategory,
          price: Number(itemPrice || 0),
          salePrice: itemSalePrice ? Number(itemSalePrice) : null,
          foodType: itemFoodType,
          description: itemDesc,
        });
      }
      resetItemForm();
      await openMenuItems(activeMenuData.menu.id);
      onReload(search);
    } finally {
      setSavingItem(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <div style={{ display: 'flex', gap: 10, flex: 1, minWidth: 260 }}>
            <input
              className="input"
              style={{ maxWidth: 340 }}
              placeholder="Search menu name, business, or owner…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button className="btn btn-primary" onClick={() => onReload(search)}>
              Search
            </button>
          </div>
          <button className="btn btn-primary" onClick={() => void openCreate()}>
            {showForm && !editingMenuId ? 'Cancel' : '+ Create Menu'}
          </button>
        </div>

        {showForm ? (
          <form onSubmit={handleSaveMenu} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4>{editingMenuId ? 'Edit Digital Menu' : 'New Digital Menu'}</h4>
              <button type="button" className="btn" onClick={() => { setShowForm(false); setEditingMenuId(null); }}>Close</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
              {!editingMenuId ? (
                <select className="input" value={businessId} onChange={(e) => setBusinessId(e.target.value)} required>
                  <option value="">Select Business…</option>
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.ownerEmail})
                    </option>
                  ))}
                </select>
              ) : null}
              <input className="input" placeholder="Menu Name (e.g. Cafe Main Menu)" value={name} onChange={(e) => setName(e.target.value)} required />
              <input className="input" placeholder="Currency (INR)" value={currency} onChange={(e) => setCurrency(e.target.value)} />
            </div>
            <input className="input" placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
            {formError ? <div className="login-error-box">{formError}</div> : null}
            <div>
              <button type="submit" className="btn btn-primary" disabled={savingMenu}>
                {savingMenu ? 'Saving…' : editingMenuId ? 'Update Menu' : 'Save Menu'}
              </button>
            </div>
          </form>
        ) : null}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Menu</th>
                <th>Business / Owner</th>
                <th>Categories</th>
                <th>Food Items</th>
                <th>Currency</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {menus.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ color: '#6b7280' }}>
                    No menus found.
                  </td>
                </tr>
              ) : (
                menus.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.name}</strong>
                      {m.description ? (
                        <>
                          <br />
                          <small style={{ color: '#6b7280' }}>{m.description}</small>
                        </>
                      ) : null}
                    </td>
                    <td>
                      {m.businessName}
                      <br />
                      <small>{m.ownerEmail || '—'}</small>
                    </td>
                    <td>{m.categoryCount ?? 0}</td>
                    <td>{m.itemCount ?? 0}</td>
                    <td>{m.currency || 'INR'}</td>
                    <td>
                      <span className={`badge ${m.status === 'active' ? 'badge-active' : 'badge-danger'}`}>
                        {m.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="btn" onClick={() => void openMenuItems(m.id)}>
                          + Food Items
                        </button>
                        <button className="btn" onClick={() => openEditMenu(m)}>
                          Edit
                        </button>
                        <button
                          className={`btn ${m.status === 'active' ? 'btn-warn' : 'btn-primary'}`}
                          onClick={async () => {
                            await updateAdminMenuStatus(m.id, m.status === 'active' ? 'inactive' : 'active');
                            onReload(search);
                          }}
                        >
                          {m.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={async () => {
                            await deleteAdminMenu(m.id);
                            if (activeMenuData?.menu?.id === m.id) setActiveMenuData(null);
                            onReload(search);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {activeMenuData ? (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3>{activeMenuData.menu?.name} — Food Items</h3>
              <small style={{ color: '#64748b' }}>{activeMenuData.items.length} items in this menu</small>
            </div>
            <button className="btn" onClick={() => { setActiveMenuData(null); resetItemForm(); }}>
              Close
            </button>
          </div>

          <form onSubmit={handleSaveItem} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, padding: 14, background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0' }}>
            <input className="input" placeholder="Food Item Name" value={itemName} onChange={(e) => setItemName(e.target.value)} required />
            {!editingItemId ? (
              <input className="input" placeholder="Category (e.g. Starters)" value={itemCategory} onChange={(e) => setItemCategory(e.target.value)} />
            ) : null}
            <input className="input" type="number" step="0.01" placeholder="Price (₹)" value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} required />
            <input className="input" type="number" step="0.01" placeholder="Sale Price (optional)" value={itemSalePrice} onChange={(e) => setItemSalePrice(e.target.value)} />
            <select className="input" value={itemFoodType} onChange={(e) => setItemFoodType(e.target.value)}>
              <option value="veg">Veg</option>
              <option value="non_veg">Non-Veg</option>
              <option value="vegan">Vegan</option>
              <option value="egg">Egg</option>
            </select>
            <input className="input" placeholder="Short description" value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} />
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="submit" className="btn btn-primary" disabled={savingItem}>
                {savingItem ? 'Saving…' : editingItemId ? 'Update Item' : '+ Add Food Item'}
              </button>
              {editingItemId ? (
                <button type="button" className="btn" onClick={resetItemForm}>Cancel</button>
              ) : null}
            </div>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Food Item</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {activeMenuData.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ color: '#64748b' }}>No food items yet. Use the form above to add one.</td>
                  </tr>
                ) : (
                  activeMenuData.items.map((item: any) => (
                    <tr key={item.id}>
                      <td><strong>{item.name}</strong>{item.description ? <><br /><small>{item.description}</small></> : null}</td>
                      <td>{item.categoryName || 'Popular'}</td>
                      <td><span className="badge badge-warn">{item.foodType}</span></td>
                      <td>₹{item.salePrice ?? item.price}</td>
                      <td><span className={`badge ${item.isAvailable ? 'badge-active' : 'badge-danger'}`}>{item.isAvailable ? 'available' : 'unavailable'}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn" onClick={() => openEditItem(item)}>Edit</button>
                          <button
                            className="btn btn-danger"
                            onClick={async () => {
                              await deleteAdminMenuItem(activeMenuData.menu.id, item.id);
                              await openMenuItems(activeMenuData.menu.id);
                              onReload(search);
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
