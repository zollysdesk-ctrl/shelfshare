'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { formatPrice } from '@shelfshare/shared';

export function ClaimButton({
  bookId,
  priceCents,
}: {
  bookId: string;
  priceCents: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Not signed in');
      setLoading(false);
      return;
    }
    // Look up the book's giver_id (RLS allows reading available books)
    const { data: book, error: bookErr } = await supabase
      .from('books')
      .select('giver_id, price_cents')
      .eq('id', bookId)
      .single();
    if (bookErr || !book) {
      setError(bookErr?.message ?? 'Book not found');
      setLoading(false);
      return;
    }
    const { data: claim, error: claimErr } = await supabase
      .from('claims')
      .insert({
        book_id: bookId,
        taker_id: user.id,
        giver_id: book.giver_id,
        message: message || null,
        // For paid listings, payment_status starts 'pending'; payment is taken once giver accepts.
        payment_status: book.price_cents > 0 ? 'pending' : 'none',
      })
      .select('id')
      .single();
    setLoading(false);
    if (claimErr) {
      setError(claimErr.message);
      return;
    }
    router.push(`/messages/${claim.id}`);
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="px-5 py-2 bg-accent text-white rounded-md hover:bg-accent-dark"
      >
        {priceCents > 0 ? `Claim for ${formatPrice(priceCents)}` : 'Claim this book'}
      </button>
    );
  }

  return (
    <div className="border border-ink-200 rounded-lg p-4 bg-white max-w-md">
      <p className="text-sm text-ink-700 mb-2">
        Send a quick note to the giver (optional). They&apos;ll review and respond.
      </p>
      <textarea
        rows={3}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Hi! I'd love to grab this — I'm flexible on timing."
        className="w-full px-3 py-2 border border-ink-200 rounded-md bg-white"
      />
      {priceCents > 0 && (
        <p className="text-xs text-ink-500 mt-2">
          You&apos;ll be charged {formatPrice(priceCents)} only if the giver accepts.
        </p>
      )}
      {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
      <div className="flex gap-2 mt-3">
        <button
          onClick={submit}
          disabled={loading}
          className="px-4 py-2 bg-accent text-white rounded-md hover:bg-accent-dark disabled:opacity-50"
        >
          {loading ? 'Sending…' : 'Send claim'}
        </button>
        <button
          onClick={() => setOpen(false)}
          className="px-4 py-2 border border-ink-300 rounded-md hover:bg-ink-100"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
