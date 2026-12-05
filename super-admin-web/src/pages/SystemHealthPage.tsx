interface SystemHealthPageProps {
  data: any;
}

export default function SystemHealthPage({ data }: SystemHealthPageProps) {
  return (
    <div className="kpi-grid">
      <div className="card">
        <div className="kpi-label">Platform Status</div>
        <div className="kpi-value" style={{ color: 'var(--success)' }}>
          {data.status}
        </div>
      </div>
      <div className="card">
        <div className="kpi-label">DB Latency</div>
        <div className="kpi-value">{data.db_latency_ms} ms</div>
      </div>
      <div className="card">
        <div className="kpi-label">API Uptime</div>
        <div className="kpi-value">{data.api_uptime_seconds}s</div>
      </div>
    </div>
  );
}
