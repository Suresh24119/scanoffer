import { useState } from 'react';
import {
  adjustAdminProductStock,
  createAdminProduct,
  deleteAdminProduct,
  getAdminBusinesses,
  updateAdminProduct,
  updateAdminProductAvailability,
} from '../services/api/admin';
import type { AdminBusiness, AdminProduct } from '../types/admin';

interface ProductsPageProps {
  products: AdminProduct[];
  onReload: (search?: string) => void;
}

export default function ProductsPage({ products, onReload }: ProductsPageProps) {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<AdminBusiness[]>([]);
  const [businessId, setBusinessId] = useState('');
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('General');
  const [price, setPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [stock, setStock] = useState('10');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const openCreate = async () => {
    setEditingId(null);
    setName('');
    setSku('');
    setCategory('General');
    setPrice('');
    setSalePrice('');
    setStock('10');
    setDescription('');
    setFormError('');
    setShowForm((v) => !v);
    if (businesses.length === 0) {
      const res = await getAdminBusinesses().catch(() => ({ data: [] as AdminBusiness[] }));
      const list = res.data || [];
      setBusinesses(list);
      if (list[0]?.id) setBusinessId(list[0].id);
    }
  };

  const openEdit = (p: any) => {
    setEditingId(p.id);
    setName(p.name || '');
    setCategory(p.category || 'General');
    setPrice(String(p.price ?? 0));
    setSalePrice(p.salePrice ? String(p.salePrice) : '');
    setStock(String(p.stock ?? 0));
    setDescription(p.description || '');
    setFormError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingId) {
        await updateAdminProduct(editingId, {
          name,
          category,
          price: Number(price || 0),
          salePrice: salePrice ? Number(salePrice) : undefined,
          stock: Number(stock || 0),
          description,
        });
      } else {
        await createAdminProduct({
          businessId,
          name,
          sku: sku || undefined,
          category,
          price: Number(price || 0),
          salePrice: salePrice ? Number(salePrice) : undefined,
          stock: Number(stock || 0),
          description,
        });
      }
      setEditingId(null);
      setShowForm(false);
      onReload(search);
    } catch (err: any) {
      setFormError(err?.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 10, flex: 1, minWidth: 260 }}>
          <input
            className="input"
            style={{ maxWidth: 340 }}
            placeholder="Search product name, category, or business…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="btn btn-primary" onClick={() => onReload(search)}>
            Search
          </button>
        </div>
        <button className="btn btn-primary" onClick={() => void openCreate()}>
          {showForm && !editingId ? 'Cancel' : '+ Add Product'}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>{editingId ? 'Edit Product' : 'New Product'}</h4>
            <button type="button" className="btn" onClick={() => { setShowForm(false); setEditingId(null); }}>Close</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
            {!editingId ? (
              <select className="input" value={businessId} onChange={(e) => setBusinessId(e.target.value)} required>
                <option value="">Select Business…</option>
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.ownerEmail})
                  </option>
                ))}
              </select>
            ) : null}
            <input className="input" placeholder="Product Name" value={name} onChange={(e) => setName(e.target.value)} required />
            {!editingId ? (
              <input className="input" placeholder="SKU (auto if blank)" value={sku} onChange={(e) => setSku(e.target.value)} />
            ) : null}
            <input className="input" placeholder="Category (e.g. Beverages)" value={category} onChange={(e) => setCategory(e.target.value)} />
            <input className="input" type="number" step="0.01" placeholder="MRP / Price (₹)" value={price} onChange={(e) => setPrice(e.target.value)} required />
            <input className="input" type="number" step="0.01" placeholder="Sale Price (optional)" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} />
            <input className="input" type="number" placeholder="Stock" value={stock} onChange={(e) => setStock(e.target.value)} />
          </div>
          <input className="input" placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          {formError ? <div className="login-error-box">{formError}</div> : null}
          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Update Product' : 'Save Product'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Business / Owner</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock (- / +)</th>
              <th>Availability</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ color: '#6b7280' }}>
                  No products found.
                </td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    {p.description ? (
                      <>
                        <br />
                        <small style={{ color: '#6b7280' }}>{p.description}</small>
                      </>
                    ) : null}
                  </td>
                  <td>
                    {p.businessName}
                    <br />
                    <small>{p.ownerEmail || '—'}</small>
                  </td>
                  <td>{p.category || 'General'}</td>
                  <td>
                    ₹{p.salePrice > 0 ? p.salePrice : p.price}
                    {p.salePrice > 0 && p.salePrice < p.price ? (
                      <small style={{ marginLeft: 6, textDecoration: 'line-through', color: '#6b7280' }}>
                        ₹{p.price}
                      </small>
                    ) : null}
                  </td>
                  <td>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <button
                        className="btn"
                        style={{ padding: '4px 10px' }}
                        onClick={async () => {
                          await adjustAdminProductStock(p.id, -1);
                          onReload(search);
                        }}
                      >
                        -
                      </button>
                      <strong style={{ minWidth: 26, textAlign: 'center' }}>{p.stock ?? 0}</strong>
                      <button
                        className="btn"
                        style={{ padding: '4px 10px' }}
                        onClick={async () => {
                          await adjustAdminProductStock(p.id, 1);
                          onReload(search);
                        }}
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${p.isAvailable ? 'badge-active' : 'badge-danger'}`}>
                      {p.isAvailable ? 'available' : 'unavailable'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="btn" onClick={() => openEdit(p)}>Edit</button>
                      <button
                        className={`btn ${p.isAvailable ? 'btn-warn' : 'btn-primary'}`}
                        onClick={async () => {
                          await updateAdminProductAvailability(p.id, !p.isAvailable);
                          onReload(search);
                        }}
                      >
                        {p.isAvailable ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={async () => {
                          await deleteAdminProduct(p.id);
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
  );
}
