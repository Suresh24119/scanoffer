import { useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  CreditCard,
  Flag,
  Grid,
  KeyRound,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Package,
  QrCode,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Ticket,
  UserCheck,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  getAdminAuditLogs,
  getAdminBusinesses,
  getAdminCoupons,
  getAdminCustomers,
  getAdminDashboard,
  getAdminFeatureFlags,
  getAdminMe,
  getAdminMenus,
  getAdminMerchants,
  getAdminModules,
  getAdminPayments,
  getAdminPlans,
  getAdminProducts,
  getAdminQrs,
  getAdminRevenue,
  getAdminSystemHealth,
  getAdminTickets,
  getAdminToken,
  getRootPlatformTypes,
  getRootUsersOverview,
  setAdminToken,
} from './services/api/admin';
import { useAdminAuthStatus } from './hooks/useAdmin';
import type { AdminUser } from './types/admin';
import LoginPage from './pages/LoginPage';
import RootStudioPage from './pages/RootStudioPage';
import DashboardPage from './pages/DashboardPage';
import MerchantsPage from './pages/MerchantsPage';
import BusinessesPage from './pages/BusinessesPage';
import QrModerationPage from './pages/QrModerationPage';
import MenusPage from './pages/MenusPage';
import ProductsPage from './pages/ProductsPage';
import CouponsPage from './pages/CouponsPage';
import CustomersPage from './pages/CustomersPage';
import BillingPage from './pages/BillingPage';
import PlansPage from './pages/PlansPage';
import AppModulesPage from './pages/AppModulesPage';
import SupportTicketsPage from './pages/SupportTicketsPage';
import FeatureFlagsPage from './pages/FeatureFlagsPage';
import AuditLogsPage from './pages/AuditLogsPage';
import SystemHealthPage from './pages/SystemHealthPage';

type Section =
  | 'dashboard'
  | 'merchants'
  | 'businesses'
  | 'qr'
  | 'menus'
  | 'products'
  | 'coupons'
  | 'customers'
  | 'modules'
  | 'plans'
  | 'billing'
  | 'support'
  | 'flags'
  | 'audit'
  | 'health'
  | 'root_studio';

