/* The queue: each message that will leave, by day. It can be read, checked, moved a day later or stopped before it goes. */
import { useMemo, useState } from "react";
import type { QueueItem } from "../../../../src/contracts/sequence-queue.ts";
import type { App } from "../../../../src/screen-types.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Html, Icon } from "../../_kit/react/kit.tsx";
import { Head } from "../../_kit/react/page.tsx";
import { sampleTag } from "../sample-tag.ts";
import { SEQ } from "../screen-sequences.ts";
import { drawValue } from "../table/draw.tsx";
import { type Col, type Model, tableModel } from "../table/model.ts";
import { BigTable } from "../table/table.tsx";
import { APPSERVICE } from "../words.ts";
import { More } from "./more.tsx";
import { keyOf, patchItems, queueAct, readQueue, useQueue } from "./queue-data.ts";
import { sendLater, stopFor } from "./queue-moves.ts";
import { emptyWords } from "./empty.tsx";
import { MessagePanel } from "./queue-side.tsx";
import { dayName, whySaid, whyShort } from "./queue-words.ts";
import { Ci, Mark } from "./signs.tsx";
import { StopAsk } from "./stop-ask.tsx";
import { Titles } from "./titles.tsx";
import "../say/index.ts";

const seqOf = (x: QueueItem) => SEQ.Q.seqs?.find(s => s.id === x.seq);
const jobOf = (K: App, x: QueueItem) => SEQ.personOf(K, x.person)?.current ?? "";
export const senderOf = (K: App, x: QueueItem) => {
  const s = seqOf(x);
  return s ? SEQ.sender(K, s).n : "";
};

/** the groups of channels the team's limits are counted by */
const LINES = [
  { name: APPSERVICE.networkCap, ch: ["inv", "msg"], sign: "msg", tone: "kl" },
  { name: "Paid message", ch: ["inm"], sign: "inm", tone: "kp" },
  { name: "Email", ch: ["out"], sign: "out", tone: "ke" }
];
const limitKey: { [ch: string]: string } = { inv: "inv", msg: "msg", inm: "inm", out: "mail" };

export type QueueDoes = {
  check(rows: QueueItem[], on: boolean): void;
  later(rows: QueueItem[]): void;
  stop(rows: QueueItem[]): void;
  change(x: QueueItem): void;
};

