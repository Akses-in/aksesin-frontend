"use server";

import { refresh } from "next/cache";
import { isUuid } from "@/lib/place";
import { validateNoteInput, type PlaceNote } from "@/lib/place-detail";
import { verifiedAccount } from "@/lib/supabase";
import { placeBackend } from "./backend";

export type NoteActionResult = { ok: true } | { ok: false; message: string; field?: "facility" | "note" };

type NoteInput = { facility: unknown; note: unknown };

// Setiap aksi memvalidasi ulang sesi. Kepemilikan catatan tetap diputuskan backend dari token terverifikasi.
async function sessionToken() {
  const { supabase } = await verifiedAccount(true);
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

function failure(message: string, field?: "facility" | "note"): NoteActionResult {
  return field ? { ok: false, message, field } : { ok: false, message };
}

function noteFieldFromMessage(message: string) {
  if (/fasilitas/i.test(message)) return "facility" as const;
  if (/catatan (wajib|tidak boleh|minimal|maksimal|harus)/i.test(message)) return "note" as const;
  return undefined;
}

export async function addNote(placeId: string, input: NoteInput): Promise<NoteActionResult> {
  if (!isUuid(placeId)) return failure("Tempat tidak dikenali. Muat ulang halaman.");
  const invalid = validateNoteInput(input.facility, input.note);
  if (invalid) return failure(invalid.message, invalid.field);

  const token = await sessionToken();
  if (!token) return failure("Sesi berakhir. Silakan masuk kembali.");
  const result = await placeBackend<PlaceNote>(`/api/places/${placeId}/notes`, {
    token,
    method: "POST",
    body: { facility: input.facility, note: String(input.note).trim() },
    fallback: "Catatan belum dapat disimpan. Coba lagi.",
  });
  if (!result.ok) return failure(result.message, noteFieldFromMessage(result.message));
  refresh();
  return { ok: true };
}

export async function editNote(placeId: string, noteId: string, input: NoteInput): Promise<NoteActionResult> {
  if (!isUuid(placeId) || !isUuid(noteId)) return failure("Catatan tidak dikenali. Muat ulang halaman.");
  const invalid = validateNoteInput(input.facility, input.note);
  if (invalid) return failure(invalid.message, invalid.field);

  const token = await sessionToken();
  if (!token) return failure("Sesi berakhir. Silakan masuk kembali.");
  const result = await placeBackend<PlaceNote>(`/api/places/${placeId}/notes/${noteId}`, {
    token,
    method: "PATCH",
    body: { facility: input.facility, note: String(input.note).trim() },
    fallback: "Perubahan catatan belum dapat disimpan. Coba lagi.",
  });
  if (!result.ok) {
    if (result.status === 404) refresh();
    return failure(result.message, noteFieldFromMessage(result.message));
  }
  refresh();
  return { ok: true };
}

export async function deleteNote(placeId: string, noteId: string): Promise<NoteActionResult> {
  if (!isUuid(placeId) || !isUuid(noteId)) return failure("Catatan tidak dikenali. Muat ulang halaman.");

  const token = await sessionToken();
  if (!token) return failure("Sesi berakhir. Silakan masuk kembali.");
  const result = await placeBackend<{ id: string; deleted: boolean }>(`/api/places/${placeId}/notes/${noteId}`, {
    token,
    method: "DELETE",
    fallback: "Catatan belum dapat dihapus. Coba lagi.",
  });
  if (!result.ok) {
    if (result.status === 404) refresh();
    return failure(result.message);
  }
  refresh();
  return { ok: true };
}
