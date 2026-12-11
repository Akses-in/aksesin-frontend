"use server";

import { redirect } from "next/navigation";
import { cardBackendRequest } from "@/lib/digital-card";
import { verifiedAccount } from "@/lib/supabase";

export async function submitContribution(form: FormData) {
  const { supabase } = await verifiedAccount(true);
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return "Sesi berakhir. Silakan masuk kembali.";

  const files = form.getAll("photos").filter((file): file is File => file instanceof File && file.size > 0);
  if (files.length < 1 || files.length > 3) return "Pilih 1 sampai 3 foto lokasi.";
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (files.some((file) => !allowedTypes.includes(file.type) || file.size > 1024 * 1024)) {
    return "Gunakan foto JPG, PNG, atau WebP maksimal 1 MB per foto.";
  }

  const latitude = String(form.get("latitude") ?? "").trim();
  const longitude = String(form.get("longitude") ?? "").trim();
  if (!latitude || !longitude) return "Pilih titik di peta atau isi kedua koordinat.";

  const photos = await Promise.all(files.map(async (file) =>
    `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`,
  ));
  const response = await cardBackendRequest("/api/me/place-contributions", session.access_token, {
    method: "POST",
    body: {
      place: {
        name: form.get("name"),
        category: form.get("category"),
        address: form.get("address"),
        latitude: Number(latitude),
        longitude: Number(longitude),
      },
      notes: form.get("notes"),
      photos,
    },
  });
  if (response?.status !== 201) {
    const body = await response?.json().catch(() => null);
    return body?.error?.details?.[0]?.message ?? body?.error?.message ?? "Kontribusi belum terkirim. Coba lagi.";
  }
  redirect("/riwayat-aktivitas?aktivitas=kontribusi&terkirim=1");
}
