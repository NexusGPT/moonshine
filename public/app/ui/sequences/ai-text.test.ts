/* A step written by AI holds variables where it speaks of a person, never a value of the person it was tried on. Invented data only.
   Run: node --test public/app/ui/sequences/ai-text.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { asPerson, forEveryone, type Tried } from "./ai-text.ts";

const TRIED: Tried = {
  first: "Liesbeth",
  name: "Liesbeth Vanderauwera",
  role: "Contract & Claims Manager",
  company: "Harbourline Group",
  city: "Ghent, Belgium",
  others: ["Eskerline NV", "Site Engineer", "Ecole Centrale des Essais"]
};

test("title, company and town in other cases and languages do not stay in a text for everyone", () => {
  const answer =
    "Bonjour liesbeth,\n" +
    "Votre parcours de CONTRACT AND CLAIMS MANAGER chez HARBOURLINE m'a interpellé. " +
    "Nous cherchons quelqu'un près de Gand. Votre passage chez Eskerline compte aussi.\n" +
    "Je cherche un profil comme le vôtre. Avez-vous 15 minutes cette semaine ?";
  const out = forEveryone(answer, TRIED);
  assert.equal(
    out.text,
    "Bonjour {first},\n" +
      "Votre parcours de {role} chez {company} m'a interpellé.\n" +
      "Je cherche un profil comme le vôtre. Avez-vous 15 minutes cette semaine ?"
  );
  assert.equal(out.changed.length, 5);
  assert.match(out.changed.join(" | "), /Gand/);
});

test("a name, a school, years of experience and an e-mail subject are handled; a text with nothing of the person stays", () => {
  assert.equal(
    forEveryone("Hi Liesbeth Vanderauwera, hello Ms Vanderauwera. Are you free?", TRIED).text,
    "Are you free?"
  );
  assert.equal(
    forEveryone("With your 12 years of experience, we should talk. Are you free?", TRIED).text,
    "Are you free?"
  );
  assert.equal(forEveryone("I see Ecole Centrale des Essais. Are you free?", TRIED).text, "Are you free?");
  const plain = "Hello {first},\n\nA short follow-up. Would a call of 15 minutes suit you?";
  assert.deepEqual(forEveryone(plain, TRIED), { text: plain, changed: [] });
});

test("the step is given stand-ins, never the person, and they come back as variables", () => {
  const sent = asPerson("Northvale Grid");
  assert.doesNotMatch(JSON.stringify(sent), /Liesbeth|Harbourline|Ghent/);
  const out = forEveryone(
    `Hello ${sent.person.first}, your work at ${sent.person.company} as ${sent.person.title} fits our ${sent.need.title} mission.`,
    TRIED
  );
  assert.equal(out.text, "Hello {first}, your work at {company} as {role} fits our {title} mission.");
});
