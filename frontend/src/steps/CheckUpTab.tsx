import { useState } from "react";

import type { Api, CheckUpView } from "../api";
import { eur, monthLabel, percent } from "../format";
import { AmountInput, Dot, Money, Panel, useAsync } from "../ui";

/** Zwischenstand im laufenden Monat: müssen wir bremsen? */
export function CheckUpTab({ api }: { api: Api }) {
  const [life, setLife] = useState<number | null>(null);
  const [fun, setFun] = useState<number | null>(null);
  const [view, setView] = useState<CheckUpView | null>(null);
  const { busy, error, run } = useAsync();

  return (
    <Panel title="Check Up – wie stehen wir?">
      <p className="muted">Restbeträge aus Finanzguru eintragen.</p>
      <div className="row">
        <AmountInput label="LIFE Rest" value={life} onChange={setLife} />
        <AmountInput label="FUN Rest" value={fun} onChange={setFun} />
      </div>
      <button
        className="primary"
        disabled={busy || life === null || fun === null}
        onClick={() => void run(async () => setView(await api.checkUp(life ?? 0, fun ?? 0)))}
      >
        Auswerten
      </button>
      {error && <p className="error">{error}</p>}
      {view && (
        <>
          <p>
            {monthLabel(view.month)}: noch <strong>{view.days_left} Tage</strong>, also {percent(view.month_share_left)} des Monats.
          </p>
          <table className="checkup">
            <thead><tr><th /><th>Rest</th><th>pro Tag</th><th>Budget übrig</th><th /></tr></thead>
            <tbody>
              {view.lines.map((l) => (
                <tr key={l.name} className={l.name === "Total" ? "total" : ""}>
                  <td>{l.name}</td>
                  <td><Money value={l.rest} round tone /></td>
                  <td>{eur(l.per_day, true)}</td>
                  <td>{percent(l.share_left)}</td>
                  <td><Dot ok={l.on_track} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={view.lines[2].on_track ? "ok-text" : "warn"}>
            {view.lines[2].on_track
              ? "Ihr liegt im Plan."
              : `Bremsen: maximal ${eur(view.lines[2].per_day, true)} pro Tag bis Monatsende.`}
          </p>
        </>
      )}
    </Panel>
  );
}
