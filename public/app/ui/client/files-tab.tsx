/* The Files tab: what is kept for the client in the app. A file opens in the viewer's window. */

import { Banner } from "@astryxdesign/core/Banner";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../../_kit/react/kit.tsx";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { O01NEEDDOC } from "../need-doc.ts";
import { APPBRAND } from "../words.ts";
import { addFiles, bytesOf, download, filesOf, removeFile, sizeSaid, whenAt } from "./files.ts";
import { again } from "./page.ts";
import { keyOf } from "./record.ts";
import type { Visit } from "./types.ts";

export function Files({ v }: { v: Visit }) {
  const { id } = v.rec.client,
    viewer = useRef<ReturnType<typeof O01NEEDDOC.openFiles>>(null),
    [on, setOn] = useState(""),
    [wrong, setWrong] = useState(""),
    [adding, setAdding] = useState(false),
    files = filesOf(id),
    close = () => {
      const now = viewer.current;
      viewer.current = null;
      setOn("");
      now?.destroy();
    },
    open = (key: string) => {
      setOn(key);
      if (viewer.current) return viewer.current.open(key);
      viewer.current = O01NEEDDOC.openFiles({
        id: keyOf(id, 40),
        files: files.map(f => ({ ...f, read: () => bytesOf(id, f) })),
        key,
        K: v.K,
        onChange: (kind, what) => {
          if (kind === "viewer-open" && typeof what?.key === "string" && what.key) setOn(what.key);
          if (kind === "viewer-close" && viewer.current) close();
        }
      });
    },
    add = async (picked: File | File[] | null) => {
      if (!picked) return;
      setAdding(true);
      close();
      setWrong(await addFiles(v.K, id, [picked].flat()));
      setAdding(false);
      again();
    };
  useEffect(
    () => () => {
      viewer.current?.destroy();
      viewer.current = null;
    },
    []
  );
  const tip = `Files stay in ${APPBRAND.name}, up to 5 MB each`;
  return (
    <div className="cl-files">
      <section data-cl2-card="files-tab">
        {wrong ? <Banner status="warning" title={wrong} data-cl2r-fnotice="" onDismiss={() => setWrong("")} /> : null}
        <ul className="cl-tiles">
          {files.map(f => (
            <li key={f.id} data-cl2r-file={f.id} className={on === f.id ? "on" : ""}>
              <Hit label={`Open ${f.name}`} className="cl-open" onClick={() => open(f.id)}>
                <span className="cl-tile-ic">
                  <Icon name="file-text" />
                </span>
                <span className="cl-grow">
                  <b title={f.name}>{f.name}</b>
                  <small>{`${sizeSaid(f.size)}, ${whenAt(f.at)}, by ${f.by || "someone"}`}</small>
                </span>
              </Hit>
              <Button
                kind="icon"
                small
                icon="download"
                label={`Download ${f.name}`}
                data-tip="Download"
                data-cl2r-dl=""
                onClick={async () => setWrong(await download(id, f))}
              />
              <Button
                kind="icon"
                small
                icon="trash-2"
                label={`Remove ${f.name}`}
                data-tip={`Remove from ${APPBRAND.name}`}
                data-cl2r-rm=""
                onClick={() => {
                  close();
                  removeFile(id, f);
                  again();
                }}
              />
            </li>
          ))}
          <li className="cl-add">
            <label
              data-tip={tip}
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                add([...e.dataTransfer.files]);
              }}
            >
              <Icon name="file-plus" />
              <b>{adding ? "Adding" : "Add a file"}</b>
              <small>Contract, rates, brief</small>
              <input
                type="file"
                multiple
                onChange={e => {
                  add([...(e.target.files ?? [])]);
                  e.target.value = "";
                }}
              />
            </label>
          </li>
        </ul>
      </section>
    </div>
  );
}
