import { useEffect, useState } from "react";

import { accountLabel, type Api, type HistoryView } from "../api";
import { eur, signed } from "../format";
import { Panel, useAsync } from "../ui";

const ACCOUNTS = ["etf", "hohe_kante", "urlaub", "quatschgeld", "elternzeit", "giro"];
type Granularity = "month" | "quarter" | "year";

export function HistoryTab({ api }: { api: Api }) {
  const [view, setView] = useState<HistoryView | null>(null);
  const [granularity, setGranularity] = useState<Granularity>("month");
  const { error, run } = useAsync();

  useEffect(() => {
    void run(async () => setView(await api.history()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  if (!view) return <p className="muted">{error ?? "Lade …"}</p>;
  const rows = [...view[granularity]].reverse();

  return (
    <>
      <Panel
        title="Delta Log"
        actions={
          <div className="segmented">
            {(["month", "quarter", "year"] as const).map((g) => (
              <button key={g} className={g === granularity ? "active" : ""} onClick={() => setGranularity(g)}>
                {{ month: "Monat", quarter: "Quartal", year: "Jahr" }[g]}
              </button>
            ))}
          </div>
        }
      >
        <div className="scroll">
          <table className="dense">
            <thead>
              <tr>
                <th>Zeitraum</th>
                {ACCOUNTS.map((a) => <th key={a}>{accountLabel(a)}</th>)}
                <th>Konten</th>
                <th>Alles</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.period}>
                  <td>{r.period}</td>
                  {ACCOUNTS.map((a) => (
                    <td key={a}>
                      {r.balances[a] === undefined ? "–" : eur(r.balances[a], true)}
                      {r.deltas[a] !== undefined && <small className={r.deltas[a] < 0 ? "neg" : "pos"}> {signed(r.deltas[a])}</small>}
                    </td>
                  ))}
                  <td>{eur(r.konten, true)}</td>
                  <td>
                    {eur(r.alles, true)}
                    {r.deltas.alles !== undefined && <small className={r.deltas.alles < 0 ? "neg" : "pos"}> {signed(r.deltas.alles)}</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Ausgaben LIFE / FUN">
        <p>
          Ø {view.averages.year}: LIFE {eur(view.averages.life, true)}, FUN {eur(view.averages.fun, true)}
        </p>
        <table className="dense">
          <thead><tr><th>Monat</th><th>LIFE</th><th>FUN</th><th>Summe</th></tr></thead>
          <tbody>
            {[...view.spent].reverse().map((s) => (
              <tr key={s.month}><td>{s.month}</td><td>{eur(s.life, true)}</td><td>{eur(s.fun, true)}</td><td>{eur(s.life + s.fun, true)}</td></tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
