import { useEffect, useState } from "react";
import { gw } from "../gatewav2/api";
import "./EventAgendaPanel.css";

type AgendaSession = {
  id: string;
  title: string;
  description: string;
  sessionType: string;
  stage: string;
  speaker: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
};

type Agenda = { timezone: string; sessions: AgendaSession[] };

export default function EventAgendaPanel({ eventId }: { eventId: string }) {
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void gw<Agenda>(`/api/gatewav2/events/${encodeURIComponent(eventId)}/agenda`)
      .then((result) => { if (active) setAgenda(result); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load the event schedule.");
      });
    return () => { active = false; };
  }, [eventId]);

  return (
    <section className="event-agenda" aria-labelledby="event-agenda-heading">
      <header className="event-agenda-header">
        <div>
          <p className="event-agenda-kicker">PLAN YOUR VISIT</p>
          <h2 id="event-agenda-heading">Event schedule</h2>
        </div>
        {agenda && <span>{agenda.sessions.length} sessions · {agenda.timezone}</span>}
      </header>
      {agenda?.sessions.length ? (
        <ol className="event-agenda-list">
          {agenda.sessions.map((session) => (
            <li key={session.id} className="event-agenda-item">
              <time dateTime={session.startsAt}>
                {new Intl.DateTimeFormat(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: session.timezone || agenda.timezone,
                }).format(new Date(session.startsAt))}
              </time>
              <div>
                <p className="event-agenda-kind">{session.sessionType}</p>
                <h3>{session.title}</h3>
                {session.stage && <p>Stage: {session.stage}</p>}
                {session.speaker && <p>Speaker/performer: {session.speaker}</p>}
                {session.description && <p>{session.description}</p>}
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="event-agenda-empty">The organizer has not published an agenda yet.</p>}
      {error && <p className="event-agenda-error" role="alert">{error}</p>}
    </section>
  );
}
