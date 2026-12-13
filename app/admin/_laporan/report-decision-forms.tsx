"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { REPORT_BASE_POINTS, REPORT_PHOTO_BONUS_POINTS } from "@/lib/location-reports";
import { reviewLocationReport } from "./actions";

type Decision = Parameters<typeof reviewLocationReport>[1]["decision"];

const decisions = {
  approve: { label: "Setujui laporan", noteLabel: "Catatan admin (opsional)" },
  request_revision: { label: "Minta revisi", noteLabel: "Catatan revisi" },
  reject: { label: "Tolak laporan", noteLabel: "Alasan penolakan" },
} satisfies Record<Decision, { label: string; noteLabel: string }>;

export function ReportDecisionForms({
  reportId,
  hasPhotos,
}: {
  reportId: string;
  hasPhotos: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [decision, setDecision] = useState<Decision | "">("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const points = REPORT_BASE_POINTS + (hasPhotos ? REPORT_PHOTO_BONUS_POINTS : 0);

  function submitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!decision) return;
    const message = note.trim();
    if (decision !== "approve" && message.length < 5) {
      setError(`${decisions[decision].noteLabel} harus berisi minimal 5 karakter.`);
      return;
    }

    setError("");
    startTransition(async () => {
      const result = await reviewLocationReport(
        reportId,
        decision === "approve"
          ? { decision, adminNote: message || undefined }
          : decision === "reject"
            ? { decision, reason: message }
            : { decision, note: message },
      );
      if (!result.ok) {
        setError(result.error ?? "Keputusan gagal disimpan. Coba lagi.");
        return;
      }
      setSaved(true);
      setDecision("");
      setNote("");
      router.refresh();
    });
  }

  return (
    <form className="form-fields" onSubmit={submitDecision} aria-busy={isPending}>
      <label className="field">
        <span>Keputusan</span>
        <div className="input-shell">
          <select
            value={decision}
            onChange={(event) => {
              setDecision(event.target.value as Decision | "");
              setNote("");
              setError("");
              setSaved(false);
            }}
            required
            disabled={isPending}
          >
            <option value="">Pilih keputusan</option>
            {Object.entries(decisions).map(([value, { label }]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      </label>
      {decision && (
        <label className="field">
          <span>{decisions[decision].noteLabel}</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            required={decision !== "approve"}
            minLength={decision === "approve" ? undefined : 5}
            maxLength={1000}
            disabled={isPending}
          />
        </label>
      )}
      {decision === "approve" && <p className="small muted">Pelapor akan menerima {points} poin.</p>}
      {saved && <p className="notice" role="status">Keputusan tersimpan.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="button-row">
        <button
          type="submit"
          className={decision === "reject" ? "button danger" : "button primary"}
          disabled={!decision || isPending}
        >
          {isPending ? "Menyimpan…" : decision ? decisions[decision].label : "Simpan keputusan"}
        </button>
      </div>
    </form>
  );
}
