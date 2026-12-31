/* The scale of one criterion: a strip of cells, the best first. A must and a question of a call have fixed cells; a scored one has the
   levels a person writes, each worth 1 to 10 points. */
import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Icon } from "../../_kit/react/kit.tsx";
import { Held } from "./assess-held.tsx";
import { type Criterion9, type Level9, limits, ordered } from "./assess-types.ts";

/* a level is known by its place: its points change under the person's hand, and the cell must stay */
const PLACES = "abcdefghijk";

const Fixed = ({ cells }: { cells: [string, string, number][] }) => (
  <div className="as-scale" data-as-fixed="">
    {cells.map(([title, said, depth], i) => (
      <div key={PLACES[i]} className="as-lv" style={{ "--as-depth": depth }}>
        <b>{title}</b>
        <p>{said}</p>
      </div>
    ))}
  </div>
);

/* shown where nothing is written yet; it is kept from the first word typed in it */
const BLANK: Level9[] = [10, 7, 3, 1].map(s => ({ s, t: "" }));

export function Scale(props: { c: Criterion9; readOnly?: boolean; onLevels: (levels: Level9[]) => void }) {
  const { c, readOnly, onLevels } = props;
  if (c.kind === "must")
    return (
      <Fixed
        cells={[
          ["Met", "Passes", 9],
          ["Not met", "Ranked below everyone who passes", 1]
        ]}
      />
    );
  if (c.kind === "ask")
    return (
      <Fixed
        cells={[
          ["Yes", "Passes", 7],
          ["No", c.callMust ? "Fails the need" : "Shown on the person, the score stays", 1]
        ]}
      />
    );
  const levels = c.levels?.length ? c.levels : BLANK;
  const free = [7, 4, 6, 3, 8, 5, 9, 2, 1, 10].find(s => !levels.some(l => l.s === s)),
    put = (i: number, change: Partial<Level9>) => onLevels(levels.map((l, k) => (k === i ? { ...l, ...change } : l)));
  return (
    <div className="as-scale" data-say="need:levels">
      {levels.map((l, i) => {
        const [low, high] = limits(levels, i),
          n = c.counts?.[i] ?? 0;
        return (
          /* the text stays in its cell while the points change */
          <div key={PLACES[i]} className="as-lv" style={{ "--as-depth": l.s }} data-as-level={l.s}>
            <header>
              <b>{l.s}</b>
              <span className="as-lv-p" hidden={readOnly}>
                <Button
                  size="sm"
                  variant="ghost"
                  label="One point less"
                  icon={<Icon name="minus" size={12} />}
                  isIconOnly
                  isDisabled={l.s <= low}
                  onClick={() => put(i, { s: l.s - 1 })}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  label="One point more"
                  icon={<Icon name="plus" size={12} />}
                  isIconOnly
                  isDisabled={l.s >= high}
                  onClick={() => put(i, { s: l.s + 1 })}
                />
              </span>
              <small>{n ? `${n} ${n > 1 ? "people" : "person"}` : ""}</small>
              {levels.length > 2 && !readOnly ? (
                <Button
                  size="sm"
                  variant="ghost"
                  label="Delete this level"
                  icon={<Icon name="x" size={12} />}
                  isIconOnly
                  onClick={() => onLevels(levels.filter((_, k) => k !== i))}
                />
              ) : null}
            </header>
            {readOnly ? (
              <p>{l.t}</p>
            ) : (
              <Held key={c.id} value={l.t} onKept={t => put(i, { t: t.slice(0, 200) })}>
                {(value, type) => (
                  <TextArea
                    label={`Level worth ${l.s} of 10`}
                    isLabelHidden
                    rows={2}
                    placeholder="What a profile shows"
                    value={value}
                    onChange={type}
                  />
                )}
              </Held>
            )}
          </div>
        );
      })}
      {free && levels.length < 11 && !readOnly ? (
        <Button
          size="sm"
          variant="ghost"
          label="Add a level"
          icon={<Icon name="plus" />}
          isIconOnly
          data-as-addlevel=""
          onClick={() => onLevels(ordered([...levels, { s: free, t: "" }]))}
        />
      ) : null}
    </div>
  );
}
