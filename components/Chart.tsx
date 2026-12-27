export function Chart({ data }: { data: number[] }) {
  const max = Math.max(10, ...data);
  const d = data
    .map(
      (n, i) =>
        (i === 0 ? "M" : "L") +
        (i * 600) / Math.max(data.length - 1, 1) +
        "," +
        (115 - (105 * n) / max),
    )
    .join(" ");
  return (
    <div className="chart">
      <small>{max} WPM</small>
      <svg
        viewBox="0 0 600 120"
        preserveAspectRatio="none"
        aria-label="Typing speed history"
      >
        {[10, 45, 80, 115].map((y) => (
          <path
            key={y}
            d={"M0 " + y + " H600"}
            stroke="currentColor"
            opacity=".13"
          />
        ))}
        <path
          d={d}
          stroke="#ff501a"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
          fill="none"
        />
        {data.map((v, i) => (
          <circle
            key={i}
            cx={(i * 600) / Math.max(data.length - 1, 1)}
            cy={115 - (105 * v) / max}
            r="3"
            fill="#ff501a"
          >
            <title>{v} WPM</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
