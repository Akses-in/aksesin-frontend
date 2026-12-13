import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OsmImportSection } from "../_impor-osm/osm-import-section";
import { CardQueueSection } from "../_kartu-digital/card-queue-section";
import { ContributionSection } from "../_kontribusi/contribution-section";
import { ReportManagementSection } from "../_laporan/report-management-section";
import { adminSections } from "../sections";
import { PetaSection } from "../_peta/peta-section";
import { AdminWorkspace } from "../workspace";

// AI-37
export function generateStaticParams() {
  return adminSections.map(({ slug }) => ({ bagian: slug }));
}

async function Section({
  params,
  searchParams,
}: Pick<PageProps<"/admin/[bagian]">, "params" | "searchParams">) {
  const { bagian } = await params;
  const section = adminSections.find(({ slug }) => slug === bagian);
  if (!section) notFound();

  if (section.slug === "peta") {
    return (
      <AdminWorkspace section={section}>
        <PetaSection searchParams={await searchParams} />
      </AdminWorkspace>
    );
  }

  if (section.slug === "kontribusi") {
    return (
      <AdminWorkspace section={section}>
        <ContributionSection searchParams={await searchParams} />
      </AdminWorkspace>
    );
  }

  if (section.slug === "laporan") {
    return (
      <AdminWorkspace section={section}>
        <ReportManagementSection searchParams={await searchParams} />
      </AdminWorkspace>
    );
  }

  if (section.slug === "impor-osm") {
    return (
      <AdminWorkspace section={section}>
        <OsmImportSection searchParams={await searchParams} />
      </AdminWorkspace>
    );
  }
  if (section.slug === "kartu-digital") {
    return (
      <AdminWorkspace section={section}>
        <CardQueueSection searchParams={await searchParams} />
      </AdminWorkspace>
    );
  }
  return <AdminWorkspace section={section} />;
}

export default function AdminSectionPage({
  params,
  searchParams,
}: PageProps<"/admin/[bagian]">) {
  return (
    <Suspense
      fallback={
        <p className="loading" role="status">
          Memuat ruang admin…
        </p>
      }
    >
      <Section params={params} searchParams={searchParams} />
    </Suspense>
  );
}
