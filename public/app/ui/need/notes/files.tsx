/* The files of a need, under its tasks: attach one or a recording by its link, open one beside the notes, remove one and take it back. */
import { useEffect, useRef, useState } from "react";
import { Button, Hit } from "../../../_kit/react/button.tsx";
import { Icon } from "../../../_kit/react/kit.tsx";
import { Menu } from "../../../_kit/react/popup.tsx";
import { fmtSize } from "../../need-doc/kinds.ts";
import type { DocFile } from "../../need-doc.ts";
import { type Recording, recordingSaid } from "./recordings.ts";

/* the link of a new recording, in the place of "Add a file": Enter adds it, Escape closes */
function LinkField({ onAdd, onClose }: { onAdd: (link: string) => void; onClose: () => void }) {
  const field = useRef<HTMLInputElement>(null),
    [link, setLink] = useState("");
  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  return (
    <input
      ref={field}
      type="url"
      className="nt-link"
      value={link}
      placeholder="Recording link, then Enter"
      aria-label="Link to the meeting recording"
      data-nt-f="link"
      onChange={e => setLink(e.target.value)}
      onBlur={() => link.trim() || onClose()}
      onKeyDown={e => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
        if (e.key === "Enter" && link.trim()) onAdd(link.trim());
      }}
    />
  );
}

export function Files(props: {
  files: DocFile[];
  off: boolean;
  onAdd: (files: File[]) => Promise<void>;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
  recordings: Recording[];
  onRecording: (id: string) => void;
  onRemoveRecording: (id: string) => void;
  onLink: (link: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null),
    [adding, setAdding] = useState(false),
    [by, setBy] = useState<HTMLElement | null>(null),
    [linking, setLinking] = useState(false),
    count = props.files.length + props.recordings.length;
  return (
    <section className="nt-card nt-files">
      <header>
        <h2>Files</h2>
        <small>{count || ""}</small>
      </header>
      {props.recordings.map(r => {
        const name = r.title || r.link || "Recording";
        return (
          <div key={r.id} className="nt-line">
            <Hit
              label={`Open ${name}`}
              className="nt-open"
              data-nt-recording={r.id}
              onClick={() => props.onRecording(r.id)}
            >
              <Icon name="mic" />
              <span className="nt-lines">
                <strong>{name}</strong>
                <em>{recordingSaid(r)}</em>
              </span>
            </Hit>
            {props.off ? null : (
              <Button
                kind="icon"
                small
                icon="x"
                label={`Remove ${name}`}
                onClick={() => props.onRemoveRecording(r.id)}
              />
            )}
          </div>
        );
      })}
      {props.files.map(f => (
        <div key={f.id} className="nt-line">
          <Hit label={`Open ${f.name}`} className="nt-open" data-nt-file={f.id} onClick={() => props.onOpen(f.id)}>
            <Icon name="file-text" />
            <strong>{f.name}</strong>
            <em>{fmtSize(f.size)}</em>
          </Hit>
          {props.off ? null : (
            <Button kind="icon" small icon="x" label={`Remove ${f.name}`} onClick={() => props.onRemove(f.id)} />
          )}
        </div>
      ))}
      {count ? null : <p>No file yet</p>}
      {props.off ? null : linking ? (
        <LinkField
          onClose={() => setLinking(false)}
          onAdd={link => {
            setLinking(false);
            props.onLink(link);
          }}
        />
      ) : (
        <>
          <Button
            kind="quiet"
            small
            icon="paperclip"
            label={adding ? "Adding" : "Add a file"}
            isDisabled={adding}
            data-nt-attach=""
            aria-haspopup="menu"
            onClick={e => setBy(e.currentTarget)}
          />
          {by ? (
            <Menu
              by={by}
              label="Add a file"
              onClose={() => setBy(null)}
              items={[
                {
                  label: "From this computer",
                  icon: "upload",
                  run: () => input.current?.click(),
                  hooks: { "data-nt-from": "computer" }
                },
                {
                  label: "Recording link",
                  icon: "mic",
                  run: () => setLinking(true),
                  hooks: { "data-nt-from": "link" }
                }
              ]}
            />
          ) : null}
          <input
            ref={input}
            type="file"
            multiple
            hidden
            data-nt-filein=""
            onChange={async e => {
              const picked = [...(e.target.files ?? [])];
              e.target.value = "";
              if (!picked.length) return;
              setAdding(true);
              try {
                await props.onAdd(picked);
              } finally {
                setAdding(false);
              }
            }}
          />
        </>
      )}
    </section>
  );
}
