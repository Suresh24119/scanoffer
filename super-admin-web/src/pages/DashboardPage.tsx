interface DashboardPageProps {
  data: any;
  onNavigateQr: () => void;
}

export default function DashboardPage({ data, onNavigateQr }: DashboardPageProps) {
  return (
    <>
      <div className="kpi-grid">
        <div className="card">
          <div className="kpi-label">Total Merchants</div>
          <div className="kpi-value">{data.total_merchants}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Paid Subscribers</div>
          <div className="kpi-value">{data.paid_subscribers}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Dynamic QR Codes</div>
          <div className="kpi-value">{data.total_qr_codes}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Total Menus</div>
          <div className="kpi-value">{data.total_menus ?? 0}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Total Products</div>
          <div className="kpi-value">{data.total_products ?? 0}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Total Customers</div>
          <div className="kpi-value">{data.total_customers ?? 0}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Total QR Visits</div>
          <div className="kpi-value">{data.period_qr_visits}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Gross Collections</div>
          <div className="kpi-value">₹{data.finance?.gross_collections ?? 0}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Open Support Tickets</div>
          <div className="kpi-value">{data.open_support_tickets}</div>
        </div>
      </div>

      <div className="card table-wrap">
        <h3 style={{ marginBottom: 12 }}>Recent Merchants</h3>
        <table>
          <thead>
            <tr>
              <th>Business</th>
              <th>Owner</th>
              <th>Plan</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {(data.recent_merchants || []).map((m: any) => (
              <tr key={m.id}>
                <td>{m.businessName || '—'}</td>
                <td>
                  {m.fullName} ({m.email})
                </td>
                <td>{m.plan}</td>
                <td>
                  <span className={`badge ${m.status === 'active' ? 'badge-active' : 'badge-danger'}`}>
                    {m.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card table-wrap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3>Recent QR Codes</h3>
          <button className="btn" onClick={onNavigateQr}>
            View All QRs
          </button>
        </div>
        <table>
          <thead>
            <tr>
              <th>QR Title</th>
              <th>Public ID</th>
              <th>Business / Owner</th>
              <th>Type</th>
              <th>Scans</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {(data.recent_qrs || []).length === 0 ? (
              <tr>
                <td colSpan={6} style={{ color: '#6b7280' }}>
                  No QR codes created yet.
                </td>
              </tr>
            ) : (
              (data.recent_qrs || []).map((q: any) => (
                <tr key={q.id}>
                  <td>
                    <strong>{q.title}</strong>
                  </td>
                  <td>
                    <code>{q.publicId}</code>
                  </td>
                  <td>
                    {q.businessName}
                    <br />
                    <small>{q.ownerName || q.ownerEmail || '—'}</small>
                  </td>
                  <td>{q.contentType}</td>
                  <td>{q.totalScans}</td>
                  <td>
                    <span className={`badge ${q.moderationStatus === 'blocked' ? 'badge-danger' : 'badge-active'}`}>
                      {q.moderationStatus}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
