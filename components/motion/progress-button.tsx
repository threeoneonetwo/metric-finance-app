"use client";

// Button to progress: on submit the label slides away and the button itself fills like a progress bar, then lands on a
// check. The fill creeps toward 90% while we wait and jumps to 100% when the request is done.
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Check } from "lucide-react";
import styles from "./motion.module.css";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  state: "idle" | "busy" | "done";
  busyLabel: ReactNode;
  doneLabel: ReactNode;
};

export const ProgressButton = forwardRef<HTMLButtonElement, Props>(function ProgressButton(
  { state, busyLabel, doneLabel, children, className = "", ...rest },
  ref,
) {
  return (
    <button ref={ref} {...rest} className={`${className} ${styles.progress}`} data-state={state} aria-busy={state === "busy"}>
      <span className={styles.progressFill} aria-hidden="true" />
      <span className={styles.progressLayer} data-layer="idle" aria-hidden={state !== "idle"}>{children}</span>
      <span className={styles.progressLayer} data-layer="busy" aria-hidden={state !== "busy"}>{busyLabel}</span>
      <span className={styles.progressLayer} data-layer="done" aria-hidden={state !== "done"}>
        <Check size={16} strokeWidth={3} className={styles.progressCheck} /> {doneLabel}
      </span>
    </button>
  );
});
