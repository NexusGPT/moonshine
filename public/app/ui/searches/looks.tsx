/* What a search of the tab says beside its chips: the default place it is paid with, and what the reading of its sentence left to say (values
   it was not sure of, what it judges instead of searching, the employer kind it read, keyword groups it offers). */
import { Button } from "@astryxdesign/core/Button";
import { Token } from "@astryxdesign/core/Token";
import type { App, SearchRec } from "../../../../src/screen-types.ts";
import { Icon } from "../../_kit/react/kit.tsx";
import { APPBRAND } from "../words.ts";
import { data, str } from "./base.ts";
import { answerUnsure, dropEmployer, editCrit } from "./edit.ts";
import { cutWords, share } from "./notes.ts";

/** values the AI reading was not sure of, not searched yet */
const unsureOf = (S: SearchRec) => S.aiRead?.unsure ?? [];

/** terms the reading would look up; they are not searched */
const Research = ({ S }: { S: SearchRec }) => (
  <>
    {(S.aiRead?.research ?? [])
      .filter(r => r.term)
      .map(r => (
        <Token
          key={r.term}
          size="sm"
          className="srs-maybe"
          label={r.term}
          data-ai-research=""
          data-tip={r.question || `${APPBRAND.name} would look this term up`}
        />
      ))}
  </>
);

/** values the AI reading was not sure of: not searched until one is kept */
export function Unsure({ K, S }: { K: App; S: SearchRec }) {
  const X = data(K),
    list = unsureOf(S);
  if (!list.length) return null;
  return (
    <div data-cl-row="sug">
      <dt>
        <Icon name="users" />
        Suggested
      </dt>
      <dd>
        {list.map((u, i) => {
          const name = X.groups.find(g => g.id === u.field)?.l ?? u.field;
          return (
            <span key={`${u.field}${u.value}`} className="srs-sug" data-ai-sug={i}>
              <Button
                size="sm"
                variant="secondary"
                className="srs-maybe"
                label={`${name}: ${u.side === "exc" ? "not " : ""}${u.value}`}
                icon={<Icon name="plus" />}
                data-tip="Keep it: searched from the next run"
                data-ai-keep={i}
                onClick={() => answerUnsure(K, X, S, i, true)}
              />
              <Button
                size="sm"
                variant="ghost"
                isIconOnly
                label="Not this"
                icon={<Icon name="x" />}
                data-tip="Not this"
                data-ai-not={i}
                onClick={() => answerUnsure(K, X, S, i, false)}
              />
            </span>
          );
        })}
        {[...new Set(list.map(u => u.field))].map(id => (
          <small key={id}>{share(S, id)}</small>
        ))}
        <small>Not searched until you keep one</small>
      </dd>
    </div>
  );
}

/** what of the sentence the search does not ask for, and why it reads as it does */
export function Aside({ S, state }: { S: SearchRec; state: "one" | "confirm" }) {
  const a = S.aiRead;
  if (!a) return null;
  if (a.ok === false)
    return <small data-ai-line="fallback">The AI reading was not available; the marks of the box were used.</small>;
  const aside = a.aside ?? [],
    judge =
      S.at == null
        ? []
        : aside.filter(x => (x.kind === "no_field" || x.kind === "soft_trait") && str(x.label || x.words)),
    never = [...new Set(aside.filter(x => x.kind === "protected_trait").map(x => str(x.label || x.words)))].filter(
      Boolean
    ),
    reasons = (a.reasons ?? []).filter(r => r.why && r.why !== S.empGone),
    n = unsureOf(S).length;
  return (
    <>
      {judge.length ? (
        <div
          className="srs-judge"
          data-ai-eval=""
          data-tip={`Not in the search. ${APPBRAND.name} reads them on each profile once they are criteria of the need`}
        >
          <span>To evaluate, not searched</span>
          {judge.map(x => {
            const words = str(x.words || x.label);
            return (
              <span key={words} className="srs-sug" title={words}>
                {str(x.label || x.words)}
                <Button
                  size="sm"
                  variant="ghost"
                  label="Add as criterion"
                  icon={<Icon name="plus" />}
                  data-ai-addcrit=""
                  data-go="o01-criteria"
                  data-arg={`cwq=${encodeURIComponent(words)}&back=${encodeURIComponent(`state=${state}&s=${S.at}`)}`}
                />
              </span>
            );
          })}
        </div>
      ) : null}
      {reasons.map(r => (
        <small key={r.why} data-ai-reasons="">
          {r.why}
        </small>
      ))}
      {n || never.length ? (
        <small data-ai-line="aside">
          {[
            n ? `${n} suggested ${n === 1 ? "value" : "values"}, not searched yet` : "",
            never.length ? `Never used: ${never.join(", ")}` : ""
          ]
            .filter(Boolean)
            .join(". ")}
        </small>
      ) : null}
    </>
  );
}

/** the lines under the chips; nothing is drawn when the search says nothing of them */
export function LooksNotes({ K, S }: { K: App; S: SearchRec }) {
  const X = data(K),
    boss = S.employer?.titles,
    cut = cutWords(S),
    offers = S.kgo ?? [],
    shares = ["titles", "comp", "skills", "loc", "lang", "years", "ind"].map(f => [f, share(S, f)] as const);
  return (
    <div className="sx-says">
      {boss ? (
        <Token
          size="sm"
          label={boss.label}
          data-ai-employer=""
          data-tip={boss.why || boss.label}
          endContent={<small>added</small>}
          onRemove={() => dropEmployer(K, S)}
        />
      ) : null}
      {Object.entries(S.aiRead?.added ?? {}).map(([f, values]) =>
        values.length ? (
          <small key={f} data-ai-added="" data-tip="Added by the AI reading: a close term, searched too">
            Added: {values.join(", ")}
          </small>
        ) : null
      )}
      <Research S={S} />
      <dl className="sx-unsure">
        <Unsure K={K} S={S} />
      </dl>
      {offers.map((o, j) => (
        <Button
          key={o.label || o.words.join()}
          size="sm"
          variant="secondary"
          className="srs-maybe"
          label={o.label || o.words.join(", ")}
          icon={<Icon name="plus" />}
          data-tip={`Narrow it: also one of ${o.words.join(", ")}`}
          data-kw-offer={j}
          onClick={() => editCrit(K, X, S, { offer: j })}
        />
      ))}
      {shares.map(([f, says]) =>
        says ? (
          <small key={f} data-ai-share={f}>
            {says}
          </small>
        ) : null
      )}
      {cut ? (
        <small
          className="w"
          data-kwn=""
          data-tip={`${cut} ${cut === 1 ? "word is" : "words are"} not searched: the people search takes at most 8 groups, 40 words a group and 60 characters a word, and a run at most 12 queries`}
        >
          {cut} {cut === 1 ? "word" : "words"} not searched
        </small>
      ) : null}
      <Aside S={S} state="one" />
    </div>
  );
}
