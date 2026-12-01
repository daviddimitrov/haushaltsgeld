import { useState, type ReactNode } from "react";

import { eur, parseAmount } from "./format";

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

export function Banner({ icon, warn, children }: { icon: string; warn?: boolean; children: ReactNode }) {
  return (
    <div className={`banner ${warn ? "warn" : ""}`}>
      <i className={`bi ${icon}`} />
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
