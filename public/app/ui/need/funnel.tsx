/* The six steps of a need's people in one strip: how many reached each, the share of the step before, the ribbon that narrows with
   them and the faces of those who stand at that step now. A press shows the people of the step and further in the table. */
import { useLayoutEffect, useRef, useState } from "react";
import type { App, Need, Person } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { Count, Html } from "../../_kit/react/kit.tsx";
import { O01NEEDPAGE as P } from "../screen-need.ts";

const FACES = 5;

/** the outline of the ribbon over `w` pixels: a flat run for each step and a soft slope between two */
function ribbon(counts: number[], w: number, H: number) {
  const top = counts[0] || 1,
    hs = counts.map(v => (v ? Math.max(5, Math.sqrt(v / top) * H) : 1.5)),
    cw = w / counts.length,
    r = (x: number) => Math.round(x * 10) / 10;
  let a = `M0 ${r((H - hs[0]) / 2)}`,
    b = "";
  hs.forEach((v, i) => {
    const x = (i + 1) * cw,
      k = Math.min(30, cw * 0.24),
      y = (H - v) / 2;
    if (i < counts.length - 1) {
      const y2 = (H - hs[i + 1]) / 2;
      a += `H${r(x - k)}C${r(x)} ${r(y)} ${r(x)} ${r(y2)} ${r(x + k)} ${r(y2)}`;
      b = `H${r(x + k)}C${r(x)} ${r(H - y2)} ${r(x)} ${r(H - y)} ${r(x - k)} ${r(H - y)}${b}`;
    } else a += `H${w}V${r(H - y)}`;
  });
  return `${a}${b}H0Z`;
}

function Band({ counts }: { counts: number[] }) {
  const box = useRef<HTMLDivElement>(null),
    [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new ResizeObserver(() => setW(el.clientWidth));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <div ref={box} className="nd-band" aria-hidden="true">
      {w ? (
        <svg width={w} height="38">
          <title>Ribbon of the steps</title>
          <defs>
            <linearGradient id="nd-blue">
              <stop stopColor="var(--blue)" stopOpacity="0.68" />
              <stop offset="1" stopColor="var(--blue)" />
            </linearGradient>
          </defs>
          <path d={ribbon(counts, w, 38)} fill="url(#nd-blue)" />
        </svg>
      ) : null}
    </div>
  );
}

export function Funnel({ K, n }: { K: App; n: Need }) {
  const { c, found, by } = P.figures(n),
    { step } = P.Q,
    ranked = P.ranked(),
    here = (i: number): Person[] => ranked.filter(p => !P.skipped(p) && P.stepOf(p) === i),
    share = (i: number) => (i && c[i - 1] && c[i] ? `${Math.round((100 * c[i]) / c[i - 1])}%` : "");
  return (
    <section className="nd-fun" aria-label="Funnel" data-s-funnel="">
      <Band counts={c} />
      {P.STEPS.map((l, i) => {
        const faces = here(i);
        return (
          <Hit
            label={[l, c[i], share(i)].filter(x => x !== "").join(" ")}
            key={l}
            className={`nd-st6 ${step === i ? "on" : ""}`}
            aria-pressed={step === i}
            data-s-step={i}
            data-s-sourced={!i && found ? found : undefined}
            data-tip={!i && found ? `Found by ${by} ${by === 1 ? "search" : "searches"}` : undefined}
            onClick={() => P.pickStep(i)}
          >
            {/* a button lays its own spans out: the three lines of a step are placed by this one */}
            <span className="nd-cell">
              <span className="l">{l}</span>
              <span className="v">
                <Count n={c[i]} run={0} />
                <small>{share(i)}</small>
              </span>
              <span className="nd-faces">
                {faces.slice(0, FACES).map(p => (
                  <Html key={K.idx(p)} html={K.av(p, 18)} />
                ))}
                {faces.length > FACES ? <b>+{faces.length - FACES}</b> : null}
              </span>
            </span>
          </Hit>
        );
      })}
    </section>
  );
}
