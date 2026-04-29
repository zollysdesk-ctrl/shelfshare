// =====================================================
// Core domain types — mirror packages/database/migrations/0001_init.sql
// In a real project you'd auto-generate these via `supabase gen types`.
// These hand-written types are a stable starting point.
// =====================================================

export type ListingStatus = 'available' | 'claimed' | 'gone' | 'withdrawn';

export type HandoffMethod = 'porch_pickup' | 'scheduled_meetup' | 'either';

export type ClaimStatus =
  | 'pending'
  | 'accepted'
  | 'completed'
  | 'cancelled'
  | 'declined';

export type BookCondition = 'new' | 'like_new' | 'good' | 'fair' | 'poor';

export type PaymentStatus = 'none' | 'pending' | 'succeeded' | 'refunded' | 'failed';

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  city: string | null;
  ratings_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Book {
  id: string;
  giver_id: string;
  title: string;
  author: string | null;
  isbn: string | null;
  description: string | null;
  condition: BookCondition | null;
  cover_image_url: string | null;
  price_cents: number;
  handoff_method: HandoffMethod;
  pickup_city: string | null;
  status: ListingStatus;
  created_at: string;
  updated_at: string;
  gone_at: string | null;
}

// Result row from books_nearby() RPC
export interface NearbyBook {
  id: string;
  title: string;
  author: string | null;
  cover_image_url: string | null;
  condition: BookCondition | null;
  price_cents: number;
  handoff_method: HandoffMethod;
  pickup_city: string | null;
  distance_m: number;
  giver_id: string;
  giver_username: string;
  giver_display_name: string | null;
  giver_avg_rating: number | null;
  created_at: string;
}

export interface Claim {
  id: string;
  book_id: string;
  taker_id: string;
  giver_id: string;
  status: ClaimStatus;
  message: string | null;
  stripe_payment_intent_id: string | null;
  payment_status: PaymentStatus;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface Message {
  id: string;
  claim_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export interface Rating {
  id: string;
  claim_id: string;
  rater_id: string;
  ratee_id: string;
  stars: 1 | 2 | 3 | 4 | 5;
  comment: string | null;
  created_at: string;
}

// Helper: convert price_cents to a display string
export function formatPrice(cents: number): string {
  if (cents === 0) return 'Free';
  return `$${(cents / 100).toFixed(2)}`;
}

// Helper: convert meters to a friendly distance string
export function formatDistance(m: number, units: 'mi' | 'km' = 'mi'): string {
  if (units === 'mi') {
    const miles = m / 1609.34;
    if (miles < 0.1) return 'Nearby';
    if (miles < 1) return `${(miles * 10 / 10).toFixed(1)} mi`;
    return `${miles.toFixed(1)} mi`;
  }
  const km = m / 1000;
  if (km < 0.1) return 'Nearby';
  return `${km.toFixed(1)} km`;
}

// Display labels
export const conditionLabels: Record<BookCondition, string> = {
  new: 'New',
  like_new: 'Like New',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
};

export const handoffLabels: Record<HandoffMethod, string> = {
  porch_pickup: 'Porch pickup',
  scheduled_meetup: 'Scheduled meetup',
  either: 'Either works',
};
