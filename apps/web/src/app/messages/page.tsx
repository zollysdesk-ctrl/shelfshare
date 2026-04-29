import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { formatPrice } from '@shelfshare/shared';

export default async function MessagesPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null; // middleware will redirect

  const { data: claims } = await supabase
    .from('claims')
    .select(`
      id, status, created_at, taker_id, giver_id,
      book:books!claims_book_id_fkey ( id, title, cover_image_url, price_cents ),
      taker:profiles!claims_taker_id_fkey ( id, username, display_name ),
      giver:profiles!claims_giver_id_fkey ( id, username, display_name )
    `)
    .or(`taker_id.eq.${user.id},giver_id.eq.${user.id}`)
    .order('updated_at', { ascending: false });

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="font-display text-3xl mb-6">Messages</h1>
      {(!claims || claims.length === 0) && (
        <p className="text-ink-500">
          You don&apos;t have any conversations yet. Start by{' '}
          <Link href="/books" className="text-accent hover:underline">
            browsing books
          </Link>
          .
        </p>
      )}
      <ul className="divide-y divide-ink-200 border border-ink-200 rounded-lg bg-white">
        {claims?.map((c: any) => {
          const isTaker = c.taker_id === user.id;
          const otherParty = isTaker ? c.giver : c.taker;
          const book = Array.isArray(c.book) ? c.book[0] : c.book;
          const other = Array.isArray(otherParty) ? otherParty[0] : otherParty;
          return (
            <li key={c.id}>
              <Link
                href={`/messages/${c.id}`}
                className="flex gap-3 p-3 hover:bg-ink-50"
              >
                <div className="w-12 h-16 bg-ink-100 rounded overflow-hidden flex-shrink-0">
                  {book?.cover_image_url && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={book.cover_image_url}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{book?.title}</p>
                  <p className="text-sm text-ink-500">
                    with {other?.display_name ?? other?.username}
                  </p>
                  <p className="text-xs text-ink-400 mt-1">
                    {isTaker ? 'You requested' : 'Request from them'} · {c.status}
                    {book && book.price_cents > 0 && ` · ${formatPrice(book.price_cents)}`}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
