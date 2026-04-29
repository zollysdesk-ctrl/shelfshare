import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  Image,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/lib/auth';
import { formatPrice } from '@shelfshare/shared';

interface ClaimRow {
  id: string;
  status: string;
  taker_id: string;
  giver_id: string;
  book: { id: string; title: string; cover_image_url: string | null; price_cents: number } | null;
  taker: { username: string; display_name: string | null } | null;
  giver: { username: string; display_name: string | null } | null;
}

export default function MessagesScreen() {
  const { user, loading: authLoading } = useAuth();
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('claims')
      .select(`
        id, status, taker_id, giver_id,
        book:books!claims_book_id_fkey ( id, title, cover_image_url, price_cents ),
        taker:profiles!claims_taker_id_fkey ( username, display_name ),
        giver:profiles!claims_giver_id_fkey ( username, display_name )
      `)
      .or(`taker_id.eq.${user.id},giver_id.eq.${user.id}`)
      .order('updated_at', { ascending: false });
    setClaims((data ?? []).map(normalize));
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  if (authLoading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  if (!user) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>Sign in to view your messages.</Text>
        <Pressable
          onPress={() => router.push('/auth/sign-in')}
          style={styles.cta}
        >
          <Text style={styles.ctaText}>Sign in</Text>
        </Pressable>
      </View>
    );
  }
  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <FlatList
      data={claims}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 12, gap: 8 }}
      renderItem={({ item }) => {
        const isTaker = item.taker_id === user.id;
        const other = isTaker ? item.giver : item.taker;
        return (
          <Pressable
            onPress={() => router.push(`/messages/${item.id}`)}
            style={styles.row}
          >
            <View style={styles.cover}>
              {item.book?.cover_image_url && (
                <Image
                  source={{ uri: item.book.cover_image_url }}
                  style={{ width: '100%', height: '100%' }}
                />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {item.book?.title}
              </Text>
              <Text style={styles.subtitle}>
                with {other?.display_name ?? other?.username ?? 'someone'}
              </Text>
              <Text style={styles.meta}>
                {isTaker ? 'You requested' : 'Request from them'} · {item.status}
                {item.book && item.book.price_cents > 0 && ` · ${formatPrice(item.book.price_cents)}`}
              </Text>
            </View>
          </Pressable>
        );
      }}
      ListEmptyComponent={
        <Text style={{ color: '#7d6b4a', textAlign: 'center', marginTop: 40 }}>
          No conversations yet.
        </Text>
      }
    />
  );
}

function normalize(c: any): ClaimRow {
  const pickFirst = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
  return {
    id: c.id,
    status: c.status,
    taker_id: c.taker_id,
    giver_id: c.giver_id,
    book: pickFirst(c.book),
    taker: pickFirst(c.taker),
    giver: pickFirst(c.giver),
  };
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { color: '#7d6b4a', marginBottom: 12, textAlign: 'center' },
  cta: {
    backgroundColor: '#b35a2f',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  ctaText: { color: 'white', fontWeight: '600' },
  row: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: 'white',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
  },
  cover: {
    width: 48,
    height: 64,
    backgroundColor: '#f3eee2',
    borderRadius: 4,
    overflow: 'hidden',
  },
  title: { fontSize: 14, fontWeight: '600', color: '#1a1408' },
  subtitle: { fontSize: 12, color: '#7d6b4a', marginTop: 2 },
  meta: { fontSize: 11, color: '#a6936a', marginTop: 4 },
});
