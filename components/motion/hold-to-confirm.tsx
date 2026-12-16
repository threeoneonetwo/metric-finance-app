"use client";

// Hold to confirm: for actions that are hard to undo (unsubscribing). Press and hold for a moment while the button fills;
// let go early and it drains back. Works with a mouse, touch and a held Space or Enter key. Screen readers, which can't
// hold, activate it with a normal click, and without JavaScript it is a plain submit button.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { motionOk } from "./use-motion-ok";
import styles from "./motion.module.css";

const HOLD_MS = 1100;
const noop = () => () => {};

export function HoldToConfirm({ children, className = "", hint = "Press and hold" }: { children: ReactNode; className?: string; hint?: string }) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const timer = useRef<number | null>(null);
  const keyDown = useRef(false);
  const lastKeyUp = useRef(0);
  const fired = useRef(false);
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState(false);

  // Only ask for a hold once JavaScript is running (false on the server, true after hydration).
  const enhanced = useSyncExternalStore(noop, () => true, () => false);

  const submit = () => {
    if (fired.current) return;
    fired.current = true;
    setDone(true);
    const button = ref.current;
    button?.form?.requestSubmit(button);
  };

  const start = () => {
    if (fired.current || timer.current) return;
    setHolding(true);
    timer.current = window.setTimeout(submit, motionOk() ? HOLD_MS : 600);
  };
  const stop = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    if (!fired.current) setHolding(false);
  };

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  return (
    <button
      ref={ref}
      type="submit"
      className={`${className} ${styles.hold}`}
      data-holding={holding || done}
      data-done={done}
      style={{ ["--hold-ms" as string]: `${HOLD_MS}ms` }}
      onPointerDown={(event) => { if (event.button === 0) { event.currentTarget.setPointerCapture?.(event.pointerId); start(); } }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if ((event.key === " " || event.key === "Enter") && !event.repeat) { event.preventDefault(); keyDown.current = true; start(); }
        else if (event.key === " " || event.key === "Enter") event.preventDefault();
      }}
      onKeyUp={(event) => { if (event.key === " " || event.key === "Enter") { keyDown.current = false; lastKeyUp.current = Date.now(); stop(); } }}
      onBlur={stop}
      onClick={(event) => {
        if (!enhanced || fired.current) return;
        // A click with no pointer and no held key comes from assistive tech: let it through.
        if (event.detail === 0 && !keyDown.current && !timer.current && Date.now() - lastKeyUp.current > 300) { event.preventDefault(); submit(); return; }
        event.preventDefault();
      }}
    >
      <span className={styles.holdFill} aria-hidden="true" />
      <span className={styles.holdLabel}>
        {children}
        {enhanced && <small>{done ? "Done" : hint}</small>}
      </span>
    </button>
  );
}
