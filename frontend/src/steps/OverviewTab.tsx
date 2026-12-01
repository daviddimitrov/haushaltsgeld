import { useCallback, useEffect, useState } from "react";

import type { Api, Debt, Overview } from "../api";
import { eur, monthLabel, parseAmount, percent, signed, slug } from "../format";
import { Banner, PageHead, SectionHead, useAsync } from "../ui";
import { GoalBars, RestTiles, Tile } from "./Parts";

export type Target = "abschluss" | "checkup";

export function OverviewTab({ api, onGo }: { api: Api; onGo: (target: Target) => void }) {
  const [view, setView] = useState<Overview | null>(null);
  const [debts, setDebts] = useState<Debt[]>([]);
  const { error, run } = useAsync();

  const reload = useCallback(async () => {
    const [ov, state] = await Promise.all([api.overview(), api.state()]);
    setView(ov);
    setDebts(state.debts ?? []);
  }, [api]);

  useEffect(() => {
    void run(reload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload]);

  if (!view) {
    return (
      <>
        <PageHead title="Übersicht" />
        <p className={error ? "error" : "loading"}>{error ?? "Lade …"}</p>
      </>
    );
  }

  const today = new Date(view.today);
  const a = view.action;

  return (
    <>
      <PageHead title="Übersicht" meta={today.toLocaleDateString("de-DE", { day: "numeric", month: "long" })} />

      {a.kind === "close" && (
        <button type="button" className="action-card" onClick={() => onGo("abschluss")}>
          <i className="bi bi-check2-square" />
          <span>
            <strong>Abschluss {monthLabel(a.month)}</strong>
            <span className="mono muted"> {a.done}/{a.total} erledigt</span>
          </span>
          <i className="bi bi-chevron-right" />
        </button>
      )}
      {a.kind === "check_up" && (
        <button type="button" className="action-card" onClick={() => onGo("checkup")}>
          <i className="bi bi-speedometer2" />
          <span>
            <strong>Check Up zur Monatsmitte</strong>
          </span>
          <i className="bi bi-chevron-right" />
        </button>
      )}
      {a.kind === "none" && <Banner icon="bi-check-circle">Alles erledigt für {monthLabel(a.month)}.</Banner>}

      <div className="tiles">
        <Tile
          label="Plus / Monat"
          value={eur(view.plus_per_month, true)}
          tone={view.plus_per_month < 0 ? "neg" : undefined}
          sub="nach Fixkosten & Budgets"
        />
        <Tile
          label="Vermögen"
          value={eur(view.wealth?.alles, true)}
          sub={view.wealth ? `${signed(view.wealth.delta)} · ${monthLabel(view.wealth.period).split(" ")[0]}` : undefined}
        />
        <Tile
          label="Außenstände"
          value={signed(view.debts.net)}
          tone={view.debts.net < 0 ? "neg" : undefined}
          sub={`+${eur(view.debts.owed_to_us, true)} / −${eur(view.debts.we_owe, true)}`}
        />
      </div>

      {view.check_up && (
        <>
          <SectionHead extra={<span className="mono muted">{new Date(view.check_up.date).toLocaleDateString("de-DE")} · {percent(view.check_up.month_share_left)} vom Monat übrig</span>}>
            Zwischenstand
          </SectionHead>
          <RestTiles
            monthShare={view.check_up.month_share_left}
            lines={view.check_up.lines.map((l) => ({ name: l.name, rest: l.rest, budget: l.budget, ok: l.on_track }))}
          />
        </>
      )}

      <SectionHead>Sparziele</SectionHead>
      <GoalBars goals={view.goals} />

      {view.ending_soon.length > 0 && (
        <>
          <SectionHead>Hinweise</SectionHead>
          {view.ending_soon.map((c) => (
            <Banner key={c.id} icon="bi-calendar-x" warn>
              {c.name} endet am {new Date(c.ends).toLocaleDateString("de-DE")}.
            </Banner>
          ))}
        </>
      )}

      <Debts api={api} debts={debts} onChange={reload} />
    </>
  );
}

const DIRECTIONS = [
  ["owed_to_us", "schuldet uns"],
  ["we_owe", "wir schulden"],
] as const;

function Debts({ api, debts, onChange }: { api: Api; debts: Debt[]; onChange: () => Promise<void> }) {
  const [person, setPerson] = useState("");
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<Debt["direction"]>("owed_to_us");
  const [showSettled, setShowSettled] = useState(false);
  const { busy, error, run } = useAsync();

  const open = debts.filter((d) => !d.settled);
  const settled = debts.filter((d) => d.settled);
  const value = parseAmount(amount);

  const add = () =>
    run(async () => {
      if (!person.trim() || !value) return;
      const id = `${slug(person)}-${Date.now().toString(36)}`.slice(0, 64);
      await api.saveDebt({ id, person: person.trim(), reason: reason.trim() || undefined, amount: value, direction, date: new Date().toISOString().slice(0, 10) });
      setPerson("");
      setReason("");
      setAmount("");
      await onChange();
    });

  const toggle = (d: Debt) =>
    run(async () => {
      await api.saveDebt({ ...d, settled: !d.settled });
      await onChange();
    });

  const remove = (d: Debt) =>
    run(async () => {
      if (!window.confirm(`Eintrag „${d.person}“ löschen?`)) return;
      await api.deleteDebt(d.id);
      await onChange();
    });

  const row = (d: Debt) => (
    <div key={d.id} className={`row ${d.settled ? "checked" : ""}`}>
      <button type="button" className="check" aria-label={d.settled ? "wieder offen" : "beglichen"} disabled={busy} onClick={() => void toggle(d)}>
        <i className="bi bi-check-lg" />
      </button>
      <div className="row-main">
        <div className="row-line">
          <span className="name">
            {d.person}
            {d.reason && <span className="muted"> · {d.reason}</span>}
          </span>
          <span className={`chip ${d.direction === "we_owe" ? "hot" : "ok"}`}>
            {d.direction === "we_owe" ? "−" : "+"}
            {eur(d.amount, true)}
          </span>
          <button type="button" className="more" aria-label="löschen" disabled={busy} onClick={() => void remove(d)}>
            <i className="bi bi-x" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <SectionHead extra={<span className="mono muted">{open.length} offen</span>}>Außenstände</SectionHead>
      {error && <p className="error small">{error}</p>}
      <div className="list">
        {open.length === 0 && <div className="empty">Nichts offen.</div>}
        {open.map(row)}
      </div>
      <div className="debt-form">
        <div className="seg seg-small">
          {DIRECTIONS.map(([key, label]) => (
            <button key={key} type="button" className={direction === key ? "active" : ""} onClick={() => setDirection(key)}>
              {label}
            </button>
          ))}
        </div>
        <div className="debt-inputs">
          <input className="inline-input" aria-label="Wer" placeholder="Wer" value={person} onChange={(e) => setPerson(e.target.value)} />
          <input className="inline-input" aria-label="Grund" placeholder="Grund" value={reason} onChange={(e) => setReason(e.target.value)} />
          <input className="inline-input" aria-label="Betrag" placeholder="Betrag" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button type="button" className="btn primary" disabled={busy || !person.trim() || !value} onClick={() => void add()}>
            <i className="bi bi-plus-lg" /> Eintragen
          </button>
        </div>
      </div>
      {settled.length > 0 && (
        <>
          <button type="button" className="link-btn" onClick={() => setShowSettled(!showSettled)}>
            {showSettled ? "Beglichene ausblenden" : `${settled.length} beglichene anzeigen`}
          </button>
          {showSettled && <div className="list">{settled.map(row)}</div>}
        </>
      )}
    </>
  );
}
