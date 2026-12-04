import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateSummary,
  placeReviewActivity,
  sortReviewList,
  type PlaceReview,
} from "./place-reviews.ts";

test("calculateSummary: menghitung rata-rata dan distribusi rating dengan tepat", () => {
  const reviews: PlaceReview[] = [
    {
      id: "r1",
      placeId: "p1",
      userId: "u1",
      userName: "Budi",
      rating: 5,
      aspectRatings: {
        wheelchair: 5,
        tactilePath: 4,
        toilet: 5,
      },
      comment: "Luar biasa",
      photos: [],
      createdAt: "2026-11-20T10:00:00Z",
      updatedAt: "2026-11-20T10:00:00Z",
    },
    {
      id: "r2",
      placeId: "p1",
      userId: "u2",
      userName: "Siti",
      rating: 3,
      aspectRatings: {
        wheelchair: 3,
        toilet: 3,
      },
      comment: "Cukup baik",
      photos: [],
      createdAt: "2026-11-21T10:00:00Z",
      updatedAt: "2026-11-21T10:00:00Z",
    },
  ];

  const summary = calculateSummary(reviews);
  assert.equal(summary.totalReviews, 2);
  assert.equal(summary.averageRating, 4.0); // (5 + 3) / 2
  assert.equal(summary.ratingDistribution[5], 1);
  assert.equal(summary.ratingDistribution[3], 1);
  assert.equal(summary.ratingDistribution[1], 0);

  // Aspect averages
  assert.equal(summary.aspectAverages.wheelchair, 4.0); // (5 + 3) / 2
  assert.equal(summary.aspectAverages.tactilePath, 4.0); // 4 / 1
  assert.equal(summary.aspectAverages.toilet, 4.0); // (5 + 3) / 2
  assert.equal(summary.aspectAverages.entrance, null); // unrated
});

test("calculateSummary: mengembalikan nilai kosong yang aman jika belum ada review", () => {
  const summary = calculateSummary([]);
  assert.equal(summary.totalReviews, 0);
  assert.equal(summary.averageRating, 0);
  assert.equal(summary.aspectAverages.wheelchair, null);
});

test("sortReviewList: mengurutkan ulasan berdasarkan newest, highest, dan lowest", () => {
  const reviews: PlaceReview[] = [
    {
      id: "r1",
      placeId: "p1",
      userId: "u1",
      userName: "A",
      rating: 2,
      aspectRatings: {},
      comment: "Kurang",
      photos: [],
      createdAt: "2026-11-19T10:00:00Z",
      updatedAt: "2026-11-19T10:00:00Z",
    },
    {
      id: "r2",
      placeId: "p1",
      userId: "u2",
      userName: "B",
      rating: 5,
      aspectRatings: {},
      comment: "Bagus sekali",
      photos: [],
      createdAt: "2026-11-20T10:00:00Z",
      updatedAt: "2026-11-20T10:00:00Z",
    },
    {
      id: "r3",
      placeId: "p1",
      userId: "u3",
      userName: "C",
      rating: 4,
      aspectRatings: {},
      comment: "Cukup",
      photos: [],
      createdAt: "2026-11-21T10:00:00Z",
      updatedAt: "2026-11-21T10:00:00Z",
    },
  ];

  const newest = sortReviewList(reviews, "newest");
  assert.equal(newest[0].id, "r3"); // 21 Nov

  const highest = sortReviewList(reviews, "highest");
  assert.equal(highest[0].id, "r2"); // 5 stars

  const lowest = sortReviewList(reviews, "lowest");
  assert.equal(lowest[0].id, "r1"); // 2 stars
});

test("placeReviewActivity: memetakan review ke item riwayat aktivitas dengan benar", () => {
  const review = {
    id: "rev-123",
    place_id: "place-456",
    rating: 5,
    comment: "Ramp sangat ramah kursi roda dan toilet bersih.",
    photos: ["data:image/jpeg;base64,samplephoto"],
    created_at: "2026-11-22T08:00:00Z",
  };

  const place = {
    name: "Stasiun MRT Bundaran HI",
    category: "Stasiun MRT",
    address: "Jl. M.H. Thamrin",
  };

  const activity = placeReviewActivity(review, place);

  assert.equal(activity.id, "rev-123");
  assert.equal(activity.type, "review");
  assert.equal(activity.title, "Memberikan review pada Stasiun MRT Bundaran HI");
  assert.ok(activity.subtitle.includes("★ 5/5"));
  assert.ok(activity.subtitle.includes("Stasiun MRT"));
  assert.ok(activity.subtitle.includes("Jl. M.H. Thamrin"));
  assert.equal(activity.message, "Ramp sangat ramah kursi roda dan toilet bersih.");
  assert.equal(activity.badge, "★ 5/5");
  assert.equal(activity.badgeClass, "badge active review-badge");
  assert.equal(activity.created_at, "2026-11-22T08:00:00Z");
  assert.equal(activity.photos?.length, 1);
});
