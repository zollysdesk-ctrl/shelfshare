import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient as createServerClient } from '@supabase/supabase-js';

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' })
  : null;

// Webhooks need to bypass RLS, so we use the service-role client
function adminClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

export async function POST(req: Request) {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    return new NextResponse('Stripe not configured', { status: 500 });
  }
  const sig = req.headers.get('stripe-signature');
  if (!sig) return new NextResponse('Missing signature', { status: 400 });

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      raw,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err: any) {
    return new NextResponse(`Webhook error: ${err.message}`, { status: 400 });
  }

  const admin = adminClient();
  const intent = event.data.object as Stripe.PaymentIntent;
  const claimId = intent.metadata?.claim_id;
  if (!claimId) return NextResponse.json({ ok: true });

  if (event.type === 'payment_intent.succeeded') {
    await admin.from('claims').update({ payment_status: 'succeeded' }).eq('id', claimId);
  } else if (event.type === 'payment_intent.payment_failed') {
    await admin.from('claims').update({ payment_status: 'failed' }).eq('id', claimId);
  } else if (event.type === 'charge.refunded') {
    await admin.from('claims').update({ payment_status: 'refunded' }).eq('id', claimId);
  }

  return NextResponse.json({ ok: true });
}
