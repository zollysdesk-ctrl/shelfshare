import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Image,
  StyleSheet,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/lib/auth';
import { bookCreateSchema, conditionLabels, handoffLabels } from '@shelfshare/shared';

export default function NewBookScreen() {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [condition, setCondition] = useState<'new' | 'like_new' | 'good' | 'fair' | 'poor'>('good');
  const [priceDollars, setPriceDollars] = useState('0');
  const [handoff, setHandoff] = useState<'porch_pickup' | 'scheduled_meetup' | 'either'>('either');
  const [city, setCity] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pickImage() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Need photo library access to attach a cover.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) setPhotoUri(result.assets[0].uri);
  }

  async function submit() {
    if (!user) {
      Alert.alert('Please sign in first');
      return;
    }
    setBusy(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('Location permission required');
      const loc = await Location.getCurrentPositionAsync({});
      const lat = Math.round(loc.coords.latitude * 200) / 200;
      const lng = Math.round(loc.coords.longitude * 200) / 200;

      let cover_image_url: string | undefined;
      if (photoUri) {
        const ext = photoUri.split('.').pop()?.toLowerCase() ?? 'jpg';
        const path = `${user.id}/${Date.now()}.${ext}`;
        const file = await fetch(photoUri).then((r) => r.blob());
        const { error: upErr } = await supabase.storage
          .from('book-covers')
          .upload(path, file, {
            contentType: file.type || `image/${ext}`,
            upsert: false,
          });
        if (upErr) throw upErr;
        const { data } = supabase.storage.from('book-covers').getPublicUrl(path);
        cover_image_url = data.publicUrl;
      }

      const parsed = bookCreateSchema.safeParse({
        title,
        author: author || undefined,
        description: description || undefined,
        condition,
        cover_image_url: cover_image_url || undefined,
        price_cents: Math.round(parseFloat(priceDollars || '0') * 100),
        handoff_method: handoff,
        pickup_lat: lat,
        pickup_lng: lng,
        pickup_city: city || undefined,
      });
      if (!parsed.success) throw new Error(parsed.error.errors[0].message);
      const i = parsed.data;

      const { data: inserted, error } = await supabase
        .from('books')
        .insert({
          giver_id: user.id,
          title: i.title,
          author: i.author ?? null,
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
      if (error) throw error;
      router.replace(`/books/${inserted.id}`);
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Could not post listing');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Pressable onPress={pickImage} style={styles.coverPicker}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={{ width: '100%', height: '100%' }} />
        ) : (
          <Text style={{ color: '#7d6b4a' }}>Tap to add a cover photo</Text>
        )}
      </Pressable>

      <Text style={styles.label}>Title</Text>
      <TextInput value={title} onChangeText={setTitle} style={styles.input} />
      <Text style={styles.label}>Author</Text>
      <TextInput value={author} onChangeText={setAuthor} style={styles.input} />
      <Text style={styles.label}>Description</Text>
      <TextInput
        value={description}
        onChangeText={setDescription}
        multiline
        style={[styles.input, { minHeight: 80 }]}
      />

      <Text style={styles.label}>Condition</Text>
      <View style={styles.choiceRow}>
        {(Object.keys(conditionLabels) as (keyof typeof conditionLabels)[]).map((k) => (
          <Pressable
            key={k}
            onPress={() => setCondition(k)}
            style={[styles.chip, condition === k && styles.chipOn]}
          >
            <Text style={[styles.chipText, condition === k && styles.chipTextOn]}>
              {conditionLabels[k]}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Price (USD, 0 = free, max $50)</Text>
      <TextInput
        value={priceDollars}
        onChangeText={setPriceDollars}
        keyboardType="decimal-pad"
        style={styles.input}
      />

      <Text style={styles.label}>Handoff</Text>
      <View style={styles.choiceRow}>
        {(Object.keys(handoffLabels) as (keyof typeof handoffLabels)[]).map((k) => (
          <Pressable
            key={k}
            onPress={() => setHandoff(k)}
            style={[styles.chip, handoff === k && styles.chipOn]}
          >
            <Text style={[styles.chipText, handoff === k && styles.chipTextOn]}>
              {handoffLabels[k]}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Pickup neighborhood / city</Text>
      <TextInput
        value={city}
        onChangeText={setCity}
        placeholder="e.g. Williamsburg, Brooklyn"
        style={styles.input}
      />
      <Text style={{ color: '#7d6b4a', fontSize: 11 }}>
        Coarse pickup point (~500m) is shown on the map. Exact address is shared in chat.
      </Text>

      <Pressable onPress={submit} disabled={busy} style={styles.primary}>
        <Text style={styles.primaryText}>{busy ? 'Posting…' : 'Post listing'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  coverPicker: {
    aspectRatio: 3 / 4,
    backgroundColor: '#f3eee2',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderColor: '#e5dac3',
    borderWidth: 1,
  },
  label: { fontSize: 12, color: '#7d6b4a' },
  input: {
    backgroundColor: 'white',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
  },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 16,
    backgroundColor: 'white',
  },
  chipOn: { backgroundColor: '#b35a2f', borderColor: '#b35a2f' },
  chipText: { color: '#3f3320', fontSize: 12 },
  chipTextOn: { color: 'white' },
  primary: {
    backgroundColor: '#b35a2f',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryText: { color: 'white', fontWeight: '600' },
});
