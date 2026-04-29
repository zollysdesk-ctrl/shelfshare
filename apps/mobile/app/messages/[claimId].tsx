import { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/lib/auth';
import { formatPrice, type ClaimStatus } from '@shelfshare/shared';

interface ClaimDetails {
  id: string;
  status: ClaimStatus;
  taker_id: string;
  giver_id: string;
  book: { title: string; price_cents: number } | null;
}

interface MessageRow {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export default function ChatScreen() {
  const { claimId } = useLocalSearchParams<{ claimId: string }>();
  const { user } = useAuth();
  const [claim, setClaim] = useState<ClaimDetails | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const listRef = useRef<FlatList<MessageRow>>(null);

  const loadAll = useCallback(async () => {
    if (!claimId) return;
    const [{ data: c }, { data: m }] = await Promise.all([
      supabase
        .from('claims')
        .select(`
          id, status, taker_id, giver_id,
          book:books!claims_book_id_fkey ( title, price_cents )
        `)
        .eq('id', claimId)
        .single(),
      supabase
        .from('messages')
        .select('id, sender_id, body, created_at')
        .eq('claim_id', claimId)
        .order('created_at', { ascending: true }),
    ]);
    if (c) {
      const book = Array.isArray(c.book) ? c.book[0] : c.book;
      setClaim({ ...(c as any), book });
    }
    setMessages((m ?? []) as MessageRow[]);
    setLoading(false);
  }, [claimId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Realtime
  useEffect(() => {
    if (!claimId) return;
    const channel = supabase
      .channel(`claim:${claimId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `claim_id=eq.${claimId}`,
        },
        (payload) => {
          setMessages((prev) =>
            prev.find((m) => m.id === (payload.new as any).id)
              ? prev
              : [...prev, payload.new as any]
          );
        }
      )
      .subscribe();
    supabase.rpc('mark_messages_read', { p_claim_id: claimId });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [claimId]);

  useEffect(() => {
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  }, [messages.length]);

  async function send() {
    const body = draft.trim();
    if (!body || !user || sending) return;
    setSending(true);
    const { data, error } = await supabase
      .from('messages')
      .insert({ claim_id: claimId, sender_id: user.id, body })
      .select('id, sender_id, body, created_at')
      .single();
    setSending(false);
    if (error) {
      Alert.alert('Error', error.message);
      return;
    }
    if (data) {
      setMessages((prev) =>
        prev.find((m) => m.id === data.id) ? prev : [...prev, data as MessageRow]
      );
      setDraft('');
    }
  }

  async function updateStatus(status: ClaimStatus) {
    if (!claim) return;
    setBusyAction(true);
    const { error } = await supabase
      .from('claims')
      .update({
        status,
        ...(status === 'completed' ? { completed_at: new Date().toISOString() } : {}),
      })
      .eq('id', claim.id);
    setBusyAction(false);
    if (error) {
      Alert.alert('Error', error.message);
      return;
    }
    setClaim({ ...claim, status });
  }

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;
  if (!claim || !user) return <Text style={{ padding: 24 }}>Not found.</Text>;

  const isGiver = claim.giver_id === user.id;
  const buttons: { label: string; status: ClaimStatus; primary?: boolean }[] = [];
  if (claim.status === 'pending') {
    if (isGiver) {
      buttons.push({ label: 'Accept', status: 'accepted', primary: true });
      buttons.push({ label: 'Decline', status: 'declined' });
    } else {
      buttons.push({ label: 'Cancel', status: 'cancelled' });
    }
  } else if (claim.status === 'accepted') {
    buttons.push({ label: 'Mark complete', status: 'completed', primary: true });
    buttons.push({ label: 'Cancel', status: 'cancelled' });
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={80}
    >
      {claim.book && (
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {claim.book.title}
            </Text>
            <Text style={styles.headerMeta}>
              {claim.status}
              {claim.book.price_cents > 0 && ` · ${formatPrice(claim.book.price_cents)}`}
            </Text>
          </View>
          {buttons.length > 0 && (
            <View style={{ gap: 6 }}>
              {buttons.map((b) => (
                <Pressable
                  key={b.status}
                  onPress={() => updateStatus(b.status)}
                  disabled={busyAction}
                  style={[styles.actionBtn, b.primary && styles.actionBtnPrimary]}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      b.primary && styles.actionBtnTextPrimary,
                    ]}
                  >
                    {b.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 12, gap: 6 }}
        renderItem={({ item }) => {
          const mine = item.sender_id === user.id;
          return (
            <View
              style={[
                styles.bubble,
                mine ? styles.bubbleMine : styles.bubbleOther,
              ]}
            >
              <Text style={mine ? styles.bubbleTextMine : styles.bubbleText}>
                {item.body}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={{ textAlign: 'center', color: '#7d6b4a', marginTop: 40 }}>
            Say hi to coordinate the handoff.
          </Text>
        }
      />
      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Type a message…"
          style={styles.input}
          multiline
        />
        <Pressable
          onPress={send}
          disabled={sending || !draft.trim()}
          style={[styles.sendBtn, (sending || !draft.trim()) && { opacity: 0.5 }]}
        >
          <Text style={{ color: 'white', fontWeight: '600' }}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
    borderBottomColor: '#e5dac3',
    borderBottomWidth: 1,
    backgroundColor: 'white',
  },
  headerTitle: { fontWeight: '600', color: '#1a1408' },
  headerMeta: { fontSize: 11, color: '#7d6b4a', marginTop: 2 },
  actionBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderColor: '#cdbb95',
    borderWidth: 1,
  },
  actionBtnPrimary: { backgroundColor: '#b35a2f', borderColor: '#b35a2f' },
  actionBtnText: { fontSize: 12, color: '#3f3320' },
  actionBtnTextPrimary: { color: 'white' },
  bubble: {
    maxWidth: '78%',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  bubbleMine: {
    backgroundColor: '#b35a2f',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 2,
  },
  bubbleOther: {
    backgroundColor: '#f3eee2',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 2,
  },
  bubbleText: { color: '#1a1408' },
  bubbleTextMine: { color: 'white' },
  composer: {
    flexDirection: 'row',
    padding: 8,
    gap: 8,
    borderTopColor: '#e5dac3',
    borderTopWidth: 1,
    backgroundColor: 'white',
  },
  input: {
    flex: 1,
    backgroundColor: 'white',
    borderColor: '#e5dac3',
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    maxHeight: 100,
  },
  sendBtn: {
    backgroundColor: '#b35a2f',
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 6,
  },
});
