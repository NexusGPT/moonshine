/* Where a search looks when it names no place: the need's place, else the installation's (body.ts dfltPlace, the request's own decision).
   It is paid for, so it is shown wherever a search is read or run. */
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { dfltPlace } from "./body.ts";
import "./default-place.css";

/** a press on it changes it (`edit`); `gone` takes it off: the search then looks everywhere */
export function DefaultPlace({
  of,
  edit,
  gone
}: {
  of: Parameters<typeof dfltPlace>[0];
  edit?: () => void;
  gone?: () => void;
}) {
  const where = dfltPlace(of);
  if (!where?.place) return null;
  const tip = where.why === "the need's place" ? "The need's place" : "Your default place, from Settings",
    face = (
      <>
        <Icon name="map-pin" size={13} />
        <span>{where.place}</span>
        <small>default</small>
      </>
    );
  return (
    <span className="sx-dflt" data-tip={tip} data-sx-dflt="">
      {edit ? (
        <Hit label={where.place} className="sx-place" onClick={edit}>
          {face}
        </Hit>
      ) : (
        <span className="sx-place">{face}</span>
      )}
      {gone ? (
        <Hit label="Search everywhere" className="sx-x" data-noplace="" onClick={gone}>
          <Icon name="x" size={12} />
        </Hit>
      ) : null}
    </span>
  );
}
