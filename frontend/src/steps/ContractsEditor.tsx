import { useState } from "react";

import type { Api, Contract } from "../api";
import { eur, parseAmount, slug } from "../format";
import { useAsync } from "../ui";

const TURNUS = [1, 3, 6, 12];

function monthly(c: Contract, incomeTotal: number): number {
  const base = c.percent_of_income !== undefined ? incomeTotal * c.percent_of_income : (c.amount ?? 0);
  return base / c.turnus;
}

export function ContractsEditor(props: {
  api: Api;
  contracts: Contract[];
  incomeTotal: number;
  endingSoon: string[];
  onChange: () => Promise<void>;
}) {
  const { busy, error, run } = useAsync();
  const [draft, setDraft] = useState("");

  const save = (c: Contract) =>
    run(async () => {
      await props.api.saveContract(c);
      await props.onChange();
    });

  const remove = (c: Contract) =>
    run(async () => {
      if (!window.confirm(`„${c.name}“ entfernen?`)) return;
      await props.api.deleteContract(c.id);
      await props.onChange();
    });

  const add = () => {
    const name = draft.trim();
    if (!name) return;
    setDraft("");
    void save({ id: slug(name), name, who: "Alle", turnus: 1, amount: 0, kind: "fix" });
  };

  // Personen kommen aus den Daten, nicht aus dem Code.
  const who = [...new Set(["Alle", ...props.contracts.map((c) => c.who)])];

  const groups: [string, Contract[]][] = [
    ["Verträge", props.contracts.filter((c) => c.kind !== "saving")],
    ["Sparraten", props.contracts.filter((c) => c.kind === "saving")],
  ];

  return (
    <div className="contracts">
      {error && <p className="error">{error}</p>}
      {groups.map(([title, list]) => (
        <table key={title}>
          <thead>
            <tr><th>{title}</th><th>Wer</th><th>Turnus</th><th>Betrag</th><th>mtl.</th><th>Ende</th><th /></tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} className={props.endingSoon.includes(c.id) ? "warn-row" : ""}>
                <td>{c.name}</td>
                <td>
                  <select value={c.who} disabled={busy} onChange={(e) => void save({ ...c, who: e.target.value })}>
                    {who.map((w) => <option key={w}>{w}</option>)}
                  </select>
                </td>
                <td>
                  <select value={c.turnus} disabled={busy} onChange={(e) => void save({ ...c, turnus: Number(e.target.value) })}>
                    {TURNUS.map((t) => <option key={t} value={t}>{t === 1 ? "monatl." : `${t} Mon.`}</option>)}
                  </select>
                </td>
                <td>
                  {c.percent_of_income !== undefined ? (
                    <span className="muted">{Math.round(c.percent_of_income * 1000) / 10} % Einkommen</span>
                  ) : (
                    <input
                      className="num"
                      defaultValue={c.amount ?? 0}
                      disabled={busy}
                      onBlur={(e) => {
                        const v = parseAmount(e.target.value);
                        if (v !== null && v !== c.amount) void save({ ...c, amount: v });
                      }}
                    />
                  )}
                </td>
                <td className="num">{eur(monthly(c, props.incomeTotal))}</td>
                <td>
                  <input
                    type="date"
                    defaultValue={c.ends ?? ""}
                    disabled={busy}
                    onBlur={(e) => {
                      const ends = e.target.value || undefined;
                      if (ends !== c.ends) void save({ ...c, ends });
                    }}
                  />
                </td>
                <td><button className="ghost" disabled={busy} onClick={() => void remove(c)} aria-label="entfernen">✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      <div className="row">
        <input placeholder="Neuer Vertrag" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <button disabled={busy || !draft.trim()} onClick={add}>Hinzufügen</button>
      </div>
    </div>
  );
}
