import type { Metadata } from "next";
import { Suspense } from "react";
import { accountName, verifiedAccount } from "@/lib/supabase";
import { Site } from "../_components/site";
import { ContributionForm } from "./contribution-form";

export const metadata: Metadata = { title: "Tambah kontribusi" };

async function ContributionPageContent() {
  const { user } = await verifiedAccount();
  return (
    <Site name={accountName(user) || "Akun"} variant="summary" activePage="home">
      <main id="konten" className="site-width narrow-main page-stack" tabIndex={-1}>
        <div className="page-heading">
          <h1>Tambah kontribusi</h1>
          <p>Ajukan lokasi baru untuk ditinjau admin sebelum tampil di peta.</p>
        </div>
        <ContributionForm />
      </main>
    </Site>
  );
}

export default function ContributionPage() {
  return <Suspense fallback={<p className="loading" role="status">Memuat formulir…</p>}><ContributionPageContent /></Suspense>;
}
