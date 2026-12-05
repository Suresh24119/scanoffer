import { useState } from 'react';
import {
  blockAdminQr,
  createAdminQr,
  deleteAdminQr,
  getAdminBusinesses,
  unblockAdminQr,
  updateAdminQr,
} from '../services/api/admin';
import type { AdminBusiness, AdminQrCode } from '../types/admin';

interface QrModerationPageProps {
  qrs: AdminQrCode[];
  onReload: () => void;
}

export default function QrModerationPage({ qrs, onReload }: QrModerationPageProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<AdminBusiness[]>([]);
  const [businessId, setBusinessId] = useState('');
  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState('offer');
  const [destination, setDestination] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const openCreate = async () => {
    setEditingId(null);
    setTitle('');
    setContentType('offer');
    setDestination('');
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

  const openEdit = (q: any) => {
    setEditingId(q.id);
    setTitle(q.title || '');
    setContentType(q.contentType || 'offer');
    setDestination(q.destination || '');
    setDescription(q.description || '');
    setFormError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingId) {
        await updateAdminQr(editingId, { title, contentType, destination, description });
      } else {
        await createAdminQr({ businessId, title, contentType, destination, description });
      }
      setTitle('');
      setDestination('');
      setDescription('');
      setEditingId(null);
      setShowForm(false);
      onReload();
    } catch (err: any) {
      setFormError(err?.message || 'Could not save QR code.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h3>QR Codes</h3>
          <small style={{ color: '#64748b' }}>Create, edit, moderate, or delete dynamic QR codes across all businesses.</small>
        </div>
        <button className="btn btn-primary" onClick={() => void openCreate()}>
          {showForm && !editingId ? 'Cancel' : '+ Create QR Code'}
        </button>
      </div>

      {showForm ? (
        <form className="card" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>{editingId ? 'Edit Dynamic QR Code' : 'New Dynamic QR Code'}</h4>
            <button type="button" className="btn" onClick={() => { setShowForm(false); setEditingId(null); }}>Close</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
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
            <input
              className="input"
              placeholder="QR Title (e.g. Summer Menu QR)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <select className="input" value={contentType} onChange={(e) => setContentType(e.target.value)}>
              <option value="offer">Offer</option>
              <option value="menu">Menu</option>
              <option value="product">Product</option>
              <option value="link">Link / URL</option>
            </select>
            <input
              className="input"
              placeholder="Destination URL or slug (optional)"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
          </div>
          <input
            className="input"
            placeholder="Short description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          {formError ? <div className="login-error-box">{formError}</div> : null}
          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Update QR Code' : 'Save QR Code'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>QR Title</th>
              <th>Public ID</th>
              <th>Business / Owner</th>
              <th>Type</th>
              <th>Scans</th>
              <th>Moderation</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {qrs.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ color: '#64748b' }}>No QR codes created yet.</td>
              </tr>
            ) : (
              qrs.map((q) => (
                <tr key={q.id}>
                  <td><strong>{q.title}</strong></td>
                  <td><code>{q.publicId}</code></td>
                  <td>
                    {q.businessName}
                    <br />
                    <small>{q.ownerEmail || '—'}</small>
                  </td>
                  <td>{q.contentType}</td>
                  <td>{q.totalScans}</td>
                  <td>
                    <span className={`badge ${q.moderationStatus === 'blocked' ? 'badge-danger' : 'badge-active'}`}>
                      {q.moderationStatus}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="btn" onClick={() => openEdit(q)}>Edit</button>
                      <button
                        className={`btn ${q.moderationStatus === 'blocked' ? 'btn-primary' : 'btn-warn'}`}
                        onClick={async () => {
                          if (q.moderationStatus === 'blocked') await unblockAdminQr(q.id);
                          else await blockAdminQr(q.id, 'Blocked by moderator');
                          onReload();
                        }}
                      >
                        {q.moderationStatus === 'blocked' ? 'Unblock' : 'Block'}
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={async () => {
                          await deleteAdminQr(q.id);
                          onReload();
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
