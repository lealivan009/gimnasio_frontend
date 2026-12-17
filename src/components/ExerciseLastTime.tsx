import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../api/client";
import { formatDate, formatDuration, formatKg, type WorkoutLog } from "../api/gym";
import { SkeletonLines } from "./Skeleton";

function previousSession(logs: WorkoutLog[], before: string) {
  const earlier = logs.filter((log) => log.loggedDate < before);
  if (earlier.length === 0) {
    return null;
  }
  const date = earlier.reduce(
    (latest, log) => (log.loggedDate > latest ? log.loggedDate : latest),
    earlier[0].loggedDate
  );
  return {
    date,
    sets: earlier
      .filter((log) => log.loggedDate === date)
      .slice()
      .sort((left, right) => left.setNumber - right.setNumber),
  };
}

function setLabel(log: WorkoutLog, timed: boolean) {
  if (timed) {
    return formatDuration(log.durationSeconds ?? 0);
  }
  return `${log.repsCompleted}×${formatKg(log.weightKg)}`;
}

export function ExerciseLastTime({
  exerciseId,
  name,
  timed,
  before,
}: {
  exerciseId: string;
  name: string;
  timed: boolean;
  before: string;
}) {
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState<WorkoutLog[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .listWorkouts({ exerciseId })
      .then((result) => {
        if (!cancelled) {
          setLogs(result);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLogs(null);
          setError(err instanceof Error ? err.message : "No se pudo cargar la última vez");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, exerciseId]);

  const session = logs ? previousSession(logs, before) : null;

  return (
    <>
      <button
        type="button"
        className="history-btn"
        aria-label={`Última vez de ${name}`}
        onClick={() => setOpen(true)}
      >
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 4.6V8.2L10.5 9.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
      {open
        ? createPortal(
            <div className="modal-root" role="presentation">
              <button type="button" className="modal-backdrop" aria-label="Cerrar" onClick={() => setOpen(false)} />
              <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="exercise-last-title">
                <p className="eyebrow">Última vez</p>
                <h2 id="exercise-last-title">{name}</h2>
                {loading ? <SkeletonLines count={3} /> : null}
                {error ? <p className="alert">{error}</p> : null}
                {!loading && !error && session ? (
                  <>
                    <p className="lede">{formatDate(session.date)}</p>
                    <ul className="last-sets">
                      {session.sets.map((log) => (
                        <li key={log.id}>
                          <strong>Serie {log.setNumber}</strong>
                          <span>
                            {setLabel(log, timed)}
                            {log.rpe ? ` · esfuerzo ${log.rpe}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
                {!loading && !error && !session ? (
                  <p className="lede">Todavía no hay una vez anterior.</p>
                ) : null}
                <div className="modal-actions">
                  <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
                    Cerrar
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
