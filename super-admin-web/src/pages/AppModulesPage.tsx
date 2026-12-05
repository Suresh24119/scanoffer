interface AppModulesPageProps {
  data: {
    offers: any[];
    loyalty_programs: any[];
    staff_members: any[];
    scan_history: any[];
    notifications: any[];
  };
}

export default function AppModulesPage({ data }: AppModulesPageProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="kpi-grid">
        <div className="card"><div className="kpi-label">Offers</div><div className="kpi-value">{data.offers?.length ?? 0}</div></div>
        <div className="card"><div className="kpi-label">Loyalty Programs</div><div className="kpi-value">{data.loyalty_programs?.length ?? 0}</div></div>
        <div className="card"><div className="kpi-label">Staff Members</div><div className="kpi-value">{data.staff_members?.length ?? 0}</div></div>
        <div className="card"><div className="kpi-label">Scanner History</div><div className="kpi-value">{data.scan_history?.length ?? 0}</div></div>
        <div className="card"><div className="kpi-label">Notifications</div><div className="kpi-value">{data.notifications?.length ?? 0}</div></div>
      </div>

      <div className="card table-wrap">
        <h3 style={{ marginBottom: 12 }}>Offers & Loyalty Programs</h3>
        <table>
          <thead><tr><th>Module</th><th>Name / Title</th><th>Business / Owner</th><th>Details</th><th>Status</th></tr></thead>
          <tbody>
            {(data.offers || []).map((o) => (
              <tr key={o.id}>
                <td><span className="badge badge-warn">Offer</span></td>
                <td><strong>{o.title}</strong></td>
                <td>{o.businessName}<br /><small>{o.ownerEmail || '—'}</small></td>
                <td>Created {new Date(o.createdAt).toLocaleDateString()}</td>
                <td><span className="badge badge-active">{o.status}</span></td>
              </tr>
            ))}
            {(data.loyalty_programs || []).map((l) => (
              <tr key={l.id}>
                <td><span className="badge badge-active">Loyalty</span></td>
                <td><strong>{l.name}</strong></td>
                <td>{l.businessName}<br /><small>{l.ownerEmail || '—'}</small></td>
                <td>{l.rewardType} • {l.requiredStamps} stamps</td>
                <td><span className={`badge ${l.isActive ? 'badge-active' : 'badge-danger'}`}>{l.isActive ? 'active' : 'inactive'}</span></td>
              </tr>
            ))}
            {(data.offers || []).length === 0 && (data.loyalty_programs || []).length === 0 ? (
              <tr><td colSpan={5} style={{ color: '#64748b' }}>No offers or loyalty programs created yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="card table-wrap">
        <h3 style={{ marginBottom: 12 }}>Staff Members</h3>
        <table>
          <thead><tr><th>Member</th><th>Business</th><th>Role</th><th>Status</th></tr></thead>
          <tbody>
            {(data.staff_members || []).length === 0 ? (
              <tr><td colSpan={4} style={{ color: '#64748b' }}>No staff members added yet.</td></tr>
            ) : (
              (data.staff_members || []).map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.fullName}</strong><br /><small>{s.email}</small></td>
                  <td>{s.businessName}</td>
                  <td><code>{s.roleKey}</code></td>
                  <td><span className={`badge ${s.status === 'active' ? 'badge-active' : 'badge-danger'}`}>{s.status}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="card table-wrap">
        <h3 style={{ marginBottom: 12 }}>Recent Scanner History & Notifications</h3>
        <table>
          <thead><tr><th>Type</th><th>User</th><th>Label / Title</th><th>Detail</th><th>Time</th></tr></thead>
          <tbody>
            {(data.scan_history || []).map((sc) => (
              <tr key={sc.id}>
                <td><span className="badge badge-warn">Scan</span></td>
                <td>{sc.userEmail || '—'}</td>
                <td>{sc.label || sc.publicId}</td>
                <td>{sc.qrType} ({sc.source}) • {sc.resultStatus}</td>
                <td>{new Date(sc.scannedAt).toLocaleString()}</td>
              </tr>
            ))}
            {(data.notifications || []).map((n) => (
              <tr key={n.id}>
                <td><span className="badge badge-active">Notification</span></td>
                <td>{n.userEmail || '—'}</td>
                <td>{n.title}</td>
                <td>{n.body}</td>
                <td>{new Date(n.createdAt).toLocaleString()}</td>
              </tr>
            ))}
            {(data.scan_history || []).length === 0 && (data.notifications || []).length === 0 ? (
              <tr><td colSpan={5} style={{ color: '#64748b' }}>No scanner events or notifications yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
