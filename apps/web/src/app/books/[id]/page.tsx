import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import {
  formatPrice,
  conditionLabels,
  handoffLabels,
} from '@shelfshare/shared';
import { ClaimButton } from './claim-button';

interface PageProps {
  params: { id: string };
}

export default async function BookDetailPage({ params }: PageProps) {
  const supabase = createClient();
  const { data: book, error } = await supabase
    .from('books')
    .select(`
      id, title, author, description, condition, cover_image_url,
      price_cents, handoff_method, pickup_city, status, created_at,
      giver:profiles!books_giver_id_fkey ( id, username, display_name, avatar_url )
    `)
    .eq('id', params.id)
    .single();

  if (error || !book) notFound();

  const { data: { user } } = await supabase.auth.getUser();
  const giver = Array.isArray(book.giver) ? book.giver[0] : book.giver;
  const isOwner = user?.id === giver?.id;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 grid md:grid-cols-2 gap-8">
      <div className="aspect-[3/4] bg-ink-100 rounded-lg overflow-hidden border border-ink-200">
        {book.cover_image_url ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={book.cover_image_url}
            alt={book.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-display text-ink-400 text-2xl p-6 text-center">
            {book.title}
          </div>
        )}
      </div>
      <div>
        <span className="inline-block px-2 py-0.5 rounded bg-ink-100 text-xs text-ink-700">
          {book.status}
        </span>
        <h1 className="font-display text-3xl mt-2">{book.title}</h1>
        {book.author && <p className="text-ink-700 mt-1">{book.author}</p>}
        <p className="text-2xl font-display mt-4 text-accent">
          {formatPrice(book.price_cents)}
        </p>
        <dl className="mt-6 space-y-2 text-sm">
          {book.condition && (
            <Row label="Condition" value={conditionLabels[book.condition as keyof typeof conditionLabels]} />
          )}
          <Row label="Handoff" value={handoffLabels[book.handoff_method as keyof typeof handoffLabels]} />
          {book.pickup_city && <Row label="Pickup" value={book.pickup_city} />}
          {giver && (
            <Row
              label="Giver"
              value={
                <Link
                  href={`/profile/${giver.username}`}
                  className="text-accent hover:underline"
                >
                  {giver.display_name || giver.username}
                </Link>
              }
            />
          )}
        </dl>
        {book.description && (
          <p className="mt-6 text-ink-700 whitespace-pre-wrap">{book.description}</p>
        )}

        <div className="mt-8">
          {!user ? (
            <Link
              href={`/auth/sign-in?redirect=/books/${book.id}`}
              className="inline-block px-5 py-2 bg-accent text-white rounded-md hover:bg-accent-dark"
            >
              Sign in to claim
            </Link>
          ) : isOwner ? (
            <p className="text-ink-500 text-sm">This is your listing.</p>
          ) : book.status !== 'available' ? (
            <p className="text-ink-500 text-sm">
              This book is no longer available.
            </p>
          ) : (
            <ClaimButton bookId={book.id} priceCents={book.price_cents} />
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-24 text-ink-500">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
