interface AuditLogsPageProps {
  logs: any[];
}

export default function AuditLogsPage({ logs }: AuditLogsPageProps) {
  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Admin</th>
            <th>Action</th>
            <th>Resource</th>
            <th>Reason</th>
            <th>Timestamp</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id}>
              <td>{l.adminEmail || '—'}</td>
              <td>
                <code>{l.action}</code>
              </td>
              <td>
                {l.resourceType} ({l.resourceId})
              </td>
              <td>{l.reason || '—'}</td>
              <td>{new Date(l.createdAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
