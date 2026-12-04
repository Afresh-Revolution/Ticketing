import { createPortal } from 'react-dom';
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

export default function EventPulsePanel({ eventId, coverImage }: { eventId: string; coverImage?: string }) {
  const presentationRef = useRef<HTMLDialogElement>(null);
  const presentationButtonRef = useRef<HTMLButtonElement>(null);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [question, setQuestion] = useState("");
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementBody, setAnnouncementBody] = useState("");
  const [announcementKind, setAnnouncementKind] = useState<"update" | "logistics">("update");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const normalizedOptions = pollOptions.map(option => option.trim());
  const duplicateOptions = new Set(normalizedOptions.map(option => option.toLowerCase())).size !== normalizedOptions.length;
  const validPoll = pollQuestion.trim().length >= 5 && pollOptions.length >= 2 && pollOptions.length <= 8 && normalizedOptions.every(Boolean) && !duplicateOptions;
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
    if (!isPresentation) return;
    presentationRef.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      presentationButtonRef.current?.focus();
    };
  }, [isPresentation]);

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
    <section className="event-pulse" aria-labelledby="event-pulse-heading">
      <header className="event-pulse-head">
        <div>
          <p className="event-pulse-kicker">LIVE EVENT HUB</p>
          <h2 id="event-pulse-heading">Pulse</h2>
        </div>
        <span className={pulse?.event.isLive ? "event-pulse-live" : "event-pulse-updates"} aria-live="polite">
          {pulse?.event.isLive ? "LIVE" : "EVENT UPDATES"}
        </span>
        <button ref={presentationButtonRef} className="event-pulse-secondary" disabled={!pulse} onClick={() => setIsPresentation(true)} title="Show announcements, poll results and approved questions on a venue screen">Presentation mode</button>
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
        if (!validPoll) return;
        void run(async () => {
          await gw(`${base}/polls`, {
            method: "POST",
            body: JSON.stringify({ question: pollQuestion.trim(), options: normalizedOptions }),
          });
          setPollQuestion("");
          setPollOptions(["", ""]);
        }, "Audience poll created.");
      }}>
        <h3 className="event-pulse-subheading">Create audience poll</h3>
        <label>Question <input value={pollQuestion} maxLength={240} disabled={busy} onChange={(event) => setPollQuestion(event.target.value)} /></label>
        <p className="event-pulse-muted">Add 2?8 different answer options.</p>
        {pollOptions.map((option, index) => <div className="event-pulse-option-row" key={index}>
          <label>Option {index + 1}<input value={option} required maxLength={160} disabled={busy} onChange={event => setPollOptions(current => current.map((value, i) => i === index ? event.target.value : value))} /></label>
          {pollOptions.length > 2 && <button type="button" className="event-pulse-secondary" disabled={busy} aria-label={`Remove option ${index + 1}`} onClick={() => setPollOptions(current => current.filter((_, i) => i !== index))}>Remove</button>}
        </div>)}
        {duplicateOptions && normalizedOptions.every(Boolean) && <p className="event-pulse-muted" role="status">Each answer option must be different.</p>}
        <div className="event-pulse-form-actions">
          <button type="button" className="event-pulse-secondary" disabled={busy || pollOptions.length >= 8} onClick={() => setPollOptions(current => [...current, ""])}>Add option</button>
          <button disabled={busy || !validPoll}>Create poll</button>
        </div>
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
        <div className="event-pulse-form-actions">
        <button type="button" className="event-pulse-secondary" disabled={busy} onClick={() => setAnnouncementKind((kind) => kind === "update" ? "logistics" : "update")}>
          Type: {announcementKind}
        </button>
        <button disabled={busy || !announcementTitle.trim() || !announcementBody.trim()}>Publish update</button>
        </div>
      </form>}
      {message && <p className="event-pulse-status" role="status">{message}</p>}
      {isPresentation && createPortal(<dialog ref={presentationRef} className="event-pulse-presentation" aria-label="Event Pulse presentation" onCancel={() => setIsPresentation(false)} onClose={() => setIsPresentation(false)}>
        <button autoFocus className="event-pulse-secondary event-pulse-exit" onClick={() => setIsPresentation(false)}>Exit presentation</button>
        <p className="event-pulse-muted">Live display for venue screens: announcements, poll results and approved questions.</p>
        {message && <p className="event-pulse-status" role="alert">{message}</p>}
        <header className="event-pulse-presentation-header">
        {coverImage && <img className="event-pulse-presentation-cover" src={coverImage} alt={`${pulse?.event.title || 'Event'} cover`} />}
        <div>
        <p className="event-pulse-kicker">GATEWAV PULSE · {pulse?.event.isLive ? "LIVE NOW" : "EVENT UPDATES"}</p>
        <h1>{pulse?.event.title || "Event Pulse"}</h1>
        </div>
        </header>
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
          {pulse?.questions.filter(item => !item.status || item.status === 'approved').map(item => <article key={item.id}><p className="event-pulse-kicker">AUDIENCE QUESTION</p><h2>{item.body}</h2><p>{item.votes} votes</p></article>)}
          {!pulse?.announcements.length && !pulse?.polls.length && !pulse?.questions.some(item => !item.status || item.status === 'approved') && <article><h2>Waiting for event updates</h2><p>Published announcements, polls and approved questions will appear here automatically.</p></article>}
        </div>
      </dialog>, document.body)}
    </section>
  );
}
