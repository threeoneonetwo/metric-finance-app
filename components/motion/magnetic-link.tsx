"use client";

// An <a> that leans toward the mouse (see useMagnetic). For call to action links inside server or client components.
import { useRef, type AnchorHTMLAttributes } from "react";
import { useMagnetic } from "./magnetic";

export function MagneticLink(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const ref = useRef<HTMLAnchorElement | null>(null);
  useMagnetic(ref);
  return <a ref={ref} {...props} />;
}
