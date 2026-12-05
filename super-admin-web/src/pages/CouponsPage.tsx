import { useState } from 'react';
import {
  createAdminCoupon,
  deleteAdminCoupon,
  getAdminBusinesses,
  updateAdminCoupon,
} from '../services/api/admin';
import type { AdminBusiness, AdminCoupon } from '../types/admin';

interface CouponsPageProps {
  coupons: AdminCoupon[];
  onReload: (search?: string) => void;
}

export default function CouponsPage({ coupons, onReload }: CouponsPageProps) {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<AdminBusiness[]>([]);
  const [businessId, setBusinessId] = useState('');
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState('10');
  const [maxRedemptions, setMaxRedemptions] = useState('100');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadBusinesses = async () => {
    if (businesses.length === 0) {
      const res = await getAdminBusinesses().catch(() => ({ data: [] as AdminBusiness[] }));
      const list = res.data || [];
      setBusinesses(list);
      if (list[0]?.id) setBusinessId(list[0].id);
    }
  };

  const openCreate = async () => {
    setEditingId(null);
    setCode('');
    setDiscountType('percentage');
    setDiscountValue('10');
    setMaxRedemptions('100');
    setFormError('');
    setShowForm((v) => !v);
    await loadBusinesses();
  };

  const openEdit = (c: any) => {
    setEditingId(c.id);
    setCode(c.code || '');
    setDiscountType(c.discountType === 'fixed' ? 'fixed' : 'percentage');
    setDiscountValue(String(c.discountValue ?? 10));
    setMaxRedemptions(String(c.maxRedemptions ?? 100));
    setFormError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingId) {
        await updateAdminCoupon(editingId, {
          code,
          discountType,
          discountValue: Number(discountValue || 0),
          maxRedemptions: Number(maxRedemptions || 100),
          isActive: true,
        });
      } else {
        await createAdminCoupon({
          businessId,
          code,
          discountType,
          discountValue: Number(discountValue || 0),
          maxRedemptions: Number(maxRedemptions || 100),
        });
      }
      setShowForm(false);
      setEditingId(null);
      onReload(search);
    } catch (err: any) {
      setFormError(err?.message || 'Could not save coupon.');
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
            style={{ maxWidth: 320 }}
            placeholder="Search coupon code or business…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="btn btn-primary" onClick={() => onReload(search)}>
            Search
          </button>
        </div>
        <button className="btn btn-primary" onClick={() => void openCreate()}>
          {showForm && !editingId ? 'Cancel' : '+ Add Coupon'}
        </button>
      </div>

      {showForm ? (
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>{editingId ? 'Edit Coupon' : 'New Coupon'}</h4>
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
            <input className="input" placeholder="Coupon Code (e.g. SAVE20)" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
            <select className="input" value={discountType} onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (₹)</option>
            </select>
            <input className="input" type="number" step="0.01" placeholder="Discount Value" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} required />
            <input className="input" type="number" placeholder="Max Redemptions" value={maxRedemptions} onChange={(e) => setMaxRedemptions(e.target.value)} />
          </div>
          {formError ? <div className="login-error-box">{formError}</div> : null}
          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Update Coupon' : 'Save Coupon'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Business / Owner</th>
              <th>Discount</th>
              <th>Usage</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {coupons.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ color: '#64748b' }}>No coupons found.</td>
              </tr>
            ) : (
              coupons.map((c) => (
                <tr key={c.id}>
                  <td><strong><code>{c.code}</code></strong></td>
                  <td>{c.businessName}<br /><small>{c.ownerEmail || '—'}</small></td>
                  <td>{c.discountType === 'fixed' ? `₹${c.discountValue}` : `${c.discountValue}%`}</td>
                  <td>{c.usedCount ?? 0} / {c.maxRedemptions ?? 100}</td>
                  <td>
                    <span className={`badge ${c.isActive ? 'badge-active' : 'badge-danger'}`}>
                      {c.isActive ? 'active' : 'inactive'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn" onClick={() => openEdit(c)}>Edit</button>
                      <button
                        className="btn btn-danger"
                        onClick={async () => {
                          await deleteAdminCoupon(c.id);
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
