import type { BlockObjectResponse } from "@notionhq/client";
import type { Root } from "fumadocs-core/page-tree";

export type NotionBlock = BlockObjectResponse;

export type NotionLeafPage = {
  id: string;
  title: string;
  slug: string;
  description: string;
  url: string;
};

export type NotionKnowledgeBase = {
  id: string;
  title: string;
  slug: string;
  description: string;
  url: string;
  contentBlocks: NotionBlock[];
  articlePages: NotionLeafPage[];
};

export type NotionArticle = {
  id: string;
  title: string;
  slug: string;
  description: string;
  url: string;
  blocks: NotionBlock[];
};

export type NotionSite = {
  rootPageId: string;
  knowledgeBases: NotionKnowledgeBase[];
  tree: Root;
};

export type NotionSiteState =
  | { status: "unconfigured"; site: NotionSite }
  | { status: "ready"; site: NotionSite }
  | { status: "error"; site: NotionSite; message: string };

export type NotionArticleResult = {
  knowledgeBase: NotionKnowledgeBase;
  article: NotionArticle;
};

export type NotionDebugInfo = {
  configured: boolean;
  rootPageId: string;
  tokenPresent: boolean;
  siteError?: string;
  rootDatabaseBlockId?: string;
  rootDataSourceId?: string;
  knowledgeBasePages?: Array<{
    id: string;
    title: string;
    slug?: string;
    description?: string;
  }>;
};
