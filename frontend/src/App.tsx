import { useState } from "react";

import type { Api } from "./api";
import type { AppConfig } from "./auth";
import { monthToClose } from "./format";
import { Abschluss } from "./steps/Abschluss";
import { CheckUpTab } from "./steps/CheckUpTab";
import { HistoryTab } from "./steps/HistoryTab";
import { OverviewTab } from "./steps/OverviewTab";
import { SettingsTab } from "./steps/SettingsTab";
import { Bar } from "./ui";

const VIEWS = [
  { key: "start", label: "Start", icon: "bi-house" },
  { key: "abschluss", label: "Abschluss", icon: "bi-check2-square" },
  { key: "checkup", label: "Check Up", icon: "bi-speedometer2" },
  { key: "historie", label: "Historie", icon: "bi-graph-up" },
] as const;

type View = (typeof VIEWS)[number]["key"] | "einstellungen";

export function App({ api, config }: { api: Api; config: AppConfig }) {
  const [view, setView] = useState<View>("start");
  const [month, setMonth] = useState(() => monthToClose(new Date()));
  const [progress, setProgress] = useState<[number, number] | null>(null);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="/logo-64.png" alt="" width="18" height="18" />
          Haushaltsgeld
        </div>
        <nav className="side-nav">
          {VIEWS.map((v) => (
            <button key={v.key} type="button" className={`side-link ${view === v.key ? "active" : ""}`} onClick={() => setView(v.key)}>
              <i className={`bi ${v.icon}`} />
              <span>{v.label}</span>
              {v.key === "abschluss" && progress && (
                <span className="count mono">
                  {progress[0]}/{progress[1]}
                </span>
              )}
            </button>
          ))}
        </nav>
        {progress && (
          <div className="side-summary">
            <div className="label">Monatsabschluss</div>
            <div className="value mono">
              {progress[0]} von {progress[1]} erledigt
            </div>
            <Bar value={progress[0] / progress[1]} />
          </div>
        )}
        <button
          type="button"
          className={`side-link side-account ${view === "einstellungen" ? "active" : ""}`}
          onClick={() => setView("einstellungen")}
        >
          <i className="bi bi-gear" />
          <span>Einstellungen</span>
        </button>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="seg" role="tablist">
            {VIEWS.map((v) => (
              <button key={v.key} type="button" className={view === v.key ? "active" : ""} onClick={() => setView(v.key)}>
                {v.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`icon-btn ${view === "einstellungen" ? "active" : ""}`}
            onClick={() => setView("einstellungen")}
            aria-label="Einstellungen"
          >
            <i className="bi bi-gear" />
          </button>
        </header>

        <div className="content">
          {view === "start" && <OverviewTab api={api} onGo={setView} />}
          {view === "abschluss" && <Abschluss key={month} api={api} month={month} onMonth={setMonth} onProgress={setProgress} />}
          {view === "checkup" && <CheckUpTab api={api} />}
          {view === "historie" && <HistoryTab api={api} />}
          {view === "einstellungen" && <SettingsTab api={api} config={config} />}
        </div>
      </main>
    </div>
  );
}
