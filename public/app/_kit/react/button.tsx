/* The buttons of the app: "dark" for the one main action of a view, "white" for the others, "quiet" for a tool in a head,
   "icon" for a picture alone. `label` is what it says, and its spoken name. Hit is the same button with no look, for a part
   that draws its own (a tab, a line of a menu): Astryx's behaviour, our look. */
import "./parts.css";
import { Button as Pressed, type ButtonProps as PressedProps } from "@astryxdesign/core/Button";
import { Icon } from "./kit.tsx";

export function Hit({ className = "", ...rest }: Omit<PressedProps, "variant">) {
  return <Pressed {...rest} variant="ghost" className={`ms-flat ${className}`} />;
}

export type ButtonKind = "dark" | "white" | "quiet" | "icon";

export function Button({
  kind = "white",
  icon,
  small,
  className = "",
  label,
  ...rest
}: Omit<PressedProps, "variant" | "icon" | "size" | "children"> & {
  kind?: ButtonKind;
  icon?: string;
  small?: boolean;
}) {
  return (
    <Hit {...rest} label={rest["aria-label"] ?? label} className={`ms-btn ${kind} ${small ? "sm" : ""} ${className}`}>
      {icon ? <Icon name={icon} size={14} /> : null}
      {kind === "icon" ? null : label}
    </Hit>
  );
}
