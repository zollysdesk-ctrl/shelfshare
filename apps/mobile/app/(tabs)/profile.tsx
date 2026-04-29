import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/lib/auth';
import { profileUpdateSchema, type Profile } from '@shelfshare/shared';

export default function ProfileScreen() {
  const { user, loading: authLoading, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    if (data) setProfile(data as Profile);
  }, [user]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  if (authLoading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.dim}>You're not signed in.</Text>
        <Pressable onPress={() => router.push('/auth/sign-in')} style={styles.primary}>
          <Text style={styles.primaryText}>Sign in</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/auth/sign-up')} style={styles.link}>
          <Text style={styles.linkText}>Create an account</Text>
        </Pressable>
      </View>
    );
  }

  if (!profile) return <ActivityIndicator style={{ marginTop: 40 }} />;

  async function save() {
    if (!profile) return;
    setError(null);
    setSaved(false);
    const parsed = profileUpdateSchema.safeParse({
      username: profile.username,
      display_name: profile.display_name,
      bio: profile.bio,
      city: profile.city,
      ratings_enabled: profile.ratings_enabled,
    });
    if (!parsed.success) {
      setError(parsed.error.errors[0].message);
      return;
    }
    setBusy(true);
    const { error: upErr } = await supabase
      .from('profiles')
      .update(parsed.data)
      .eq('id', profile.id);
    setBusy(false);
    if (upErr) setError(upErr.message);
    else setSaved(true);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Text style={styles.label}>Username</Text>
      <TextInput
        value={profile.username}
        onChangeText={(v) => setProfile({ ...profile, username: v })}
        style={styles.input}
        autoCapitalize="none"
      />
      <Text style={styles.label}>Display name</Text>
      <TextInput
        value={profile.display_name ?? ''}
        onChangeText={(v) => setProfile({ ...profile, display_name: v })}
        style={styles.input}
      />
      <Text style={styles.label}>Bio</Text>
      <TextInput
        value={profile.bio ?? ''}
        onChangeText={(v) => setProfile({ ...profile, bio: v })}
        style={[styles.input, { minHeight: 70 }]}
        multiline
      />
      <Text style={styles.label}>City / neighborhood</Text>
      <TextInput
        value={profile.city ?? ''}
        onChangeText={(v) => setProfile({ ...profile, city: v })}
        style={styles.input}
      />
      <View style={styles.switchRow}>
        <Text style={{ flex: 1, color: '#3f3320' }}>
          Allow others to rate me after a handoff
        </Text>
        <Switch
          value={profile.ratings_enabled}
          onValueChange={(v) => setProfile({ ...profile, ratings_enabled: v })}
        />
      </View>
      {error && <Text style={{ color: '#b91c1c' }}>{error}</Text>}
      {saved && <Text style={{ color: '#15803d' }}>Saved.</Text>}
      <Pressable onPress={save} disabled={busy} style={styles.primary}>
        <Text style={styles.primaryText}>{busy ? 'Saving…' : 'Save changes'}</Text>
      </Pressable>
      <Pressable
        onPress={async () => {
          await signOut();
          router.replace('/');
        }}
        style={styles.danger}
      >
        <Text style={styles.dangerText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  dim: { color: '#7d6b4a' },
  label: { fontSize: 12, color: '#7d6b4a', marginBottom: -8 },
  input: {
    backgroundColor: 'white',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    color: '#1a1408',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  primary: {
    backgroundColor: '#b35a2f',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  primaryText: { color: 'white', fontWeight: '600' },
  link: { paddingVertical: 8 },
  linkText: { color: '#b35a2f' },
  danger: {
    borderColor: '#cdbb95',
    borderWidth: 1,
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  dangerText: { color: '#7d6b4a' },
});
