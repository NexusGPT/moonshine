/* The words of Settings: Members, Rules of contact and Account. */
import {
  BL,
  GY,
  IN,
  OR,
  PL,
  SK,
  an,
  box,
  card,
  clock,
  cross,
  env,
  g,
  man,
  n,
  say9,
  tick,
  tx
} from "../../_kit/react/say/draw.ts";
import type { Words } from "./index.ts";

const sheet = (x: number, y: number, w: number, h: number, s = "#dbe2f2") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#fff" stroke="${s}"/>`;
const bar = (x: number, y: number, w: number, c = "#d5dceb", h = 4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
const word = (title: string, text: string, pic: string) => ({ title, text, pic });
const who = (c = BL, s = 1.5) => `<g transform="scale(${s})">${man(c)}</g>`;
const gauge = (v: number, c: string, sign: string) =>
  g(78, 56, sign, an("pop9", 100)) +
  `<rect x="112" y="50" width="120" height="12" rx="6" fill="#e6ebf6"/>` +
  g(112, 50, `<rect width="${v}" height="12" rx="6" fill="${c}"/>`, an("growx9", 300)) +
  g(112 + 120, 56, `<path d="M0-13V13" stroke="${OR}" stroke-width="3" stroke-linecap="round"/>`, an("fade9", 800));
const stop = `<circle r="13" fill="#fff" stroke="${OR}" stroke-width="3.4"/><path d="M-9 9 9-9" stroke="${OR}" stroke-width="3.4"/>`;
const link = box("in", IN, 30);
const mail = `<g transform="scale(1.6)">${env}</g>`;
const rows = (marks: string[], yes: boolean[]) =>
  marks
    .map((_, i) =>
      g(
        134,
        24 + i * 32,
        `${sheet(-96, -13, 192, 26)}${bar(-80, -2, 90)}<g transform="translate(70 0)">${yes[i] ? tick() : cross}</g>`,
        an("up9", i * 220)
      )
    )
    .join("");
const can = (icon: string, lead: boolean) =>
  g(70, 56, icon, an("pop9", 100)) +
  g(150, 40, `${who(BL, 1.2)}<g transform="translate(34 4)">${tick()}</g>`, an("fade9", 500)) +
  g(150, 80, `${who(GY, 1.2)}<g transform="translate(34 4)">${lead ? tick() : cross}</g>`, an("fade9", 900));
const crown = `<path d="M-13 8V-8l7 7 6-10 6 10 7-7v16z" fill="${OR}"/>`;

/* three members of the table, and what one column says of each */
const column = (cell: (i: number) => string) =>
  n(3, i =>
    g(
      134,
      24 + i * 32,
      `${sheet(-108, -14, 216, 28)}<g transform="translate(-90 0)">${man([BL, IN, SK][i], 0.8)}</g>${bar(-74, -2, 52)}<g transform="translate(50 0)"><g ${an("pop9", 300 + i * 280)}>${cell(i)}</g></g>`,
      an("up9", i * 90)
    )
  );
const figure = (value: string, sign: string) =>
  g(80, 56, sign, an("pop9", 100)) +
  g(176, 58, `<text text-anchor="middle" y="6" class="nl">${value}</text>`, an("up9", 450));
const tag = (c: string, w: number) => `<rect x="${-w / 2}" y="-9" width="${w}" height="18" rx="9" fill="${c}"/>`;

export const words: Words = {
  lead: word(
    "Role",
    "Can do everything a member does, and also invites people, changes roles and sets the rules of contact.",
    g(134, 40, crown, an("pop9", 500)) + g(134, 72, who(BL, 2), an("up9", 0))
  ),
  member: word(
    "Role",
    "Reads needs, people and messages, creates needs, writes to people and brings a ruled out person back.",
    g(134, 56, who(BL, 2.2), an("up9", 0)) + g(180, 40, tick(), an("pop9", 600))
  ),
  invite: word(
    "Invite",
    "Adds a colleague by their email and role. In a practice installation nothing is sent.",
    g(70, 56, who(IN, 1.6), an("fade9", 0)) +
      g(126, 56, mail, an("fly9", 350, -40, 0)) +
      g(198, 56, who(PL, 1.6), an("fade9", 1000)) +
      g(216, 36, tick(), an("pop9", 1400))
  ),
  needs: word(
    "Needs",
    "The needs this member works on. The card shows three; the rest are counted.",
    n(3, i =>
      g(
        62 + i * 72,
        56,
        `${sheet(-30, -24, 60, 48)}<g transform="translate(0 -6)">${box(["N", "F", "H"][i], [BL, IN, SK][i], 20)}</g>${bar(-18, 12, 36)}`,
        an("up9", i * 180)
      )
    )
  ),
  "ring-inv": word(
    "Invitations",
    "Sent today from their profile account, against the team's daily limit. The ring fills as they go.",
    g(
      134,
      56,
      `<circle r="36" fill="none" stroke="#e3e9f7" stroke-width="10"/><circle r="36" fill="none" stroke="${BL}" stroke-width="10" stroke-linecap="round" pathLength="1" transform="rotate(-90)" stroke-dasharray=".6 1" class="q9 fill9" style="--to:.6;--d:100ms"/>${tx("12", 0, 7, "nl")}`
    )
  ),
  "ring-msg": word(
    "Messages",
    "Sent today from their profile account, against the team's daily limit.",
    g(
      134,
      56,
      `<circle r="36" fill="none" stroke="#e3e9f7" stroke-width="10"/><circle r="36" fill="none" stroke="${SK}" stroke-width="10" stroke-linecap="round" pathLength="1" transform="rotate(-90)" stroke-dasharray=".45 1" class="q9 fill9" style="--to:.45;--d:100ms"/>`
    ) + g(134, 56, say9(SK, 34), an("pop9", 600))
  ),
  accounts: word(
    "Accounts",
    "The accounts this member connected for sending: profile, paid messages and email. Each shows its state.",
    g(70, 56, link, an("pop9", 0)) +
      g(134, 56, box("$", SK, 30), an("pop9", 250)) +
      g(198, 56, mail, an("pop9", 500)) +
      [70, 134, 198]
        .map((x, i) =>
          g(
            x + 16,
            40,
            `<circle r="6" fill="${i === 2 ? OR : "#0f7a4a"}" stroke="#fff" stroke-width="2"/>`,
            an("pop9", 800 + i * 150)
          )
        )
        .join("")
  ),
  "can-0": word(
    "Read needs, people and messages",
    "Every member can do this.",
    can(
      `<path d="M-18 0C-9-13 9-13 18 0 9 13-9 13-18 0z" fill="none" stroke="${BL}" stroke-width="3"/><circle r="5" fill="${BL}"/>`,
      true
    )
  ),
  "can-1": word("Create needs, write to people", "Every member can do this.", can(say9(BL, 34), true)),
  "can-2": word(
    "Bring a ruled out person back",
    "Every member can do this.",
    can(
      `<path d="M-12-2a13 13 0 1 1 4 10" fill="none" stroke="${BL}" stroke-width="3" stroke-linecap="round"/><path d="M-18-4l6 8 7-6" fill="none" stroke="${BL}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`,
      true
    )
  ),
  "can-3": word(
    "Invite people and change roles",
    "Only the role with a crown. The server refuses it to anyone else.",
    can(who(IN, 1.4), false)
  ),
  "can-4": word(
    "Change the rules of contact",
    "Only the role with a crown. The server refuses it to anyone else.",
    can(`<g transform="scale(1.3)">${stop}</g>`, false)
  ),
  hours: word(
    "When messages leave",
    "Sequences send only between these hours, in the place's time. The settings file holds them.",
    `<rect x="40" y="52" width="188" height="10" rx="5" fill="#e6ebf6"/>${g(78, 52, `<rect width="112" height="10" rx="5" fill="${BL}"/>`, an("growx9", 200))}${g(78, 30, `<g transform="scale(1.1)">${clock(BL)}</g>`, an("pop9", 800))}${g(190, 30, `<g transform="scale(1.1)">${clock(IN)}</g>`, an("pop9", 1000))}`
  ),
  "limit-inv": word(
    "Invitations a day",
    "The most invitations one account sends in a day. After it, the rest leaves the next working day.",
    gauge(74, BL, link)
  ),
  "limit-msg": word(
    "Messages a day",
    "The most profile messages one account sends in a day. The rest waits for the next working day.",
    gauge(96, SK, `<g transform="scale(1.2)">${say9(BL, 34)}</g>`)
  ),
  "limit-inm": word(
    "Paid messages a day",
    "The most paid messages one account sends in a day, to people who are not contacts.",
    gauge(52, IN, box("$", SK, 30))
  ),
  "limit-mail": word(
    "Emails a day",
    "The most emails one mailbox sends in a day. The rest waits for the next working day.",
    gauge(108, BL, mail)
  ),
  wait: word(
    "Quiet time",
    "After a message, nobody in the team writes to that person again for this many days, on any channel.",
    g(70, 56, mail, an("fade9", 0)) +
      n(5, i =>
        g(
          104 + i * 24,
          56,
          `<rect x="-9" y="-11" width="18" height="22" rx="5" fill="#eef1f7"/>${bar(-5, -2, 10)}`,
          an("fade9", 300 + i * 160)
        )
      ) +
      g(238, 56, `<g transform="scale(.9)">${mail}</g>`, an("fly9", 1300, -20, 0))
  ),
  who: word(
    "Who may write next",
    "For a person a colleague already contacted: whether another member's sequence may write to them, and after how long.",
    g(64, 56, who(IN, 1.6), an("fade9", 0)) +
      g(134, 56, who(PL, 1.8), an("pop9", 300)) +
      g(204, 56, who(BL, 1.6), an("fade9", 600)) +
      g(100, 56, say9(IN, 30), an("fly9", 500, -26, 0)) +
      g(170, 56, stop.replace(/r="13"/, 'r="10"'), an("pop9", 1100))
  ),
  free: word(
    "The quiet time, in months",
    "Used by the third choice: a colleague's sequence waits this long before it may write.",
    n(3, i =>
      g(
        72 + i * 62,
        56,
        `${sheet(-24, -26, 48, 52)}<rect x="-24" y="-26" width="48" height="14" rx="7" fill="${BL}"/>${tx(i + 1, 0, 14, "nl")}`,
        an("up9", i * 250)
      )
    )
  ),
  clients: word(
    "Never write to people at",
    "Nobody who works at these companies now joins a need or gets a message. A need's own client is always one.",
    g(62, 56, box("A", IN, 34), an("pop9", 0)) +
      g(108, 56, box("B", SK, 34), an("pop9", 200)) +
      g(186, 56, card(PL), an("fly9", 400, 60, 0)) +
      g(152, 56, `<g transform="scale(1.3)">${stop}</g>`, an("pop9", 1100))
  ),
  ruledout: word(
    "Ruled out now",
    "People of the open needs who work at a company on the list. Bring one back with a reason.",
    n(3, i => g(62 + i * 72, 56, card(GY), an("up9", i * 160))) +
      g(152, 36, `<g transform="scale(.8)">${stop}</g>`, an("pop9", 800))
  ),
  refusals: word(
    "Asked us to stop",
    "Nobody in the team writes to them, in any sequence, until someone lifts it. A reply that says so is noted here.",
    g(70, 56, say9(PL, 70), an("fly9", 100, -30, 0)) +
      g(150, 56, `<g transform="scale(2)">${stop}</g>`, an("pop9", 600)) +
      g(214, 56, who(GY, 1.8), an("fade9", 900))
  ),
  name: word(
    "Name",
    "How your colleagues and the people you write to see you. A name from the CRM is changed there.",
    g(84, 56, who(IN, 2.6), an("pop9", 0)) +
      g(172, 50, bar(-40, -4, 90, "#aab6d6", 8), an("growx9", 400)) +
      g(132, 68, bar(0, 0, 60), an("fade9", 800))
  ),
  email: word(
    "Email",
    "The address you sign in with.",
    g(134, 56, `<g transform="scale(3)">${env}</g>`, an("fly9", 500, -60, 0)) + g(184, 34, tick(), an("pop9", 1100))
  ),
  network: word(
    "Your profile account",
    "The account your invitations and messages go out from. Connect it here.",
    g(70, 56, who(IN, 2), an("fade9", 0)) +
      g(134, 56, link, an("pop9", 300)) +
      g(196, 56, say9(BL, 46), an("fly9", 800, -40, 0))
  ),
  "today-inv": word(
    "Invitations today",
    "What left your account today, out of the team's daily limit.",
    gauge(48, BL, link)
  ),
  "today-msg": word(
    "Messages today",
    "What left your account today, out of the team's daily limit.",
    gauge(70, SK, `<g transform="scale(1.2)">${say9(BL, 34)}</g>`)
  ),
  "today-inm": word(
    "Paid messages today",
    "What left your account today, out of the team's daily limit.",
    gauge(30, IN, box("$", SK, 30))
  ),
  "today-mail": word(
    "Emails today",
    "What left your mailbox today, out of the team's daily limit.",
    gauge(84, BL, mail)
  ),
  team: word(
    "Your team",
    "Everyone who works here, with their role, their needs and what they sent today.",
    n(4, i =>
      g(
        56 + i * 52,
        56,
        `${sheet(-22, -26, 44, 52)}<g transform="translate(0 -6)">${man([BL, IN, SK, PL][i])}</g>${bar(-12, 12, 24)}`,
        an("up9", i * 160)
      )
    )
  ),
  "col-name": word(
    "Name",
    "The member, with their email. Press the name to open them.",
    column(() => bar(-40, -2, 70, "#aab6d6", 6))
  ),
  "col-role": word(
    "Role",
    "What the member may do here. Invited and ended invitations are marked beside it.",
    column(i => tag(["#ffe9cf", "#eaf0ff", "#eaf0ff"][i], 54))
  ),
  "col-state": word(
    "State",
    "Needs attention: one of their accounts has a problem. All fine: nothing to do.",
    column(i => (i === 1 ? `<circle r="9" fill="${OR}"/>${tx("!", 0, 4, "wl")}` : tick("#0f7a4a")))
  ),
  "col-sends": word(
    "Sends",
    "Invitations and messages that left from this member's accounts.",
    column(i => tx([42, 27, 8][i], 0, 5, "nl"))
  ),
  "col-replies": word(
    "Replies",
    "Answers that came back to this member.",
    column(i => `${say9(i ? PL : BL, 30)}<g transform="translate(30 0)">${tx([9, 5, 1][i], 0, 5, "nl")}</g>`)
  ),
  "col-interviews": word(
    "Interviews",
    "Interviews of this member this week, out of their target when they have one.",
    column(i => tx(["3 of 4", "2 of 4", "1 of 4"][i], 0, 5, "nl"))
  ),
  "col-last": word(
    "Last active",
    "The last day the member did something. A server account has no such day.",
    column(i => `<g transform="scale(.9)">${clock([BL, SK, PL][i])}</g>`)
  ),
  "view-all": word(
    "All members",
    "Everyone in the team.",
    n(5, i => g(62 + i * 36, 56, who([BL, IN, SK, PL, BL][i], 1.8), an("pop9", i * 140)))
  ),
  "view-attention": word(
    "Needs attention",
    "Only members with an account that has a problem.",
    n(5, i => g(62 + i * 36, 56, who(i === 2 ? BL : GY, 1.8), an("fade9", i * 120))) +
      g(150, 38, `<circle r="10" fill="${OR}"/>${tx("!", 0, 4, "wl")}`, an("pop9", 800))
  ),
  "fig-sends": word(
    "Sends this week",
    "Invitations and messages sent by the whole team this week.",
    figure("77", `<g transform="scale(1.8)">${env}</g>`)
  ),
  "fig-replies": word("Replies", "Answers the whole team got.", figure("15", say9(BL, 52))),
  "fig-interviews": word(
    "Interviews this week",
    "Interviews of the whole team, out of the sum of their targets.",
    figure(
      "6 of 12",
      `<rect x="-22" y="-20" width="44" height="40" rx="8" fill="#fff" stroke="${BL}" stroke-width="3"/><path d="M-22-8H22" stroke="${BL}" stroke-width="3"/>`
    )
  ),
  "fig-accounts": word(
    "Accounts connected",
    "Sending accounts that work, out of all the members' accounts.",
    figure("5 of 6", link)
  ),
  "fig-out": word(
    "Ruled out now",
    "People of the open needs ruled out because they work at a company you do not recruit from.",
    figure("2", `<g transform="scale(1.8)">${stop}</g>`)
  ),
  role: word(
    "What each role can do",
    "The table of what a member may do, as the server holds it.",
    rows(["", "", ""], [true, true, false])
  )
};
