/* A number filter: a small chart of how the lines spread, and a range pulled over it by its two ends. */
import type { TFilter } from "./rules.ts";

const BINS = 20;

export function Range({ values, f, set }: { values: number[]; f: TFilter; set(p: Pick<TFilter, "op" | "v">): void }) {
  const low = values.length ? Math.floor(Math.min(...values)) : 0,
    high = Math.max(low + 1, values.length ? Math.ceil(Math.max(...values)) : 100),
    held = [f.v].flat().filter(Boolean).map(Number),
    from = f.op === "lte" ? low : (held[0] ?? low),
    to = f.op === "lte" ? (held[0] ?? high) : f.op === "bt" ? (held[1] ?? high) : high,
    step = (high - low) / BINS,
    bins = Array.from({ length: BINS }, (_, i) => ({
      at: low + i * step,
      n: values.filter(v => v >= low + i * step && (v < low + (i + 1) * step || i === BINS - 1)).length
    })),
    most = Math.max(1, ...bins.map(b => b.n));
  function pull(a: number, b: number) {
    const [x, y] = a > b ? [b, a] : [a, b];
    if (x > low && y < high) set({ op: "bt", v: [String(x), String(y)] });
    else if (y < high) set({ op: "lte", v: String(y) });
    else set({ op: "gte", v: x > low ? String(x) : "" });
  }
  return (
    <div className="mt-hist">
      <div className="mt-bars" aria-hidden="true">
        {bins.map(b => (
          <i
            key={b.at}
            className={b.at + step > from && b.at <= to ? "on" : ""}
            style={{ height: `${Math.max(b.n ? 8 : 2, (b.n / most) * 100)}%` }}
          />
        ))}
      </div>
      <div className="mt-pull">
        {(["From", "To"] as const).map((label, end) => (
          <input
            key={label}
            type="range"
            aria-label={label}
            data-mt-range={end}
            min={low}
            max={high}
            value={end ? to : from}
            onChange={e => pull(end ? from : Number(e.target.value), end ? Number(e.target.value) : to)}
          />
        ))}
      </div>
      <div className="mt-ends">
        {(["From", "To"] as const).map((label, end) => (
          <label key={label}>
            {label}
            <input
              inputMode="numeric"
              value={end ? (to === high ? "" : to) : from === low ? "" : from}
              placeholder={String(end ? high : low)}
              onChange={e => {
                const n = e.target.value === "" ? (end ? high : low) : Number(e.target.value);
                if (!Number.isNaN(n)) pull(end ? from : n, end ? n : to);
              }}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
