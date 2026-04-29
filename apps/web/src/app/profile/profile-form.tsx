'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { profileUpdateSchema, type Profile } from '@shelfshare/shared';

export function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [username, setUsername] = useState(profile.username);
  const [displayName, setDisplayName] = useState(profile.display_name ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [city, setCity] = useState(profile.city ?? '');
  const [ratingsEnabled, setRatingsEnabled] = useState(profile.ratings_enabled);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save() {
    setError(null);
    setSaved(false);
    const parsed = profileUpdateSchema.safeParse({
      username,
      display_name: displayName || null,
      bio: bio || null,
      city: city || null,
      ratings_enabled: ratingsEnabled,
    });
    if (!parsed.success) {
      setError(parsed.error.errors[0].message);
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { error: upErr } = await supabase
      .from('profiles')
      .update(parsed.data)
      .eq('id', profile.id);
    setBusy(false);
    if (upErr) {
      setError(upErr.message);
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="border border-ink-200 rounded-lg bg-white p-4 space-y-3">
      <Field label="Username">
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="input"
        />
      </Field>
      <Field label="Display name">
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="input"
        />
      </Field>
      <Field label="Bio">
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={2}
          className="input"
        />
      </Field>
      <Field label="City / neighborhood">
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="input"
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={ratingsEnabled}
          onChange={(e) => setRatingsEnabled(e.target.checked)}
        />
        Allow others to rate me after a handoff
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-700">Saved.</p>}
      <button
        onClick={save}
        disabled={busy}
        className="px-4 py-2 bg-accent text-white rounded-md hover:bg-accent-dark disabled:opacity-50"
      >
        {busy ? 'Saving…' : 'Save changes'}
      </button>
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
