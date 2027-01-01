/* What stands where no criterion is set yet: the field to write one, how much it counts, and the saved ones as a press. */

import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import { Icon, Press } from "../../_kit/react/kit.tsx";
import { Mark } from "./assess-card.tsx";
import { KINDS, type Kind9, kindOf } from "./assess-types.ts";
import { saved } from "./window.ts";

export function First({ onWrite }: { onWrite: (name: string, kind: Kind9, what?: string) => void }) {
  const [text, setText] = useState(""),
    [kind, setKind] = useState<Kind9>("must"),
    write = () => {
      if (text.trim()) onWrite(text.trim(), kind);
      setText("");
    };
  return (
    <div className="as-card as-first" data-s-nocrit="">
      <TextInput
        hasAutoFocus
        label="A criterion"
        isLabelHidden
        startIcon={<Icon name="plus" />}
        placeholder="Any point, in your words"
        value={text}
        onChange={setText}
        onEnter={write}
        data-as-write=""
      />
      <SegmentedControl
        size="sm"
        layout="fill"
        label="How much it counts"
        value={kind}
        onChange={v => setKind(kindOf(v))}
      >
        {KINDS.map(k => (
          <SegmentedControlItem key={k.id} value={k.id} label={k.label} icon={<Icon name={k.icon} />} />
        ))}
      </SegmentedControl>
      <h3>Saved</h3>
      <ul>
        {saved().map(c => (
          <li key={c.id}>
            <Press label={`Add ${c.name}`} data-as-saved={c.name} onClick={() => onWrite(c.name, kind, c.def)}>
              <Mark c={{ name: c.name, kind: "nice" }} />
              <span>
                <b>{c.name}</b>
                <small>{c.def}</small>
              </span>
            </Press>
          </li>
        ))}
      </ul>
    </div>
  );
}
