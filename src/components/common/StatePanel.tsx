import { ReactNode } from "react";

type Props = {
  kind: "loading" | "empty" | "error";
  title: string;
  hint?: string;
  action?: { label: string; onClick: () => void };
  children?: ReactNode;
};

/** One look for the three states a data screen can be in. */
export function StatePanel({ kind, title, hint, action }: Props) {
  return (
    <div className={`state-panel state-panel--${kind}`} role={kind === "error" ? "alert" : "status"} aria-live="polite">
      {kind === "loading" && <span className="state-panel__spinner" aria-hidden="true" />}
      <p className="state-panel__title">{title}</p>
      {hint && <p className="state-panel__hint">{hint}</p>}
      {action && (
        <button type="button" className="state-panel__action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
