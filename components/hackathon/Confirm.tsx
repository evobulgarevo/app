"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Ask = { title: string; body: string; confirm: string; cancel?: string; danger?: boolean };
type Open = Ask & { resolve: (ok: boolean) => void };

/**
 * A confirm dialog in the site's style, in place of window.confirm.
 * const [dialog, ask] = useConfirm(); … if (!(await ask({...}))) return; … render {dialog}
 */
export function useConfirm(): [React.ReactNode, (a: Ask) => Promise<boolean>] {
  const [open, setOpen] = useState<Open | null>(null);
  const ask = useCallback((a: Ask) => new Promise<boolean>((resolve) => setOpen({ ...a, resolve })), []);
  const close = useCallback(
    (ok: boolean) => {
      open?.resolve(ok);
      setOpen(null);
    },
    [open],
  );
  return [open ? <Dialog key="confirm" {...open} onClose={close} /> : null, ask];
}

function Dialog(props: Open & { onClose: (ok: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { onClose } = props;

  useEffect(() => {
    cancelRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className="hx-dialog-back" onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}>
      <div
        className="hx-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="hx-dialog-title"
        aria-describedby="hx-dialog-body"
      >
        <div className="hx-dialog-main">
          <h2 id="hx-dialog-title">{props.title}</h2>
          <p id="hx-dialog-body">{props.body}</p>
        </div>
        <div className="hx-dialog-actions">
          <span className="hx-dialog-hint">
            <kbd className="hx-kbd">Esc</kbd> to cancel
          </span>
          <button ref={cancelRef} type="button" className="btn btn-ghost" onClick={() => onClose(false)}>
            {props.cancel ?? "Cancel"}
          </button>
          <button
            type="button"
            className={`btn ${props.danger ? "btn-danger" : "btn-primary"}`}
            onClick={() => onClose(true)}
          >
            {props.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
