"use client";

import { LoginPrompt } from "../../_components/login-prompt";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import {
  facilityLabels,
  formatDateTimeWib,
  formatDateWib,
  groupNotesByFacility,
  noteFacilityKeys,
  noteMaxLength,
  noteMinLength,
  validateNoteInput,
  type FacilityGroup,
  type NoteFacility,
  type PlaceNote,
} from "@/lib/place-detail";
import { RetryButton } from "../../_components/retry-button";
import { addNote, deleteNote, editNote } from "./actions";

type FieldError = { message: string; field?: "facility" | "note" } | null;

function focusFacility(facility: NoteFacility) {
  // Setelah form atau tombol hilang, fokus dipindah ke judul fasilitas supaya pengguna keyboard tidak kehilangan posisi.
  requestAnimationFrame(() => document.getElementById(`fasilitas-${facility}`)?.focus());
}

function NoteForm({
  placeId, note, onSaved, onCancel,
}: {
  placeId: string;
  note?: PlaceNote;
  onSaved: (facility: NoteFacility) => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const [facility, setFacility] = useState<string>(note?.facility ?? "");
  const [text, setText] = useState(note?.note ?? "");
  const [error, setError] = useState<FieldError>(null);
  const [pending, startTransition] = useTransition();
  const facilityRef = useRef<HTMLSelectElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const errorId = `${id}-error`;
  const count = Array.from(text.trim()).length;

  function showError(next: NonNullable<FieldError>) {
    setError(next);
    if (next.field === "facility") facilityRef.current?.focus();
    if (next.field === "note") noteRef.current?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const invalid = validateNoteInput(facility, text);
    if (invalid) {
      showError(invalid);
      return;
    }
    setError(null);
    startTransition(async () => {
      const input = { facility, note: text };
      const result = note ? await editNote(placeId, note.id, input) : await addNote(placeId, input);
      if (!result.ok) {
        showError(result);
        return;
      }
      if (!note) {
        setFacility("");
        setText("");
      }
      onSaved(facility as NoteFacility);
    });
  }

  return (
    <form className="note-form" onSubmit={submit} noValidate aria-busy={pending}>
      <div className="field">
        <label htmlFor={`${id}-facility`}>Fasilitas</label>
        <span className="input-shell">
          <select id={`${id}-facility`} ref={facilityRef} value={facility} disabled={pending}
            aria-invalid={error?.field === "facility" || undefined}
            aria-describedby={error?.field === "facility" ? errorId : undefined}
            onChange={(event) => setFacility(event.target.value)}>
            <option value="">Pilih fasilitas</option>
            {noteFacilityKeys.map((key) => <option key={key} value={key}>{facilityLabels[key]}</option>)}
          </select>
        </span>
      </div>
      <div className="field">
        <label htmlFor={`${id}-note`}>Catatan pengalaman</label>
        <textarea id={`${id}-note`} ref={noteRef} value={text} rows={4} maxLength={noteMaxLength} disabled={pending}
          placeholder="Contoh: Pintu masuk utama punya ramp landai di sisi kiri."
          aria-invalid={error?.field === "note" || undefined}
          aria-describedby={`${id}-hint${error?.field === "note" ? ` ${errorId}` : ""}`}
          onChange={(event) => setText(event.target.value)} />
        <p id={`${id}-hint`} className="small muted note-form-hint">
          <span>Minimal {noteMinLength} karakter.</span>
          <span>{count}/{noteMaxLength}</span>
        </p>
      </div>
      {error && <p id={errorId} className="error" role="alert">{error.message}</p>}
      <div className="note-form-actions">
        <button type="submit" className="button primary" disabled={pending}>
          {pending ? "Menyimpan…" : note ? "Simpan perubahan" : "Kirim catatan"}
        </button>
        {onCancel && <button type="button" className="text-button" disabled={pending} onClick={onCancel}>Batal</button>}
      </div>
    </form>
  );
}

function NoteItem({
  placeId, note, editing, onEdit, onStopEdit, onDone,
}: {
  placeId: string;
  note: PlaceNote;
  editing: boolean;
  onEdit: () => void;
  onStopEdit: () => void;
  onDone: (message: string, facility: NoteFacility) => void;
}) {
  const textId = useId();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef<"edit" | "delete" | null>(null);
  const edited = note.updatedAt !== note.createdAt;

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  // Setelah Batal, fokus kembali ke tombol yang membuka form atau konfirmasi.
  useEffect(() => {
    const target = restoreFocus.current === "edit" ? editRef.current : restoreFocus.current === "delete" ? deleteRef.current : null;
    if (target) {
      target.focus();
      restoreFocus.current = null;
    }
  });

  function remove() {
    setError("");
    startTransition(async () => {
      const result = await deleteNote(placeId, note.id);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onDone("Catatan dihapus.", note.facility);
    });
  }

  return (
    <li className="note-item">
      {editing ? (
        <NoteForm placeId={placeId} note={note}
          onSaved={(facility) => onDone("Catatan diperbarui.", facility)}
          onCancel={() => {
            restoreFocus.current = "edit";
            onStopEdit();
          }} />
      ) : (
        <>
          <p id={textId} className="note-text">{note.note}</p>
          <p className="small muted">
            {note.authorName}{note.isMine && " (kamu)"} ·{" "}
            <time dateTime={note.createdAt} title={formatDateTimeWib(note.createdAt)}>{formatDateWib(note.createdAt)}</time>
            {edited && (
              <>
                {" "}· <span title={`Diubah ${formatDateTimeWib(note.updatedAt)}`}>diubah</span>
              </>
            )}
          </p>
          {note.isMine && (confirming ? (
            <div className="note-actions" role="group" aria-label="Konfirmasi hapus catatan">
              <p className="small">Hapus catatan ini?</p>
              <button type="button" ref={cancelRef} className="text-button" disabled={pending} onClick={() => {
                  restoreFocus.current = "delete";
                  setConfirming(false);
                }}>
                Batal
              </button>
              <button type="button" className="button secondary danger-outline" disabled={pending} onClick={remove}>
                {pending ? "Menghapus…" : "Ya, hapus"}
              </button>
            </div>
          ) : (
            <div className="note-actions">
              <button type="button" ref={editRef} className="text-button" aria-describedby={textId} onClick={onEdit}>Ubah</button>
              <button type="button" ref={deleteRef} className="text-button text-danger" aria-describedby={textId}
                onClick={() => setConfirming(true)}>
                Hapus
              </button>
            </div>
          ))}
          {error && <p className="error" role="alert">{error}</p>}
        </>
      )}
    </li>
  );
}

export function ExperienceNotes({
  placeId, groups, notes, notesError, signedIn,
}: {
  placeId: string;
  groups: FacilityGroup[];
  notes: PlaceNote[];
  notesError: string;
  signedIn: boolean;
}) {
  const [editing, setEditing] = useState("");
  const [status, setStatus] = useState("");
  const notesByFacility = groupNotesByFacility(notes);

  function done(message: string, facility: NoteFacility) {
    setEditing("");
    setStatus(message);
    focusFacility(facility);
  }

  return (
    <>
      <section className="place-detail-section" aria-labelledby="informasi-aksesibilitas">
        <div className="page-heading">
          <h2 id="informasi-aksesibilitas">Informasi aksesibilitas</h2>
          <p className="small">Data fasilitas dari sumber tempat dan catatan pengalaman pengguna, dikelompokkan per fasilitas.</p>
        </div>
        {notesError && (
          <div className="place-detail-alert">
            <p className="error" role="alert">{notesError}</p>
            <RetryButton />
          </div>
        )}
        {/* Live region selalu ada di DOM supaya pembaca layar mengumumkan perubahan status. */}
        <div className="place-detail-status" role="status">{status && <p className="notice">{status}</p>}</div>
        <div className="facility-grid">
          {groups.map((group) => {
            const list = notesByFacility[group.facility];
            return (
              <article key={group.facility} className="facility-card" aria-labelledby={`fasilitas-${group.facility}`}>
                <h3 id={`fasilitas-${group.facility}`} tabIndex={-1}>{group.label}</h3>
                {group.hasOsmFields && (group.info.length ? (
                  <dl className="facility-info">
                    {group.info.map((item) => (
                      <div key={item.key}>
                        <dt>{item.label}</dt>
                        <dd>{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="small muted">Belum ada informasi</p>
                ))}
                <div className="facility-notes">
                  <p className="facility-notes-title small">Catatan pengguna ({list.length})</p>
                  {list.length ? (
                    <ul className="note-list">
                      {list.map((note) => (
                        <NoteItem key={note.id} placeId={placeId} note={note} editing={editing === note.id}
                          onEdit={() => {
                            setStatus("");
                            setEditing(note.id);
                          }}
                          onStopEdit={() => setEditing("")}
                          onDone={done} />
                      ))}
                    </ul>
                  ) : (
                    <p className="small muted">{notesError ? "Catatan belum bisa ditampilkan." : "Belum ada catatan."}</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel place-detail-section" aria-labelledby="tulis-catatan">
        <div className="page-heading">
          <h2 id="tulis-catatan">Tulis catatan pengalaman</h2>
          <p className="small">
            Ceritakan kondisi fasilitas yang kamu temui. Catatan berbeda dari review: tanpa rating dan bisa ditulis
            untuk setiap fasilitas.
          </p>
        </div>
        {signedIn ? (
          <NoteForm placeId={placeId} onSaved={(facility) => done("Catatan ditambahkan.", facility)} />
        ) : (
          <LoginPrompt
            className="button secondary place-detail-login"
            description="Masuk ke akun Aksesin untuk menulis catatan pengalaman."
          >
            Tulis catatan
          </LoginPrompt>
        )}
      </section>
    </>
  );
}
