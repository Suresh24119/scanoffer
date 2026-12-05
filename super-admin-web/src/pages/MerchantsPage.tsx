import { useState } from 'react';
import { getAdminMerchantDetails, updateAdminMerchantStatus } from '../services/api/admin';
import type { AdminMerchant, AdminMerchantDetails } from '../types/admin';

interface MerchantsPageProps {
  merchants: AdminMerchant[];
  onReload: (search?: string) => void;
}

type DetailTab = 'qr' | 'menus' | 'products' | 'coupons' | 'customers' | 'offers_loyalty' | 'staff_scans' | 'payments_notif';

export default function MerchantsPage({ merchants, onReload }: MerchantsPageProps) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AdminMerchantDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('qr');

  const openDetails = async (id: string) => {
    setLoadingDetails(true);
    setDetailTab('qr');
    try {
      const res = await getAdminMerchantDetails(id);
      setSelected(res.data);
    } finally {
      setLoadingDetails(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
          <input
            className="input"
            style={{ maxWidth: 320 }}
            placeholder="Search merchant name, email, or phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="btn btn-primary" onClick={() => onReload(search)}>
            Search
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>App User / Merchant</th>
                <th>Phone</th>
                <th>Plan</th>
                <th>Shops</th>
                <th>QRs</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {merchants.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ color: '#6b7280' }}>
                    No app users found.
                  </td>
                </tr>
              ) : (
                merchants.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.fullName}</strong>
                      <br />
                      <small>{m.email}</small>
                    </td>
                    <td>{m.phone || '—'}</td>
                    <td>{m.plan}</td>
                    <td>{m.businessCount}</td>
                    <td>{m.qrCount}</td>
                    <td>
                      <span className={`badge ${m.status === 'active' ? 'badge-active' : 'badge-danger'}`}>
                        {m.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn" onClick={() => void openDetails(m.id)}>
                          View All Data
                        </button>
                        <button
                          className={`btn ${m.status === 'active' ? 'btn-danger' : 'btn-primary'}`}
                          onClick={async () => {
                            await updateAdminMerchantStatus(
                              m.id,
                              m.status === 'active' ? 'suspended' : 'active',
                              'Admin status update',
                            );
                            onReload(search);
                          }}
                        >
                          {m.status === 'active' ? 'Suspend' : 'Reactivate'}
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

      {loadingDetails ? <div className="card">Loading user data across all modules…</div> : null}

      {selected && !loadingDetails ? (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3>{selected.full_name} — Complete User Data</h3>
              <small style={{ color: '#64748b' }}>
                {selected.email} • {selected.phone || 'No phone'} • Plan: {selected.subscription?.plan || 'free'}
              </small>
            </div>
            <button className="btn" onClick={() => setSelected(null)}>
              Close
            </button>
          </div>

          <div className="kpi-grid">
            <div className="card"><div className="kpi-label">Businesses</div><div className="kpi-value">{selected.businesses?.length ?? 0}</div></div>
            <div className="card"><div className="kpi-label">QR Codes</div><div className="kpi-value">{selected.qr_used ?? 0}</div></div>
            <div className="card"><div className="kpi-label">Menus</div><div className="kpi-value">{selected.menu_count ?? 0}</div></div>
            <div className="card"><div className="kpi-label">Products</div><div className="kpi-value">{selected.product_count ?? 0}</div></div>
            <div className="card"><div className="kpi-label">Customers</div><div className="kpi-value">{selected.customer_count ?? 0}</div></div>
            <div className="card"><div className="kpi-label">Coupons</div><div className="kpi-value">{selected.coupons?.length ?? 0}</div></div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                ['qr', `QR Codes (${selected.qr_codes?.length ?? 0})`],
                ['menus', `Menus (${selected.menus?.length ?? 0})`],
                ['products', `Products (${selected.products?.length ?? 0})`],
                ['coupons', `Coupons (${selected.coupons?.length ?? 0})`],
                ['customers', `Customers (${selected.customers?.length ?? 0})`],
                ['offers_loyalty', `Offers & Loyalty (${(selected.offers?.length ?? 0) + (selected.loyalty_programs?.length ?? 0)})`],
                ['staff_scans', `Staff & Scans (${(selected.staff?.length ?? 0) + (selected.scan_history?.length ?? 0)})`],
                ['payments_notif', `Payments & Notifications (${(selected.payments?.length ?? 0) + (selected.notifications?.length ?? 0)})`],
              ] as Array<[DetailTab, string]>
            ).map(([id, label]) => (
              <button key={id} className={`btn ${detailTab === id ? 'btn-primary' : ''}`} onClick={() => setDetailTab(id)}>
                {label}
              </button>
            ))}
          </div>

          {detailTab === 'qr' ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>QR Title</th><th>Public ID</th><th>Business</th><th>Scans</th><th>Status</th></tr></thead>
                <tbody>
                  {(selected.qr_codes || []).length === 0 ? <tr><td colSpan={5} style={{ color: '#64748b' }}>No QR codes.</td></tr> : (selected.qr_codes || []).map((q: any) => (
                    <tr key={q.id}><td><strong>{q.title}</strong></td><td><code>{q.publicId}</code></td><td>{q.businessName}</td><td>{q.totalScans ?? 0}</td><td><span className={`badge ${q.moderationStatus === 'blocked' ? 'badge-danger' : 'badge-active'}`}>{q.moderationStatus}</span></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {detailTab === 'menus' ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Menu</th><th>Business</th><th>Currency</th><th>Status</th></tr></thead>
                <tbody>
                  {(selected.menus || []).length === 0 ? <tr><td colSpan={4} style={{ color: '#64748b' }}>No menus.</td></tr> : (selected.menus || []).map((m: any) => (
                    <tr key={m.id}><td><strong>{m.name}</strong></td><td>{m.businessName}</td><td>{m.currency}</td><td><span className="badge badge-active">{m.status}</span></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {detailTab === 'products' ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
                <tbody>
                  {(selected.products || []).length === 0 ? <tr><td colSpan={5} style={{ color: '#64748b' }}>No products.</td></tr> : (selected.products || []).map((p: any) => (
                    <tr key={p.id}><td><strong>{p.name}</strong></td><td>{p.category}</td><td>₹{p.salePrice || p.price}</td><td>{p.stock}</td><td><span className={`badge ${p.isAvailable ? 'badge-active' : 'badge-danger'}`}>{p.isAvailable ? 'available' : 'disabled'}</span></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {detailTab === 'coupons' ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Code</th><th>Discount</th><th>Used</th><th>Status</th></tr></thead>
                <tbody>
                  {(selected.coupons || []).length === 0 ? <tr><td colSpan={4} style={{ color: '#64748b' }}>No coupons.</td></tr> : (selected.coupons || []).map((c: any) => (
                    <tr key={c.id}><td><code>{c.code}</code></td><td>{c.discountType === 'fixed' ? `₹${c.discountValue}` : `${c.discountValue}%`}</td><td>{c.usedCount}/{c.maxRedemptions}</td><td><span className="badge badge-active">{c.isActive ? 'active' : 'inactive'}</span></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {detailTab === 'customers' ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Customer</th><th>Phone</th><th>Email</th><th>Group</th><th>Purchases</th></tr></thead>
                <tbody>
                  {(selected.customers || []).length === 0 ? <tr><td colSpan={5} style={{ color: '#64748b' }}>No customers.</td></tr> : (selected.customers || []).map((c: any) => (
                    <tr key={c.id}><td><strong>{c.fullName}</strong></td><td>{c.mobile}</td><td>{c.email || '—'}</td><td>{c.customerGroup}</td><td>{c.totalPurchases}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {detailTab === 'offers_loyalty' ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Type</th><th>Title / Program</th><th>Details</th><th>Status</th></tr></thead>
                <tbody>
                  {(selected.offers || []).map((o: any) => (
                    <tr key={o.id}><td><span className="badge badge-warn">Offer</span></td><td><strong>{o.title}</strong></td><td>{o.businessName}</td><td>{o.status}</td></tr>
                  ))}
                  {(selected.loyalty_programs || []).map((l: any) => (
                    <tr key={l.id}><td><span className="badge badge-active">Loyalty</span></td><td><strong>{l.name}</strong></td><td>{l.rewardType} ({l.requiredStamps} stamps)</td><td>{l.isActive ? 'active' : 'inactive'}</td></tr>
                  ))}
                  {(selected.offers || []).length === 0 && (selected.loyalty_programs || []).length === 0 ? (
                    <tr><td colSpan={4} style={{ color: '#64748b' }}>No offers or loyalty programs.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          ) : null}

          {detailTab === 'staff_scans' ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Type</th><th>Name / Label</th><th>Role / Source</th><th>Status</th></tr></thead>
                <tbody>
                  {(selected.staff || []).map((s: any) => (
                    <tr key={s.id}><td><span className="badge badge-active">Staff</span></td><td>{s.fullName} ({s.email})</td><td>{s.roleKey}</td><td>{s.status}</td></tr>
                  ))}
                  {(selected.scan_history || []).map((sc: any) => (
                    <tr key={sc.id}><td><span className="badge badge-warn">Scan</span></td><td>{sc.label || sc.publicId}</td><td>{sc.qrType} ({sc.source})</td><td>{sc.resultStatus}</td></tr>
                  ))}
                  {(selected.staff || []).length === 0 && (selected.scan_history || []).length === 0 ? (
                    <tr><td colSpan={4} style={{ color: '#64748b' }}>No staff members or scan history.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          ) : null}

          {detailTab === 'payments_notif' ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Type</th><th>Title / Plan</th><th>Details</th><th>Date</th></tr></thead>
                <tbody>
                  {(selected.payments || []).map((pay: any) => (
                    <tr key={pay.id}><td><span className="badge badge-active">Payment</span></td><td>{pay.planId} (₹{pay.amount})</td><td>{pay.provider} • {pay.status}</td><td>{new Date(pay.paidAt).toLocaleString()}</td></tr>
                  ))}
                  {(selected.notifications || []).map((n: any) => (
                    <tr key={n.id}><td><span className="badge badge-warn">Notification</span></td><td>{n.title}</td><td>{n.body}</td><td>{new Date(n.createdAt).toLocaleString()}</td></tr>
                  ))}
                  {(selected.payments || []).length === 0 && (selected.notifications || []).length === 0 ? (
                    <tr><td colSpan={4} style={{ color: '#64748b' }}>No payments or notifications.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
