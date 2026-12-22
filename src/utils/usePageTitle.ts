import { useEffect } from "react";

/** Sets the browser tab title for the current page, e.g. "Sign in – FazeMate". */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} – FazeMate` : "FazeMate";
  }, [title]);
}
