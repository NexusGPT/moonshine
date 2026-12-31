/* The head of the page: where you are, what is missing, the schedule beside "Launch", and the rest under "More". */
import "../say/index.ts";
import { useRef, useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { address } from "../../_kit/app.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Head } from "../../_kit/react/page.tsx";
import { Menu, Popup } from "../../_kit/react/popup.tsx";
import { Window } from "../../_kit/react/window.tsx";
import { AppStore } from "../store.ts";
import { plural } from "../words.ts";
import { nobody } from "./counts.ts";
import { create } from "./create.ts";
import type { Door } from "./doors.tsx";
import { searchSet } from "./draft-search.ts";
import { clearText } from "./read.ts";
import { firstRun } from "./run.ts";
import { schedule } from "./schedule.ts";
import { real, S, sources } from "./state.ts";

/** what must be there before "Launch": each names what it opens */
type Missing = { id: "client" | "title" | "search" | "assess"; label: string };
function missing(): Missing[] {
  const list: [boolean, Missing][] = [
    [!!(S.client || S.pool), { id: "client", label: "Client" }],
    [!!S.title.trim(), { id: "title", label: "Job title" }],
    [searchSet(), { id: "search", label: "Search criteria" }],
    [S.ac.length > 0, { id: "assess", label: "Assessment criteria" }]
  ];
  return list.filter(([done]) => !done).map(([, m]) => m);
}

async function finish(K: App) {
  if (!sources().length) return K.toast("Pick at least one source");
  const n = create();
  if (real()) {
    /* "The need is created" is said once the store has it, and the first run starts then */
    S.saving = true;
    await AppStore.flush();
    S.saving = false;
  }
  K.toast(`${n.need} created and saved`);
  firstRun(K, n).then(() => {
    if (S.frun?.err) K.toast(`The first search stopped: ${S.frun.err}`);
  });
  K.go("o01-need");
}

/** the schedule in a few words, for the button beside "Launch" */
function scheduleShort() {
  if (!S.rep) return S.first === "now" ? "Once, now" : "Once, tomorrow 07:00";
  const f = schedule(),
    weekdays = [1, 2, 3, 4, 5].every(d => S.days.has(d)) && S.days.size === 5;
  if (S.unit === "hour") return `Every ${S.n > 1 ? `${S.n} hours` : "hour"}`;
  if (S.n > 1) return `Every ${plural(S.n, S.unit)}`;
  if (S.unit === "day" && S.days.size === 7) return `Daily ${f.at}`;
  if (weekdays) return `Weekdays ${f.at}`;
  return S.unit === "month" ? `Monthly ${f.at}` : `Weekly ${f.at}`;
}

export function Top({ K, open, focusTitle }: { K: App; open: (door: Door) => void; focusTitle: () => void }) {
  const left = missing(),
    [list, setList] = useState<HTMLElement | null>(null),
    [more, setMore] = useState<HTMLElement | null>(null),
    bar = useRef<HTMLSpanElement>(null),
    [empty, setEmpty] = useState(false),
    launch = () => {
      if (left.length) return setList(bar.current);
      if (S.saving || S.created) return;
      /* asked once: a search that finds nobody is launched only when the person says so */
      void nobody().then(none => (none ? setEmpty(true) : finish(K)));
    },
    jump = (m: Missing) => {
      setList(null);
      if (m.id === "title") focusTitle();
      else open(m.id === "client" ? "client" : m.id);
    };
  return (
    <>
      <Head
        title={
          <span className="nn-crumb">
            <a href={address("o01-needs")} data-go="o01-needs">
              Needs
            </a>
            <Icon name="chevron-right" size={13} />
            <span data-s-htitle="">New need</span>
          </span>
        }
        said={
          real() && (S.client || S.title || S.jd || S.ac.length) ? (
            <span className="nn-saved">
              <Icon name="check" size={13} />
              Draft saved
            </span>
          ) : null
        }
      >
        <span className="nn-go" ref={bar}>
          {left.length ? (
            <Hit
              label={`Missing ${left.length}`}
              className="nn-miss"
              data-s-missing=""
              onClick={() => setList(bar.current)}
            >
              <Icon name="triangle-alert" />
              <span data-say="newneed:missing" data-say-line={left.map(m => m.label).join(", ")}>
                Missing
              </span>
              <b>{left.length}</b>
            </Hit>
          ) : null}
          <span className={`nn-launch ${left.length ? "no" : ""}`}>
            <Hit label="Schedule" className="nn-sch" data-s-sched="" onClick={() => open("schedule")}>
              <Icon name="calendar-clock" />
              <span data-say="newneed:schedule" data-say-line={scheduleShort()}>
                {scheduleShort()}
              </span>
              <Icon name="chevron-down" size={12} />
            </Hit>
            <Hit label="Launch" className="nn-play" data-s-launch="" onClick={launch}>
              <Icon name="play" />
              <span data-say="newneed:launch">Launch</span>
            </Hit>
          </span>
          <Button
            kind="icon"
            icon="ellipsis"
            label="More"
            aria-haspopup="menu"
            data-s-more=""
            onClick={e => setMore(e.currentTarget)}
          />
        </span>
      </Head>
      {empty ? (
        <Window
          title="This search finds nobody"
          width={420}
          onClose={() => setEmpty(false)}
          footer={
            <>
              <Button
                kind="dark"
                label="Change it"
                data-s-change=""
                onClick={() => {
                  setEmpty(false);
                  open("search");
                }}
              />
              <Button
                label="Launch anyway"
                data-s-anyway=""
                onClick={() => {
                  setEmpty(false);
                  finish(K);
                }}
              />
            </>
          }
        >
          <span />
        </Window>
      ) : null}
      {more ? (
        <Menu
          by={more}
          label="More"
          onClose={() => setMore(null)}
          items={[
            {
              label: "Clear the text",
              icon: "eraser",
              off: !S.jd,
              hooks: { "data-s-clear": "" },
              run: () => clearText()
            },
            { label: "Cancel", icon: "x", hooks: { "data-s-cancel": "" }, run: () => K.go("o01-needs") }
          ]}
        />
      ) : null}
      {list && left.length ? (
        <Popup by={list} label="Missing" className="nn-missing" onClose={() => setList(null)}>
          {left.map(m => (
            <Hit key={m.id} label={m.label} className="ms-mi" data-s-miss={m.id} onClick={() => jump(m)}>
              <Icon name="triangle-alert" />
              <span>{m.label}</span>
            </Hit>
          ))}
        </Popup>
      ) : null}
    </>
  );
}
