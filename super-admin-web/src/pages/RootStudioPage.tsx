import { useState } from 'react';
import { KeyRound, ShieldAlert } from 'lucide-react';
import {
  blockAdminQr,
  createRootPlatformType,
  deleteRootPlatformType,
  toggleRootPlatformType,
  triggerAutoBlockExpired,
  unblockAdminQr,
} from '../services/api/admin';
import type { RootPlatformType, RootPlatformTypeGroup, RootUserOverview } from '../types/admin';

interface RootStudioPageProps {
  types: RootPlatformType[];
  usersOverview: { autoBlockedNow: number; users: RootUserOverview[] };
  onReload: () => void;
}

const GROUP_LABELS: Record<RootPlatformTypeGroup, string> = {
  qr_type: 'QR Code Types',
  business_type: 'Business Types',
  more_type: 'More Platform Types',
};

export default function RootStudioPage({ types, usersOverview, onReload }: RootStudioPageProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'types'>('users');
  const [activeGroup, setActiveGroup] = useState<'all' | RootPlatformTypeGroup>('all');
  const [groupKey, setGroupKey] = useState<RootPlatformTypeGroup>('qr_type');
  const [label, setLabel] = useState('');
  const [typeKey, setTypeKey] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [runningAutoBlock, setRunningAutoBlock] = useState(false);
  const [autoBlockMsg, setAutoBlockMsg] = useState('');
  const [error, setError] = useState('');

  const users = usersOverview?.users || [];
  const filtered = activeGroup === 'all' ? types : types.filter((t) => t.groupKey === activeGroup);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await createRootPlatformType({
        groupKey,
        label,
        typeKey: typeKey || undefined,
        description,
      });
      setLabel('');
      setTypeKey('');
      setDescription('');
      onReload();
    } catch (err: any) {
      setError(err?.message || 'Could not create platform type.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunAutoBlock = async () => {
    setRunningAutoBlock(true);
    setAutoBlockMsg('');
    try {
      const res = await triggerAutoBlockExpired();
      setAutoBlockMsg(`Auto-blocked ${res.data.blockedCount} QR code(s) for 10+ days expired plans and notified users.`);
      onReload();
    } finally {
      setRunningAutoBlock(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, #162d4a 0%, #065f46 100%)',
          color: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'rgba(255,255,255,0.16)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <KeyRound size={22} color="#6ee7b7" />
          </div>
          <div>
            <h3 style={{ fontSize: 18 }}>Root Control Studio</h3>
            <p style={{ fontSize: 13, color: '#d1fae5', marginTop: 2 }}>
              Restricted to Root Super Admin only. Monitor every app user, plan usage, QR creation, 10-day expiry auto-block, and platform types.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn"
            style={{ background: '#ffffff', color: '#065f46' }}
            onClick={() => void handleRunAutoBlock()}
            disabled={runningAutoBlock}
          >
            {runningAutoBlock ? 'Checking…' : 'Run 10-Day Expired Plan Auto-Block'}
          </button>
          <span className="badge badge-active" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldAlert size={13} />
            Root Only
          </span>
        </div>
      </div>

      {autoBlockMsg || usersOverview?.autoBlockedNow > 0 ? (
        <div className="card" style={{ borderColor: '#fecaca', background: '#fef2f2', color: '#991b1b', fontWeight: 600 }}>
          {autoBlockMsg || `Auto-blocked ${usersOverview.autoBlockedNow} QR code(s) from plans expired over 10 days.`}
        </div>
      ) : null}

      <div style={{ display: 'flex', gap: 10 }}>
        <button
          className={`btn ${activeTab === 'users' ? 'btn-primary' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          App Login Users & Server Usage ({users.length})
        </button>
        <button
          className={`btn ${activeTab === 'types' ? 'btn-primary' : ''}`}
          onClick={() => setActiveTab('types')}
        >
          QR / Business / More Types ({types.length})
        </button>
      </div>

      {activeTab === 'users' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {users.length === 0 ? (
            <div className="card" style={{ color: '#64748b' }}>No app users registered yet.</div>
          ) : (
            users.map((u) => (
              <div key={u.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <h4 style={{ fontSize: 16 }}>{u.fullName}</h4>
                    <small style={{ color: '#64748b' }}>
                      {u.email} • {u.phone || 'No phone'} • Joined {new Date(u.createdAt).toLocaleDateString()}
                    </small>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-active" style={{ textTransform: 'uppercase' }}>
                      Plan: {u.planId} ({u.planStatus})
                    </span>
                    {u.isPlanExpired ? (
                      <span className="badge badge-danger">
                        Expired {u.daysOverdue}d ago
                      </span>
                    ) : null}
                    <span className={`badge ${u.status === 'active' ? 'badge-active' : 'badge-danger'}`}>
                      {u.status}
                    </span>
                  </div>
                </div>

                <div className="kpi-grid">
                  <div className="card" style={{ padding: 12 }}><div className="kpi-label">Businesses</div><div className="kpi-value" style={{ fontSize: 20 }}>{u.businessCount}</div></div>
                  <div className="card" style={{ padding: 12 }}><div className="kpi-label">QR Codes</div><div className="kpi-value" style={{ fontSize: 20 }}>{u.qrCount} ({u.blockedQrCount} blocked)</div></div>
                  <div className="card" style={{ padding: 12 }}><div className="kpi-label">Total Scans</div><div className="kpi-value" style={{ fontSize: 20 }}>{u.totalScans}</div></div>
                  <div className="card" style={{ padding: 12 }}><div className="kpi-label">Menus / Products</div><div className="kpi-value" style={{ fontSize: 20 }}>{u.menuCount} / {u.productCount}</div></div>
                  <div className="card" style={{ padding: 12 }}><div className="kpi-label">Customers</div><div className="kpi-value" style={{ fontSize: 20 }}>{u.customerCount}</div></div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>QR Title</th>
                        <th>Public ID</th>
                        <th>Scans</th>
                        <th>Status</th>
                        <th>Root Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(u.qrCodes || []).length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ color: '#64748b' }}>No QR codes created by this user yet.</td>
                        </tr>
                      ) : (
                        (u.qrCodes || []).map((q) => (
                          <tr key={q.id}>
                            <td><strong>{q.title}</strong></td>
                            <td><code>{q.publicId}</code></td>
                            <td>{q.totalScans}</td>
                            <td>
                              <span className={`badge ${q.moderationStatus === 'blocked' ? 'badge-danger' : 'badge-active'}`}>
                                {q.moderationStatus}
                              </span>
                            </td>
                            <td>
                              <button
                                className={`btn ${q.moderationStatus === 'blocked' ? 'btn-primary' : 'btn-danger'}`}
                                onClick={async () => {
                                  if (q.moderationStatus === 'blocked') {
                                    await unblockAdminQr(q.id);
                                  } else {
                                    await blockAdminQr(q.id, 'Please update your plan to reactivate this QR code.');
                                  }
                                  onReload();
                                }}
                              >
                                {q.moderationStatus === 'blocked' ? 'Unblock QR' : 'Block & Notify User'}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          <form className="card" onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h4>+ Add New Platform Type</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
              <select
                className="input"
                value={groupKey}
                onChange={(e) => setGroupKey(e.target.value as RootPlatformTypeGroup)}
              >
                <option value="qr_type">QR Code Type</option>
                <option value="business_type">Business Type</option>
                <option value="more_type">More / Offer Type</option>
              </select>
              <input
                className="input"
                placeholder="Display Name (e.g. Event Pass QR, Bakery)"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
              />
              <input
                className="input"
                placeholder="Key / Slug (auto-generated if blank)"
                value={typeKey}
                onChange={(e) => setTypeKey(e.target.value)}
              />
              <input
                className="input"
                placeholder="Short description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            {error ? <div className="login-error-box">{error}</div> : null}
            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Creating…' : '+ Create Type'}
              </button>
            </div>
          </form>

          <div className="card">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              {(
                [
                  ['all', `All Types (${types.length})`],
                  ['qr_type', `QR Code Types (${types.filter((t) => t.groupKey === 'qr_type').length})`],
                  ['business_type', `Business Types (${types.filter((t) => t.groupKey === 'business_type').length})`],
                  ['more_type', `More Types (${types.filter((t) => t.groupKey === 'more_type').length})`],
                ] as Array<['all' | RootPlatformTypeGroup, string]>
              ).map(([id, text]) => (
                <button
                  key={id}
                  className={`btn ${activeGroup === id ? 'btn-primary' : ''}`}
                  onClick={() => setActiveGroup(id)}
                >
                  {text}
                </button>
              ))}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Group</th>
                    <th>Label</th>
                    <th>Key</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ color: '#64748b' }}>No platform types in this group yet.</td>
                    </tr>
                  ) : (
                    filtered.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <span className="badge badge-warn">{GROUP_LABELS[t.groupKey]}</span>
                        </td>
                        <td><strong>{t.label}</strong></td>
                        <td><code>{t.typeKey}</code></td>
                        <td>{t.description || '—'}</td>
                        <td>
                          <span className={`badge ${t.isActive ? 'badge-active' : 'badge-danger'}`}>
                            {t.isActive ? 'active' : 'disabled'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              className={`btn ${t.isActive ? 'btn-warn' : 'btn-primary'}`}
                              onClick={async () => {
                                await toggleRootPlatformType(t.id, !t.isActive);
                                onReload();
                              }}
                            >
                              {t.isActive ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              className="btn btn-danger"
                              onClick={async () => {
                                await deleteRootPlatformType(t.id);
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
        </>
      )}
    </div>
  );
}
