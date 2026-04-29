'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { bookCreateSchema, conditionLabels, handoffLabels } from '@shelfshare/shared';

export default function NewBookPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [isbn, setIsbn] = useState('');
  const [description, setDescription] = useState('');
  const [condition, setCondition] = useState<string>('good');
  const [priceDollars, setPriceDollars] = useState('0');
  const [handoff, setHandoff] = useState<'porch_pickup' | 'scheduled_meetup' | 'either'>('either');
  const [city, setCity] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function geolocate(): Promise<{ lat: number; lng: number }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation not available'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => reject(err),
        { timeout: 8000 }
      );
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be signed in');

      // Resolve pickup location (coarse — we round so neighborhood, not address)
      const { lat, lng } = await geolocate();
      const coarseLat = Math.round(lat * 200) / 200; // ~500m grid
      const coarseLng = Math.round(lng * 200) / 200;

      // Upload cover photo if provided
      let cover_image_url: string | undefined;
      if (photo) {
        const ext = photo.name.split('.').pop() || 'jpg';
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('book-covers')
          .upload(path, photo, { contentType: photo.type, upsert: false });
        if (upErr) throw upErr;
        const { data: pub } = supabase.storage
          .from('book-covers')
          .getPublicUrl(path);
        cover_image_url = pub.publicUrl;
      }

      const parsed = bookCreateSchema.safeParse({
        title,
        author: author || undefined,
        isbn: isbn || undefined,
        description: description || undefined,
        condition,
        cover_image_url: cover_image_url || undefined,
        price_cents: Math.round(parseFloat(priceDollars || '0') * 100),
        handoff_method: handoff,
        pickup_lat: coarseLat,
        pickup_lng: coarseLng,
        pickup_city: city || undefined,
      });
      if (!parsed.success) throw new Error(parsed.error.errors[0].message);
      const i = parsed.data;

      // PostGIS expects WKT — supabase-js will accept the geography literal via raw insert
      const { error: insertErr, data: inserted } = await supabase
        .from('books')
        .insert({
          giver_id: user.id,
          title: i.title,
          author: i.author ?? null,
          isbn: i.isbn ?? null,
          description: i.description ?? null,
          condition: i.condition ?? null,
          cover_image_url: i.cover_image_url ?? null,
          price_cents: i.price_cents,
          handoff_method: i.handoff_method,
          pickup_location: `POINT(${i.pickup_lng} ${i.pickup_lat})`,
          pickup_city: i.pickup_city ?? null,
        })
        .select('id')
        .single();
      if (insertErr) throw insertErr;
      router.push(`/books/${inserted.id}`);
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
      setLoading(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <h1 className="font-display text-3xl mb-6">List a book</h1>
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Title">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="input"
          />
        </Field>
        <Field label="Author">
          <input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="input"
          />
        </Field>
        <Field label="ISBN (optional, helps us pull a cover later)">
          <input
            value={isbn}
            onChange={(e) => setIsbn(e.target.value)}
            placeholder="9780374159603"
            className="input"
          />
        </Field>
        <Field label="Description (optional)">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="input"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Condition">
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="input"
            >
              {Object.entries(conditionLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Price (USD, 0 = free, max $50)">
            <input
              type="number"
              min={0}
              max={50}
              step="0.50"
              value={priceDollars}
              onChange={(e) => setPriceDollars(e.target.value)}
              className="input"
            />
          </Field>
        </div>
        <Field label="Handoff method">
          <select
            value={handoff}
            onChange={(e) => setHandoff(e.target.value as any)}
            className="input"
          >
            {Object.entries(handoffLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pickup neighborhood / city">
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g. Williamsburg, Brooklyn"
            className="input"
          />
          <p className="text-xs text-ink-500 mt-1">
            We use a coarse pickup point (~500m) for the map. The exact address is
            shared in chat after a claim.
          </p>
        </Field>
        <Field label="Cover photo (optional but encouraged)">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            className="block"
          />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2 bg-accent text-white rounded-md hover:bg-accent-dark disabled:opacity-50"
        >
          {loading ? 'Posting…' : 'Post listing'}
        </button>
      </form>
      <style jsx>{`
        .input {
          width: 100%;
          padding: 0.5rem 0.75rem;
          border: 1px solid #e5dac3;
          border-radius: 0.375rem;
          background: white;
        }
      `}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm text-ink-700">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
