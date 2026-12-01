import { useEffect, useState } from "react";

import { accountLabel, type Api, type Settings } from "../api";
import { eur, monthLabel, shiftMonth } from "../format";
import { AmountInput, Panel, useAsync } from "../ui";

const SPLIT_ACCOUNTS = ["hohe_kante", "urlaub", "quatschgeld", "etf"];

export function SettingsTab({ api }: { api: Api }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAsync();

  useEffect(() => {
    void run(async () => setSettings((await api.state()).settings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  if (!settings) return <p className="muted">{error ?? "Lade …"}</p>;

  const update = (patch: Partial<Settings>) => {
    setSaved(false);
    setSettings({ ...settings, ...patch });
  };
  const rules = [...settings.split_rules].sort((a, b) => a.valid_from.localeCompare(b.valid_from));
  const current = rules[rules.length - 1];
  const shareSum = current ? SPLIT_ACCOUNTS.reduce((s, a) => s + (current.shares[a] ?? 0), 0) : 0;

  return (
    <>
      <Panel title="Einkommen">
        <div className="grid">
          {settings.income.map((line, i) => (
            <AmountInput
              key={`${line.person}-${line.kind}`}
              label={`${line.person} · ${line.kind === "lohn" ? "Lohn" : "Kindergeld"}`}
              value={line.amount}
              onChange={(v) => update({ income: settings.income.map((l, j) => (j === i ? { ...l, amount: v ?? 0 } : l)) })}
            />
          ))}
        </div>
        <p>Gesamt {eur(settings.income.reduce((s, l) => s + l.amount, 0))}</p>
      </Panel>

      <Panel title="Hohe Kante & Sparziele">
        <div className="grid">
          <AmountInput
            label="Monatslöhne als Notgroschen"
            value={settings.hohe_kante_months}
            onChange={(v) => update({ hohe_kante_months: v ?? 3 })}
          />
          {settings.sonderposten.map((s, i) => (
            <AmountInput
              key={s.name}
              label={`Sonderposten: ${s.name}`}
              value={s.amount}
              onChange={(v) =>
                update({ sonderposten: settings.sonderposten.map((x, j) => (j === i ? { ...x, amount: v ?? 0 } : x)) })
              }
            />
          ))}
          {settings.goals.map((g, i) => (
            <AmountInput
              key={g.name}
              label={`${accountLabel(g.account)}: ${g.name}`}
              value={g.amount}
              onChange={(v) => update({ goals: settings.goals.map((x, j) => (j === i ? { ...x, amount: v ?? 0 } : x)) })}
            />
          ))}
        </div>
      </Panel>

      <Panel title="Aufteilung der Überschüsse">
        <table>
          <thead><tr><th>gültig ab</th>{SPLIT_ACCOUNTS.map((a) => <th key={a}>{accountLabel(a)}</th>)}</tr></thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.valid_from}>
                <td>{monthLabel(r.valid_from)}</td>
                {SPLIT_ACCOUNTS.map((a) => <td key={a}>{Math.round((r.shares[a] ?? 0) * 100)} %</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {current && (
          <>
            <p className="muted">Neue Aufteilung ab nächstem Monat (in %):</p>
            <NewRule
              base={current.shares}
              onAdd={(shares) => {
                const next = shiftMonth(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`, 1);
                update({ split_rules: [...rules.filter((r) => r.valid_from !== next), { valid_from: next, shares }] });
              }}
            />
          </>
        )}
        {Math.abs(shareSum - 1) > 0.001 && <p className="warn">Aktuelle Aufteilung ergibt {Math.round(shareSum * 100)} %.</p>}
      </Panel>

      <div className="actions">
        {error && <span className="error">{error}</span>}
        {saved && <span className="ok-text">Gespeichert</span>}
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await api.saveSettings(settings);
              setSaved(true);
            })
          }
        >
          Einstellungen speichern
        </button>
      </div>
    </>
  );
}

function NewRule({ base, onAdd }: { base: Record<string, number>; onAdd: (shares: Record<string, number>) => void }) {
  const [shares, setShares] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(SPLIT_ACCOUNTS.map((a) => [a, Math.round((base[a] ?? 0) * 100)])),
  );
  const sum = Object.values(shares).reduce<number>((s, v) => s + (v ?? 0), 0);
  return (
    <div className="row">
      {SPLIT_ACCOUNTS.map((a) => (
        <AmountInput key={a} label={accountLabel(a)} value={shares[a]} onChange={(v) => setShares({ ...shares, [a]: v })} />
      ))}
      <button
        disabled={sum !== 100}
        onClick={() => onAdd(Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, (v ?? 0) / 100])))}
      >
        Übernehmen ({sum} %)
      </button>
    </div>
  );
}
