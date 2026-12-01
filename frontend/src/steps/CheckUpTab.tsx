import { useState } from "react";

import type { Api, CheckUpView } from "../api";
import { eur, monthLabel, percent } from "../format";
import { AmountInput, Banner, Bar, PageHead, SectionHead, useAsync } from "../ui";

/** Zwischenstand im laufenden Monat: müssen wir bremsen? */
export function CheckUpTab({ api }: { api: Api }) {
  const [life, setLife] = useState<number | null>(null);
  const [fun, setFun] = useState<number | null>(null);
  const [view, setView] = useState<CheckUpView | null>(null);
  const { busy, error, run } = useAsync();

  return (
    <>
      <PageHead title="Check Up" meta={view ? `${monthLabel(view.month)} · noch ${view.days_left} Tage` : undefined} />
      <p className="muted">Restbeträge aus Finanzguru eintragen.</p>
      <div className="grid2">
        <AmountInput label="LIFE Rest" value={life} onChange={setLife} />
        <AmountInput label="FUN Rest" value={fun} onChange={setFun} />
      </div>
      <div className="actions start">
        <button
          type="button"
          className="btn primary"
          disabled={busy || life === null || fun === null}
          onClick={() => void run(async () => setView(await api.checkUp(life ?? 0, fun ?? 0)))}
        >
          Auswerten
        </button>
        {error && <span className="error small">{error}</span>}
      </div>

      {view && (
        <>
          <SectionHead>Budget übrig vs. Monat übrig</SectionHead>
          {view.lines.map((l) => (
            <div key={l.name} style={{ marginBottom: 14 }}>
              <div className="page-head" style={{ marginBottom: 6 }}>
                <span>{l.name}</span>
                <span className={`mono ${l.on_track ? "pos" : "neg"}`}>{eur(l.rest, true)}</span>
                <span className="mono muted" style={{ marginLeft: "auto" }}>
                  {eur(l.per_day, true)} / Tag · {percent(l.share_left)}
                </span>
              </div>
              <Bar value={l.share_left} marker={view.month_share_left} over={!l.on_track} />
            </div>
          ))}
          {view.lines[2].on_track ? (
            <Banner icon="bi-check-circle">Ihr liegt im Plan. Der Strich zeigt, wie viel vom Monat noch übrig ist.</Banner>
          ) : (
            <Banner icon="bi-exclamation-triangle" warn>
              Bremsen: höchstens {eur(view.lines[2].per_day, true)} pro Tag bis Monatsende.
            </Banner>
          )}
        </>
      )}
    </>
  );
}
