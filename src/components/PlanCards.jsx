import {
  FREE_FEATURES,
  FREE_PRICE_LABEL,
  PLAN_COMPARISON,
  PREMIUM_ACTIVATION_TEXT,
  PREMIUM_FEATURES,
  PREMIUM_PRICE_LABEL,
} from '../subscription.js';
import { fmtDate } from './ui.jsx';

/* Shared Free vs Premium plan cards + comparison (landing + dashboard).
   Premium is $3/month, activated manually by the site admins. */

function FeatureList({ features }) {
  return (
    <ul className="plan-features">
      {features.map((feature) => (
        <li key={feature}>{feature}</li>
      ))}
    </ul>
  );
}

function ComparisonCell({ value }) {
  if (value === true) return <span className="plan-yes">Included</span>;
  if (value === false) return <span className="muted">—</span>;
  return <span>{value}</span>;
}

export function PlanCards({ currentPlan = null, signedIn = false, beta = false }) {
  const freeCurrent = currentPlan === 'free';
  const premiumCurrent = currentPlan === 'premium';
  return (
    <>
      <div className="plan-grid">
        <section className="plan-card">
          <div className="plan-head">
            <h3>Free</h3>
            {freeCurrent && <span className="pill pill-active">Current plan</span>}
          </div>
          <p className="plan-price">{FREE_PRICE_LABEL}<span className="plan-price-period">/month</span></p>
          <p className="muted">
            Everything you need to verify your server members with the
            default link style.
          </p>
          <FeatureList features={FREE_FEATURES} />
          {freeCurrent ? (
            <p className="muted small">You are on the Free plan.</p>
          ) : (
            <a className="btn btn-secondary" href={signedIn ? '#/create' : '#/login'}>
              {signedIn ? 'Create a link' : 'Get started free'}
            </a>
          )}
        </section>

        <section className="plan-card plan-card-premium">
          <div className="plan-head">
            <h3>Premium</h3>
            {premiumCurrent && (
              <span className="pill pill-active">{beta ? 'Premium beta' : 'Current plan'}</span>
            )}
          </div>
          <p className="plan-price">{PREMIUM_PRICE_LABEL.replace('/month', '')}<span className="plan-price-period">/month</span></p>
          <p className="muted">
            Make every verification link your own with Custom Link Style.
          </p>
          <FeatureList features={PREMIUM_FEATURES} />
          {premiumCurrent && !beta ? (
            <p className="muted small">Premium is active on your account.</p>
          ) : (
            <p className="plan-activate">{PREMIUM_ACTIVATION_TEXT}</p>
          )}
        </section>
      </div>

      <div className="table-wrap plan-compare-wrap">
        <table className="table plan-compare">
          <thead>
            <tr><th>Feature</th><th>Free</th><th>Premium</th></tr>
          </thead>
          <tbody>
            {PLAN_COMPARISON.map(([label, free, premium]) => (
              <tr key={label}>
                <td className="strong">{label}</td>
                <td><ComparisonCell value={free} /></td>
                <td><ComparisonCell value={premium} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function PlanBadge({ subscription }) {
  if (!subscription) return <span className="pill plan-badge">Plan…</span>;
  if (subscription.beta) return <span className="pill plan-badge plan-badge-premium">Premium beta</span>;
  return subscription.isPremium ? (
    <span className="pill plan-badge plan-badge-premium">Premium</span>
  ) : (
    <span className="pill plan-badge">Free</span>
  );
}

export function subscriptionStatusText(subscription) {
  if (!subscription) return 'Loading your plan…';
  if (subscription.beta) {
    return 'Premium beta is open for everyone while subscriptions are being set up.';
  }
  if (subscription.source === 'admin') {
    return 'Premium is active on your account (site admin).';
  }
  if (subscription.isPremium) {
    return subscription.expiresAt
      ? `Premium is active until ${fmtDate(subscription.expiresAt)}.`
      : 'Premium is active on your account.';
  }
  if (subscription.source === 'expired') {
    return subscription.expiresAt
      ? `Your Premium expired on ${fmtDate(subscription.expiresAt)}. You are on the Free plan.`
      : 'Your Premium is no longer active. You are on the Free plan.';
  }
  return 'You are on the Free plan.';
}
