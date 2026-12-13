import type { Metadata } from "next";
import { Suspense } from "react";
import { readMyPlaceNoteActivities } from "@/lib/my-place-notes";
import { contributionStatuses, type ContributionSummary } from "@/lib/place-contributions";
import { placeReviewActivity } from "@/lib/place-reviews";
import { readSavedPlaces, savedPlaceActivity } from "@/lib/saved-places";
import { accountName, verifiedAccount } from "@/lib/supabase";
import { RetryButton } from "../_components/retry-button";
import { Site } from "../_components/site";
import { ActivityFeed, type ActivityItem } from "./activity-feed";

export const metadata: Metadata = { title: "Riwayat aktivitas" };

function missingTable(code?: string) {
  return code === "PGRST205" || code === "42P01";
}

async function UserActivities({ searchParams }: Pick<PageProps<"/riwayat-aktivitas">, "searchParams">) {
  const query = await searchParams;
  const { supabase, user } = await verifiedAccount();
  const { data: { session } } = await supabase.auth.getSession();

  const [
    { data: commentRows, error: commentError },
    { data: contributionRows, error: contributionError },
    { data: reviewRows, error: reviewError },
    { places: savedPlaces, error: savedError },
    { data: submissions, error: submissionsError },
    notes,
  ] = await Promise.all([
    supabase
      .from("community_comments")
      .select("id, post_id, content, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("accessibility_contributions")
      .select("id, place_id, notes, status, submitted_at")
      .eq("user_id", user.id)
      .order("submitted_at", { ascending: false })
      .limit(30),
    supabase
      .from("place_reviews")
      .select("id, place_id, rating, comment, photos, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    readSavedPlaces(supabase, user.id),
    supabase.from("place_contributions")
      .select("id, name, category, address, notes, status, submitted_at, rejection_reason")
      .eq("user_id", user.id)
      .order("submitted_at", { ascending: false })
      .limit(30)
      .returns<ContributionSummary[]>(),
    // Catatan pengalaman (PBI-11) dibaca lewat backend karena tabelnya tidak dibuka untuk Supabase client.
    readMyPlaceNoteActivities(session?.access_token ?? null),
  ]);

  const loadFailed = Boolean(
    (commentError && !missingTable(commentError.code)) ||
    (contributionError && !missingTable(contributionError.code)) ||
    (reviewError && !missingTable(reviewError.code)) ||
    savedError,
  );

  let activities: ActivityItem[] = [];

  if (!loadFailed) {
    // 1. Resolve comments & post titles
    const rawComments = (commentRows ?? []) as Array<{
      id: string;
      post_id: string;
      content: string;
      created_at: string;
    }>;
    let postMap = new Map<string, string>();
    if (rawComments.length) {
      const postIds = Array.from(new Set(rawComments.map((c) => c.post_id).filter(Boolean)));
      const { data: postRows } = await supabase.from("community_posts").select("id, title").in("id", postIds);
      postMap = new Map<string, string>(((postRows ?? []) as Array<{ id: string; title: string }>).map((p) => [p.id, p.title]));
    }

    const commentItems: ActivityItem[] = rawComments.map((c) => ({
      id: c.id,
      type: "comment",
      title: `Komentar di "${postMap.get(c.post_id) ?? "Diskusi Komunitas"}"`,
      subtitle: "Diskusi Komunitas Aksesin",
      message: c.content,
      badge: "Komentar",
      badgeClass: "badge",
      created_at: c.created_at,
    }));

    // 2. Resolve place names for contributions & reviews
    const rawContributions = (contributionRows ?? []) as Array<{
      id: string;
      place_id: string;
      notes: string;
      status: string;
      submitted_at: string;
    }>;

    const rawReviews = (reviewRows ?? []) as Array<{
      id: string;
      place_id: string;
      rating: number;
      comment: string;
      photos?: string[];
      created_at: string;
    }>;

    let placeMap = new Map<string, { name: string; address: string; category: string }>();
    const allPlaceIds = Array.from(
      new Set([
        ...rawContributions.map((c) => c.place_id),
        ...rawReviews.map((r) => r.place_id),
      ].filter(Boolean)),
    );

    if (allPlaceIds.length) {
      const { data: placeRows } = await supabase
        .from("places")
        .select("id, name, address, category")
        .in("id", allPlaceIds);

      placeMap = new Map(
        ((placeRows ?? []) as Array<{ id: string; name: string; address: string; category: string }>).map((p) => [
          p.id,
          { name: p.name, address: p.address, category: p.category },
        ]),
      );
    }

    const contributionItems: ActivityItem[] = rawContributions.map((c) => {
      const place = placeMap.get(c.place_id);
      const isApproved = c.status === "approved";
      const isRejected = c.status === "rejected";
      return {
        id: c.id,
        type: "contribution",
        title: `Review fasilitas di ${place?.name ?? "Lokasi Fasilitas Publik"}`,
        subtitle: place?.address ? `${place.category} · ${place.address}` : place?.category ?? "Fasilitas Umum",
        message: c.notes,
        badge: isApproved ? "Disetujui" : isRejected ? "Belum disetujui" : "Menunggu peninjauan",
        badgeClass: isApproved ? "badge active" : isRejected ? "badge danger" : "badge warning",
        created_at: c.submitted_at,
      };
    });

    const reviewItems: ActivityItem[] = rawReviews.map((r) => {
      const place = placeMap.get(r.place_id);
      return placeReviewActivity(r, place);
    });

    const submissionItems: ActivityItem[] = (submissions ?? []).map((item) => ({
      id: item.id,
      type: "location-submission",
      title: item.name,
      subtitle: `${item.category} · ${item.address}`,
      message: item.notes,
      detail: item.rejection_reason ? `Alasan penolakan: ${item.rejection_reason}` : undefined,
      badge: contributionStatuses[item.status].label,
      badgeClass: contributionStatuses[item.status].badge,
      created_at: item.submitted_at,
    }));

    activities = [
      ...submissionItems,
      ...reviewItems,
      ...commentItems,
      ...contributionItems,
      ...notes.items,
      ...savedPlaces.map(savedPlaceActivity),
    ].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }

  return (
    <Site name={accountName(user) || "Akun"} variant="summary" activePage="activities">
      <main id="konten" className="site-width user-page" tabIndex={-1}>
        <div className="page-stack">
          <h1>Riwayat aktivitas</h1>

          {loadFailed ? (
            <div className="panel page-stack">
              <p className="error" role="alert">
                Riwayat aktivitas belum dapat dimuat saat ini. Coba muat ulang halaman.
              </p>
              <RetryButton />
            </div>
          ) : (
            <>
              {query.terkirim === "1" && <p className="notice" role="status">Kontribusi terkirim dan menunggu peninjauan admin.</p>}
              {submissionsError && <p className="error" role="alert">Status kontribusi lokasi belum dapat dimuat.</p>}
              {notes.error && <p className="notice" role="status">Catatan pengalaman belum bisa dimuat.</p>}
              <ActivityFeed items={activities} savedPlaces={savedPlaces}
                initialFilter={query.aktivitas === "kontribusi" ? "location-submission" : "all"} />
            </>
          )}
        </div>
      </main>
    </Site>
  );
}

export default function ActivitiesPage({ searchParams }: PageProps<"/riwayat-aktivitas">) {
  return (
    <Suspense fallback={<p className="loading" role="status">Memuat riwayat aktivitas…</p>}>
      <UserActivities searchParams={searchParams} />
    </Suspense>
  );
}
