interface BillingPageProps {
  data: any;
}

export default function BillingPage({ data }: BillingPageProps) {
  return (
    <>
      <div className="kpi-grid">
        <div className="card">
          <div className="kpi-label">MRR</div>
          <div className="kpi-value">₹{data.revenue?.mrr ?? 0}</div>
        </div>
        <div className="card">
          <div className="kpi-label">ARR</div>
          <div className="kpi-value">₹{data.revenue?.arr ?? 0}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Paid Subscribers</div>
          <div className="kpi-value">{data.revenue?.paid_subscribers ?? 0}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Gross Collections</div>
          <div className="kpi-value">₹{data.revenue?.gross_collections ?? 0}</div>
        </div>
      </div>

      <div className="kpi-grid">
        {(data.plans || []).map((p: any) => (
          <div className="card" key={p.id}>
            <div className="kpi-label">{p.name}</div>
            <div className="kpi-value">₹{p.monthlyPrice ?? p.priceMonthlyInr ?? 0}/mo</div>
            <p style={{ fontSize: 13, color: '#4b5563', marginTop: 6 }}>QR Limit: {p.qrLimit}</p>
          </div>
        ))}
      </div>

      <div className="card table-wrap">
        <h3 style={{ marginBottom: 12 }}>Recent Payment Orders</h3>
        <table>
          <thead>
            <tr>
              <th>Merchant</th>
              <th>Plan</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {(data.payments || []).map((p: any) => (
              <tr key={p.id}>
                <td>{p.merchantEmail || p.userId}</td>
                <td>{p.planId}</td>
                <td>₹{p.amount}</td>
                <td>
                  <span className={`badge ${p.status === 'paid' ? 'badge-active' : 'badge-warn'}`}>
                    {p.status}
                  </span>
                </td>
                <td>{new Date(p.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