export function QueuePage({ K }: { K: App }) {
  const { queue, failed } = useQueue(K),
    items = queue?.items ?? [],
    today = queue?.today ?? "",
    [open, setOpen] = useState<string | null>(null),
    [stopping, setStopping] = useState<QueueItem[] | null>(null),
    [slot, setSlot] = useState<HTMLDivElement | null>(null);

  const refused = (why: string) => {
    if (why) K.toast(why);
    void readQueue();
  };
  const does: QueueDoes = {
    async check(rows, on) {
      const ids = new Set(rows.map(keyOf));
      patchItems(all =>
        all.map(x =>
          ids.has(keyOf(x)) ? { ...x, checked: on ? { by: null, at: new Date().toISOString() } : null } : x
        )
      );
      for (const x of rows) {
        const why = await queueAct("check", { seq: x.seq, person: x.person, step: x.step, checked: on });
        if (why) return refused(why);
      }
      void readQueue();
    },
    async later(rows) {
      const { said, undo } = await sendLater(rows, queueAct);
      await readQueue();
      K.toast(
        said,
        undo &&
          (async () => {
            const why = await undo();
            refused(why);
          })
      );
    },
    stop: rows => setStopping(rows),
    change(x) {
      const s = seqOf(x);
      if (s) SEQ.openOne(K, s.id, x.step);
    }
  };
  const stopNow = async (rows: QueueItem[]) => {
    setStopping(null);
    setOpen(null);
    const ids = new Set(rows.map(keyOf));
    patchItems(all => all.filter(x => !ids.has(keyOf(x))));
    K.toast((await stopFor(rows, queueAct)).said);
    void readQueue();
  };

  /* the table reads the newest answer through one object that stays */
  const [live] = useState<{ items: QueueItem[]; today: string; does: QueueDoes }>(() => ({ items, today, does }));
  Object.assign(live, { items, today, does });
  const T = useMemo(() => queueModel(K, live, setOpen, () => K.redraw()), [K, live]);

  const cell = (c: Col<QueueItem>, x: QueueItem) => {
    const s = seqOf(x);
    switch (c.id) {
      case "typ":
        return (
          <span className={`sq-chan ${x.ch === "out" ? "ke" : x.ch === "inm" ? "kp" : "kl"}`}>
            <Ci ch={x.ch} />
            <b>{SEQ.CH[x.ch].s}</b>
          </span>
        );
      case "msg":
        return (
          <span className="sq-held">
            {x.why ? (
              <span className="sq-tag w" data-tip={whySaid(x.why)}>
                {whyShort(x.why)}
              </span>
            ) : null}
            <span className="sq-msg">{x.text.replace(/\n/g, " ")}</span>
          </span>
        );
      case "seq":
        return s ? (
          <Hit label={x.sequence} className="sq-ql" onClick={() => SEQ.openOne(K, s.id, x.step)}>
            <Mark K={K} s={s} size={20} />
            <span>{x.sequence}</span>
          </Hit>
        ) : (
          <span>{x.sequence}</span>
        );
      case "stp":
        return s ? `${x.step + 1} of ${s.steps.length}` : String(x.step + 1);
      case "ok":
        return (
          <Hit
            label={`Checked, ${x.name}`}
            className={`sq-box ${x.checked ? "on" : ""}`}
            role="checkbox"
            aria-checked={!!x.checked}
            data-sq-check={x.person}
            onClick={() => void live.does.check([x], !x.checked)}
          >
            <Icon name="check" size={12} />
          </Hit>
        );
      default:
        return drawValue(c.kind, c.v(x), [], []);
    }
  };
  const firstToCheck = items.find(x => x.day === today && !x.checked);
  const openItem = items.find(x => keyOf(x) === open);

  return (
    <div className="sq sq-qu">
      <Head
        className="lb-head"
        title={<Titles K={K} on="queue" />}
        /* one note for one state: the frame's sample tag already says that no message is sent */
        said={queue && !queue.live && !sampleTag() ? <span data-say="sequences:practice">Practice</span> : undefined}
      >
        <div className="lb-slot" ref={setSlot} />
        <More K={K} T={T} />
        <Button
          kind="dark"
          icon="list-checks"
          label="Check today"
          data-sq-checktoday=""
          onClick={() => (firstToCheck ? setOpen(keyOf(firstToCheck)) : K.toast("All of today is checked"))}
        />
      </Head>
      {failed && !queue ? (
        <p className="sq-fail" role="alert">
          {failed}
          <Button label="Try again" onClick={() => void readQueue()} />
        </p>
      ) : (
        <>
          <BigTable
            none={emptyWords(T, {
              all: "Nothing waits to leave",
              td: "Nothing leaves today",
              first: "No first message waits",
              chk: "Nothing left to check today"
            })}
            K={K}
            T={T}
            bar={slot}
            wait={!queue}
            between={
              <div className="sq-lim" data-sq-limits="">
                {LINES.map(l => {
                  const n = items.filter(x => l.ch.includes(x.ch) && x.day === today && !x.why).length,
                    all = items.filter(x => l.ch.includes(x.ch)).length,
                    of = l.ch.reduce((a, ch) => a + (queue?.limits[limitKey[ch]] ?? 0), 0);
                  return (
                    <Hit
                      key={l.name}
                      label={`${l.name}, ${n} of ${of} today, ${all} waiting`}
                      className={l.tone}
                      data-say="sequences:limit"
                      data-say-title={`${l.name}, a day`}
                      data-say-line={`${n} of ${of} planned today · ${all} waiting`}
                      aria-pressed={T.state.f.some(f => f.c === "svc")}
                      onClick={() =>
                        T.pick("svc", T.state.f.some(f => f.c === "svc" && String(f.v) === l.name) ? [] : [l.name])
                      }
                    >
                      <span className="sq-limi">
                        <Ci ch={l.sign} />
                        <span>
                          <b>{l.name}</b>
                          <small>
                            {n} of {of} today
                          </small>
                        </span>
                        <i>
                          <u style={{ width: `${of && n ? Math.max(4, (n / of) * 100) : 0}%` }} />
                        </i>
                        <em>
                          {all}
                          <small>{all === 1 ? "waits" : "wait"}</small>
                        </em>
                      </span>
                    </Hit>
                  );
                })}
              </div>
            }
            draw={{
              name: x => {
                const p = SEQ.personOf(K, x.person);
                return (
                  <Hit
                    label={x.name || (p?.short ?? "")}
                    className="sq-nm"
                    data-sq-item={x.person}
                    onClick={() => T.spec.open(keyOf(x))}
                  >
                    <span className="sq-nmi">
                      {p ? <Html html={K.av(p, 28)} /> : null}
                      <span>
                        <b>{x.name || p?.short}</b>
                        <small>{jobOf(K, x)}</small>
                      </span>
                    </span>
                  </Hit>
                );
              },
              cell
            }}
            open={open}
            bulk={null}
            card={x => (
              <div className="sq-card" data-sq-item={x.person}>
                <Ci ch={x.ch} />
                <span>
                  <b>{x.name || SEQ.personOf(K, x.person)?.short}</b>
                  <small>{x.why ? whySaid(x.why) : x.text.replace(/\n/g, " ")}</small>
                </span>
                <span>{dayName(x.day, today)}</span>
              </div>
            )}
          />
        </>
      )}
      {openItem && queue ? (
        <MessagePanel
          K={K}
          item={openItem}
          items={T.look().shown}
          today={today}
          does={does}
          go={x => setOpen(keyOf(x))}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {stopping ? (
        <StopAsk
          names={stopping.map(x => x.name)}
          onClose={() => setStopping(null)}
          onStop={() => void stopNow(stopping)}
        />
      ) : null}
    </div>
  );
}

function queueModel(
  K: App,
  live: { items: QueueItem[]; today: string; does: QueueDoes },
  open: (key: string) => void,
  redraw: () => void
): Model<QueueItem> {
  const col = (
    id: string,
    l: string,
    w: number,
    icon: string,
    v: Col<QueueItem>["v"],
    more: Partial<Col<QueueItem>> = {}
  ) => ({
    id,
    g: "Message",
    l,
    w,
    icon,
    t: "text" as const,
    kind: "text" as const,
    v,
    ...more
  });
  const days = () => [...new Set(live.items.map(x => x.day))].sort().map(d => dayName(d, live.today));
  const WORD: { [id: string]: string } = {
    typ: "qchannel",
    msg: "qmessage",
    seq: "qsequence",
    stp: "qstep",
    ok: "qchecked",
    svc: "qservice",
    own: "qsender",
    job: "qjob",
    day: "qday"
  };
  /* a message that does not leave as it is says why on its own cell */
  const CELL: { [id: string]: (x: QueueItem) => { say: string; line: string } } = {
    typ: x => ({ say: `sequences:ch-${x.ch}`, line: `Step ${x.step + 1} of ${x.sequence}` }),
    msg: x =>
      x.why
        ? { say: "sequences:held", line: whySaid(x.why) }
        : { say: "sequences:qmessage", line: `${x.text.length} characters` },
    seq: x => ({ say: "sequences:qsequence", line: x.sequence }),
    stp: x => ({ say: "sequences:qstep", line: `Step ${x.step + 1}` }),
    ok: x => ({ say: "sequences:qchecked", line: x.checked ? "Checked" : "Not checked yet" })
  };
  const said = (all: Col<QueueItem>[]) =>
    all.map(c => ({ ...c, ...(WORD[c.id] ? { say: `sequences:${WORD[c.id]}` } : {}), sayCell: CELL[c.id] }));
  const cols = (): Col<QueueItem>[] => [
    col("typ", "Channel", 148, "radio-tower", x => SEQ.CH[x.ch].s, { from: "The channel belongs to the step." }),
    col("msg", "Message", 382, "text", x => x.text.replace(/\n/g, " "), {
      grow: true,
      from: "Open the line to read it all, or to change the text."
    }),
    col("seq", "Sequence", 196, "workflow", x => x.sequence, {
      group: true,
      from: "The person was added to this sequence."
    }),
    col("stp", "Step", 84, "list-ordered", x => x.step + 1, {
      t: "num",
      kind: "num",
      from: "Its place in the sequence."
    }),
    col("ok", "Checked", 106, "check", x => (x.checked ? "Yes" : ""), { from: "Press the box." }),
    col("svc", "Service", 120, "cable", x => LINES.find(l => l.ch.includes(x.ch))?.name ?? "", {
      from: "The service belongs to the step."
    }),
    col("own", "Sender", 130, "user-check", x => senderOf(K, x), { from: "Who last changed what the sequence sends." }),
    col("job", "Job", 200, "id-card", x => jobOf(K, x), { from: "The job is on the page of the person." }),
    col("day", "Day", 132, "clock", x => dayName(x.day, live.today), {
      group: true,
      t: "enum" as const,
      kind: "one" as const,
      options: days,
      /* the groups stand in the order of the days, not of their names */
      opts: days(),
      from: "Send it a day later from its menu."
    })
  ];
  const hide = ["svc", "own", "job", "day"],
    view = (id: string, name: string, f: { c: string; op: string; v: string | string[] }[] = []) => ({
      id,
      name,
      say: `sequences:q${id}`,
      st: { f, sort: [], group: "day", hide }
    });
  return tableModel<QueueItem>({
    id: "queue",
    title: "Queue",
    file: "queue",
    noun: ["message", "messages"],
    findIn: "Search a person, a sequence or words of a message",
    cells: true,
    cols: () => said(cols()),
    name: {
      say: "sequences:qperson",
      l: "Person",
      g: "Message",
      w: 226,
      v: x => x.name,
      q: x => `${x.name} ${jobOf(K, x)} ${x.text}`
    },
    rows: () => live.items,
    key: keyOf,
    views: [
      view("all", "All"),
      view("td", "Today", [{ c: "day", op: "in", v: ["Today"] }]),
      view("first", "First messages", [{ c: "stp", op: "lte", v: "1" }]),
      view("chk", "To check", [
        { c: "day", op: "in", v: ["Today"] },
        { c: "ok", op: "empty", v: "" }
      ])
    ],
    menu: rows => [
      {
        label: rows.every(x => x.checked) ? "Not checked" : "Looks right",
        icon: "check",
        on: () => live.does.check(rows, !rows.every(x => x.checked))
      },
      { label: "Send a day later", icon: "clock", on: () => live.does.later(rows) },
      ...(rows.length === 1 ? [{ label: "Change the text", icon: "pencil", on: () => live.does.change(rows[0]) }] : []),
      {
        label: rows.length > 1 ? "Stop for these people" : `Stop for ${rows[0]?.name.split(" ")[0]}`,
        icon: "circle-stop",
        on: () => live.does.stop(rows)
      }
    ],
    open: id => open(String(id)),
    redraw,
    say: words => K.toast(words)
  });
}
