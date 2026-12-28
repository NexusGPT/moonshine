/* Everybody who asked the team to stop writing: their words, who said it and when, who lifted it and why, and the way back. */
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import type { App } from "../../../../src/screen-types.ts";
import { Icon } from "../../_kit/react/kit.tsx";
import { Title } from "../../_kit/react/page.tsx";
import { DoNotWriteWindow, Words } from "../do-not-write.tsx";
import { handleAt, readRefusals, refusals } from "../do-not-write.ts";
import { addressOf } from "../person/address.ts";

export function Refusals({ K }: { K: App }) {
  const [asks, setAsks] = useState<string | null>(null),
    list = refusals(),
    lifting = list.find(x => x.handle === asks);
  /* a reply can bring one while the page is open */
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the rules open
  useEffect(() => void readRefusals().then(K.redraw), []);
  return (
    <section className="o01cw-rule" data-tm-refusals="">
      <Title said="Nobody in the team writes to them, in any sequence, until someone lifts it.">
        People who asked us to stop writing
      </Title>
      {list.length ? (
        <ul className="dnw-list">
          {list.map(({ handle, r }) => {
            const p = K.P.find(x => handleAt(x.linkedin) === handle),
              name = r.name || handle;
            return (
              <li key={handle} className="dnw" data-dnw={r.lifted ? "lifted" : "holds"}>
                <Icon name={r.lifted ? "history" : "ban"} size={16} />
                <div>
                  {!p ? (
                    <b>{name}</b>
                  ) : (
                    <a href={`?view=o01-person&${addressOf(p)}`} data-go="o01-person" data-arg={addressOf(p)}>
                      <b>{name}</b>
                    </a>
                  )}
                  <Words r={r} />
                </div>
                {r.lifted ? null : (
                  <Button
                    size="sm"
                    variant="secondary"
                    label={`Write to ${name} again`}
                    data-dnw-lift=""
                    onClick={() => setAsks(handle)}
                  >
                    Write to them again
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <small>Nobody has asked yet. A reply that says so is noted here by itself.</small>
      )}
      {lifting ? (
        <DoNotWriteWindow
          K={K}
          who={{
            linkedin: `https://www.linkedin.com/in/${encodeURIComponent(lifting.handle)}`,
            name: lifting.r.name,
            first: lifting.r.name?.split(" ")[0] || "them"
          }}
          r={lifting.r}
          onClose={() => setAsks(null)}
        />
      ) : null}
    </section>
  );
}
