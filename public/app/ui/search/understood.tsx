/* What a description was understood as, shown as the fields it fills, as it is typed: the same lines as under Criteria, each one open to
   be corrected. It is read on this computer; a field a person corrected keeps what they set. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { App, SearchField } from "../../../../src/screen-types.ts";
import { typedOn } from "./change.ts";
import { prep } from "./lists.ts";
import { own } from "./manual.ts";
import { readOf } from "./sentence.ts";
import { Sheet } from "./sheet.tsx";
import { data } from "./state.ts";
import { copyOf, type SearchValue, searchValue } from "./values.ts";

/** the fields of a text, with what a person corrected in place of what was read */
export function useUnderstood(K: App, text: string) {
  const X = data(K),
    held = useRef<SearchValue>({ fields: {}, sources: [] }),
    added = useRef(new Map<string, string[]>()),
    refused = useRef(new Set<string>()),
    [corrected, setCorrected] = useState(false),
    groups = useMemo(() => {
      prep(X);
      const read = text.trim() ? readOf(X, text, null, "box").fields : {};
      held.current = typedOn(held.current, read, added.current, refused.current);
      return copyOf(X.groupsGen || X.groups, held.current);
    }, [X, text]);
  return {
    groups,
    corrected,
    changed: () => {
      held.current = searchValue(groups, []);
      setCorrected(true);
    }
  };
}

export function Understood({ K, groups, changed }: { K: App; groups: SearchField[]; changed: () => void }) {
  /* the editors change these fields, never the app's own */
  const held = useRef(own.groups);
  own.groups = groups;
  own.changed = changed;
  useEffect(
    () => () => {
      own.groups = held.current;
    },
    []
  );
  const found = groups.some(g => g.inc.length || g.exc.length);
  return (
    <div className="sw-understood" data-s-understood="">
      <h4>What it fills</h4>
      {found ? <Sheet K={K} groups={groups} only /> : <p>Name a job title, a place or a language.</p>}
    </div>
  );
}
