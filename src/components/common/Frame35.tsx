import { useBrand } from "../../context/BrandContext";

/** Sidebar brand block: the company logo and name from the brand settings. */
export default function Frame() {
  const { name, logo } = useBrand();
  return (
    <div className="flex gap-3 items-center min-w-0">
      <div
        className="h-10 w-10 flex-shrink-0 rounded-full overflow-hidden flex items-center justify-center"
        style={{ background: logo ? "transparent" : "var(--primary)" }}
      >
        {logo ? (
          <img src={logo} alt="" className="h-full w-full object-contain" />
        ) : (
          <span className="text-lg font-semibold" style={{ color: "var(--primary-foreground)" }}>
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
      </div>
      <span className="font-semibold text-lg text-foreground truncate">{name}</span>
    </div>
  );
}
