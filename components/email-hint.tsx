"use client";

// "Did you mean jane@gmail.com?" under a signup email box when the domain looks misspelled. One tap fixes it.
import { suggestEmail } from "@/lib/email-rules";

export function EmailHint({ email, onUse, className, urgent }: { email: string; onUse: (email: string) => void; className?: string; urgent?: boolean }) {
  const suggestion = /@[^@]+\.[^@]*$/.test(email.trim()) ? suggestEmail(email, { fuzzy: true }) : null;
  if (!suggestion) return null;
  return (
    <p className={className} role="status" style={{ color: urgent ? "var(--mf-down-soft)" : "var(--mf-soft)" }}>
      Did you mean{" "}
      <button
        type="button"
        onClick={() => onUse(suggestion)}
        style={{ padding: 0, border: 0, background: "none", color: "#fff", cursor: "pointer", font: "inherit", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 3 }}
      >
        {suggestion}
      </button>
      ?
    </p>
  );
}

/** The message the server gave for a rejected signup, or a generic one. */
export async function signupErrorFrom(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string; code?: string };
    if (response.status === 400 && data.code?.startsWith("email_") && data.error) return data.error;
  } catch {
    // Not JSON.
  }
  return "Something went wrong. Please try again in a moment.";
}
