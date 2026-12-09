// The daily brief is paused (December 2026) and resumes on its own once a new reader signs up. Until a real person
// (not one of our own or test addresses) confirms their email after PAUSED_SINCE, the 5 PM send and the first brief
// on confirmation do nothing, so no brief emails go out. That new reader's confirmation lifts the pause: they get their
// first brief straight away and everyone gets the 5 PM brief from then on.
// Signup confirmations and sign in links still send, because a person asks for those.
import { listActiveSubscribers } from "@/db/subscribers";
import { isInternalEmail } from "@/lib/analytics-server";

export const PAUSED_SINCE = new Date("2026-12-09T00:00:00Z");

/** Set to true to keep the brief paused even after a new signup. */
const HOLD_PAUSE = false;

export async function briefsPaused(): Promise<boolean> {
  if (HOLD_PAUSE) return true;
  const active = await listActiveSubscribers();
  const newReader = active.some(
    (subscriber) => subscriber.verifiedAt && subscriber.verifiedAt > PAUSED_SINCE && !isInternalEmail(subscriber.email),
  );
  return !newReader;
}
