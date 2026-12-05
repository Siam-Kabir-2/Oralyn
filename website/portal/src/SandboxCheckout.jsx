import { useCallback, useState } from 'react';
import { ResourceStatus, useResource } from './resources';

const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'BDT' });
const statuses = {
  creating: 'Checkout is still awaiting a gateway session. Refresh status before retrying.',
  open: 'The sandbox payment is awaiting verification.',
  paid: 'Sandbox payment verified.',
  review_required: 'Payment received for manual review. The request is on hold.',
};

export function CheckoutReturn({ api, paymentId }) {
  const load = useCallback((signal) => api.checkoutStatus(paymentId, signal), [api, paymentId]);
  const receipt = useResource(load);
  return (
    <section className="card stack">
      <h2>Sandbox checkout status</h2>
      <ResourceStatus resource={receipt} loading="Checking payment status…" />
      {receipt.data && <>
        <p role="status">{statuses[receipt.data.state]}</p>
        <p>{money.format(receipt.data.amount_minor / 100)}</p>
        <button className="secondary" type="button" onClick={receipt.reload}>Refresh payment status</button>
      </>}
    </section>
  );
}

export default function SandboxCheckout({ api, target, amountMinor }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function open() {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const checkout = await api.startCheckout({ ...target, expected_amount_minor: amountMinor });
      if (checkout.state === 'open' && checkout.checkout_url) {
        const url = new URL(checkout.checkout_url);
        if (url.protocol !== 'https:' ||
            !['sandbox.sslcommerz.com', 'sandbox-gw.sslcommerz.com'].includes(url.hostname) ||
            url.username || url.password || url.port) throw new Error('Checkout link is unavailable.');
        window.location.assign(url.href);
      } else {
        setMessage(statuses[checkout.state] ?? 'Checkout is unavailable.');
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <button className="secondary" type="button" disabled={busy} onClick={open}>
        {busy ? 'Opening sandbox checkout…' : `Sandbox checkout · ${money.format(amountMinor / 100)}`}
      </button>
      {message && <p role="status">{message}</p>}
      {error && <p className="notice" role="alert">{error}</p>}
    </div>
  );
}
