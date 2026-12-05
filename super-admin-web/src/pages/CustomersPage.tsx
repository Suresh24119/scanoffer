import { useState } from 'react';
import { updateAdminCustomerStatus } from '../services/api/admin';
import type { AdminCustomer } from '../types/admin';

interface CustomersPageProps {
  customers: AdminCustomer[];
  onReload: (search?: string) => void;
}

export default function CustomersPage({ customers, onReload }: CustomersPageProps) {
  const [search, setSearch] = useState('');

  return (
    <div className="card">
      <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
        <input
          className="input"
          style={{ maxWidth: 340 }}
          placeholder="Search customer name, phone, email, or business…"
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
              <th>Customer</th>
              <th>Contact</th>
              <th>Business</th>
              <th>Group</th>
              <th>Purchases</th>
              <th>Lifetime Value</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {customers.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ color: '#6b7280' }}>
                  No customers found.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.fullName}</strong>
                    <br />
                    <small>{c.customerCode}</small>
                  </td>
                  <td>
                    {c.mobile}
                    <br />
                    <small>{c.email || '—'}</small>
                  </td>
                  <td>
                    {c.businessName}
                    <br />
                    <small>{c.ownerEmail || '—'}</small>
                  </td>
                  <td>
                    <span className="badge badge-warn">{c.customerGroup || 'new'}</span>
                  </td>
                  <td>{c.totalPurchases ?? 0}</td>
                  <td>₹{c.lifetimeValue ?? 0}</td>
                  <td>
                    <span className={`badge ${c.status === 'active' ? 'badge-active' : 'badge-danger'}`}>
                      {c.status}
                    </span>
                  </td>
                  <td>
                    <button
                      className={`btn ${c.status === 'active' ? 'btn-danger' : 'btn-primary'}`}
                      onClick={async () => {
                        await updateAdminCustomerStatus(c.id, c.status === 'active' ? 'inactive' : 'active');
                        onReload(search);
                      }}
                    >
                      {c.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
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
