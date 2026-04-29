'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  formatPrice,
  formatDistance,
  conditionLabels,
  handoffLabels,
  type NearbyBook,
} from '@shelfshare/shared';
import { MapPin, Search } from 'lucide-react';

export default function BrowsePage() {
  const [books, setBooks] = useState<NearbyBook[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [query, setQuery] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);
  const [radius, setRadius] = useState(5000);
  const [loading, setLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Get user location on mount; fall back to NYC
  useEffect(() => {
    if (!navigator.geolocation) {
      setCoords({ lat: 40.7484, lng: -73.9857 });
      setGeoError('Showing New York, NY — your browser blocked location.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {
        setCoords({ lat: 40.7484, lng: -73.9857 });
        setGeoError('Showing New York, NY — location permission denied.');
      },
      { timeout: 6000 }
    );
  }, []);

  const fetchBooks = useCallback(async () => {
    if (!coords) return;
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase.rpc('books_nearby', {
      lat: coords.lat,
      lng: coords.lng,
      radius_meters: radius,
      result_limit: 50,
      search_query: query || null,
      free_only: freeOnly,
    });
    setLoading(false);
    if (error) {
      console.error(error);
      setBooks([]);
      return;
    }
    setBooks((data ?? []) as NearbyBook[]);
  }, [coords, radius, query, freeOnly]);

  useEffect(() => {
    fetchBooks();
  }, [fetchBooks]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="font-display text-3xl mb-2">Books near you</h1>
      {geoError && <p className="text-sm text-ink-500 mb-4">{geoError}</p>}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Title or author"
            className="w-full pl-9 pr-3 py-2 border border-ink-200 rounded-md bg-white"
          />
        </div>
        <select
          value={radius}
          onChange={(e) => setRadius(Number(e.target.value))}
          className="px-3 py-2 border border-ink-200 rounded-md bg-white"
        >
          <option value={1000}>Within 1 km</option>
          <option value={3000}>Within 3 km</option>
          <option value={5000}>Within 5 km</option>
          <option value={10000}>Within 10 km</option>
          <option value={25000}>Within 25 km</option>
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={freeOnly}
            onChange={(e) => setFreeOnly(e.target.checked)}
          />
          Free only
        </label>
      </div>

      {loading && <p className="text-ink-500">Loading…</p>}
      {!loading && books.length === 0 && (
        <p className="text-ink-500">
          No books in this area yet. Try a wider radius — or be the first to{' '}
          <Link href="/books/new" className="text-accent hover:underline">
            list one
          </Link>
          .
        </p>
      )}

      <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {books.map((b) => (
          <Link
            key={b.id}
            href={`/books/${b.id}`}
            className="border border-ink-200 rounded-lg overflow-hidden bg-white hover:border-accent transition"
          >
            <div className="aspect-[3/4] bg-ink-100 relative">
              {b.cover_image_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={b.cover_image_url}
                  alt={b.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display text-ink-400 text-sm p-4 text-center">
                  {b.title}
                </div>
              )}
              <span className="absolute top-2 right-2 bg-white/90 backdrop-blur px-2 py-0.5 text-xs rounded">
                {formatPrice(b.price_cents)}
              </span>
            </div>
            <div className="p-3">
              <h3 className="font-medium text-sm leading-tight line-clamp-2">
                {b.title}
              </h3>
              {b.author && (
                <p className="text-xs text-ink-500 mt-0.5 line-clamp-1">
                  {b.author}
                </p>
              )}
              <div className="flex items-center gap-1 text-xs text-ink-500 mt-2">
                <MapPin className="w-3 h-3" />
                {formatDistance(b.distance_m)}
                {b.condition && (
                  <span className="ml-auto">{conditionLabels[b.condition]}</span>
                )}
              </div>
              <div className="text-xs text-ink-400 mt-1">
                {handoffLabels[b.handoff_method]}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
