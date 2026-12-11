"use client";

import { ActionForm } from "../../_components/action-form";
import { reviewContribution } from "./actions";

export function ReviewForms({ id }: { id: string }) {
  const action = reviewContribution.bind(null, id);
  return (
    <div className="page-stack">
      <ActionForm action={action} className="page-stack">
        {(pending, error) => (
          <>
            <input type="hidden" name="status" value="approved" />
            <label className="field">Status aksesibilitas di peta
              <select className="input-shell" name="accessibilityStatus" defaultValue="unknown">
                <option value="unknown">Belum diketahui</option>
                <option value="accessible">Aksesibel</option>
                <option value="partial">Aksesibel sebagian</option>
              </select>
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button primary" disabled={pending} type="submit">
              {pending ? "Menerbitkan…" : "Setujui dan terbitkan ke peta"}
            </button>
          </>
        )}
      </ActionForm>
      <ActionForm action={action} className="page-stack">
        {(pending, error) => (
          <>
            <input type="hidden" name="status" value="rejected" />
            <label className="field">Alasan penolakan
              <textarea className="input-shell" name="reason" rows={3} required maxLength={500} />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button secondary" disabled={pending} type="submit">
              {pending ? "Menyimpan keputusan…" : "Tolak kontribusi"}
            </button>
          </>
        )}
      </ActionForm>
    </div>
  );
}
