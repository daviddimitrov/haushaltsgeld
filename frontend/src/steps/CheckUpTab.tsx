import { useEffect, useRef, useState } from "react";

import type { Api, CheckUpView } from "../api";
import { eur, monthLabel, percent } from "../format";
import { AmountInput, ShareImageButton, PageHead, useAsync } from "../ui";
import { Bullets, RestTiles } from "./Parts";

/** Zwischenstand im laufenden Monat: müssen wir bremsen? Wird gespeichert und auf der Übersicht gezeigt. */
export function CheckUpTab({ api }: { api: Api }) {
  const [life, setLife] = useState<number | null>(null);
  const [fun, setFun] = useState<number | null>(null);
  const [view, setView] = useState<CheckUpView | null>(null);
  const { busy, error, run } = useAsync();
  const captureRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void run(async () => setView((await api.overview()).check_up));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  return (
    <>
      <PageHead
        title="Check Up"
        meta={view ? `${monthLabel(view.month)} · noch ${view.days_left} Tage` : undefined}
      />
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
        {view && <span className="mono muted small">Stand {new Date(view.date).toLocaleDateString("de-DE")}</span>}
        {error && <span className="error small">{error}</span>}
      </div>

      {view && (
        <>
          <div ref={captureRef} className="capture">
          <div className="checkup-title">
            Check Up {monthLabel(view.month)} <span className="mono muted small">· {new Date(view.date).toLocaleDateString("de-DE")} · noch {view.days_left} Tage</span>
          </div>
          <RestTiles
            monthShare={view.month_share_left}
            lines={view.lines.map((l) => ({ name: l.name, rest: l.rest, budget: l.budget, perDay: l.per_day, ok: l.on_track }))}
          />
          <Bullets
            items={[
              view.lines[2].on_track
                ? `Im Plan: ${percent(view.lines[2].share_left)} vom Budget übrig, ${percent(view.month_share_left)} vom Monat`
                : `Bremsen: ${percent(view.lines[2].share_left)} vom Budget übrig, aber ${percent(view.month_share_left)} vom Monat`,
              `Bis Monatsende höchstens ${eur(view.lines[2].per_day, true)} pro Tag`,
              ...view.lines.slice(0, 2).filter((l) => !l.on_track).map((l) => `${l.name} liegt hinter dem Plan`),
              "Der Strich im Balken zeigt, wie viel vom Monat noch übrig ist",
            ]}
          />
          </div>
          <div className="actions">
            <ShareImageButton target={captureRef} filename={`checkup-${view.date}.png`} version={JSON.stringify(view)} />
          </div>
        </>
      )}
    </>
  );
}
