/* The one "Export" of a list, on the line of its tools: a sheet, the text file, or a designed report. With lines ticked it takes
   the ticked ones, and says so. */
import { useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { type Action, Menu } from "../../_kit/react/popup.tsx";
import { saveCsv, saveXlsx } from "./files.ts";
import type { Model } from "./model.ts";
import { openReport } from "./report.tsx";

export function exportChoices<R>(K: App, T: Model<R>): Action[] {
  const n = T.state.tick.size,
    which = n ? "ticked" : "view",
    of = n ? `, the ${n.toLocaleString("en-GB")} ticked` : "";
  return [
    {
      label: `Excel${of}`,
      icon: "file-spreadsheet",
      run: () => saveXlsx(K, T, which),
      hooks: { "data-t-xlsx": which }
    },
    { label: `CSV${of}`, icon: "file-text", run: () => saveCsv(K, T, which), hooks: { "data-t-csv": which } },
    { label: `Report${of}`, icon: "printer", run: () => void openReport(T, which), hooks: { "data-t-pdf": "" } }
  ];
}

export function ExportButton<R>({ K, T }: { K: App; T: Model<R> }) {
  const [by, setBy] = useState<HTMLElement | null>(null);
  return (
    <>
      <Hit
        label="Export"
        className="mt-tool"
        data-say="table:export"
        data-t-menu="export"
        data-mt-export=""
        aria-haspopup="menu"
        onClick={e => setBy(e.currentTarget)}
      >
        <Icon name="download" />
        Export
      </Hit>
      {by ? <Menu by={by} label="Export" items={exportChoices(K, T)} onClose={() => setBy(null)} /> : null}
    </>
  );
}
