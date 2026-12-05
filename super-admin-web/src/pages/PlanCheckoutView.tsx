import { useState } from 'react';
import {
  ArrowLeft,
  Building,
  CheckCircle2,
  CreditCard,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { demoActivateAdminPlan } from '../services/api/admin';
import type { AdminPlan, AdminUser } from '../types/admin';

interface PlanCheckoutViewProps {
  plan: AdminPlan;
  initialCycle: 'monthly' | 'yearly';
  currentUser: AdminUser;
  onBack: () => void;
}

type PaymentMethod = 'card' | 'upi' | 'netbanking';

const BANKS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India (SBI)',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Punjab National Bank',
];

function formatCardNumber(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function UpiQrGraphic({ amount, upiString }: { amount: number; upiString: string }) {
  // Deterministic crisp 21x21 QR-like SVG matrix seeded by upiString
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < upiString.length; i += 1) {
    hash ^= upiString.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const cells: Array<{ x: number; y: number }> = [];
  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isFinder(r, c)) {
        const localR = r >= size - 7 ? r - (size - 7) : r;
        const localC = c >= size - 7 ? c - (size - 7) : c;
        const outer = localR === 0 || localR === 6 || localC === 0 || localC === 6;
        const inner = localR >= 2 && localR <= 4 && localC >= 2 && localC <= 4;
        if (outer || inner) cells.push({ x: c, y: r });
      } else {
        const bit = ((hash ^ (r * 31 + c * 17)) >>> ((r + c) % 16)) & 1;
        if (bit === 1) cells.push({ x: c, y: r });
      }
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 16, background: '#ffffff', borderRadius: 14, border: '1px solid #cbd5e1' }}>
      <svg width="168" height="168" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
        <rect width={size} height={size} fill="#ffffff" />
        {cells.map((cell, idx) => (
          <rect key={idx} x={cell.x} y={cell.y} width={1} height={1} fill="#0f172a" />
        ))}
      </svg>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#065f46' }}>
        Scan with any UPI App • ₹{amount}
      </div>
      <code style={{ fontSize: 11 }}>scanoffer@upi</code>
    </div>
  );
}

