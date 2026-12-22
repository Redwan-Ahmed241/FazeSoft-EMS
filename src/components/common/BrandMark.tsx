import { useBrand } from "../../context/BrandContext";

/** Company logo and name. `onHero` forces white text for use on the brand gradient. */
export function BrandMark({ onHero = false }: { onHero?: boolean }) {
  const { name, logo } = useBrand();
  return (
    <span className={`brand-mark${onHero ? " brand-mark--hero" : ""}`}>
      {logo ? (
        <img src={logo} alt="" className="brand-mark__logo" />
      ) : (
        <span className="brand-mark__dot" aria-hidden="true" />
      )}
      <span className="brand-mark__name">{name}</span>
    </span>
  );
}
