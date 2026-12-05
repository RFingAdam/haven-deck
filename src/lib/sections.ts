import type { DeckKey, DeckPage, DeckSection } from "./types";

export type SectionTab = DeckSection & { short: string; keys: DeckKey[] };

function titleFromId(id: string): string {
  return id
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function tabFromDef(def: DeckSection): SectionTab {
  return { id: def.id, label: def.label, short: def.short?.trim() || def.label, keys: [] };
}

/**
 * Sub-tabs for a page. Empty when the page has no sections and no keyed `section`,
 * so the existing single grid is unchanged.
 */
export function sectionsForPage(page: DeckPage, excludeIds: Iterable<string> = []): SectionTab[] {
  const skip = new Set(excludeIds);
  const keys = page.keys.filter((k) => !k.pinned && !skip.has(k.id));
  const defs = page.sections ?? [];
  const known = new Map(defs.map((d) => [d.id, tabFromDef(d)]));
  const extras: SectionTab[] = [];
  const loose: DeckKey[] = [];

  for (const key of keys) {
    const id = key.section?.trim();
    if (!id) {
      loose.push(key);
      continue;
    }
    const existing = known.get(id) ?? extras.find((t) => t.id === id);
    if (existing) {
      existing.keys.push(key);
      continue;
    }
    extras.push({ id, label: titleFromId(id), short: titleFromId(id), keys: [key] });
  }

  const tabs = [...defs.map((d) => known.get(d.id)!), ...extras].filter((t) => t.keys.length > 0);
  if (tabs.length === 0) return [];
  if (loose.length) tabs.push({ id: "more", label: "More", short: "More", keys: loose });
  return tabs;
}
