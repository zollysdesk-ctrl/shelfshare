import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ChatThread } from './chat-thread';
import { ClaimActions } from './claim-actions';
import { formatPrice } from '@shelfshare/shared';

interface PageProps {
  params: { claimId: string };
}

export default async function ThreadPage({ params }: PageProps) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: claim, error } = await supabase
    .from('claims')
    .select(`
      id, status, taker_id, giver_id, message, payment_status, created_at,
      book:books!claims_book_id_fkey ( id, title, cover_image_url, price_cents ),
      taker:profiles!claims_taker_id_fkey ( id, username, display_name ),
      giver:profiles!claims_giver_id_fkey ( id, username, display_name )
    `)
    .eq('id', params.claimId)
    .single();
  if (error || !claim) notFound();

  const { data: messages } = await supabase
    .from('messages')
    .select('id, sender_id, body, created_at')
    .eq('claim_id', params.claimId)
    .order('created_at', { ascending: true });

  const isGiver = claim.giver_id === user.id;
  const otherParty = isGiver
    ? (Array.isArray(claim.taker) ? claim.taker[0] : claim.taker)
    : (Array.isArray(claim.giver) ? claim.giver[0] : claim.giver);
  const book = Array.isArray(claim.book) ? claim.book[0] : claim.book;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <header className="border border-ink-200 rounded-lg bg-white p-4 mb-4 flex gap-4">
        <div className="w-14 h-20 bg-ink-100 rounded overflow-hidden flex-shrink-0">
          {book?.cover_image_url && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={book.cover_image_url}
              alt=""
              className="w-full h-full object-cover"
            />
          )}
        </div>
        <div className="flex-1">
          <p className="font-medium">{book?.title}</p>
          <p className="text-sm text-ink-500">
            with {otherParty?.display_name ?? otherParty?.username}
          </p>
          <p className="text-xs text-ink-400 mt-1">
            {claim.status}
            {book && book.price_cents > 0 && ` · ${formatPrice(book.price_cents)}`}
          </p>
        </div>
        <ClaimActions claim={claim as any} isGiver={isGiver} />
      </header>

      <ChatThread
        claimId={claim.id}
        currentUserId={user.id}
        initialMessages={messages ?? []}
      />
    </div>
  );
}
