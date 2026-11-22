"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { buildCases } from "@/lib/cases";
import { loadAlerts, loadFleet, loadPump, loadTrackRecord } from "@/lib/data";
import { parseStoredDecisions, saveStoredDecisions } from "@/lib/decisions";
import { SHIFT_HOUR } from "@/lib/labels";
import type { TrackRecord } from "@/lib/trust";
import type { Alert, Case, Decision, Finding, Fleet, PumpData } from "@/lib/types";

const STORE_KEY = "retrofit-assist-decisions-v1";

type App = {
  fleet: Fleet | null;
  pumps: Record<string, PumpData>;
  alertSource: string;
  error: string | null;
  /** The fixed shift the app shows. Nothing later than this is on a live screen. */
  hour: number;
  /** Cases known at `hour`. */
  cases: Case[];
  /** Alerts raised at or before `hour`, for screens that step through the week up to the shift. */
  alertsToShift: Alert[];
  decisions: Record<string, Decision>;
  decide: (decision: Omit<Decision, "decidedAt" | "atHour">) => void;
  /** Saves what the worker found on an acknowledged alert. No finding clears it, so they can change their answer. */
  recordFinding: (caseId: string, finding?: Finding, foundType?: string) => void;
  /** How often each named cause has been right. Totals only. */
  record: TrackRecord | undefined;
  clearDecisions: () => void;
  /** Takes back one decision, for an undo straight after it was made. */
  undoDecision: (caseId: string) => void;
};

const Ctx = createContext<App | null>(null);

export function useApp() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [fleet, setFleet] = useState<Fleet | null>(null);
  const [pumps, setPumps] = useState<Record<string, PumpData>>({});
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [alertSource, setAlertSource] = useState("");
  const [record, setRecord] = useState<TrackRecord>();
  const [error, setError] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});

  useEffect(() => {
    (async () => {
      try {
        const [f, a] = await Promise.all([loadFleet(), loadAlerts()]);
        const loaded = await Promise.all(f.pumps.map((p) => loadPump(p.id)));
        setFleet(f);
        setAlerts(a.alerts);
        setAlertSource(a.source);
        setPumps(Object.fromEntries(loaded.map((p) => [p.id, p])));
        // Trust wording is an extra. It only applies when it was built for these same alerts.
        loadTrackRecord().then((t) => t.source === a.source && setRecord(t.causes)).catch(() => {});
      } catch (e) {
        setError(e instanceof Error ? e.message : "The pump data could not be loaded.");
      }
    })();
    try {
      const saved = localStorage.getItem(STORE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only available after mount
      setDecisions(parseStoredDecisions(saved));
    } catch {
      // Browser storage can be unavailable in privacy-restricted contexts.
    }
  }, []);

  const save = (next: Record<string, Decision>) => {
    setDecisions(next);
    try {
      saveStoredDecisions(localStorage, STORE_KEY, next);
    } catch {
      // Privacy modes can block access to the localStorage getter itself.
    }
  };

  const decide: App["decide"] = (decision) => {
    save({ ...decisions, [decision.caseId]: { ...decision, atHour: SHIFT_HOUR, decidedAt: new Date().toISOString() } });
  };

  const recordFinding: App["recordFinding"] = (caseId, finding, foundType) => {
    if (!decisions[caseId]) return;
    save({ ...decisions, [caseId]: { ...decisions[caseId], finding, foundType: finding === "other" ? foundType : undefined } });
  };

  const clearDecisions = () => save({});

  const undoDecision = (caseId: string) => {
    const rest = { ...decisions };
    delete rest[caseId];
    save(rest);
  };

  const cases = useMemo(() => buildCases(alerts, SHIFT_HOUR), [alerts]);
  const alertsToShift = useMemo(() => alerts.filter((a) => a.offset_hours <= SHIFT_HOUR), [alerts]);

  return (
    <Ctx.Provider value={{ fleet, pumps, alertSource, error, hour: SHIFT_HOUR, cases, alertsToShift, decisions, decide, recordFinding, record, clearDecisions, undoDecision }}>
      {children}
    </Ctx.Provider>
  );
}
