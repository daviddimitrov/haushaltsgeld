import type { ReactNode } from "react";

import { accountLabel, type Goal } from "../api";
import { eur, percent, signed } from "../format";
import { Bar, Dot } from "../ui";

/** Kompakte Kachel: Überschrift, großer Wert, kleine Zeile darunter. */
export function Tile(props: { label: string; value: ReactNode; sub?: ReactNode; tone?: "pos" | "neg"; dot?: boolean; children?: ReactNode }) {
  return (
    <div className="tile">
      <div className="tile-label">
        <span>{props.label}</span>
        {props.dot !== undefined && <Dot ok={props.dot} />}
      </div>
      <div className={`tile-value ${props.tone ?? ""}`}>{props.value}</div>
      {props.sub && <div className="tile-sub">{props.sub}</div>}
      {props.children}
    </div>
  );
}

export interface RestLine {
  name: string;
  rest: number;
  budget: number;
  perDay?: number;
  ok: boolean;
}

/** LIFE / FUN / Total als drei Kacheln nebeneinander. monthShare zeichnet den Monatsstrich in den Balken. */
export function RestTiles({ lines, monthShare }: { lines: RestLine[]; monthShare?: number }) {
  return (
    <div className="tiles">
      {lines.map((l) => {
        const share = l.budget ? l.rest / l.budget : 0;
        return (
          <Tile
            key={l.name}
            label={l.name}
            dot={l.ok}
            value={eur(l.rest, true)}
            tone={l.rest < 0 ? "neg" : undefined}
            sub={
              <>
                {percent(share)} von {eur(l.budget, true)}
                {l.perDay !== undefined && <div>{eur(l.perDay, true)} / Tag</div>}
              </>
            }
          >
            {monthShare !== undefined && <Bar value={share} marker={monthShare} over={!l.ok} />}
          </Tile>
        );
      })}
    </div>
  );
}

/** Deltas je Konto. Konten ohne Vormonat (z. B. neu eröffnet) erscheinen mit Stand und „neu“. */
export function DeltaList({ deltas, balances = {} }: { deltas: Record<string, number>; balances?: Record<string, number> }) {
  const accounts = ["etf", "hohe_kante", "urlaub", "quatschgeld", "elternzeit", "giro"].filter(
    (a) => deltas[a] !== undefined || balances[a] !== undefined,
  );
  return (
    <div className="deltas">
      {accounts.map((a) =>
        deltas[a] === undefined ? (
          <div key={a} className="delta-row">
            <span>{accountLabel(a)}</span>
            <span className="mono">{eur(balances[a], true)} · neu</span>
            <Dot ok />
          </div>
        ) : (
          <div key={a} className="delta-row">
            <span>Δ {accountLabel(a)}</span>
            <span className={`mono ${deltas[a] < 0 ? "neg" : ""}`}>{signed(deltas[a])}</span>
            <Dot ok={deltas[a] >= 0} />
          </div>
        ),
      )}
    </div>
  );
}

export function GoalBars({ goals }: { goals: Goal[] }) {
  return (
    <div className="goals">
      {goals.map((g) => (
        <div key={g.account + g.name} className="goal">
          <div className="goal-line">
            <span>{g.name}</span>
            <span className="mono muted">{g.missing > 0 ? `noch ${eur(g.missing, true)}` : "voll"}</span>
          </div>
          <Bar value={g.soll ? g.haben / g.soll : 1} />
        </div>
      ))}
    </div>
  );
}

export function Bullets({ items }: { items: (string | false | null | undefined)[] }) {
  return (
    <ul className="bullets">
      {items.filter(Boolean).map((t) => (
        <li key={t as string}>{t}</li>
      ))}
    </ul>
  );
}
