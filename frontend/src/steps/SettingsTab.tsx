import { useEffect, useState } from "react";

import { accountLabel, type Api, type Settings } from "../api";
import { logout, userEmail, type AppConfig } from "../auth";
import { eur, monthLabel, monthToClose, shiftMonth } from "../format";
import { AmountInput, PageHead, SectionHead, useAsync } from "../ui";

const SPLIT_ACCOUNTS = ["hohe_kante", "urlaub", "quatschgeld", "etf"];

export function SettingsTab({ api, config }: { api: Api; config: AppConfig }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAsync();

  useEffect(() => {
    void run(async () => setSettings((await api.state()).settings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  if (!settings) {
    return (
      <>
        <PageHead title="Einstellungen" />
        <p className={error ? "error" : "loading"}>{error ?? "Lade …"}</p>
      </>
    );
  }

  const update = (patch: Partial<Settings>) => {
    setSaved(false);
    setSettings({ ...settings, ...patch });
  };
  const rules = [...settings.split_rules].sort((a, b) => a.valid_from.localeCompare(b.valid_from));
  const current = rules.at(-1);
  // Neue Regel gilt ab dem nächsten Abschluss.
  const nextRuleMonth = shiftMonth(monthToClose(new Date()), 1);

  return (
    <>
      <PageHead title="Einstellungen" />

      <SectionHead extra={<span className="mono muted">{eur(settings.income.reduce((s, l) => s + l.amount, 0))}</span>}>Einkommen</SectionHead>
      <div className="grid3">
        {settings.income.map((line, i) => (
          <AmountInput
            key={`${line.person}-${line.kind}`}
            label={`${line.person} · ${line.kind === "lohn" ? "Lohn" : "Kindergeld"}`}
            value={line.amount}
            onChange={(v) => update({ income: settings.income.map((l, j) => (j === i ? { ...l, amount: v ?? 0 } : l)) })}
          />
        ))}
      </div>

      <SectionHead>Hohe Kante & Sparziele</SectionHead>
      <div className="grid3">
        <AmountInput label="Monatslöhne als Notgroschen" value={settings.hohe_kante_months} onChange={(v) => update({ hohe_kante_months: v ?? 3 })} />
        {settings.sonderposten.map((s, i) => (
          <AmountInput
            key={s.name}
            label={`Sonderposten · ${s.name}`}
            value={s.amount}
            onChange={(v) => update({ sonderposten: settings.sonderposten.map((x, j) => (j === i ? { ...x, amount: v ?? 0 } : x)) })}
          />
        ))}
        {settings.goals.map((g, i) => (
          <AmountInput
            key={g.name}
            label={`${accountLabel(g.account)} · ${g.name}`}
            value={g.amount}
            onChange={(v) => update({ goals: settings.goals.map((x, j) => (j === i ? { ...x, amount: v ?? 0 } : x)) })}
          />
        ))}
      </div>

      <SectionHead>Aufteilung der Überschüsse</SectionHead>
      <table className="kv">
        <thead>
          <tr>
            <th>gültig ab</th>
            {SPLIT_ACCOUNTS.map((a) => (
              <th key={a}>{accountLabel(a)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rules.map((r) => (
            <tr key={r.valid_from}>
              <td>{monthLabel(r.valid_from)}</td>
              {SPLIT_ACCOUNTS.map((a) => (
                <td key={a}>{Math.round((r.shares[a] ?? 0) * 100)} %</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {current && (
        <NewRule
          base={current.shares}
          from={nextRuleMonth}
          onAdd={(shares) => update({ split_rules: [...rules.filter((r) => r.valid_from !== nextRuleMonth), { valid_from: nextRuleMonth, shares }] })}
        />
      )}

      <div className="actions">
        {error && <span className="error small">{error}</span>}
        {saved && <span className="pos small">Gespeichert</span>}
        <button
          type="button"
          className="btn primary"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await api.saveSettings(settings);
              setSaved(true);
            })
          }
        >
          Speichern
        </button>
      </div>

      <SectionHead>Konto</SectionHead>
      <div className="actions start">
        <span className="mono muted">{userEmail()}</span>
        <button type="button" className="btn" onClick={() => logout(config)}>
          <i className="bi bi-box-arrow-right" /> Abmelden
        </button>
      </div>
    </>
  );
}

function NewRule({ base, from, onAdd }: { base: Record<string, number>; from: string; onAdd: (shares: Record<string, number>) => void }) {
  const [shares, setShares] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(SPLIT_ACCOUNTS.map((a) => [a, Math.round((base[a] ?? 0) * 100)])),
  );
  const sum = Object.values(shares).reduce<number>((s, v) => s + (v ?? 0), 0);
  return (
    <>
      <p className="muted small">Neue Aufteilung ab {monthLabel(from)}, in Prozent:</p>
      <div className="grid3">
        {SPLIT_ACCOUNTS.map((a) => (
          <AmountInput key={a} label={accountLabel(a)} value={shares[a]} onChange={(v) => setShares({ ...shares, [a]: v })} />
        ))}
      </div>
      <div className="actions start">
        <button
          type="button"
          className="btn"
          disabled={sum !== 100}
          onClick={() => onAdd(Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, (v ?? 0) / 100])))}
        >
          Übernehmen · {sum} %
        </button>
      </div>
    </>
  );
}
