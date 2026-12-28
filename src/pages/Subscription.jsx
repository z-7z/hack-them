import { useEffect, useState } from 'react';
import { getSubscription } from '../data.js';
import { PREMIUM_ACTIVATION_TEXT } from '../subscription.js';
import { PlanBadge, PlanCards, subscriptionStatusText } from '../components/PlanCards.jsx';
import { ErrorBox, fmtDate } from '../components/ui.jsx';

/* Subscription page: current plan, Free vs Premium, activation steps.
   Premium is activated manually by the site admins — no self-upgrade. */

export function Subscription({ subscription: initialSubscription = null }) {
  const [subscription, setSubscription] = useState(initialSubscription);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let mounted = true;
    setError('');
    getSubscription()
      .then((value) => { if (mounted) setSubscription(value); })
      .catch((e) => {
        if (mounted) setError(e?.message || 'Could not load your subscription.');
      });
    return () => { mounted = false; };
  }, [reload]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Subscription</h1>
          <p className="muted">
            Free covers verification links with the default style. Premium
            unlocks Custom Link Style for your own links.
          </p>
        </div>
        <PlanBadge subscription={subscription} />
      </div>

      {error ? (
        <section className="panel">
          <ErrorBox message={error} onRetry={() => setReload((n) => n + 1)} />
        </section>
      ) : (
        <>
          <section className="panel">
            <div className="panel-head">
              <h2>Your plan</h2>
              <PlanBadge subscription={subscription} />
            </div>
            <p>{subscriptionStatusText(subscription)}</p>
            {subscription?.isPremium && subscription.expiresAt && (
              <p className="muted">Premium expires: {fmtDate(subscription.expiresAt)}</p>
            )}
            {subscription?.beta && (
              <p className="muted">
                Custom Link Style is open during the public beta. Once
                subscriptions are switched on, it becomes a Premium feature.
              </p>
            )}
          </section>

          <PlanCards
            currentPlan={subscription?.plan || null}
            signedIn
            beta={Boolean(subscription?.beta)}
          />

          <section className="panel">
            <div className="panel-head"><h2>Activate Premium</h2></div>
            <ol className="steps plan-steps">
              <li>
                <span className="step-number">1</span>
                <div>
                  <h3>Contact a site admin</h3>
                  <p>{PREMIUM_ACTIVATION_TEXT}</p>
                </div>
              </li>
              <li>
                <span className="step-number">2</span>
                <div>
                  <h3>Share your account email</h3>
                  <p>
                    Send the email (or Discord username) you use to sign in
                    to Verify, so the admin activates the right account.
                  </p>
                </div>
              </li>
              <li>
                <span className="step-number">3</span>
                <div>
                  <h3>Customize your links</h3>
                  <p>
                    Once Premium is active, Custom Link Style unlocks in
                    Create Link and Customize. Your existing links and
                    users stay exactly as they are.
                  </p>
                </div>
              </li>
            </ol>
          </section>
        </>
      )}
    </>
  );
}
