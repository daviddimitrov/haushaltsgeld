import { useEffect, useRef, useState } from "react";

import type { Api, CheckUpView } from "../api";
import { midMonthVerdict } from "../verdict";
import { monthLabel } from "../format";
import { AmountInput, Banner, ShareImageButton, PageHead, useAsync } from "../ui";
import { RestTiles } from "./Parts";

/** Zwischenstand im laufenden Monat: müssen wir bremsen? Wird gespeichert und auf der Übersicht gezeigt. */
export function CheckUpTab({ api }: { api: Api }) {
  const [life, setLife] = useState<number | null>(null);
  const [fun, setFun] = useState<number | null>(null);
  const [view, setView] = useState<CheckUpView | null>(null);
  const { busy, error, run } = useAsync();
  const captureRef = useRef<HTMLDivElement>(null);

  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    void run(async () => {
      const saved = (await api.overview()).check_up;
      setView(saved);
      // Zuletzt eingetragene Restbeträge vorbelegen
      if (saved) {
        setLife(saved.lines[0].rest);
        setFun(saved.lines[1].rest);
        setFormKey((k) => k + 1);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  return (
    <>
      <PageHead title="Check Up" />
      <div className="grid2" key={formKey}>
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
            Check Up {monthLabel(view.month).split(" ")[0]}{" "}
            <span className="mono muted small nowrap">· noch {view.days_left} Tage</span>
          </div>
          {(() => {
            const v = midMonthVerdict(view);
            return (
              <Banner icon={v.warn ? "bi-exclamation-triangle" : "bi-check-circle"} warn={v.warn}>
                {v.text}
              </Banner>
            );
          })()}
          <RestTiles
            monthShare={view.month_share_left}
            lines={view.lines.map((l) => ({ name: l.name, rest: l.rest, budget: l.budget, perDay: l.per_day, ok: l.on_track }))}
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
