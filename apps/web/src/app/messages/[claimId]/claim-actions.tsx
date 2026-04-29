'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { ClaimStatus } from '@shelfshare/shared';

interface Props {
  claim: {
    id: string;
    status: ClaimStatus;
    book: { price_cents: number } | { price_cents: number }[];
  };
  isGiver: boolean;
}

export function ClaimActions({ claim, isGiver }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const book = Array.isArray(claim.book) ? claim.book[0] : claim.book;
  const isPaid = book?.price_cents > 0;

  async function update(status: ClaimStatus) {
    setBusy(true);
    const supabase = createClient();

    // Paid acceptance: kick off Stripe payment intent
    if (isGiver && status === 'accepted' && isPaid) {
      const res = await fetch('/api/stripe/create-payment', {
        method: 'POST',
        body: JSON.stringify({ claim_id: claim.id }),
      });
      if (!res.ok) {
        setBusy(false);
        alert('Could not initiate payment');
        return;
      }
    }

    const { error } = await supabase
      .from('claims')
      .update({
        status,
        ...(status === 'completed' ? { completed_at: new Date().toISOString() } : {}),
      })
      .eq('id', claim.id);
    setBusy(false);
    if (error) {
      alert(error.message);
      return;
    }
    router.refresh();
  }

  const buttons: { label: string; status: ClaimStatus; primary?: boolean }[] = [];
  if (claim.status === 'pending') {
    if (isGiver) {
      buttons.push({ label: 'Accept', status: 'accepted', primary: true });
      buttons.push({ label: 'Decline', status: 'declined' });
    } else {
      buttons.push({ label: 'Cancel', status: 'cancelled' });
    }
  } else if (claim.status === 'accepted') {
    buttons.push({ label: 'Mark complete', status: 'completed', primary: true });
    buttons.push({ label: 'Cancel', status: 'cancelled' });
  }

  if (buttons.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 self-start">
      {buttons.map((b) => (
        <button
          key={b.status}
          onClick={() => update(b.status)}
          disabled={busy}
          className={`text-xs px-3 py-1.5 rounded-md whitespace-nowrap ${
            b.primary
              ? 'bg-accent text-white hover:bg-accent-dark'
              : 'border border-ink-300 hover:bg-ink-100'
          } disabled:opacity-50`}
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}
