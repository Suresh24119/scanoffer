import { updateAdminTicketStatus } from '../services/api/admin';
import type { AdminTicket } from '../types/admin';

interface SupportTicketsPageProps {
  tickets: AdminTicket[];
  onReload: () => void;
}

export default function SupportTicketsPage({ tickets, onReload }: SupportTicketsPageProps) {
  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Merchant</th>
            <th>Subject</th>
            <th>Message</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr key={t.id}>
              <td>{t.merchantEmail || t.userId}</td>
              <td>{t.subject}</td>
              <td>{t.message}</td>
              <td>
                <span className={`badge ${t.status === 'resolved' ? 'badge-active' : 'badge-warn'}`}>
                  {t.status}
                </span>
              </td>
              <td>
                {t.status !== 'resolved' ? (
                  <button
                    className="btn btn-primary"
                    onClick={async () => {
                      await updateAdminTicketStatus(t.id, 'resolved');
                      onReload();
                    }}
                  >
                    Resolve
                  </button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
