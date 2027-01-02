/* What stands on a screen while it reads something: the grey shape of what comes, never words. The label is for a screen reader. */
import "./waiting.css";
import { Skeleton } from "@astryxdesign/core/Skeleton";

/** in the place of a list, a form or a block of text */
export const Waiting = ({
  label,
  lines = 3,
  height = 36,
  ...hook
}: {
  label: string;
  lines?: number;
  height?: number;
  [hook: `data-${string}`]: string;
}) => (
  <div className="wt-lines" role="status" aria-label={label} {...hook}>
    {Array.from({ length: lines }, (_, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: grey lines, all the same
      <Skeleton key={i} index={i} height={height} />
    ))}
  </div>
);

/** in the place of a few words or a number, inside a line. It is an image with a name: ten on a page are not read out one by one */
export const WaitingWord = ({ label, width = 120 }: { label: string; width?: number }) => (
  <span className="wt-word" role="img" aria-label={label} style={{ width }}>
    <Skeleton height={14} radius={1} />
  </span>
);
