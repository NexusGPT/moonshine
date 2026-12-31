/* The groups of keywords: a person needs one word of each required group; a group that is only offered is one press from being
   required. The groups are held on the keywords field, with their names (values.ts Keyed). */
import { useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { change } from "./manual.ts";
import type { Keyed } from "./values.ts";

/** the groups as they are now: what was only typed as words is one group for each */
export const groupsIn = (g: Keyed) => g.groups ?? g.inc.map(v => [v]);
const nameOf = (g: Keyed, i: number) => g.labels?.[i] || groupsIn(g)[i]?.[0] || "New group";

export function KeyGroups({ K, g }: { K: App; g: Keyed }) {
  /** every change writes the groups, their names and the words searched together */
  const set = (groups: string[][], labels: (string | null)[], more = g.offered ?? []) =>
    change(K, () => {
      g.groups = groups;
      g.labels = labels;
      g.offered = more;
      g.inc = [...new Set(groups.flat())];
      g.expr = undefined;
    });
  const groups = groupsIn(g),
    labels = groups.map((_, i) => g.labels?.[i] ?? null),
    more = g.offered ?? [],
    without = <T,>(list: T[], i: number) => list.filter((_, n) => n !== i);
  return (
    <div className="sf-groups" data-s-keygroups="">
      {groups.map((words, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a group is known by its place
        <div key={i} className="sf-group">
          <header>
            <input
              className="sf-name"
              aria-label={`Name of group ${i + 1}`}
              value={labels[i] ?? ""}
              placeholder={words[0] ?? "Name the group"}
              data-kname=""
              onChange={e =>
                set(
                  groups,
                  labels.map((l, n) => (n === i ? e.target.value || null : l))
                )
              }
            />
            <Hit
              label="Make optional"
              className="sf-preset"
              data-kopt=""
              data-tip="Not searched until you pick it under Narrow with"
              isDisabled={!words.length}
              onClick={() =>
                set(without(groups, i), without(labels, i), [...more, { label: nameOf(g, i), words: [...words] }])
              }
            >
              Make optional
            </Hit>
            <Hit
              label={`Remove ${nameOf(g, i)}`}
              className="sf-x"
              data-kdel=""
              onClick={() => set(without(groups, i), without(labels, i))}
            >
              <Icon name="x" size={12} />
            </Hit>
          </header>
          <div className="sf-words">
            {words.map(w => (
              <span key={w} className="sf-chip inc">
                <span className="sf-said">{w}</span>
                <Hit
                  label={`Remove ${w}`}
                  className="sf-x"
                  onClick={() =>
                    set(
                      groups.map((list, n) => (n === i ? list.filter(x => x !== w) : list)),
                      labels
                    )
                  }
                >
                  <Icon name="x" size={11} />
                </Hit>
              </span>
            ))}
            <Word
              name={nameOf(g, i)}
              add={w =>
                set(
                  groups.map((list, n) => (n === i && !list.includes(w) ? [...list, w] : list)),
                  labels
                )
              }
            />
          </div>
        </div>
      ))}
      <Hit
        label="New group"
        className="sf-preset sf-new"
        data-knew=""
        onClick={() => set([...groups, []], [...labels, null])}
      >
        <Icon name="plus" size={12} />
        New group
      </Hit>
      {more.length ? (
        <div className="sf-chips" data-knarrow="">
          <small>Narrow with</small>
          {more.map((m, i) => (
            <Hit
              key={m.label}
              label={m.label}
              className="sf-preset"
              data-kopen=""
              data-tip={m.words.join(", ")}
              onClick={() => set([...groups, [...m.words]], [...labels, m.label], without(more, i))}
            >
              <Icon name="plus" size={12} />
              {m.label}
            </Hit>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Word({ name, add }: { name: string; add: (word: string) => void }) {
  const [typed, setTyped] = useState("");
  return (
    <input
      className="sf-add"
      aria-label={`Add a word to ${name}`}
      placeholder="Add a word"
      value={typed}
      data-kadd=""
      onChange={e => setTyped(e.target.value)}
      onKeyDown={e => {
        if (e.key !== "Enter" || e.metaKey || e.ctrlKey || !typed.trim()) return;
        e.preventDefault();
        add(typed.trim());
        setTyped("");
      }}
    />
  );
}
