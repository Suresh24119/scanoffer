interface BusinessesPageProps {
  businesses: any[];
}

export default function BusinessesPage({ businesses }: BusinessesPageProps) {
  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Business Name</th>
            <th>Owner</th>
            <th>Category</th>
            <th>Location</th>
            <th>QRs</th>
          </tr>
        </thead>
        <tbody>
          {businesses.map((b) => (
            <tr key={b.id}>
              <td>
                <strong>{b.name}</strong>
              </td>
              <td>{b.ownerEmail}</td>
              <td>{b.category}</td>
              <td>{b.location || '—'}</td>
              <td>{b.qrCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
