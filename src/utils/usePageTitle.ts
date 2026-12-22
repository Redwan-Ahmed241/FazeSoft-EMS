import { useEffect } from "react";
import { readBrand } from "./brand";

/** Sets the browser tab title for the current page, e.g. "Sign in – Acme". */
export function usePageTitle(title: string) {
  useEffect(() => {
    const name = readBrand().name;
    document.title = title ? `${title} – ${name}` : name;
  }, [title]);
}
