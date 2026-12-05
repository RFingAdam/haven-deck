import { describe, expect, it } from "vitest";
import { sectionsForPage } from "./sections";
import type { DeckKey, DeckPage } from "./types";

function key(id: string, section?: string): DeckKey {
  return { id, label: id, icon: "radio", tone: "steel", action: { type: "play", clipId: id }, section };
}

const sections = [
  { id: "heli-logi", label: "Heli & Logi", short: "Heli" },
  { id: "fob-base", label: "FOB & Base", short: "FOB" },
  { id: "spoken", label: "Spoken Lines", short: "Spoken" },
];

function page(keys: DeckKey[], defs = sections): DeckPage {
  return { id: "songs", label: "Songs", keys, sections: defs };
}

describe("sectionsForPage", () => {
  it("returns no tabs when the page has no sections", () => {
    const p: DeckPage = { id: "sounds", label: "Sounds", keys: [key("tap"), key("confirm")] };
    expect(sectionsForPage(p)).toEqual([]);
  });

  it("groups keys onto named tabs and hides empty defs", () => {
    const tabs = sectionsForPage(
      page([
        key("heli_one", "heli-logi"),
        key("heli_two", "heli-logi"),
        key("fob_one", "fob-base"),
        key("line_one", "spoken"),
      ]),
    );
    expect(tabs.map((t) => [t.id, t.short, t.keys.length])).toEqual([
      ["heli-logi", "Heli", 2],
      ["fob-base", "FOB", 1],
      ["spoken", "Spoken", 1],
    ]);
  });

  it("puts unknown section ids after the built-in list and unsectioned keys on More", () => {
    const tabs = sectionsForPage(
      page([
        key("heli_one", "heli-logi"),
        key("vault_one", "vault"),
        key("loose_one"),
      ]),
    );
    expect(tabs.map((t) => t.id)).toEqual(["heli-logi", "vault", "more"]);
    expect(tabs[1].label).toBe("Vault");
    expect(tabs[2].keys.map((k) => k.id)).toEqual(["loose_one"]);
  });

  it("skips rail and pinned keys", () => {
    const rail = key("clip-it", "heli-logi");
    const pinned: DeckKey = { ...key("stop-all", "spoken"), pinned: true };
    const tabs = sectionsForPage(page([key("heli_one", "heli-logi"), rail, pinned]), ["clip-it"]);
    expect(tabs).toHaveLength(1);
    expect(tabs[0].keys.map((k) => k.id)).toEqual(["heli_one"]);
  });
});
