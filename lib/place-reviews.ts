import type { serverSupabase } from "./supabase";

export const aspectKeys = [
  "wheelchair",
  "tactilePath",
  "rampElevator",
  "toilet",
  "entrance",
  "facilities",
] as const;

export type AspectKey = (typeof aspectKeys)[number];

export const aspectLabels: Record<AspectKey, string> = {
  wheelchair: "Akses Kursi Roda",
  tactilePath: "Jalur Khusus Disabilitas",
  rampElevator: "Akses Tangga & Lift",
  toilet: "Toilet Ramah Disabilitas",
  entrance: "Kemudahan Akses Masuk",
  facilities: "Fasilitas Pendukung Lainnya",
};

export type AspectRatings = Partial<Record<AspectKey, number | null>>;

export type PlaceReview = {
  id: string;
  placeId: string;
  userId: string;
  userName: string;
  rating: number;
  aspectRatings: AspectRatings;
  comment: string;
  photos: string[];
  createdAt: string;
  updatedAt: string;
};

export type ReviewSummary = {
  averageRating: number;
  totalReviews: number;
  ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
  aspectAverages: Record<AspectKey, number | null>;
};

export type PlaceReviewActivityItem = {
  id: string;
  type: "review";
  title: string;
  subtitle: string;
  message: string;
  badge: string;
  badgeClass: string;
  created_at: string;
  photos?: string[];
  rating?: number;
};

export function calculateSummary(reviews: PlaceReview[]): ReviewSummary {
  const totalReviews = reviews.length;
  const ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const aspectTotals: Record<AspectKey, { sum: number; count: number }> = {
    wheelchair: { sum: 0, count: 0 },
    tactilePath: { sum: 0, count: 0 },
    rampElevator: { sum: 0, count: 0 },
    toilet: { sum: 0, count: 0 },
    entrance: { sum: 0, count: 0 },
    facilities: { sum: 0, count: 0 },
  };

  let totalRatingSum = 0;

  for (const r of reviews) {
    const rounded = Math.round(r.rating) as 1 | 2 | 3 | 4 | 5;
    if (rounded >= 1 && rounded <= 5) {
      ratingDistribution[rounded]++;
    }
    totalRatingSum += r.rating;

    for (const key of aspectKeys) {
      const val = r.aspectRatings[key];
      if (typeof val === "number" && val >= 1 && val <= 5) {
        aspectTotals[key].sum += val;
        aspectTotals[key].count++;
      }
    }
  }

  const averageRating = totalReviews > 0 ? Number((totalRatingSum / totalReviews).toFixed(1)) : 0;

  const aspectAverages: Record<AspectKey, number | null> = {
    wheelchair: null,
    tactilePath: null,
    rampElevator: null,
    toilet: null,
    entrance: null,
    facilities: null,
  };

  for (const key of aspectKeys) {
    if (aspectTotals[key].count > 0) {
      aspectAverages[key] = Number((aspectTotals[key].sum / aspectTotals[key].count).toFixed(1));
    }
  }

  return {
    averageRating,
    totalReviews,
    ratingDistribution,
    aspectAverages,
  };
}

export function sortReviewList(reviews: PlaceReview[], sort: "newest" | "highest" | "lowest"): PlaceReview[] {
  const copy = [...reviews];
  if (sort === "highest") {
    return copy.sort((a, b) => b.rating - a.rating || b.createdAt.localeCompare(a.createdAt));
  }
  if (sort === "lowest") {
    return copy.sort((a, b) => a.rating - b.rating || b.createdAt.localeCompare(a.createdAt));
  }
  return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function placeReviewActivity(
  review: {
    id: string;
    place_id: string;
    rating: number;
    comment: string;
    photos?: string[];
    created_at: string;
  },
  place?: { name: string; category?: string; address?: string },
): PlaceReviewActivityItem {
  const placeName = place?.name ?? "Lokasi Fasilitas Publik";
  const metaParts = [
    `★ ${review.rating}/5`,
    place?.category,
    place?.address,
  ].filter(Boolean);

  return {
    id: review.id,
    type: "review",
    title: `Memberikan review pada ${placeName}`,
    subtitle: metaParts.join(" · "),
    message: review.comment,
    badge: `★ ${review.rating}/5`,
    badgeClass: "badge active review-badge",
    created_at: review.created_at,
    photos: Array.isArray(review.photos) ? review.photos : [],
    rating: review.rating,
  };
}

type RawPlaceReviewRow = {
  id: string;
  place_id: string;
  user_id: string;
  user_name: string;
  rating: number;
  rating_wheelchair: number | null;
  rating_tactile_path: number | null;
  rating_ramp_elevator: number | null;
  rating_toilet: number | null;
  rating_entrance: number | null;
  rating_facilities: number | null;
  comment: string;
  photos: string[];
  created_at: string;
  updated_at: string;
};

export function parseReviewRow(row: RawPlaceReviewRow): PlaceReview {
  return {
    id: row.id,
    placeId: row.place_id,
    userId: row.user_id,
    userName: row.user_name || "Pengguna Aksesin",
    rating: row.rating,
    aspectRatings: {
      wheelchair: row.rating_wheelchair,
      tactilePath: row.rating_tactile_path,
      rampElevator: row.rating_ramp_elevator,
      toilet: row.rating_toilet,
      entrance: row.rating_entrance,
      facilities: row.rating_facilities,
    },
    comment: row.comment,
    photos: Array.isArray(row.photos) ? row.photos : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function readPlaceReviews(
  supabase: Awaited<ReturnType<typeof serverSupabase>>,
  placeId: string,
  sort: "newest" | "highest" | "lowest" = "newest",
) {
  const { data, error } = await supabase
    .from("place_reviews")
    .select("*")
    .eq("place_id", placeId)
    .order("created_at", { ascending: false });

  if (error) {
    return { items: [], summary: calculateSummary([]), error };
  }

  const reviews = ((data ?? []) as RawPlaceReviewRow[]).map(parseReviewRow);
  const summary = calculateSummary(reviews);
  const sorted = sortReviewList(reviews, sort);

  return { items: sorted, summary, error: null };
}
