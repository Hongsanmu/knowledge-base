import { siteConfig } from "./site";

export type KnowledgeBaseTheme = {
  primary: string;
  secondary: string;
  accent: string;
};

export type KnowledgeBaseIcon =
  | "BookOpen"
  | "Code2"
  | "Database"
  | "Boxes"
  | "LibraryBig";

export type KnowledgeBaseConfig = {
  root: string;
  title: string;
  description: string;
  icon: KnowledgeBaseIcon;
  theme?: KnowledgeBaseTheme;
};

export const defaultKnowledgeBaseTheme: KnowledgeBaseTheme = {
  primary: "#cc8b00",
  secondary: "#fff7df",
  accent: "#8a5d00",
};

export const knowledgeBases: readonly KnowledgeBaseConfig[] = [
  {
    root: "team",
    title: "团队知识库",
    description:
      "把现有文档作为一个完整知识库，统一管理快速上手、运营流程、参考资料和摘录内容。",
    icon: "LibraryBig",
  },
  {
    root: "rust",
    title: "Rust 知识库",
    description: "围绕 Rust 生命周期、所有权和类型系统沉淀学习笔记。",
    icon: "Code2",
    theme: {
      primary: "#b45309",
      secondary: "#fff3e7",
      accent: "#7c2d12",
    },
  },
  {
    root: "zhihu",
    title: "知乎文章收藏",
    description: "汇总所有值得收藏的知乎文章，恋爱故事为主!",
    icon: "BookOpen",
  },
];

export function getKnowledgeBaseHref(base: Pick<KnowledgeBaseConfig, "root">) {
  return `${siteConfig.docs.route}/${base.root}`;
}

export function getKnowledgeBaseThemeForPathname(pathname: string) {
  const docsRoutePrefix = `${siteConfig.docs.route}/`;
  if (!pathname.startsWith(docsRoutePrefix)) {
    return defaultKnowledgeBaseTheme;
  }

  const [encodedRoot] = pathname.slice(docsRoutePrefix.length).split("/");
  if (!encodedRoot) {
    return defaultKnowledgeBaseTheme;
  }

  let root: string;
  try {
    root = decodeURIComponent(encodedRoot);
  } catch {
    return defaultKnowledgeBaseTheme;
  }

  return (
    knowledgeBases.find((base) => base.root === root)?.theme ??
    defaultKnowledgeBaseTheme
  );
}
