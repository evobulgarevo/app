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
  const okRef = useRef<HTMLButtonElement>(null);
  const { onClose } = props;

  useEffect(() => {
    okRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className="hx-dialog-back" onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}>
      <div className="hx-dialog" role="alertdialog" aria-modal="true" aria-labelledby="hx-dialog-title" aria-describedby="hx-dialog-body">
        <svg className="hx-dialog-art" viewBox="0 0 64 64" fill="none" aria-hidden>
          <path d="M14 18 L44 6 L44 40 L14 52 Z" fill="#fff" fillOpacity="0.04" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.5" strokeLinejoin="round" />
          <path
            d="M26 24 L56 12 L56 46 L26 58 Z"
            fill={props.danger ? "#ff6b6b" : "#9d8cff"}
            fillOpacity="0.16"
            stroke={props.danger ? "#ff8f8f" : "#b3a6ff"}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M36 32 L46 28 M36 40 L46 36" stroke={props.danger ? "#ff8f8f" : "#b3a6ff"} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <h2 id="hx-dialog-title">{props.title}</h2>
        <p id="hx-dialog-body">{props.body}</p>
        <div className="hx-dialog-actions">
          <button type="button" className="btn" onClick={() => onClose(false)}>
            {props.cancel ?? "Cancel"}
          </button>
          <button
            ref={okRef}
            type="button"
            className={`btn btn-primary${props.danger ? " btn-danger" : ""}`}
            onClick={() => onClose(true)}
          >
            {props.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
