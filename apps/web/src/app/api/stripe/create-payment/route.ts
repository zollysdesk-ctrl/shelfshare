import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@/lib/supabase/server';

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' })
  : null;

export async function POST(req: Request) {
  if (!stripe) {
    return NextResponse.json(
      { error: 'Stripe not configured. Set STRIPE_SECRET_KEY in env.' },
      { status: 500 }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body?.claim_id) {
    return NextResponse.json({ error: 'claim_id required' }, { status: 400 });
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Pull claim and verify the caller is the giver (only givers trigger payment)
  const { data: claim, error } = await supabase
    .from('claims')
    .select('id, taker_id, giver_id, book:books!claims_book_id_fkey ( price_cents )')
    .eq('id', body.claim_id)
    .single();
  if (error || !claim) {
    return NextResponse.json({ error: 'Claim not found' }, { status: 404 });
  }
  if (claim.giver_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const book = Array.isArray(claim.book) ? claim.book[0] : claim.book;
  if (!book || book.price_cents <= 0) {
    return NextResponse.json({ error: 'Listing is free' }, { status: 400 });
  }

  // For v1, charge the taker via PaymentIntent. Stripe Connect (giver payouts)
  // would extend this with `transfer_data` / `application_fee_amount`.
  const intent = await stripe.paymentIntents.create({
    amount: book.price_cents,
    currency: 'usd',
    metadata: { claim_id: claim.id, taker_id: claim.taker_id, giver_id: claim.giver_id },
    description: `ShelfShare claim ${claim.id}`,
  });

  await supabase
    .from('claims')
    .update({ stripe_payment_intent_id: intent.id, payment_status: 'pending' })
    .eq('id', claim.id);

  return NextResponse.json({
    client_secret: intent.client_secret,
    payment_intent_id: intent.id,
  });
}
