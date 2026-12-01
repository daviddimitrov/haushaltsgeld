import { useState, type ReactNode } from "react";

import { eur, parseAmount } from "./format";

export function AmountInput(props: {
  label: string;
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  hint?: string;
}) {
  const [text, setText] = useState(props.value === null || props.value === undefined ? "" : String(props.value));
  const parsed = parseAmount(text);
  const invalid = text.trim() !== "" && parsed === null;
  return (
    <label className="field">
      <span>{props.label}</span>
      <input
        inputMode="decimal"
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

export function Panel(props: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="panel">
      <header>
        <h2>{props.title}</h2>
        {props.actions}
      </header>
      {props.children}
    </section>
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
