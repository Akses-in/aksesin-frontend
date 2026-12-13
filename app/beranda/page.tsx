import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { PlacePreferences } from "@/lib/preferences";
import { accountName, optionalAccount } from "@/lib/supabase";
import { LoginPrompt } from "../_components/login-prompt";
import { Site } from "../_components/site";
import { AccessibilityMap } from "./place-layer";

export const metadata: Metadata = { title: "Beranda" };

async function Home() {
  const { supabase, user } = await optionalAccount();
  const [saved, preferences] = user ? await Promise.all([
    supabase.from("saved_places").select("place_id").eq("user_id", user.id),
    supabase.from("accessibility_preferences").select("needs, place_categories").eq("user_id", user.id)
      .maybeSingle<PlacePreferences>(),
  ]) : [null, null];
  const savedPlaceIds = (saved?.data ?? []).map(({ place_id }) => String(place_id));

  return (
    <Site name={user ? accountName(user) || "Akun" : undefined} variant="summary" activePage="home" showFooter={false}>
      <main id="konten" className="home-map" tabIndex={-1} aria-label="Peta Beranda">
        <AccessibilityMap key={user?.id ?? "guest"} center={[106.8224, -6.194]} zoom={16} label="Peta interaktif, tampilan awal Jakarta"
          signedIn={Boolean(user)} savedPlaceIds={savedPlaceIds} preferences={preferences?.data ?? { needs: [], place_categories: [] }}
          preferencesUnavailable={Boolean(preferences?.error)} />
        {user ? (
          <Link className="button primary map-contribution-button" href="/kontribusi">
            <span aria-hidden="true">+</span> Tambah kontribusi
          </Link>
        ) : (
          <LoginPrompt
            className="button primary map-contribution-button"
            description="Masuk ke akun Aksesin untuk menambah kontribusi."
          >
            <span aria-hidden="true">+</span> Tambah kontribusi
          </LoginPrompt>
        )}
      </main>
    </Site>
  );
}

export default function HomePage() {
  return <Suspense fallback={<p className="loading" role="status">Memuat beranda…</p>}><Home /></Suspense>;
}
