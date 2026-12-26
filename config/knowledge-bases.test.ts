import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  defaultKnowledgeBaseTheme,
  getKnowledgeBaseHref,
  getKnowledgeBaseThemeForPathname,
  knowledgeBases,
} from "./knowledge-bases";
import { siteConfig } from "./site";

describe("knowledge base configuration", () => {
  it("uses unique roots that exist in the docs content directory", () => {
    const roots = knowledgeBases.map((base) => base.root);
    expect(new Set(roots).size).toBe(roots.length);

    for (const root of roots) {
      const directory = resolve(process.cwd(), "content/docs", root);
      expect(existsSync(directory), `${root} content directory`).toBe(true);
      expect(statSync(directory).isDirectory()).toBe(true);
    }
  });

  it("derives knowledge base links from their root", () => {
    for (const base of knowledgeBases) {
      expect(getKnowledgeBaseHref(base)).toBe(
        `${siteConfig.docs.route}/${base.root}`,
      );
    }
  });

  it("resolves a knowledge base theme from the docs pathname", () => {
    expect(
      getKnowledgeBaseThemeForPathname("/docs/rust/lifetime/introduction"),
    ).toEqual(knowledgeBases.find((base) => base.root === "rust")?.theme);
    expect(getKnowledgeBaseThemeForPathname("/docs/unknown")).toEqual(
      defaultKnowledgeBaseTheme,
    );
  });

  it("uses the default theme for non-docs and malformed paths", () => {
    expect(getKnowledgeBaseThemeForPathname("/")).toEqual(
      defaultKnowledgeBaseTheme,
    );
    expect(getKnowledgeBaseThemeForPathname("/docs")).toEqual(
      defaultKnowledgeBaseTheme,
    );
    expect(getKnowledgeBaseThemeForPathname("/notion/rust")).toEqual(
      defaultKnowledgeBaseTheme,
    );
    expect(getKnowledgeBaseThemeForPathname("/docs/%E0%A4%A")).toEqual(
      defaultKnowledgeBaseTheme,
    );
  });
});