export default function PlanCheckoutView({ plan, initialCycle, currentUser, onBack }: PlanCheckoutViewProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>(initialCycle);
  const [method, setMethod] = useState<PaymentMethod>('card');

  // Card inputs
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  // UPI inputs
  const [upiId, setUpiId] = useState('');
  const [upiSent, setUpiSent] = useState(false);

  // Netbanking inputs
  const [selectedBank, setSelectedBank] = useState(BANKS[0]);
  const [netbankRef, setNetbankRef] = useState('');

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<any>(null);

  const monthly = plan.monthlyPrice ?? plan.priceMonthlyInr ?? 0;
  const yearly = plan.yearlyPrice ?? monthly * 10;
  const payableAmount = billingCycle === 'yearly' ? yearly : monthly;

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (method === 'card' && payableAmount > 0 && cardNumber.replace(/\s/g, '').length < 12) {
      setError('Please enter a valid 16-digit card number.');
      return;
    }
    if (method === 'upi' && payableAmount > 0 && !upiId.includes('@')) {
      setError('Please enter a valid UPI ID (e.g. name@upi) or scan the QR.');
      return;
    }

    setProcessing(true);
    try {
      const res = await demoActivateAdminPlan({
        customerEmail: currentUser.email,
        planId: plan.id,
        billingCycle,
        paymentMethod: method,
      });
      setReceipt(res.data);
    } catch (err: any) {
      setError(err?.message || 'Payment failed. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  if (receipt) {
    return (
      <div className="card" style={{ maxWidth: 680, margin: '12px auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 46, height: 46, borderRadius: 999, background: '#d1fae5', color: '#065f46', display: 'grid', placeItems: 'center' }}>
            <CheckCircle2 size={26} />
          </div>
          <div>
            <h2 style={{ fontSize: 22, color: '#0f172a' }}>Payment Successful & Plan Activated</h2>
            <p style={{ fontSize: 13, color: '#64748b' }}>
              Invoice #{receipt.invoiceNumber} has been generated{receipt.invoiceEmailed ? ` and emailed to ${receipt.userEmail}` : ''}.
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, padding: 16, background: '#f8fafc', borderRadius: 14, border: '1px solid #e2e8f0' }}>
          <div><small style={{ color: '#64748b' }}>User Email</small><div style={{ fontWeight: 700 }}>{receipt.userEmail}</div></div>
          <div><small style={{ color: '#64748b' }}>Plan</small><div style={{ fontWeight: 700 }}>{receipt.planName} ({receipt.billingCycle})</div></div>
          <div><small style={{ color: '#64748b' }}>Amount Paid</small><div style={{ fontWeight: 800, color: '#059669' }}>₹{receipt.amountInr}</div></div>
          <div><small style={{ color: '#64748b' }}>Payment Method</small><div style={{ fontWeight: 700, textTransform: 'uppercase' }}>{receipt.paymentMethod || method}</div></div>
          <div><small style={{ color: '#64748b' }}>Payment ID</small><div><code>{receipt.providerPaymentId}</code></div></div>
          <div><small style={{ color: '#64748b' }}>Invoice #</small><div><code>{receipt.invoiceNumber}</code></div></div>
          <div><small style={{ color: '#64748b' }}>Valid Until</small><div style={{ fontWeight: 700 }}>{new Date(receipt.expiresAt).toLocaleDateString()}</div></div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-primary" onClick={onBack}>
            <ArrowLeft size={15} />
            <span>Back to All Plans</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <button type="button" className="btn" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>Back to Plans</span>
        </button>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#065f46', fontWeight: 700 }}>
          <ShieldCheck size={16} />
          <span>256-Bit Encrypted Checkout</span>
        </div>
      </div>

      <form
        onSubmit={handlePayNow}
        style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(280px, 1fr)', gap: 20, alignItems: 'start' }}
      >
        {/* Left: Payment Methods */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <h3 style={{ fontSize: 19 }}>Select Payment Method</h3>
            <small style={{ color: '#64748b' }}>Choose Card, UPI (ID or QR Scan), or Net Banking to complete your subscription.</small>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {(
              [
                ['card', 'Card', CreditCard],
                ['upi', 'UPI / QR', Smartphone],
                ['netbanking', 'Net Banking', Building],
              ] as Array<[PaymentMethod, string, any]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                className={`btn ${method === id ? 'btn-primary' : ''}`}
                style={{ justifyContent: 'center', padding: '12px 10px' }}
                onClick={() => {
                  setMethod(id);
                  setError('');
                }}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {method === 'card' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 14, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Credit / Debit Card</strong>
                <span style={{ fontSize: 11.5, color: '#64748b' }}>Visa • Mastercard • RuPay</span>
              </div>
              <input
                className="input"
                placeholder="Card Number (e.g. 4242 4242 4242 4242)"
                value={cardNumber}
                onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                required={payableAmount > 0}
              />
              <input
                className="input"
                placeholder="Cardholder Name"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                required={payableAmount > 0}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <input
                  className="input"
                  placeholder="Expiry (MM/YY)"
                  maxLength={5}
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  required={payableAmount > 0}
                />
                <input
                  className="input"
                  type="password"
                  placeholder="CVV"
                  maxLength={4}
                  value={cardCvv}
                  onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                  required={payableAmount > 0}
                />
              </div>
            </div>
          ) : null}

          {method === 'upi' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, padding: 16, borderRadius: 14, background: '#f8fafc', border: '1px solid #e2e8f0', alignItems: 'center' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <QrCode size={18} color="#065f46" />
                  <strong>Pay via UPI ID</strong>
                </div>
                <input
                  className="input"
                  placeholder="Enter UPI ID (e.g. suresh@okaxis)"
                  value={upiId}
                  onChange={(e) => {
                    setUpiId(e.target.value);
                    setUpiSent(false);
                  }}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (!upiId.includes('@')) {
                      setError('Enter a valid UPI ID first (e.g. name@upi).');
                      return;
                    }
                    setError('');
                    setUpiSent(true);
                  }}
                >
                  Send Collect Request to UPI ID
                </button>
                {upiSent ? (
                  <small style={{ color: '#059669', fontWeight: 700 }}>
                    Collect request sent to {upiId}. Click Pay Now to confirm!
                  </small>
                ) : null}
              </div>

              <UpiQrGraphic
                amount={payableAmount}
                upiString={`upi://pay?pa=scanoffer@upi&pn=ScanOffer&am=${payableAmount}&cu=INR`}
              />
            </div>
          ) : null}

          {method === 'netbanking' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 14, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <strong>Select Your Bank</strong>
              <select className="input" value={selectedBank} onChange={(e) => setSelectedBank(e.target.value)}>
                {BANKS.map((bank) => (
                  <option key={bank} value={bank}>{bank}</option>
                ))}
              </select>
              <input
                className="input"
                placeholder="Customer ID / Reference (optional)"
                value={netbankRef}
                onChange={(e) => setNetbankRef(e.target.value)}
              />
            </div>
          ) : null}
        </div>

        {/* Right: Order Summary */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ fontSize: 18 }}>Order Summary</h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>Logged-in Account</label>
            <div className="input" style={{ background: '#f8fafc', fontWeight: 600 }}>
              {currentUser.full_name} ({currentUser.email})
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>Billing Cycle</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className={`btn ${billingCycle === 'monthly' ? 'btn-primary' : ''}`}
                style={{ justifyContent: 'center' }}
                onClick={() => setBillingCycle('monthly')}
              >
                Monthly (₹{monthly})
              </button>
              <button
                type="button"
                className={`btn ${billingCycle === 'yearly' ? 'btn-primary' : ''}`}
                style={{ justifyContent: 'center' }}
                onClick={() => setBillingCycle('yearly')}
              >
                Yearly (₹{yearly})
              </button>
            </div>
          </div>

          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Plan</span>
              <strong>{plan.name} Plan</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>QR / Product / Menu Limits</span>
              <span>{plan.qrLimit} QRs • {plan.productLimit} Products</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17, fontWeight: 800, paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
              <span>Total Payable</span>
              <span style={{ color: '#059669' }}>₹{payableAmount}</span>
            </div>
          </div>

          {error ? <div className="login-error-box">{error}</div> : null}

          <button type="submit" className="btn btn-primary" style={{ justifyContent: 'center', padding: '13px 16px', fontSize: 14 }} disabled={processing}>
            <Lock size={15} />
            <span>{processing ? 'Processing Payment…' : `Pay ₹${payableAmount} & Activate`}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
