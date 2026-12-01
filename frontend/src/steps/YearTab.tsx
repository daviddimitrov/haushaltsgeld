import { useEffect, useRef, useState } from "react";

import type { Api, YearView } from "../api";
import { eur, monthLabel, signed } from "../format";
import { yearBars } from "../charts";
import { PageHead, SectionHead, ShareImageButton, useAsync } from "../ui";
import { Tile } from "./Parts";

const FIRST_YEAR = 2023;

export function YearTab({ api }: { api: Api }) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [view, setView] = useState<YearView | null>(null);
  const { error, run } = useAsync();
  const captureRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setView(null);
    void run(async () => setView(await api.year(year)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, year]);

  const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) => thisYear - i);

  return (
    <>
      <PageHead title="Jahresrückblick" />
      <div className="seg seg-small">
        {years.map((y) => (
          <button key={y} type="button" className={y === year ? "active" : ""} onClick={() => setYear(y)}>
            {y}
          </button>
        ))}
      </div>
      {!view ? (
        <p className={error ? "error" : "loading"}>{error ?? "Lade …"}</p>
      ) : (
        <YearCard view={view} captureRef={captureRef} />
      )}
      {view && (
        <div className="actions">
          <ShareImageButton target={captureRef} filename={`jahresrueckblick-${view.year}.png`} version={JSON.stringify(view)} />
        </div>
      )}
    </>
  );
}

function YearCard({ view, captureRef }: { view: YearView; captureRef: React.RefObject<HTMLDivElement> }) {
  const bars = view.results.length ? yearBars(view.year, view.results) : [];
  return (
    <div ref={captureRef} className="capture">
      <div className="checkup-title">
        Jahresrückblick {view.year}
        {view.partial && <span className="muted"> · bis jetzt</span>}
      </div>

      <div className="tiles">
        <Tile label="Vermögen" value={signed(view.wealth_plus)} tone={view.wealth_plus !== null && view.wealth_plus < 0 ? "neg" : "pos"} sub={view.wealth_end !== null ? `jetzt ${eur(view.wealth_end, true)}` : undefined} />
        <Tile label="Bilanz" value={signed(view.total_bilanz)} tone={view.total_bilanz < 0 ? "neg" : undefined} sub={view.yearly_only ? "aus dem Sheet" : `${eur(view.transferred, true)} gespart`} />
        <Tile label="Im Budget" value={view.yearly_only ? "–" : `${view.in_budget} / ${view.months}`} sub={view.yearly_only ? "nur Jahreswerte" : "Monate"} />
      </div>

      {bars.length > 0 && (
        <>
          <SectionHead>Bilanz je Monat</SectionHead>
          <div className="ybars" role="img" aria-label="Budget-Bilanz je Monat">
            {bars.map((b) => (
              <div key={b.month} className="ybar" title={b.value === null ? monthLabel(b.month) : `${monthLabel(b.month)}: ${signed(b.value)}`}>
                <div className="ybar-pos">{b.value !== null && b.value > 0 && <div className="fill pos" style={{ height: `${b.share * 100}%` }} />}</div>
                <div className="ybar-neg">{b.value !== null && b.value < 0 && <div className="fill neg" style={{ height: `${b.share * 100}%` }} />}</div>
                <span>{b.label}</span>
              </div>
            ))}
          </div>
        </>
      )}

      <table className="kv">
        <tbody>
          {view.best && (
            <tr>
              <td>Bester Monat</td>
              <td className="num">
                {monthLabel(view.best.month)} · {signed(view.best.bilanz)}
              </td>
            </tr>
          )}
          {view.worst && view.worst.month !== view.best?.month && (
            <tr>
              <td>Schwächster Monat</td>
              <td className="num">
                {monthLabel(view.worst.month)} · {signed(view.worst.bilanz)}
              </td>
            </tr>
          )}
          {view.avg_life !== null && (
            <tr>
              <td>Ø LIFE / FUN</td>
              <td className="num">
                {eur(view.avg_life, true)} / {eur(view.avg_fun, true)}
              </td>
            </tr>
          )}
          {view.hohe_kante_plus !== null && (
            <tr>
              <td>Hohe Kante</td>
              <td className="num">{signed(view.hohe_kante_plus)}</td>
            </tr>
          )}
          {view.etf_plus !== null && (
            <tr>
              <td>ETF</td>
              <td className="num">{signed(view.etf_plus)}</td>
            </tr>
          )}
        </tbody>
      </table>

      {view.partial && view.abos.length > 0 && (
        <>
          <SectionHead extra={<span className="mono muted">{eur(view.abos_year, true)} / Jahr</span>}>Abos</SectionHead>
          <table className="kv">
            <tbody>
              {[...view.abos]
                .sort((a, b) => b.year - a.year)
                .map((a) => (
                  <tr key={a.name}>
                    <td>{a.name}</td>
                    <td className="num">{eur(a.year, true)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
