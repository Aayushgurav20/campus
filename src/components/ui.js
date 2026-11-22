export function Container({ className = "", children }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 ${className}`}>{children}</div>;
}

export function PageTitle({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        {eyebrow ? (
          <p className="font-pixel inline-flex items-center rounded-md border-2 border-[var(--border)] bg-[var(--coin)] px-2.5 py-1 text-[10px] uppercase tracking-wide text-[var(--foreground)] shadow-[2px_2px_0_var(--border)]">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--foreground)] sm:text-3xl">{title}</h1>
        {description ? <p className="max-w-3xl text-sm leading-6 text-[var(--muted)] sm:text-[15px] font-medium">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Card({ title, description, actions, children, className = "" }) {
  return (
    <section
      className={`rounded-2xl border-[3px] border-[var(--border)] bg-[var(--surface)] p-4 shadow-[4px_4px_0_var(--border)] sm:p-5 ${className}`}
    >
      {(title || description || actions) && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            {title ? <h2 className="text-base font-extrabold text-[var(--foreground)]">{title}</h2> : null}
            {description ? <p className="text-sm leading-6 text-[var(--muted)] font-medium">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
      )}
      {children}
    </section>
  );
}

const badgeStyles = {
  gray: "bg-[var(--surface-muted)] text-[var(--foreground)] border-[var(--border-soft)]",
  green: "bg-[var(--accent-soft)] text-[var(--foreground)] border-[var(--border)]",
  amber: "bg-[var(--brand-soft)] text-[var(--foreground)] border-[var(--border)]",
  red: "bg-[var(--brand-soft)] text-[var(--foreground)] border-[var(--border)]",
  blue: "bg-[var(--accent-soft)] text-[var(--foreground)] border-[var(--border)]",
  teal: "bg-[var(--accent-soft)] text-[var(--foreground)] border-[var(--border)]",
};

export function Badge({ tone = "gray", children }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border-2 px-2.5 py-1 text-xs font-bold shadow-[2px_2px_0_var(--border)] ${badgeStyles[tone] || badgeStyles.gray}`}
    >
      {children}
    </span>
  );
}

export function KeyValue({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <dt className="text-sm font-semibold text-[var(--muted)]">{label}</dt>
      <dd className="text-right text-sm font-extrabold text-[var(--foreground)]">{value}</dd>
    </div>
  );
}

export function ProgressBar({ value = 0, tone = "teal", label }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const fill = {
    teal: "bg-[var(--accent)]",
    green: "bg-[var(--accent)]",
    blue: "bg-[var(--accent)]",
    amber: "bg-[var(--brand)]",
    red: "bg-[var(--brand)]",
  }[tone] || "bg-[var(--accent)]";
  return (
    <div>
      {label ? (
        <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--muted)]">
          <span>{label}</span>
          <span className="font-extrabold text-[var(--foreground)]">{pct}%</span>
        </div>
      ) : null}
      <div className="h-3 w-full overflow-hidden rounded-md border-2 border-[var(--border)] bg-[var(--surface-muted)]">
        <div className={`h-full ${fill}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
