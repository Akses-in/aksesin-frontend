"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/place";
import {
  parseReviewRow,
  readPlaceReviews,
  type AspectRatings,
  type PlaceReview,
  type ReviewSummary,
} from "@/lib/place-reviews";
import { accountName, verifiedAccount } from "@/lib/supabase";

function refreshReviewPaths() {
  revalidatePath("/beranda");
  revalidatePath("/riwayat-aktivitas");
  revalidatePath("/akun");
  revalidatePath("/lokasi-tersimpan");
}

export async function fetchPlaceReviews(
  placeId: string,
  sort: "newest" | "highest" | "lowest" = "newest",
): Promise<{ items: PlaceReview[]; summary: ReviewSummary; currentUserId?: string }> {
  if (!isUuid(placeId)) {
    return {
      items: [],
      summary: {
        averageRating: 0,
        totalReviews: 0,
        ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        aspectAverages: {
          wheelchair: null,
          tactilePath: null,
          rampElevator: null,
          toilet: null,
          entrance: null,
          facilities: null,
        },
      },
    };
  }

  const { supabase, user } = await verifiedAccount();
  const { items, summary } = await readPlaceReviews(supabase, placeId, sort);
  return { items, summary, currentUserId: user?.id };
}

export async function submitPlaceReview(
  placeId: string,
  payload: {
    rating: number;
    aspectRatings?: AspectRatings;
    comment: string;
    photos?: string[];
  },
): Promise<{ success: boolean; error?: string; review?: PlaceReview }> {
  if (!isUuid(placeId)) {
    return { success: false, error: "Lokasi tidak valid. Silakan pilih lokasi lagi." };
  }

  const rating = Number(payload.rating);
  if (!rating || rating < 1 || rating > 5) {
    return { success: false, error: "Rating wajib dipilih (1 - 5 bintang)." };
  }

  const comment = payload.comment?.trim() ?? "";
  if (!comment) {
    return { success: false, error: "Kolom komentar/ulasan tidak boleh kosong." };
  }
  if (comment.length > 2000) {
    return { success: false, error: "Komentar maksimal 2000 karakter." };
  }

  const { supabase, user } = await verifiedAccount(true);
  const name = accountName(user) || "Pengguna Aksesin";
  const aspects = payload.aspectRatings || {};
  const photos = Array.isArray(payload.photos) ? payload.photos.slice(0, 8) : [];

  const { data, error } = await supabase
    .from("place_reviews")
    .upsert(
      {
        user_id: user.id,
        place_id: placeId,
        user_name: name,
        rating,
        rating_wheelchair: aspects.wheelchair ?? null,
        rating_tactile_path: aspects.tactilePath ?? null,
        rating_ramp_elevator: aspects.rampElevator ?? null,
        rating_toilet: aspects.toilet ?? null,
        rating_entrance: aspects.entrance ?? null,
        rating_facilities: aspects.facilities ?? null,
        comment,
        photos,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,place_id" },
    )
    .select("*")
    .single();

  if (error) {
    return { success: false, error: "Gagal menyimpan review. Coba lagi." };
  }

  refreshReviewPaths();
  return { success: true, review: parseReviewRow(data) };
}

export async function deletePlaceReview(
  reviewId: string,
  placeId: string,
): Promise<{ success: boolean; error?: string }> {
  if (!isUuid(reviewId)) {
    return { success: false, error: "ID review tidak valid." };
  }

  const { supabase, user } = await verifiedAccount(true);
  const { error } = await supabase
    .from("place_reviews")
    .delete()
    .eq("id", reviewId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: "Gagal menghapus review. Coba lagi." };
  }

  refreshReviewPaths();
  return { success: true };
}
