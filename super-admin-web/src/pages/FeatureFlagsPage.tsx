import { toggleAdminFeatureFlag } from '../services/api/admin';
import type { AdminFeatureFlag } from '../types/admin';

interface FeatureFlagsPageProps {
  flags: AdminFeatureFlag[];
  onReload: () => void;
}

export default function FeatureFlagsPage({ flags, onReload }: FeatureFlagsPageProps) {
  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Feature</th>
            <th>Key</th>
            <th>Version</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {flags.map((f) => (
            <tr key={f.id}>
              <td>{f.label}</td>
              <td>
                <code>{f.featureKey}</code>
              </td>
              <td>v{f.version}</td>
              <td>
                <span className={`badge ${f.isEnabled ? 'badge-active' : 'badge-danger'}`}>
                  {f.isEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </td>
              <td>
                <button
                  className="btn"
                  onClick={async () => {
                    await toggleAdminFeatureFlag(f.id, !f.isEnabled);
                    onReload();
                  }}
                >
                  {f.isEnabled ? 'Disable' : 'Enable'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
