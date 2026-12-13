"use client";

import Link from "next/link";
import { useId, useRef, type ReactNode } from "react";

export function LoginPrompt({
  children,
  className,
  description,
}: {
  children: ReactNode;
  className: string;
  description: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <>
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {children}
      </button>
      <dialog
        ref={dialog}
        className="login-prompt"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <div className="login-prompt-content">
          <h2 id={titleId}>Masuk dulu</h2>
          <p id={descriptionId}>{description}</p>
          <div className="login-prompt-actions">
            <form method="dialog">
              <button className="button secondary" type="submit">Nanti</button>
            </form>
            <Link className="button primary" href="/masuk" onNavigate={() => dialog.current?.close()}>
              Masuk
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
