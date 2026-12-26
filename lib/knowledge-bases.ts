import { source } from "@/lib/source";
import {
  defaultKnowledgeBaseTheme,
  getKnowledgeBaseHref,
  knowledgeBases,
} from "@/config/knowledge-bases";
import type {
  KnowledgeBaseConfig,
  KnowledgeBaseTheme,
} from "@/config/knowledge-bases";

export type KnowledgeBaseCardData = Omit<KnowledgeBaseConfig, "theme"> & {
  theme: KnowledgeBaseTheme;
  href: string;
  documentCount: number;
  preview: string;
};

export function getKnowledgeBasePages(base: KnowledgeBaseConfig) {
  return source
    .getPages()
    .filter((page) => page.slugs[0] === base.root)
    .sort((a, b) => {
      const depth = a.slugs.length - b.slugs.length;
      if (depth !== 0) return depth;

      return a.data.title.localeCompare(b.data.title, "zh-CN");
    });
}

export function getKnowledgeBaseCards(): KnowledgeBaseCardData[] {
  return knowledgeBases
    .map((base) => {
      const pages = getKnowledgeBasePages(base);
      const preview =
        pages
          .map((page) => page.data.description)
          .filter(Boolean)
          .slice(0, 2)
          .join(" / ") || base.description;

      return {
        ...base,
        theme: base.theme ?? defaultKnowledgeBaseTheme,
        href: getKnowledgeBaseHref(base),
        documentCount: pages.length,
        preview,
      };
    });
}
