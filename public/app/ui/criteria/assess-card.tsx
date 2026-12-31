/* The card of the selected criterion: its words, its kind, its scale and where it comes from. */
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Icon } from "../../_kit/react/kit.tsx";
import { Held } from "./assess-held.tsx";
import { markOf } from "./assess-logic.ts";
import { Scale } from "./assess-scale.tsx";
import { type AssessProps, type Criterion9, KINDS, kindOf } from "./assess-types.ts";

export const Mark = ({ c }: { c: Pick<Criterion9, "name" | "kind"> }) => {
  const { icon, hue } = markOf(c.name, c.kind);
  return (
    <span className="as-ico" data-kind={c.kind} style={{ "--as-hue": hue }}>
      <Icon name={icon} />
    </span>
  );
};

export function Card({ c, ...on }: { c: Criterion9 } & AssessProps) {
  const kept = on.saved(c.id);
  return (
    <div className="as-card" data-detail={c.id} data-s-card={c.id}>
      <div className="as-card-h">
        <Mark c={c} />
        {on.readOnly ? (
          <div className="as-read">
            <h3>{c.name}</h3>
            <p>{c.what}</p>
          </div>
        ) : (
          <div>
            <Held key={`${c.id}.name`} value={c.name} onKept={name => on.onEdit(c.id, { name })}>
              {(value, type) => (
                <TextInput label="Criterion" isLabelHidden value={value} onChange={type} data-s-name="" />
              )}
            </Held>
            {c.kind === "ask" ? null : (
              <Held key={`${c.id}.what`} value={c.what} onKept={what => on.onEdit(c.id, { what })}>
                {(value, type) => (
                  <TextArea
                    label="What it means"
                    isLabelHidden
                    rows={2}
                    placeholder="What counts, and what does not"
                    value={value}
                    onChange={type}
                    data-s-what=""
                  />
                )}
              </Held>
            )}
          </div>
        )}
        {on.onWindow && c.kind !== "ask" && !on.readOnly ? (
          <Button
            size="sm"
            variant="ghost"
            label="Edit in a window"
            icon={<Icon name="pencil" />}
            isIconOnly
            data-cr-edit={c.id}
            onClick={() => on.onWindow?.(c.id)}
          />
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          label={kept ? "Saved for other needs" : "Save for other needs"}
          icon={<Icon name={kept ? "bookmark-check" : "bookmark"} />}
          isIconOnly
          data-s-keep={c.id}
          onClick={() => on.onSave(c.id)}
        />
        {on.readOnly ? null : (
          <Button
            size="sm"
            variant="ghost"
            label={`Remove ${c.name}`}
            icon={<Icon name="trash-2" />}
            isIconOnly
            data-s-crm={c.id}
            onClick={() => on.onRemove(c.id)}
          />
        )}
      </div>
      {on.readOnly ? (
        <p className="as-kind">
          <Icon name={KINDS.find(k => k.id === c.kind)?.icon ?? "star"} />
          {KINDS.find(k => k.id === c.kind)?.label}
        </p>
      ) : (
        <SegmentedControl
          size="sm"
          layout="fill"
          label="How much it counts"
          value={c.kind}
          onChange={v => on.onKind(c.id, kindOf(v))}
        >
          {KINDS.map(k => (
            <SegmentedControlItem
              key={k.id}
              value={k.id}
              label={k.label}
              icon={<Icon name={k.icon} />}
              data-s-ctype={k.id}
            />
          ))}
        </SegmentedControl>
      )}
      {c.kind === "ask" ? (
        <CheckboxInput
          label="Must have: a no fails"
          isDisabled={on.readOnly}
          value={!!c.callMust}
          onChange={v => on.onCallMust(c.id, v)}
        />
      ) : null}
      <Scale c={c} readOnly={on.readOnly} onLevels={levels => on.onLevels(c.id, levels)} />
      {c.said ? (
        <p className="as-rule" data-s-searched="">
          {c.said}
        </p>
      ) : null}
      {c.quote ? (
        <p className="as-quote" data-o01cc-src="">
          <Icon name="text-quote" />
          <span>{c.quote}</span>
        </p>
      ) : null}
    </div>
  );
}
