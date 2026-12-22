// Company branding. Saved in this browser only until the backend has a tenant record.
export type Brand = { name: string; logo: string | null; color: string; businessType: string };

export const DEFAULT_BRAND: Brand = { name: "FazeMate", logo: null, color: "#5932EA", businessType: "" };
const KEY = "fazemate_settings";

export function readBrand(): Brand {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!s) return DEFAULT_BRAND;
    return {
      name: typeof s.companyName === "string" && s.companyName.trim() ? s.companyName.trim().slice(0, 40) : DEFAULT_BRAND.name,
      logo: typeof s.logoPreview === "string" && s.logoPreview.startsWith("data:image/") ? s.logoPreview : null,
      businessType: typeof s.businessType === "string" ? s.businessType.slice(0, 40) : "",
      color: /^#[0-9a-fA-F]{6}$/.test(s.brandColor || "") ? s.brandColor : DEFAULT_BRAND.color,
    };
  } catch {
    return DEFAULT_BRAND;
  }
}

/** White or near-black, whichever reads better on the colour. */
export function readableOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lum > 0.5 ? "#111827" : "#ffffff";
}

export function applyBrand(b: Brand) {
  const root = document.documentElement;
  root.style.setProperty("--primary", b.color);
  root.style.setProperty("--ring", b.color);
  root.style.setProperty("--sidebar-primary", b.color);
  const fg = readableOn(b.color);
  root.style.setProperty("--primary-foreground", fg);
  root.style.setProperty("--sidebar-primary-foreground", fg);
}

export const BRAND_EVENT = "fazemate:brand";
