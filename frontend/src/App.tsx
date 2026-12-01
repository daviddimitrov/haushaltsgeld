import { useState } from "react";

import type { Api } from "./api";
import { logout, userEmail, type AppConfig } from "./auth";
import { monthLabel, monthToClose, shiftMonth } from "./format";
import { Abschluss } from "./steps/Abschluss";
import { CheckUpTab } from "./steps/CheckUpTab";
import { HistoryTab } from "./steps/HistoryTab";
import { SettingsTab } from "./steps/SettingsTab";

const TABS = [
  ["abschluss", "Monatsabschluss"],
  ["checkup", "Check Up"],
  ["historie", "Historie"],
  ["einstellungen", "Einstellungen"],
] as const;

type Tab = (typeof TABS)[number][0];

export function App({ api, config }: { api: Api; config: AppConfig }) {
  const [tab, setTab] = useState<Tab>("abschluss");
  const [month, setMonth] = useState(() => monthToClose(new Date()));

  return (
    <div className="app">
      <header className="top">
        <strong>Haushaltsgeld</strong>
        <nav>
          {TABS.map(([key, label]) => (
            <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>
        <button className="ghost" onClick={() => logout(config)} title={userEmail() ?? ""}>
          Abmelden
        </button>
      </header>

      {tab === "abschluss" && (
        <>
          <div className="month-picker">
            <button className="ghost" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Vormonat">
              ‹
            </button>
            <h1>Abschluss {monthLabel(month)}</h1>
            <button className="ghost" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Folgemonat">
              ›
            </button>
          </div>
          <Abschluss key={month} api={api} month={month} />
        </>
      )}
      {tab === "checkup" && <CheckUpTab api={api} />}
      {tab === "historie" && <HistoryTab api={api} />}
      {tab === "einstellungen" && <SettingsTab api={api} />}
    </div>
  );
}
