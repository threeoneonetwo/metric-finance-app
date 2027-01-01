export function MetricWordmark({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <span
      className={className}
      style={{
        fontFamily: "var(--font-display), Arial, Helvetica, sans-serif",
        fontWeight: 800,
        letterSpacing: "-0.03em",
        whiteSpace: "nowrap",
        color: "var(--mf-white)",
        ...style,
      }}
    >
      Metric Finance
    </span>
  );
}
