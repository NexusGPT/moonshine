/* What New need asked and kept: the questions of the first call with their answers, and the terms of the mission. Each is changed where
   it stands; a part with nothing in it is absent. */

import { O01NEEDPAGE as P } from "../../screen-need.ts";
import type { PartOf } from "../parts.tsx";
import { Typed } from "./field.tsx";

const MUST = "Must-have · ";
const questionOf = (line: string) => (line.startsWith(MUST) ? line.slice(MUST.length) : line);

export function Calls({ K, n, shut }: PartOf & { shut: boolean }) {
  const X = P.data(K),
    given = n.briefAnswers ?? [],
    asked = (n.callQuestions ?? []).map(questionOf),
    questions = [...new Set([...asked, ...given.map(a => a.text)])],
    answerOf = (q: string) => given.find(a => a.text === q)?.answer ?? "";
  if (!questions.length) return null;
  const keep = () => {
    X.save("needs");
    P.again(K);
  };
  const answer = (q: string, typed: string) => {
    const rest = given.filter(a => a.text !== q),
      text = typed.trim();
    n.briefAnswers = text ? [...rest, { text: q, answer: text }] : rest;
    keep();
  };
  /* a question stands on the call list and beside its answer: both take the new words */
  const rename = (q: string, typed: string) => {
    const text = typed.trim();
    if (!text) return;
    n.callQuestions = (n.callQuestions ?? []).map(line =>
      questionOf(line) === q ? `${line.startsWith(MUST) ? MUST : ""}${text}` : line
    );
    n.briefAnswers = given.map(a => (a.text === q ? { ...a, text } : a));
    keep();
  };
  return (
    <section className="nd-br-more" data-s-calls="">
      <h2>Ask on a call</h2>
      {questions.map((q, i) => (
        <div className="nd-br-qa" key={q}>
          <Typed id={`q${i}`} label="Question" value={q} off={shut} onKeep={v => rename(q, v)}>
            <b>{q}</b>
          </Typed>
          <Typed id={`a${i}`} label={`Answer to ${q}`} value={answerOf(q)} off={shut} onKeep={v => answer(q, v)}>
            <span className={answerOf(q) ? undefined : "nd-br-empty"}>{answerOf(q) || "Empty"}</span>
          </Typed>
        </div>
      ))}
    </section>
  );
}

export function Terms({ K, n, shut }: PartOf & { shut: boolean }) {
  const X = P.data(K),
    terms = n.terms ?? [];
  if (!terms.length) return null;
  const keep = (at: number, typed: string) => {
    const text = typed.trim();
    n.terms = terms.map((t, i) => (i === at ? text : t)).filter(t => t);
    X.save("needs");
    P.again(K);
  };
  return (
    <section className="nd-br-more" data-s-terms="">
      <h2>Terms</h2>
      {terms.map((t, i) => (
        <Typed key={t} id={`t${i}`} label={`Term ${i + 1}`} value={t} off={shut} onKeep={v => keep(i, v)}>
          <span>{t}</span>
        </Typed>
      ))}
    </section>
  );
}
