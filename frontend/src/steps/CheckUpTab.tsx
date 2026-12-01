import { Fragment, useState } from "react";

import type { Api, CheckUpView } from "../api";
import { eur, monthLabel, percent } from "../format";
import { AmountInput, Banner, Bar, Dot, PageHead, useAsync } from "../ui";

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
          <table className="kv checkup-table">
            <thead><tr><th /><th>Rest</th><th>Anteil</th><th /></tr></thead>
            <tbody>
              <tr>
                <td>Tage Rest</td>
                <td>{view.days_left}</td>
                <td>{percent(view.month_share_left)}</td>
                <td />
              </tr>
              {view.lines.map((l) => (
                <Fragment key={l.name}>
                  <tr className={l.name === "Total" ? "total" : ""}>
                    <td>{l.name} Rest</td>
                    <td className={l.rest < 0 ? "neg" : ""}>{eur(l.rest, true)}</td>
                    <td>{percent(l.share_left)}</td>
                    <td><Dot ok={l.on_track} /></td>
                  </tr>
                  <tr className="sub">
                    <td>pro Tag</td>
                    <td>{eur(l.per_day, true)}</td>
                    <td colSpan={2}><Bar value={l.share_left} marker={view.month_share_left} over={!l.on_track} /></td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
          {view.lines[2].on_track ? (
            <Banner icon="bi-check-circle">
              Ihr liegt im Plan: {percent(view.lines[2].share_left)} vom Budget übrig bei {percent(view.month_share_left)} vom Monat.
            </Banner>
          ) : (
            <Banner icon="bi-exclamation-triangle" warn>
              Bremsen: {percent(view.lines[2].share_left)} vom Budget übrig, aber noch {percent(view.month_share_left)} vom Monat. Höchstens{" "}
              {eur(view.lines[2].per_day, true)} pro Tag.
            </Banner>
          )}
        </>
      )}
    </>
  );
}
