import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  Pressable,
  Image,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import {
  formatPrice,
  formatDistance,
  conditionLabels,
  type NearbyBook,
} from '@shelfshare/shared';

export default function BrowseScreen() {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [books, setBooks] = useState<NearbyBook[]>([]);
  const [query, setQuery] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setCoords({ lat: 40.7484, lng: -73.9857 }); // NYC fallback
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
    })();
  }, []);

  const fetchBooks = useCallback(async () => {
    if (!coords) return;
    setLoading(true);
    const { data, error } = await supabase.rpc('books_nearby', {
      lat: coords.lat,
      lng: coords.lng,
      radius_meters: 5000,
      result_limit: 50,
      search_query: query || null,
      free_only: freeOnly,
    });
    setLoading(false);
    if (!error) setBooks((data ?? []) as NearbyBook[]);
  }, [coords, query, freeOnly]);

  useEffect(() => {
    fetchBooks();
  }, [fetchBooks]);

  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={fetchBooks}
          placeholder="Search title or author"
          placeholderTextColor="#a6936a"
          style={styles.search}
          returnKeyType="search"
        />
        <Pressable
          onPress={() => setFreeOnly((v) => !v)}
          style={[styles.toggle, freeOnly && styles.toggleOn]}
        >
          <Text style={[styles.toggleText, freeOnly && styles.toggleTextOn]}>
            Free
          </Text>
        </Pressable>
      </View>
      {loading && books.length === 0 ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={books}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ padding: 12, gap: 12 }}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={fetchBooks} />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/books/${item.id}`)}
              style={styles.card}
            >
              <View style={styles.cover}>
                {item.cover_image_url ? (
                  <Image
                    source={{ uri: item.cover_image_url }}
                    style={{ width: '100%', height: '100%' }}
                  />
                ) : (
                  <Text style={styles.coverFallback} numberOfLines={3}>
                    {item.title}
                  </Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>
                {item.author && (
                  <Text style={styles.author} numberOfLines={1}>
                    {item.author}
                  </Text>
                )}
                <View style={styles.metaRow}>
                  <Text style={styles.meta}>{formatDistance(item.distance_m)}</Text>
                  {item.condition && (
                    <Text style={styles.meta}>
                      · {conditionLabels[item.condition]}
                    </Text>
                  )}
                </View>
                <Text style={styles.price}>{formatPrice(item.price_cents)}</Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={{ textAlign: 'center', color: '#7d6b4a', marginTop: 40 }}>
              No books in this area yet.
            </Text>
          }
        />
      )}
      <Pressable
        onPress={() => router.push('/books/new')}
        style={styles.fab}
      >
        <Text style={styles.fabText}>+ List a book</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f4' },
  filters: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    borderBottomColor: '#e5dac3',
    borderBottomWidth: 1,
  },
  search: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'white',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 6,
  },
  toggle: {
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 6,
    backgroundColor: 'white',
  },
  toggleOn: { backgroundColor: '#b35a2f', borderColor: '#b35a2f' },
  toggleText: { color: '#3f3320' },
  toggleTextOn: { color: 'white' },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: 'white',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
  },
  cover: {
    width: 60,
    height: 84,
    backgroundColor: '#f3eee2',
    borderRadius: 4,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverFallback: {
    fontSize: 10,
    color: '#a6936a',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  title: { fontSize: 15, fontWeight: '600', color: '#1a1408' },
  author: { fontSize: 12, color: '#7d6b4a', marginTop: 2 },
  metaRow: { flexDirection: 'row', marginTop: 6, gap: 4 },
  meta: { fontSize: 11, color: '#7d6b4a' },
  price: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#b35a2f',
    fontFamily: 'Georgia',
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    backgroundColor: '#b35a2f',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  fabText: { color: 'white', fontWeight: '600' },
});
