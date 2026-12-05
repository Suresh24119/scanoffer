import { useState } from 'react';
import { Building2, Check, Crown, QrCode, Sparkles, X, Zap } from 'lucide-react';
import type { AdminPlan, AdminUser } from '../types/admin';
import PlanCheckoutView from './PlanCheckoutView';

interface PlansPageProps {
  plans: AdminPlan[];
  currentUser: AdminUser;
}

const PLAN_DESCRIPTIONS: Record<string, string> = {
  free: 'Best for getting started with your first dynamic QR.',
  starter: 'Ideal for growing shops, cafes, and local brands.',
  business: 'Built for multi-outlet teams needing full analytics.',
  enterprise: 'High-volume scale with custom domain and priority limits.',
};

function PlanIcon({ id }: { id: string }) {
  if (id === 'enterprise') return <Crown size={18} />;
  if (id === 'business') return <Sparkles size={18} />;
  if (id === 'starter') return <Zap size={18} />;
  return <QrCode size={18} />;
}

export default function PlansPage({ plans, currentUser }: PlansPageProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [checkoutPlan, setCheckoutPlan] = useState<AdminPlan | null>(null);

  if (checkoutPlan) {
    return (
      <PlanCheckoutView
        plan={checkoutPlan}
        initialCycle={billingCycle}
        currentUser={currentUser}
        onBack={() => setCheckoutPlan(null)}
      />
    );
  }

  return (
    <div className="plans-shell">
      <div className="plans-hero">
        <div className="plans-eyebrow">
          <Sparkles size={14} />
          <span>Simple, Honest Pricing</span>
        </div>
        <h2 className="plans-title">Platform Membership Plans</h2>
        <p className="plans-subtitle">
          Clear plan limits and capabilities across every ScanOffer tier. Click any plan to proceed to Card, UPI, or Net Banking checkout.
        </p>

        <div className="plans-billing-toggle">
          <button
            type="button"
            className={`plans-toggle-btn ${billingCycle === 'monthly' ? 'active' : ''}`}
            onClick={() => setBillingCycle('monthly')}
          >
            Monthly
          </button>
          <button
            type="button"
            className={`plans-toggle-btn ${billingCycle === 'yearly' ? 'active' : ''}`}
            onClick={() => setBillingCycle('yearly')}
          >
            Annual (2 Months Free)
          </button>
        </div>
      </div>

      <div className="plans-grid">
        {plans.map((p) => {
          const monthly = p.monthlyPrice ?? p.priceMonthlyInr ?? 0;
          const yearly = p.yearlyPrice ?? monthly * 10;
          const displayPrice = billingCycle === 'yearly' ? yearly : monthly;
          const isFeatured = p.id === 'business' || p.id === 'starter';
          const isPopular = p.id === 'business';
          const features = p.features || {};

          const benefitRows = [
            { label: `${p.qrLimit} Dynamic QR Codes`, enabled: true },
            { label: `${p.productLimit} Products in Catalogue`, enabled: true },
            { label: `${p.menuLimit} Menus (${p.itemsPerMenu} food items/menu)`, enabled: true },
            { label: `${p.scanLimit.toLocaleString()} Monthly Scans`, enabled: true },
            { label: `${p.shopLimit} Business ${p.shopLimit > 1 ? 'Locations' : 'Location'}`, enabled: true },
            { label: 'Custom Logo & QR Frames', enabled: Boolean(features.custom_logo || features.premium_frames) },
            { label: 'SVG & PDF High-Res Export', enabled: Boolean(features.svg_export || features.pdf_export) },
            { label: 'Loyalty & Rewards', enabled: Boolean(features.loyalty) },
            { label: 'Advanced Analytics', enabled: Boolean(features.advanced_analytics) },
            { label: 'Custom Domain', enabled: Boolean(features.custom_domain) },
          ];

          return (
            <div key={p.id} className={`plan-card ${isFeatured ? 'featured' : ''}`}>
              {billingCycle === 'yearly' && monthly > 0 ? (
                <div className="plan-top-pill">Save 2 Months</div>
              ) : null}

              <div className="plan-card-head">
                <div className="plan-icon-circle">
                  <PlanIcon id={p.id} />
                </div>
                {isPopular ? (
                  <span className="plan-badge-popular">Most Popular</span>
                ) : billingCycle === 'yearly' && monthly > 0 ? (
                  <span className="plan-badge-free">2 Months Free</span>
                ) : (
                  <span className="badge badge-active" style={{ textTransform: 'capitalize' }}>
                    {p.id}
                  </span>
                )}
              </div>

              <div>
                <h3 className="plan-name">{p.name} Plan</h3>
                <p className="plan-desc">{PLAN_DESCRIPTIONS[p.id] || 'ScanOffer merchant tier.'}</p>
              </div>

              <div className="plan-price-row">
                <span className="plan-price-amount">₹{displayPrice}</span>
                <span className="plan-price-period">/{billingCycle === 'yearly' ? 'Year' : 'Month'}</span>
              </div>

              <button
                type="button"
                className="plan-cta"
                style={{ cursor: 'pointer' }}
                onClick={() => setCheckoutPlan(p)}
              >
                <Building2 size={14} style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }} />
                Choose {p.name} Plan
              </button>

              <div className="plan-divider" />

              <div className="plan-benefits-title">Included Limits & Benefits</div>
              <ul className="plan-benefits-list">
                {benefitRows.map((row) => (
                  <li key={row.label} className={`plan-benefit-item ${row.enabled ? '' : 'muted'}`}>
                    {row.enabled ? (
                      <Check size={15} color="#059669" style={{ flexShrink: 0 }} />
                    ) : (
                      <X size={15} color="#cbd5e1" style={{ flexShrink: 0 }} />
                    )}
                    <span>{row.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
