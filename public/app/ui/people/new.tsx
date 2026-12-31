/* "Add a person", as drawn: the address of their profile first, which fills the fields, then the fields in two columns. A CV or any
   file goes through "Import a file". */

import { useEffect, useRef, useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { useAskClose } from "../../_kit/react/lose.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { Window } from "../../_kit/react/window.tsx";
import { handleAt } from "../do-not-write.ts";
import { openImport } from "../import/open.ts";
import { get, price, stateOf } from "../person/full.ts";
import { APPSERVICE } from "../words.ts";
import { addPerson, namesake, SAMPLES } from "./actions.ts";
import { again, isReal, openNeeds, Q } from "./members.ts";
import { openSheet } from "./state.ts";
import "./new.css";

const shut = () => openSheet(null);
type TextId = "name" | "title" | "company" | "city" | "email";
const FIELDS: [id: TextId, label: string][] = [
  ["name", "Name"],
  ["title", "Job"],
  ["company", "Company"],
  ["city", "Place"],
  ["email", "Email"]
];
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const part = (v: unknown, key: string) =>
  v && typeof v === "object" && key in v ? text(Object.entries(v).find(([k]) => k === key)?.[1]) : "";

/** puts what was found into the fields nobody has written in */
function fill(found: { [id in TextId]?: string }) {
  for (const [id] of FIELDS) if (!Q.np[id].trim() && found[id]) Q.np[id] = found[id] ?? "";
}

/** the fields from the address: the sample's own person, else the profile read by the people search for its price */
async function read(K: App) {
  const link = Q.np.link.trim();
  if (!isReal(K)) {
    fill(SAMPLES.linkedin);
    Q.np.src = "linkedin";
    return again();
  }
  const who = { key: `typed:${handleAt(link) ?? link}`, li: link, lf: null, vendorId: null };
  const done = get(who);
  again();
  await done;
  const s = stateOf(who),
    p = s.person,
    job = Array.isArray(p?.experience) ? p.experience[0] : undefined;
  if (p) {
    const name = [part(p, "firstName"), part(p, "lastName")].filter(Boolean).join(" ") || part(p, "name");
    fill({
      name,
      title: part(job, "title") || text(p.title) || text(p.headline),
      company: part(job, "company") || text(p.company),
      city: text(p.location)
    });
  } else if (s.msg) K.toast(s.msg);
  again();
}

export function NewPersonForm({ K }: { K: App }) {
  const F = Q.np,
    known = namesake(K, F.name),
    needs = openNeeds(K),
    need = needs.find(n => n.i === F.need),
    [by, setBy] = useState<HTMLElement | null>(null),
    address = F.link.trim(),
    first = useRef<HTMLInputElement>(null),
    typed = [...FIELDS.map(([id]) => F[id]), F.link].some(v => v.trim()),
    lose = useAskClose(typed, shut);
  /* the address fills the rest, so it is where one starts; the dialog puts its own focus first */
  useEffect(() => {
    const at = setTimeout(() => first.current?.focus(), 80);
    return () => clearTimeout(at);
  }, []);
  return (
    <Window
      title={<span className="pp-newt">Add a person</span>}
      width={560}
      className="pp-new"
      onClose={lose.onClose}
      footer={lose.footer(
        <>
          <Button
            kind="white"
            label="Import a file"
            icon="file-up"
            data-pp-import=""
            onClick={() => {
              /* what was typed waits under the import window */
              if (!typed) shut();
              void openImport();
            }}
          />
          <span className="ms-end">
            <Button kind="white" label="Cancel" data-pp-shut="" onClick={lose.onClose} />
            <Button kind="dark" label="Add" isDisabled={!F.name.trim()} data-pp-newok="" onClick={() => addPerson(K)} />
          </span>
        </>
      )}
    >
      <form
        className="pp-nw"
        onSubmit={e => {
          e.preventDefault();
          addPerson(K);
        }}
      >
        <label className="pp-li">
          <Icon name="link" size={15} />
          <input
            ref={first}
            value={F.link}
            placeholder={`${APPSERVICE.networkHead || "Profile"} address, the fields fill themselves`}
            aria-label={`${APPSERVICE.networkHead || "Profile"} address`}
            data-pp-f="link"
            onChange={e => {
              F.link = e.target.value;
              again();
            }}
          />
          {address ? (
            <Button
              kind="quiet"
              small
              label={isReal(K) ? `Fill the fields · ${price()}` : "Fill with a sample"}
              data-pp-fill="linkedin"
              onClick={() => void read(K)}
            />
          ) : null}
        </label>
        <div className="pp-nwg">
          {FIELDS.map(([id, label]) => (
            <label key={id}>
              <small>{label}</small>
              <input
                type={id === "email" ? "email" : "text"}
                value={F[id]}
                autoComplete="off"
                data-pp-f={id}
                onChange={e => {
                  F[id] = e.target.value;
                  again();
                }}
              />
              {id === "name" && known ? (
                <small className="w" role="status">
                  Already in People: {[known.name, known.headline].filter(Boolean).join(", ")}
                </small>
              ) : null}
            </label>
          ))}
          <div>
            <small>Need</small>
            <Hit
              label={`Need: ${need?.need ?? "None"}`}
              className="pp-sl"
              aria-haspopup="menu"
              data-pp-need-pick=""
              onClick={e => setBy(e.currentTarget)}
            >
              <span className="pp-slb">
                <Icon name="briefcase" size={14} />
                <span className="pp-slt">{need?.need ?? "None"}</span>
                <Icon name="chevron-down" size={14} />
              </span>
            </Hit>
          </div>
        </div>
      </form>
      {by ? (
        <Menu
          by={by}
          label="Need"
          items={[{ i: null, need: "None" }, ...needs].map(n => ({
            label: n.need,
            run: () => {
              F.need = n.i;
              again();
            }
          }))}
          onClose={() => setBy(null)}
        />
      ) : null}
    </Window>
  );
}
