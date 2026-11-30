"use client";

import { UiIcon } from "@/components/ui/icon";
import { useRef, useState, type FormEvent } from "react";
import styles from "@/app/careers/careers.module.css";

export function ApplicationForm({ role, endpoint, preview }: { role: string; endpoint: string; preview: boolean }) {
  const busy = useRef(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const fields = new FormData(event.currentTarget);
    busy.current = true;
    setSending(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", body: new URLSearchParams(Object.fromEntries(fields) as Record<string, string>),
        credentials: "omit", signal: AbortSignal.timeout(25000),
      });
      const data = await response.json();
      if (!response.ok || !data.ok || typeof data.reference !== "string") {
        setError(data.error || "We couldn’t confirm your application. Please try again.");
        return;
      }
      setReceipt(data.reference);
    } catch {
      setError("We couldn’t confirm your submission. Please retry with the same details.");
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return <section className={styles.apply} aria-labelledby="application-title">
    <h2 id="application-title">{receipt ? "Application received." : "Your application"}</h2>
    {receipt ? <div role="status">
      <p>{preview ? "Local preview saved. Both emails are in the local test outbox." : "We’ve saved your application. Look for a confirmation email from APĀR."}</p>
      <p>Reference <strong>{receipt}</strong></p>
    </div> : <form action={endpoint} method="post" onSubmit={apply}>
      <input type="hidden" name="role" value={role} />
      <label>Your name<input name="name" autoComplete="name" required maxLength={100} /></label>
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>Portfolio or work sample link<input name="portfolio" type="url" placeholder="https://" required maxLength={1500} /></label>
      <label>Your contribution<textarea name="note" rows={3} required maxLength={2000} placeholder="Tell us what you did on the project." /></label>
      <div hidden aria-hidden="true"><label>Leave this blank<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <p className={styles.notice}>{preview ? "Local preview. The application and emails are saved on this computer." : "We’ll use these details to review your application and email your confirmation."}</p>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={sending}>{sending ? "Submitting…" : "Submit application"} <span aria-hidden="true"><UiIcon name="arrow-right" /></span></button>
    </form>}
  </section>;
}
