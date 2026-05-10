/**
 * White Label Theme Engine
 *
 * Converts a WhiteLabelConfig into CSS variables injected
 * into <head> via a Next.js Server Component.
 */

export interface BrandTheme {
  brandName:        string;
  logoUrl?:         string | null;
  faviconUrl?:      string | null;
  primaryColor:     string;
  secondaryColor:   string;
  accentColor:      string;
  bgColor:          string;
  textColor:        string;
  customCss?:       string | null;
  supportEmail?:    string | null;
  tagline?:         string | null;
  hideNexusAI:      boolean;
}

export const DEFAULT_THEME: BrandTheme = {
  brandName:      "NexusAI",
  primaryColor:   "#5a6aff",
  secondaryColor: "#8b5cf6",
  accentColor:    "#06b6d4",
  bgColor:        "#0a0a14",
  textColor:      "#f1f5f9",
  hideNexusAI:    false,
};

/**
 * Converts a BrandTheme to a <style> string with CSS variables.
 * Injected into <head> in the root layout for white-label tenants.
 */
export function buildThemeCss(theme: Partial<BrandTheme>): string {
  const t = { ...DEFAULT_THEME, ...theme };

  // Convert hex to HSL for Tailwind CSS variable compatibility
  const cssVars = [
    `--brand-primary: ${t.primaryColor};`,
    `--brand-secondary: ${t.secondaryColor};`,
    `--brand-accent: ${t.accentColor};`,
    `--brand-bg: ${t.bgColor};`,
    `--brand-text: ${t.textColor};`,
    // Override Tailwind primary
    `--primary: ${hexToHslStr(t.primaryColor)};`,
  ].join("\n  ");

  const base = `:root {\n  ${cssVars}\n}`;
  const custom = t.customCss ?? "";

  return `${base}\n\n${custom}`;
}

/**
 * Build <meta> tags for white-label.
 */
export function buildMetaTags(theme: Partial<BrandTheme>) {
  const t = { ...DEFAULT_THEME, ...theme };
  return {
    title:       t.brandName,
    description: t.tagline ?? `${t.brandName} – AI Content Factory`,
    favicon:     t.faviconUrl ?? "/favicon.ico",
  };
}

/**
 * Resolve the white-label config from a custom domain header.
 * Returns null if no matching config found.
 */
export async function resolveWhiteLabelByDomain(
  domain: string
): Promise<BrandTheme | null> {
  // Dynamic import to avoid loading prisma in edge middleware
  const { prisma } = await import("@/lib/prisma");

  const config = await prisma.whiteLabelConfig.findFirst({
    where:   { customDomain: domain, domainVerified: true },
    include: { agency: { select: { name: true, logoUrl: true } } },
  });

  if (!config) return null;

  return {
    brandName:      config.brandName,
    logoUrl:        config.logoUrl,
    faviconUrl:     config.faviconUrl,
    primaryColor:   config.primaryColor,
    secondaryColor: config.secondaryColor,
    accentColor:    config.accentColor,
    bgColor:        config.bgColor,
    textColor:      config.textColor,
    customCss:      config.customCss,
    supportEmail:   config.supportEmail,
    tagline:        config.tagline,
    hideNexusAI:    config.hideNexusAIBranding,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function hexToHslStr(hex: string): string {
  // Remove #
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}