export default function App() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const authStatusQuery = useAdminAuthStatus();

  const [section, setSection] = useState<Section>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authStatusQuery.data?.data) {
      setNeedsSetup(authStatusQuery.data.data.needs_setup);
    }
  }, [authStatusQuery.data]);

  useEffect(() => {
    if (getAdminToken()) {
      getAdminMe()
        .then((r) => setAdmin(r.data))
        .catch(() => setAdminToken(null));
    }
  }, []);

  const loadSection = async (target: Section, q = '') => {
    setLoading(true);
    setError('');
    try {
      if (target === 'dashboard') setData((await getAdminDashboard()).data);
      else if (target === 'merchants') setData((await getAdminMerchants(q)).data);
      else if (target === 'businesses') setData((await getAdminBusinesses()).data);
      else if (target === 'qr') setData((await getAdminQrs()).data);
      else if (target === 'menus') setData((await getAdminMenus(q)).data);
      else if (target === 'products') setData((await getAdminProducts(q)).data);
      else if (target === 'coupons') setData((await getAdminCoupons(q)).data);
      else if (target === 'customers') setData((await getAdminCustomers(q)).data);
      else if (target === 'modules') setData((await getAdminModules()).data);
      else if (target === 'plans') setData((await getAdminPlans()).data);
      else if (target === 'billing') {
        const [plans, payments, revenue] = await Promise.all([
          getAdminPlans(),
          getAdminPayments(),
          getAdminRevenue(),
        ]);
        setData({ plans: plans.data, payments: payments.data, revenue: revenue.data });
      } else if (target === 'support') setData((await getAdminTickets()).data);
      else if (target === 'flags') setData((await getAdminFeatureFlags()).data);
      else if (target === 'audit') setData((await getAdminAuditLogs()).data);
      else if (target === 'health') setData((await getAdminSystemHealth()).data);
      else if (target === 'root_studio') {
        const [typesRes, usersRes] = await Promise.all([getRootPlatformTypes(), getRootUsersOverview()]);
        setData({ types: typesRes.data, usersOverview: usersRes.data });
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load platform data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (admin) void loadSection(section);
  }, [admin, section]);

  if (!admin) {
    return (
      <LoginPage
        needsSetup={needsSetup}
        onSuccess={(loggedInAdmin) => {
          setAdmin(loggedInAdmin);
          setNeedsSetup(false);
        }}
      />
    );
  }

  const isRootUser = Boolean(admin.is_root || admin.role_key === 'super_admin');

  const navItems: Array<{ id: Section; label: string; icon: any }> = [
    ...(isRootUser ? [{ id: 'root_studio' as Section, label: 'Root Studio', icon: KeyRound }] : []),
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'merchants', label: 'Merchants', icon: Users },
    { id: 'businesses', label: 'Businesses', icon: Building2 },
    { id: 'qr', label: 'QR Moderation', icon: QrCode },
    { id: 'menus', label: 'Menus', icon: UtensilsCrossed },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'coupons', label: 'Coupons', icon: Ticket },
    { id: 'customers', label: 'Customers', icon: UserCheck },
    { id: 'modules', label: 'App Modules', icon: Grid },
    { id: 'plans', label: 'Plans', icon: Layers },
    { id: 'billing', label: 'Billing & Payments', icon: CreditCard },
    { id: 'support', label: 'Support Tickets', icon: LifeBuoy },
    { id: 'flags', label: 'Feature Flags', icon: Flag },
    { id: 'audit', label: 'Audit Logs', icon: ScrollText },
    { id: 'health', label: 'System Health', icon: Activity },
  ];

  return (
    <div className="layout">
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="brand">
          {!collapsed ? <span className="brand-title">ScanOffer Admin</span> : null}
          <button
            className="btn"
            style={{ background: 'transparent', color: '#fff', border: 'none' }}
            onClick={() => setCollapsed((v) => !v)}
          >
            <Menu size={18} />
          </button>
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`nav-btn ${section === item.id ? 'active' : ''}`}
              onClick={() => setSection(item.id)}
            >
              <Icon size={18} />
              {!collapsed ? <span>{item.label}</span> : null}
            </button>
          );
        })}
        <div style={{ marginTop: 'auto' }}>
          <button
            className="nav-btn"
            onClick={() => {
              setAdminToken(null);
              setAdmin(null);
            }}
          >
            <LogOut size={18} />
            {!collapsed ? <span>Logout</span> : null}
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={20} color="#059669" />
            <strong>{navItems.find((i) => i.id === section)?.label}</strong>
          </div>
          <div className="topbar-right">
            <button className="btn" onClick={() => void loadSection(section)} disabled={loading}>
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
            <div className="admin-pill">
              <span>{admin.full_name}</span>
              <span>•</span>
              <span>{admin.email}</span>
            </div>
          </div>
        </header>

        <div className="content">
          {loading ? <div className="card">Loading platform data…</div> : null}
          {!loading && error ? (
            <div className="card" style={{ borderColor: '#fecaca', background: '#fef2f2', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#b91c1c', fontWeight: 600 }}>{error}</span>
              <button className="btn btn-danger" onClick={() => void loadSection(section)}>Retry</button>
            </div>
          ) : null}

          {!loading && section === 'dashboard' && data ? (
            <DashboardPage data={data} onNavigateQr={() => setSection('qr')} />
          ) : null}

          {!loading && section === 'merchants' && Array.isArray(data) ? (
            <MerchantsPage merchants={data} onReload={(q = '') => void loadSection('merchants', q)} />
          ) : null}

          {!loading && section === 'businesses' && Array.isArray(data) ? (
            <BusinessesPage businesses={data} />
          ) : null}

          {!loading && section === 'qr' && Array.isArray(data) ? (
            <QrModerationPage qrs={data} onReload={() => void loadSection('qr')} />
          ) : null}

          {!loading && section === 'menus' && Array.isArray(data) ? (
            <MenusPage menus={data} onReload={(q = '') => void loadSection('menus', q)} />
          ) : null}

          {!loading && section === 'products' && Array.isArray(data) ? (
            <ProductsPage products={data} onReload={(q = '') => void loadSection('products', q)} />
          ) : null}

          {!loading && section === 'coupons' && Array.isArray(data) ? (
            <CouponsPage coupons={data} onReload={(q = '') => void loadSection('coupons', q)} />
          ) : null}

          {!loading && section === 'customers' && Array.isArray(data) ? (
            <CustomersPage customers={data} onReload={(q = '') => void loadSection('customers', q)} />
          ) : null}

          {!loading && section === 'modules' && data ? <AppModulesPage data={data} /> : null}

          {!loading && section === 'plans' && Array.isArray(data) ? (
            <PlansPage plans={data} currentUser={admin} />
          ) : null}

          {!loading && section === 'billing' && data ? <BillingPage data={data} /> : null}

          {!loading && section === 'support' && Array.isArray(data) ? (
            <SupportTicketsPage tickets={data} onReload={() => void loadSection('support')} />
          ) : null}

          {!loading && section === 'flags' && Array.isArray(data) ? (
            <FeatureFlagsPage flags={data} onReload={() => void loadSection('flags')} />
          ) : null}

          {!loading && section === 'audit' && Array.isArray(data) ? (
            <AuditLogsPage logs={data} />
          ) : null}

          {!loading && section === 'health' && data ? <SystemHealthPage data={data} /> : null}

          {!loading && section === 'root_studio' && isRootUser && data?.types ? (
            <RootStudioPage
              types={data.types}
              usersOverview={data.usersOverview}
              onReload={() => void loadSection('root_studio')}
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}
