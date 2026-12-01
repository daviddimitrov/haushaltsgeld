import { useEffect, useState, type ReactNode, type RefObject } from "react";

import { eur, parseAmount } from "./format";
import { renderImage, shareImage } from "./snapshot";

export function AmountInput(props: {
  label: string;
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  hint?: string;
}) {
  const [text, setText] = useState(props.value === null || props.value === undefined ? "" : String(props.value));
  const invalid = text.trim() !== "" && parseAmount(text) === null;
  return (
    <label className="field">
      <span>{props.label}</span>
      <input
        inputMode="decimal"
        enterKeyHint="done"
        value={text}
        aria-invalid={invalid}
        onChange={(e) => {
          setText(e.target.value);
          props.onChange(parseAmount(e.target.value));
        }}
      />
      {props.hint && <small>{props.hint}</small>}
    </label>
  );
}

export function SectionHead({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="section-head">
      <span>{children}</span>
      {extra}
      <span className="rule" />
    </div>
  );
}

export function PageHead({ title, meta, nav }: { title: string; meta?: ReactNode; nav?: ReactNode }) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      {meta && <span className="mono muted">{meta}</span>}
      {nav && <div className="nav">{nav}</div>}
    </div>
  );
}

export function Bar({ value, marker, over }: { value: number; marker?: number; over?: boolean }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={`bar ${over ? "over" : ""}`}>
      <div className="fill" style={{ width: `${pct}%` }} />
      {marker !== undefined && (
        <>
          <div style={{ width: `${Math.max(0, Math.min(1, marker)) * 100 - pct}%` }} />
          <div className="marker" />
        </>
      )}
    </div>
  );
}

// Als eingebettete Grafik statt Icon-Schrift, damit sie auch im kopierten Bild erscheinen (Bootstrap Icons, MIT).
const INLINE_ICONS: Record<string, string[]> = {
  "bi-check-circle": [
    "M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16",
    "m10.97 4.97-.02.022-3.473 4.425-2.093-2.094a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-1.071-1.05",
  ],
  "bi-exclamation-triangle": [
    "M7.938 2.016A.13.13 0 0 1 8.002 2a.13.13 0 0 1 .063.016.15.15 0 0 1 .054.057l6.857 11.667c.036.06.035.124.002.183a.2.2 0 0 1-.054.06.1.1 0 0 1-.066.017H1.146a.1.1 0 0 1-.066-.017.2.2 0 0 1-.054-.06.18.18 0 0 1 .002-.183L7.884 2.073a.15.15 0 0 1 .054-.057m1.044-.45a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767z",
    "M7.002 12a1 1 0 1 1 2 0 1 1 0 0 1-2 0M7.1 5.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z",
  ],
};

export function Banner({ icon, warn, children }: { icon: string; warn?: boolean; children: ReactNode }) {
  const paths = INLINE_ICONS[icon];
  return (
    <div className={`banner ${warn ? "warn" : ""}`}>
      {paths ? (
        <svg className="banner-icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
          {paths.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
      ) : (
        <i className={`bi ${icon}`} />
      )}
      <span>{children}</span>
    </div>
  );
}

export function Dot(props: { ok: boolean }) {
  return <span className={`dot ${props.ok ? "ok" : "bad"}`} aria-label={props.ok ? "im Plan" : "drüber"} />;
}

export function Money(props: { value: number | null | undefined; round?: boolean; tone?: boolean }) {
  const v = props.value ?? 0;
  const cls = props.tone ? (v < 0 ? "neg" : v > 0 ? "pos" : "") : "";
  return <span className={`money ${cls}`}>{eur(props.value, props.round)}</span>;
}

export function useAsync() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

/**
 * Teilen-Knopf: rendert den Bereich vorab als Bild und öffnet beim Tippen das Teilen-Menü (Telegram usw.).
 * version ändert sich, wenn sich der Inhalt ändert; dann wird neu gerendert.
 */
export function ShareImageButton({ target, filename, version }: { target: RefObject<HTMLElement | null>; filename: string; version: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<"idle" | "shared" | "copied" | "downloaded" | "error">("idle");

  useEffect(() => {
    setFile(null);
    const timer = setTimeout(() => {
      if (target.current) renderImage(target.current, filename).then(setFile, () => setState("error"));
    }, 300);
    return () => clearTimeout(timer);
  }, [target, filename, version]);

  const label = file === null ? "Bild wird erstellt …" : { idle: "Teilen", shared: "Geteilt", copied: "Kopiert", downloaded: "Gespeichert", error: "Fehlgeschlagen" }[state];
  return (
    <button
      type="button"
      className="btn primary"
      disabled={file === null}
      onClick={() => {
        if (!file) return;
        // Direkt im Klick, ohne vorheriges await: sonst blockiert Safari das Teilen-Menü.
        shareImage(file)
          .then((result) => setState(result === "cancelled" ? "idle" : result))
          .catch(() => setState("error"))
          .finally(() => setTimeout(() => setState("idle"), 2500));
      }}
    >
      <i className="bi bi-box-arrow-up" /> {label}
    </button>
  );
}
