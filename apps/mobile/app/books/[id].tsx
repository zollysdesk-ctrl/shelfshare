import { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/lib/auth';
import {
  formatPrice,
  conditionLabels,
  handoffLabels,
} from '@shelfshare/shared';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [book, setBook] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showClaim, setShowClaim] = useState(false);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('books')
        .select(`
          id, title, author, description, condition, cover_image_url,
          price_cents, handoff_method, pickup_city, status, giver_id,
          giver:profiles!books_giver_id_fkey ( id, username, display_name )
        `)
        .eq('id', id)
        .single();
      setBook(data);
      setLoading(false);
    })();
  }, [id]);

  async function claim() {
    if (!user || !book) return;
    setSubmitting(true);
    const { data, error } = await supabase
      .from('claims')
      .insert({
        book_id: book.id,
        taker_id: user.id,
        giver_id: book.giver_id,
        message: message || null,
        payment_status: book.price_cents > 0 ? 'pending' : 'none',
      })
      .select('id')
      .single();
    setSubmitting(false);
    if (error) {
      Alert.alert('Could not claim', error.message);
      return;
    }
    router.replace(`/messages/${data.id}`);
  }

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;
  if (!book) return <Text style={{ padding: 24 }}>Not found.</Text>;

  const giver = Array.isArray(book.giver) ? book.giver[0] : book.giver;
  const isOwner = user?.id === book.giver_id;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <View style={styles.cover}>
        {book.cover_image_url ? (
          <Image
            source={{ uri: book.cover_image_url }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        ) : (
          <Text style={styles.coverFallback}>{book.title}</Text>
        )}
      </View>
      <Text style={styles.statusBadge}>{book.status}</Text>
      <Text style={styles.title}>{book.title}</Text>
      {book.author && <Text style={styles.author}>{book.author}</Text>}
      <Text style={styles.price}>{formatPrice(book.price_cents)}</Text>

      <View style={styles.metaBlock}>
        {book.condition && (
          <Row label="Condition" value={conditionLabels[book.condition as keyof typeof conditionLabels]} />
        )}
        <Row label="Handoff" value={handoffLabels[book.handoff_method as keyof typeof handoffLabels]} />
        {book.pickup_city && <Row label="Pickup" value={book.pickup_city} />}
        {giver && <Row label="Giver" value={giver.display_name ?? giver.username} />}
      </View>

      {book.description && <Text style={styles.description}>{book.description}</Text>}

      <View style={{ marginTop: 24 }}>
        {!user ? (
          <Pressable onPress={() => router.push('/auth/sign-in')} style={styles.primary}>
            <Text style={styles.primaryText}>Sign in to claim</Text>
          </Pressable>
        ) : isOwner ? (
          <Text style={styles.dim}>This is your listing.</Text>
        ) : book.status !== 'available' ? (
          <Text style={styles.dim}>No longer available.</Text>
        ) : !showClaim ? (
          <Pressable onPress={() => setShowClaim(true)} style={styles.primary}>
            <Text style={styles.primaryText}>
              {book.price_cents > 0 ? `Claim for ${formatPrice(book.price_cents)}` : 'Claim this book'}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.claimBox}>
            <Text style={styles.dim}>Send a quick note (optional):</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Hi! I'd love to grab this — I'm flexible on timing."
              multiline
              style={styles.input}
            />
            {book.price_cents > 0 && (
              <Text style={styles.dim}>
                You'll be charged only if the giver accepts.
              </Text>
            )}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Pressable onPress={claim} disabled={submitting} style={[styles.primary, { flex: 1 }]}>
                <Text style={styles.primaryText}>{submitting ? 'Sending…' : 'Send claim'}</Text>
              </Pressable>
              <Pressable
                onPress={() => setShowClaim(false)}
                style={[styles.secondary, { flex: 1 }]}
              >
                <Text style={styles.secondaryText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', marginBottom: 4 }}>
      <Text style={{ width: 80, color: '#7d6b4a' }}>{label}</Text>
      <Text style={{ color: '#1a1408', flex: 1 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    aspectRatio: 3 / 4,
    backgroundColor: '#f3eee2',
    borderRadius: 8,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coverFallback: { fontFamily: 'Georgia', color: '#a6936a', padding: 16, textAlign: 'center' },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: '#f3eee2',
    color: '#3f3320',
    fontSize: 11,
    borderRadius: 4,
    marginTop: 12,
  },
  title: { fontFamily: 'Georgia', fontSize: 26, marginTop: 6, color: '#1a1408' },
  author: { color: '#7d6b4a', marginTop: 2 },
  price: { fontFamily: 'Georgia', fontSize: 22, color: '#b35a2f', marginTop: 10 },
  metaBlock: { marginTop: 16 },
  description: { color: '#3f3320', marginTop: 16, lineHeight: 20 },
  dim: { color: '#7d6b4a' },
  primary: {
    backgroundColor: '#b35a2f',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  primaryText: { color: 'white', fontWeight: '600' },
  secondary: {
    borderColor: '#cdbb95',
    borderWidth: 1,
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  secondaryText: { color: '#3f3320' },
  claimBox: {
    backgroundColor: 'white',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  input: {
    backgroundColor: 'white',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    minHeight: 70,
    textAlignVertical: 'top',
  },
});
