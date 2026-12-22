import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Brand, BRAND_EVENT, applyBrand, readBrand } from "../utils/brand";

const BrandContext = createContext<Brand>(readBrand());

export function BrandProvider({ children }: { children: ReactNode }) {
  const [brand, setBrand] = useState<Brand>(readBrand);

  useEffect(() => {
    applyBrand(brand);
    // Tab icon: the company logo when there is one, the default mark otherwise.
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    if (!link.dataset.defaultHref) link.dataset.defaultHref = link.getAttribute("href") ?? "";
    link.removeAttribute("type");
    link.setAttribute("href", brand.logo ?? link.dataset.defaultHref);
  }, [brand]);

  useEffect(() => {
    const refresh = () => setBrand(readBrand());
    window.addEventListener(BRAND_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(BRAND_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>;
}

export const useBrand = () => useContext(BrandContext);
