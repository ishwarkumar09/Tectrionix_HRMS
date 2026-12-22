type ChartPoint = {
  label: string;
  value: number;
};

function maxValue(points: ChartPoint[]) {
  return Math.max(1, ...points.map((point) => point.value));
}

export function ChartCard({
  title,
  description,
  children,
  empty,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  empty?: boolean;
}) {
  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-foreground">{title}</h2>
      {description ? (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      ) : null}
      <div className="mt-4">
        {empty ? (
          <p className="text-sm text-muted-foreground">No data for this period.</p>
        ) : (
          children
        )}
      </div>
    </article>
  );
}

export function BarChart({
  points,
  valueLabel = "Count",
}: {
  points: ChartPoint[];
  valueLabel?: string;
}) {
  const max = maxValue(points);
  return (
    <div className="space-y-3" role="img" aria-label={valueLabel}>
      {points.map((point) => (
        <div key={point.label} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-muted-foreground" title={point.label}>
            {point.label}
          </span>
          <div className="h-2 overflow-hidden rounded-full bg-background">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${(point.value / max) * 100}%` }}
            />
          </div>
          <span className="tabular-nums text-foreground">{point.value}</span>
        </div>
      ))}
    </div>
  );
}

export function LineChart({
  points,
  valueLabel = "Trend",
}: {
  points: ChartPoint[];
  valueLabel?: string;
}) {
  const width = 320;
  const height = 140;
  const max = maxValue(points);
  const coords = points.map((point, index) => {
    const x = points.length === 1 ? width / 2 : (index / (points.length - 1)) * (width - 16) + 8;
    const y = height - 16 - (point.value / max) * (height - 32);
    return { ...point, x, y };
  });
  const path = coords
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full text-primary"
        role="img"
        aria-label={valueLabel}
      >
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
        {coords.map((point) => (
          <circle key={point.label} cx={point.x} cy={point.y} r="3" fill="currentColor">
            <title>{`${point.label}: ${point.value}`}</title>
          </circle>
        ))}
      </svg>
      <div className="mt-2 flex justify-between gap-2 text-[11px] text-muted-foreground">
        {points.map((point) => (
          <span key={point.label} className="truncate">
            {point.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function DonutChart({
  points,
}: {
  points: ChartPoint[];
}) {
  const total = points.reduce((sum, point) => sum + point.value, 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const segments = points.map((point, index) => {
    const length = total === 0 ? 0 : (point.value / total) * circumference;
    const offset = points
      .slice(0, index)
      .reduce((sum, item) => sum + (total === 0 ? 0 : (item.value / total) * circumference), 0);
    return { point, length, offset };
  });

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <svg viewBox="0 0 120 120" className="h-32 w-32 text-foreground" role="img" aria-label="Distribution">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="12" />
        {segments.map(({ point, length, offset }, index) => (
          <circle
            key={point.label}
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeOpacity={1 - index * 0.18}
            strokeWidth="12"
            strokeDasharray={`${length} ${circumference - length}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 60 60)"
          >
            <title>{`${point.label}: ${point.value}`}</title>
          </circle>
        ))}
        <text x="60" y="64" textAnchor="middle" className="fill-foreground text-sm font-semibold">
          {total}
        </text>
      </svg>
      <ul className="space-y-1 text-sm">
        {points.map((point) => (
          <li key={point.label} className="flex justify-between gap-6">
            <span className="text-muted-foreground">{point.label}</span>
            <span className="tabular-nums">{point.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
