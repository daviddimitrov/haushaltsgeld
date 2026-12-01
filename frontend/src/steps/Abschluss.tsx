import { useCallback, useEffect, useState } from "react";

import { accountLabel, type Api, type CloseView, type State } from "../api";
import { eur, monthLabel, signed } from "../format";
import { AmountInput, Money, Panel, useAsync } from "../ui";
import { ContractsEditor } from "./ContractsEditor";
import { Documents } from "./Documents";

interface StepProps {
  api: Api;
  month: string;
  view: CloseView;
  state: State;
  reload: () => Promise<void>;
  done: () => Promise<void>;
}

export function Abschluss({ api, month }: { api: Api; month: string }) {
  const [view, setView] = useState<CloseView | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const { error, run } = useAsync();

  const reload = useCallback(async () => {
    const [v, s] = await Promise.all([api.close(month), api.state()]);
    setView(v);
    setState(s);
    setActive((current) => current ?? v.steps.find((st) => !st.done)?.key ?? v.steps[0].key);
  }, [api, month]);

  useEffect(() => {
    void run(reload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload]);

  if (!view || !state) return <p className="muted">{error ?? "Lade …"}</p>;

  const index = view.steps.findIndex((s) => s.key === active);
  const step = view.steps[index] ?? view.steps[0];
  const doneCount = view.steps.filter((s) => s.done).length;

  const done = async () => {
    await api.saveMonth(month, { steps: { [step.key]: true } });
    const next = view.steps.slice(index + 1).find((s) => !s.done);
    await reload();
    if (next) setActive(next.key);
  };

  const props: StepProps = { api, month, view, state, reload, done };

  return (
    <div className="wizard">
      <ol className="steps">
        <li className="progress">
          {doneCount}/{view.steps.length} erledigt
        </li>
        {view.steps.map((s, i) => (
          <li key={s.key}>
            <button className={`${s.key === step.key ? "active" : ""} ${s.done ? "done" : ""}`} onClick={() => setActive(s.key)}>
              <span className="check">{s.done ? "✓" : i + 1}</span>
              {s.label}
            </button>
          </li>
        ))}
      </ol>
      <div className="step-body">
        {error && <p className="error">{error}</p>}
        {step.key === "budgets_eintragen" && <BudgetsEintragen {...props} />}
        {step.key === "ueberweisen" && <Ueberweisen {...props} />}
        {step.key === "spareinlagen" && <Spareinlagen {...props} />}
        {step.key === "vertraege" && <Vertraege {...props} />}
        {step.key === "budgets_kalkulieren" && <BudgetsKalkulieren {...props} />}
        {step.key === "etf" && <Etf {...props} />}
        {step.key === "entgelt" && <Entgelt {...props} />}
        {step.key === "delta_log" && <DeltaLog {...props} />}
        {step.key === "check_up" && <MonthCheckUp {...props} />}
      </div>
    </div>
  );
}

function DoneButton({ onDone, disabled, label = "Erledigt" }: { onDone: () => Promise<void>; disabled?: boolean; label?: string }) {
  const { busy, error, run } = useAsync();
  return (
    <div className="actions">
      {error && <span className="error">{error}</span>}
      <button className="primary" disabled={busy || disabled} onClick={() => void run(onDone)}>
        {label}
      </button>
    </div>
  );
}

// 1 ------------------------------------------------------------------------- //
function BudgetsEintragen({ api, month, view, reload, done }: StepProps) {
  const [life, setLife] = useState<number | null>(view.spent.life);
  const [fun, setFun] = useState<number | null>(view.spent.fun);
  const save = async () => {
    await api.saveMonth(month, { life_spent: life ?? undefined, fun_spent: fun ?? undefined });
    await reload();
  };
  return (
    <Panel title="Was habt ihr ausgegeben?">
      <p className="muted">Die Werte für {monthLabel(month)} stehen in Finanzguru.</p>
      <div className="row">
        <AmountInput label={`LIFE (Budget ${eur(view.budget?.life, true)})`} value={life} onChange={setLife} />
        <AmountInput label={`FUN (Budget ${eur(view.budget?.fun, true)})`} value={fun} onChange={setFun} />
      </div>
      {view.result && (
        <table>
          <tbody>
            <tr><td>LIFE übrig</td><td><Money value={view.result.life_rest} tone /></td></tr>
            <tr><td>FUN übrig</td><td><Money value={view.result.fun_rest} tone /></td></tr>
            <tr className="total"><td>Bilanz</td><td><Money value={view.result.bilanz} tone /></td></tr>
          </tbody>
        </table>
      )}
      <DoneButton
        disabled={life === null || fun === null}
        label={view.result ? "Speichern & weiter" : "Speichern"}
        onDone={async () => {
          await save();
          if (view.result) await done();
        }}
      />
    </Panel>
  );
}

// 2 ------------------------------------------------------------------------- //
function Ueberweisen({ view, done }: StepProps) {
  if (!view.result) return <Panel title="Überweisen"><p>Erst Schritt 1 ausfüllen.</p></Panel>;
  const transfers = Object.entries(view.result.transfers).filter(([, v]) => v > 0);
  return (
    <Panel title="Überschüsse überweisen">
      {transfers.length === 0 ? (
        <p>
          Bilanz {signed(view.result.bilanz)}: nur Überschüsse werden verteilt, diesen Monat geht nichts raus.
        </p>
      ) : (
        <>
          <p className="muted">In der Banking-App überweisen:</p>
          <table>
            <tbody>
              {transfers.map(([acc, amount]) => (
                <tr key={acc}><td>{accountLabel(acc)}</td><td><Money value={amount} /></td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <DoneButton onDone={done} label={transfers.length ? "Alles überwiesen" : "Weiter"} />
    </Panel>
  );
}

// 3 ------------------------------------------------------------------------- //
const SAVINGS = ["hohe_kante", "quatschgeld", "elternzeit", "urlaub"];

function BalanceInputs({ api, month, view, reload, accounts }: StepProps & { accounts: string[] }) {
  const [values, setValues] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(accounts.map((a) => [a, view.balances[a] ?? null])),
  );
  const { busy, run } = useAsync();
  const save = () =>
    run(async () => {
      const balances = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null)) as Record<string, number>;
      await api.saveMonth(month, { balances });
      await reload();
    });
  return (
    <>
      <div className="grid">
        {accounts.map((acc) => (
          <AmountInput
            key={acc}
            label={accountLabel(acc)}
            value={values[acc]}
            hint={view.previous_balances[acc] !== undefined ? `Vormonat ${eur(view.previous_balances[acc], true)}` : "neu"}
            onChange={(v) => setValues((cur) => ({ ...cur, [acc]: v }))}
          />
        ))}
      </div>
      <button disabled={busy} onClick={() => void save()}>Kontostände speichern</button>
    </>
  );
}

function Spareinlagen(props: StepProps) {
  const { view, done } = props;
  return (
    <Panel title="Spareinlagen">
      <BalanceInputs {...props} accounts={SAVINGS} />
      <table>
        <thead><tr><th>Ziel</th><th>Soll</th><th>Haben</th><th>Fehlt</th></tr></thead>
        <tbody>
          {view.goals.map((g) => (
            <tr key={g.account}>
              <td>{g.name}</td><td><Money value={g.soll} round /></td><td><Money value={g.haben} round /></td>
              <td>{g.missing > 0 ? <Money value={g.missing} round /> : "voll ✓"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <DoneButton onDone={done} />
    </Panel>
  );
}

// 4 (Verträge vor Budgets: die Grenze hängt an den Fixkosten) --------------- //
function Vertraege({ api, view, state, reload, done }: StepProps) {
  return (
    <Panel title="Verträge & Fixkosten">
      <p>
        Fixkosten <Money value={view.fixed_costs} /> bei Einkommen <Money value={view.income_total} round />.
      </p>
      <ContractsEditor api={api} contracts={state.contracts} incomeTotal={view.income_total} endingSoon={view.ending_soon} onChange={reload} />
      <DoneButton onDone={done} />
    </Panel>
  );
}

// 5 ------------------------------------------------------------------------- //
function BudgetsKalkulieren({ api, view, reload, done }: StepProps) {
  const planned = view.planned_budget;
  const [life, setLife] = useState<number | null>(planned?.life ?? null);
  const [fun, setFun] = useState<number | null>(planned?.fun ?? null);
  const { busy, run } = useAsync();
  const apply = (l: number, f: number) =>
    run(async () => {
      await api.saveBudget(view.planned_for, l, f);
      setLife(l);
      setFun(f);
      await reload();
    });
  const total = (life ?? 0) + (fun ?? 0);
  return (
    <Panel title={`Budgets ab ${monthLabel(view.planned_for)}`}>
      <p>
        Grenze: <Money value={view.income_total} round /> Einkommen − <Money value={view.fixed_costs} round /> Fixkosten ={" "}
        <strong><Money value={view.limit} /></strong>
      </p>
      {view.cut_options.length > 0 ? (
        <>
          <p className="warn">
            LIFE + FUN liegen bei <Money value={planned?.total} round />, also <Money value={(planned?.total ?? 0) - view.limit} round /> über der Grenze.
          </p>
          <div className="options">
            {view.cut_options.map((o) => (
              <button key={o.key} disabled={busy} onClick={() => void apply(o.life, o.fun)}>
                <strong>{o.label}</strong>
                <span>LIFE {eur(o.life, true)} · FUN {eur(o.fun, true)}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="ok-text">Budgets passen unter die Grenze ({eur(view.limit - total, true)} Luft).</p>
      )}
      <div className="row">
        <AmountInput key={`l${planned?.life}`} label="LIFE" value={life} onChange={setLife} />
        <AmountInput key={`f${planned?.fun}`} label="FUN" value={fun} onChange={setFun} />
      </div>
      <button disabled={busy || life === null || fun === null} onClick={() => void apply(life ?? 0, fun ?? 0)}>
        Budget speichern
      </button>
      <p className="muted">Danach in Finanzguru übernehmen.</p>
      <DoneButton onDone={done} disabled={view.cut_options.length > 0} />
    </Panel>
  );
}

// 6 ------------------------------------------------------------------------- //
function Etf({ view, done }: StepProps) {
  const hk = view.goals.find((g) => g.account === "hohe_kante");
  return (
    <Panel title="Hohe Kante / ETF">
      {view.etf_transfer && view.etf_transfer > 0 ? (
        <p>Die Hohe Kante ist voll: <strong><Money value={view.etf_transfer} /></strong> auf den ETF überweisen.</p>
      ) : (
        <p>Hohe Kante noch nicht voll, es fehlen {eur(hk?.missing, true)}. Nichts zu tun.</p>
      )}
      <DoneButton onDone={done} label={view.etf_transfer ? "Überwiesen" : "Weiter"} />
    </Panel>
  );
}

// 7 ------------------------------------------------------------------------- //
function Entgelt({ api, month, done }: StepProps) {
  return (
    <Panel title="Entgeltbescheinigung">
      <Documents api={api} month={month} />
      <DoneButton onDone={done} />
    </Panel>
  );
}

// 8 ------------------------------------------------------------------------- //
const ALL_ACCOUNTS = ["etf", "giro", "urlaub", "hohe_kante", "quatschgeld", "elternzeit"];

function DeltaLog(props: StepProps) {
  const { view, done } = props;
  return (
    <Panel title="Delta Log">
      <BalanceInputs {...props} accounts={ALL_ACCOUNTS} />
      {view.delta && (
        <table>
          <thead><tr><th>Konto</th><th>Stand</th><th>Δ</th></tr></thead>
          <tbody>
            {ALL_ACCOUNTS.filter((a) => view.delta?.balances[a] !== undefined).map((a) => (
              <tr key={a}>
                <td>{accountLabel(a)}</td><td><Money value={view.delta?.balances[a]} round /></td>
                <td className={(view.delta?.deltas[a] ?? 0) < 0 ? "neg" : "pos"}>{signed(view.delta?.deltas[a])}</td>
              </tr>
            ))}
            <tr className="total"><td>Alles</td><td><Money value={view.delta.alles} round /></td><td>{signed(view.delta.deltas.alles)}</td></tr>
          </tbody>
        </table>
      )}
      <DoneButton onDone={done} />
    </Panel>
  );
}

// 9 ------------------------------------------------------------------------- //
function MonthCheckUp({ view, done }: StepProps) {
  const r = view.result;
  const hk = view.goals.find((g) => g.account === "hohe_kante");
  const others = view.goals.filter((g) => g.account !== "hohe_kante");
  const rule = view.result && Object.entries(view.result.transfers);
  return (
    <Panel title={`So lief der ${monthLabel(view.month)}`}>
      {r ? (
        <div className="summary">
          <p>
            LIFE lag <Money value={Math.abs(r.life_rest)} round /> {r.life_rest >= 0 ? "unter" : "über"} Budget, FUN{" "}
            <Money value={Math.abs(r.fun_rest)} round /> {r.fun_rest >= 0 ? "unter" : "über"} Budget. Zusammen{" "}
            <strong><Money value={r.bilanz} round tone /></strong>
            {r.bilanz > 0 ? `, verteilt auf ${rule?.map(([a, v]) => `${accountLabel(a)} ${eur(v, true)}`).join(", ")}.` : ", es wird nichts überwiesen."}
          </p>
          {view.planned_budget && (
            <p>
              Ab {monthLabel(view.planned_for)}: LIFE {eur(view.planned_budget.life, true)}, FUN {eur(view.planned_budget.fun, true)}.
            </p>
          )}
          {hk && <p>Hohe Kante: {hk.missing > 0 ? `noch ${eur(hk.missing, true)} bis zum Soll.` : "voll."}</p>}
          {others.map((g) => (
            <p key={g.account}>{g.name}: {g.missing > 0 ? `noch ${eur(g.missing, true)}.` : "geschafft."}</p>
          ))}
          {view.delta && <p>Vermögen gesamt {eur(view.delta.alles, true)} ({signed(view.delta.deltas.alles)} zum Vormonat).</p>}
        </div>
      ) : (
        <p>Erst Schritt 1 ausfüllen.</p>
      )}
      <DoneButton onDone={done} label="Abschluss fertig" />
    </Panel>
  );
}
