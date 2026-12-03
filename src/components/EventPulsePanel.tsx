import { useCallback, useEffect, useRef, useState } from "react";
import { gw } from "../gatewav2/api";
import "./EventPulsePanel.css";

type Announcement = { id: string; title: string; body: string; kind: "update" | "logistics"; createdAt: string };
type Question = { id: string; body: string; createdAt: string; votes: number; hasVoted: boolean; status?: string };
type Poll = { id: string; question: string; status: "open" | "closed"; closesAt?: string | null; options: { id: string; label: string; votes: number; hasVoted: boolean }[] };
type Pulse = {
  event: { id: string; title: string; isLive: boolean };
  canManage: boolean;
  announcements: Announcement[];
  questions: Question[];
  polls: Poll[];
};

export default function EventPulsePanel({ eventId }: { eventId: string }) {
  const pulseRef = useRef<HTMLElement>(null);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [question, setQuestion] = useState("");
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementBody, setAnnouncementBody] = useState("");
  const [announcementKind, setAnnouncementKind] = useState<"update" | "logistics">("update");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptionA, setPollOptionA] = useState("");
  const [pollOptionB, setPollOptionB] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isPresentation, setIsPresentation] = useState(false);

  const load = useCallback(async () => {
    setPulse(await gw<Pulse>(`/api/gatewav2/events/${encodeURIComponent(eventId)}/pulse`));
  }, [eventId]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const next = await gw<Pulse>(`/api/gatewav2/events/${encodeURIComponent(eventId)}/pulse`);
        if (active) setPulse(next);
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "Could not load event updates.");
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [eventId]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) setIsPresentation(false);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  async function run(work: () => Promise<void>, success?: string) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await work();
      await load();
      if (success) setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update Pulse.");
    } finally {
      setBusy(false);
    }
  }

  const base = `/api/gatewav2/events/${encodeURIComponent(eventId)}/pulse`;
  return (
    <section ref={pulseRef} className={`event-pulse${isPresentation ? " event-pulse-is-presenting" : ""}`} aria-labelledby="event-pulse-heading">
      <header className="event-pulse-head">
        <div>
          <p className="event-pulse-kicker">LIVE EVENT HUB</p>
          <h2 id="event-pulse-heading">Pulse</h2>
        </div>
        <span className={pulse?.event.isLive ? "event-pulse-live" : "event-pulse-updates"} aria-live="polite">
          {pulse?.event.isLive ? "LIVE" : "EVENT UPDATES"}
        </span>
        <button className="event-pulse-secondary" disabled={!pulse} onClick={() => {
          setIsPresentation(true);
          const element = pulseRef.current;
          if (element?.requestFullscreen) {
            void element.requestFullscreen().catch((error: unknown) => {
              setMessage(error instanceof Error ? `Fullscreen unavailable: ${error.message}` : "Fullscreen unavailable; presentation view remains open.");
            });
          }
        }}>Presentation mode</button>
      </header>
      <div className="event-pulse-feed">
        {pulse?.announcements.map((item) => (
          <article className="event-pulse-card" key={item.id}>
            <p className="event-pulse-kicker">{item.kind === "logistics" ? "LOGISTICS" : "ANNOUNCEMENT"}</p>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
            {pulse.canManage && <button className="event-pulse-secondary" disabled={busy} onClick={() => void run(
              () => gw(`${base}/announcements/${encodeURIComponent(item.id)}/archive`, { method: "POST", body: JSON.stringify({}) }),
              "Update archived.",
            )}>Archive update</button>}
          </article>
        ))}
        {!pulse?.announcements.length && <p className="event-pulse-muted">No current announcements.</p>}
      </div>
      <h3 className="event-pulse-subheading">Audience polls</h3>
      <div className="event-pulse-feed">
        {pulse?.polls.map((poll) => (
          <article className="event-pulse-question" key={poll.id}>
            <p>{poll.question}{poll.status === "closed" ? " · Closed" : ""}</p>
            <div className="event-pulse-actions">
              {poll.options.map((option) => (
                <button key={option.id} className="event-pulse-secondary" disabled={busy || poll.status !== "open"} onClick={() => void run(
                  () => gw(`${base}/polls/${encodeURIComponent(poll.id)}/vote`, { method: "POST", body: JSON.stringify({ optionId: option.id }) }),
                )}>{option.hasVoted ? "Selected · " : ""}{option.label} · {option.votes}</button>
              ))}
              {pulse.canManage && poll.status === "open" && <button className="event-pulse-secondary" disabled={busy} onClick={() => void run(
                () => gw(`${base}/polls/${encodeURIComponent(poll.id)}/close`, { method: "POST", body: JSON.stringify({}) }),
                "Poll closed.",
              )}>Close poll</button>}
            </div>
          </article>
        ))}
        {!pulse?.polls.length && <p className="event-pulse-muted">No current polls.</p>}
      </div>
      <h3 className="event-pulse-subheading">Questions for the organizers</h3>
      <div className="event-pulse-feed">
        {pulse?.questions.map((item) => (
          <article className="event-pulse-question" key={item.id}>
            <p>{item.body}</p>
            <div className="event-pulse-actions">
              <button className="event-pulse-secondary" disabled={busy} onClick={() => void run(
                () => gw(`${base}/questions/${encodeURIComponent(item.id)}/vote`, {
                  method: item.hasVoted ? "DELETE" : "POST",
                }),
              )}>{item.hasVoted ? "Upvoted" : "Upvote"} · {item.votes}</button>
              {item.status === "pending" && pulse.canManage && <>
                <button className="event-pulse-secondary" disabled={busy} onClick={() => void run(
                  () => gw(`${base}/questions/${encodeURIComponent(item.id)}/moderation`, { method: "POST", body: JSON.stringify({ status: "approved" }) }),
                  "Question approved.",
                )}>Approve</button>
                <button className="event-pulse-secondary" disabled={busy} onClick={() => void run(
                  () => gw(`${base}/questions/${encodeURIComponent(item.id)}/moderation`, { method: "POST", body: JSON.stringify({ status: "rejected" }) }),
                  "Question rejected.",
                )}>Reject</button>
              </>}
            </div>
          </article>
        ))}
        {!pulse?.questions.length && <p className="event-pulse-muted">No approved questions yet.</p>}
      </div>
      <form className="event-pulse-form" onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          await gw(`${base}/questions`, { method: "POST", body: JSON.stringify({ body: question }) });
          setQuestion("");
        }, "Question submitted for moderator review.");
      }}>
        <label>Ask a question <textarea value={question} maxLength={500} minLength={5} disabled={busy} onChange={(event) => setQuestion(event.target.value)} /></label>
        <button disabled={busy || question.trim().length < 5}>Send for review</button>
      </form>
      {pulse?.canManage && <form className="event-pulse-form" onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          await gw(`${base}/polls`, {
            method: "POST",
            body: JSON.stringify({ question: pollQuestion, options: [pollOptionA, pollOptionB] }),
          });
          setPollQuestion("");
          setPollOptionA("");
          setPollOptionB("");
        }, "Audience poll created.");
      }}>
        <h3 className="event-pulse-subheading">Create audience poll</h3>
        <label>Question <input value={pollQuestion} maxLength={240} disabled={busy} onChange={(event) => setPollQuestion(event.target.value)} /></label>
        <label>Option 1 <input value={pollOptionA} maxLength={160} disabled={busy} onChange={(event) => setPollOptionA(event.target.value)} /></label>
        <label>Option 2 <input value={pollOptionB} maxLength={160} disabled={busy} onChange={(event) => setPollOptionB(event.target.value)} /></label>
        <button disabled={busy || pollQuestion.trim().length < 5 || !pollOptionA.trim() || !pollOptionB.trim()}>Create poll</button>
      </form>}
      {pulse?.canManage && <form className="event-pulse-form" onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          await gw(`${base}/announcements`, {
            method: "POST",
            body: JSON.stringify({ title: announcementTitle, body: announcementBody, kind: announcementKind }),
          });
          setAnnouncementTitle("");
          setAnnouncementBody("");
        }, "Event update published.");
      }}>
        <h3 className="event-pulse-subheading">Organizer update</h3>
        <label>Title <input value={announcementTitle} maxLength={160} disabled={busy} onChange={(event) => setAnnouncementTitle(event.target.value)} /></label>
        <label>Announcement <textarea value={announcementBody} maxLength={2000} disabled={busy} onChange={(event) => setAnnouncementBody(event.target.value)} /></label>
        <button type="button" className="event-pulse-secondary" disabled={busy} onClick={() => setAnnouncementKind((kind) => kind === "update" ? "logistics" : "update")}>
          Type: {announcementKind}
        </button>
        <button disabled={busy || !announcementTitle.trim() || !announcementBody.trim()}>Publish update</button>
      </form>}
      {message && <p className="event-pulse-status" role="status">{message}</p>}
      {isPresentation && <div className="event-pulse-presentation" role="dialog" aria-modal="true" aria-label="Event Pulse presentation">
        <button className="event-pulse-secondary event-pulse-exit" onClick={async () => {
          try {
            if (document.fullscreenElement) await document.exitFullscreen();
            setIsPresentation(false);
          } catch (error) {
            setMessage(error instanceof Error ? `Could not exit fullscreen: ${error.message}` : "Could not exit fullscreen.");
          }
        }}>Exit presentation</button>
        {message && <p className="event-pulse-status" role="alert">{message}</p>}
        <p className="event-pulse-kicker">GATEWAV PULSE · {pulse?.event.isLive ? "LIVE NOW" : "EVENT UPDATES"}</p>
        <h1>{pulse?.event.title || "Event Pulse"}</h1>
        <div className="event-pulse-presentation-grid">
          {pulse?.announcements.map((item) => <article key={item.id}>
            <p className="event-pulse-kicker">{item.kind === "logistics" ? "LOGISTICS" : "ANNOUNCEMENT"}</p>
            <h2>{item.title}</h2><p>{item.body}</p>
          </article>)}
          {pulse?.polls.map((poll) => <article key={poll.id}>
            <p className="event-pulse-kicker">{poll.status === "open" ? "AUDIENCE POLL" : "POLL CLOSED"}</p>
            <h2>{poll.question}</h2>
            {poll.options.map((option) => {
              const total = poll.options.reduce((sum, item) => sum + item.votes, 0);
              const percent = total ? Math.round(option.votes * 100 / total) : 0;
              return <div key={option.id} className="event-pulse-result">
                <span>{option.label}</span><strong>{percent}% · {option.votes}</strong>
                <span className="event-pulse-result-bar"><span style={{ width: `${percent}%` }} /></span>
              </div>;
            })}
          </article>)}
        </div>
      </div>}
    </section>
  );
}
