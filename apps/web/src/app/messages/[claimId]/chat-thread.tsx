'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Message } from '@shelfshare/shared';

export function ChatThread({
  claimId,
  currentUserId,
  initialMessages,
}: {
  claimId: string;
  currentUserId: string;
  initialMessages: Pick<Message, 'id' | 'sender_id' | 'body' | 'created_at'>[];
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Subscribe to realtime inserts
  useEffect(() => {
    const supabase = createClient();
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

    // Mark messages as read on mount
    supabase.rpc('mark_messages_read', { p_claim_id: claimId });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [claimId]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('messages')
      .insert({ claim_id: claimId, sender_id: currentUserId, body })
      .select('id, sender_id, body, created_at')
      .single();
    setSending(false);
    if (!error && data) {
      // Optimistic add (realtime sub will dedupe)
      setMessages((prev) =>
        prev.find((m) => m.id === data.id) ? prev : [...prev, data]
      );
      setDraft('');
    }
  }

  return (
    <div className="border border-ink-200 rounded-lg bg-white flex flex-col h-[60vh]">
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.length === 0 && (
          <p className="text-center text-sm text-ink-500 py-8">
            Say hi to coordinate the handoff.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === currentUserId;
          return (
            <div
              key={m.id}
              className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[75%] px-3 py-2 rounded-lg text-sm ${
                  mine
                    ? 'bg-accent text-white rounded-br-sm'
                    : 'bg-ink-100 text-ink-900 rounded-bl-sm'
                }`}
              >
                <p className="whitespace-pre-wrap">{m.body}</p>
                <p className={`text-[10px] mt-1 ${mine ? 'text-white/70' : 'text-ink-500'}`}>
                  {new Date(m.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <div className="border-t border-ink-200 p-2 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Type a message…"
          className="flex-1 px-3 py-2 border border-ink-200 rounded-md"
        />
        <button
          onClick={send}
          disabled={sending || !draft.trim()}
          className="px-4 py-2 bg-accent text-white rounded-md hover:bg-accent-dark disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}
