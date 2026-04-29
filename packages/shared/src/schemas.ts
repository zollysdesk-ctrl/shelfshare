// =====================================================
// Validation schemas (Zod) — shared by web + mobile + server actions.
// One source of truth for "what's a valid book listing", etc.
// =====================================================

import { z } from 'zod';

export const conditionSchema = z.enum(['new', 'like_new', 'good', 'fair', 'poor']);
export const handoffSchema = z.enum(['porch_pickup', 'scheduled_meetup', 'either']);

// ----- Sign up / sign in -----
export const signUpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  display_name: z.string().min(1).max(50).optional(),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type SignInInput = z.infer<typeof signInSchema>;

// ----- Profile -----
export const profileUpdateSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, 'Letters, numbers, underscores only'),
  display_name: z.string().max(50).nullable().optional(),
  bio: z.string().max(500).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  ratings_enabled: z.boolean().optional(),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

// ----- Book listing -----
export const bookCreateSchema = z.object({
  title: z.string().min(1).max(300),
  author: z.string().max(200).optional(),
  isbn: z
    .string()
    .regex(/^[0-9X-]+$/, 'ISBN should contain only digits, X, and dashes')
    .optional()
    .or(z.literal('')),
  description: z.string().max(2000).optional(),
  condition: conditionSchema.optional(),
  cover_image_url: z.string().url().optional().or(z.literal('')),
  price_cents: z.number().int().min(0).max(5000),
  handoff_method: handoffSchema.default('either'),
  pickup_lat: z.number().min(-90).max(90),
  pickup_lng: z.number().min(-180).max(180),
  pickup_city: z.string().max(100).optional(),
});
export type BookCreateInput = z.infer<typeof bookCreateSchema>;

// ----- Search -----
export const nearbySearchSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radius_meters: z.number().int().min(100).max(50000).default(5000),
  search_query: z.string().max(200).optional(),
  free_only: z.boolean().default(false),
  result_limit: z.number().int().min(1).max(100).default(50),
});
export type NearbySearchInput = z.infer<typeof nearbySearchSchema>;

// ----- Claim -----
export const claimCreateSchema = z.object({
  book_id: z.string().uuid(),
  message: z.string().max(500).optional(),
});
export type ClaimCreateInput = z.infer<typeof claimCreateSchema>;

// ----- Message -----
export const messageCreateSchema = z.object({
  claim_id: z.string().uuid(),
  body: z.string().min(1).max(2000),
});
export type MessageCreateInput = z.infer<typeof messageCreateSchema>;

// ----- Rating -----
export const ratingCreateSchema = z.object({
  claim_id: z.string().uuid(),
  ratee_id: z.string().uuid(),
  stars: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});
export type RatingCreateInput = z.infer<typeof ratingCreateSchema>;
