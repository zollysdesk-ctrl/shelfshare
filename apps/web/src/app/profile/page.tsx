import { createClient } from '@/lib/supabase/server';
import { ProfileForm } from './profile-form';
import Link from 'next/link';
import { formatPrice } from '@shelfshare/shared';

export default async function ProfilePage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  const { data: myBooks } = await supabase
    .from('books')
    .select('id, title, status, price_cents, cover_image_url')
    .eq('giver_id', user.id)
    .order('created_at', { ascending: false });

  const { data: stats } = await supabase
    .rpc('profile_stats', { p_user_id: user.id })
    .single();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="font-display text-3xl mb-6">Your profile</h1>
      {profile && <ProfileForm profile={profile as any} />}
      <section className="mt-10">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="font-display text-2xl">Your listings</h2>
          <Link
            href="/books/new"
            className="text-sm text-accent hover:underline"
          >
            + New listing
          </Link>
        </div>
        {(!myBooks || myBooks.length === 0) ? (
          <p className="text-ink-500 text-sm">No listings yet.</p>
        ) : (
          <ul className="grid sm:grid-cols-2 gap-3">
            {myBooks.map((b) => (
              <li
                key={b.id}
                className="border border-ink-200 rounded-lg bg-white p-3 flex gap-3"
              >
                <div className="w-12 h-16 bg-ink-100 rounded overflow-hidden flex-shrink-0">
                  {b.cover_image_url && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={b.cover_image_url}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/books/${b.id}`}
                    className="font-medium block truncate hover:text-accent"
                  >
                    {b.title}
                  </Link>
                  <p className="text-xs text-ink-500 mt-0.5">
                    {b.status} · {formatPrice(b.price_cents)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {stats && (
        <section className="mt-10 grid grid-cols-3 gap-3 text-center">
          <Stat label="Books given" value={stats.books_given_count ?? 0} />
          <Stat label="Books received" value={stats.books_received_count ?? 0} />
          <Stat
            label="Avg rating"
            value={stats.avg_rating ? `${stats.avg_rating} ★` : '—'}
          />
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="border border-ink-200 rounded-lg bg-white p-4">
      <p className="font-display text-2xl">{value}</p>
      <p className="text-xs text-ink-500 mt-1">{label}</p>
    </div>
  );
}
