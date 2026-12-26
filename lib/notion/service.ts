import type { Root } from "fumadocs-core/page-tree";
import {
  getChildPageDatabaseBlock,
  getNotionPageId,
  isNotionConfigured,
  listAllBlockChildren,
  queryAllPagesFromDataSource,
  requireNotionPageId,
  resolveSingleDataSourceId,
  retrievePage,
} from "./client";
import {
  buildTree,
  getPageDescription,
  getPageSlug,
  getPageTitle,
  propertyToPlainText,
} from "./mappers";
import type {
  NotionArticle,
  NotionArticleResult,
  NotionDebugInfo,
  NotionKnowledgeBase,
  NotionSite,
  NotionSiteState,
} from "./types";

export const notionPlaceholderKnowledgeBaseSlug = "__notion_placeholder__";
export const notionPlaceholderPageSlug = "__page_placeholder__";

const emptyTree: Root = {
  name: "Notion",
  children: [],
};

function emptySite(rootPageId: string): NotionSite {
  return {
    rootPageId,
    knowledgeBases: [],
    tree: emptyTree,
  };
}

function formatNotionError(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "无法从 Notion 读取内容，请检查 NOTION_TOKEN、NOTION_PAGE_ID，以及相关页面和数据库是否已共享给 integration。";
}

async function loadKnowledgeBase(pageId: string): Promise<NotionKnowledgeBase> {
  const page = await retrievePage(pageId);
  const title = getPageTitle(page);
  const slug = getPageSlug(page);
  const description = getPageDescription(page);
  const { databaseBlock, children } = await getChildPageDatabaseBlock(pageId);
  const dataSourceId = await resolveSingleDataSourceId(databaseBlock.id);
  const articlePagesRaw = await queryAllPagesFromDataSource(dataSourceId);

  const articlePages = articlePagesRaw.map((article) => {
    const articleSlug = getPageSlug(article);

    return {
      id: article.id,
      title: getPageTitle(article),
      slug: articleSlug,
      description: getPageDescription(article),
      url: `/notion/${slug}/${articleSlug}`,
    };
  });

  const contentBlocks = children.filter((block) => block.id !== databaseBlock.id);

  return {
    id: page.id,
    title,
    slug,
    description,
    url: `/notion/${slug}`,
    contentBlocks,
    articlePages,
  };
}

async function loadArticle(
  knowledgeBase: NotionKnowledgeBase,
  articleId: string,
): Promise<NotionArticle> {
  const page = await retrievePage(articleId);
  const title = getPageTitle(page);
  const slug = getPageSlug(page);
  const description = getPageDescription(page);
  const blocks = await listAllBlockChildren(articleId);

  return {
    id: page.id,
    title,
    slug,
    description,
    url: `/notion/${knowledgeBase.slug}/${slug}`,
    blocks,
  };
}

let siteStateCache: Promise<NotionSiteState> | undefined;

async function loadNotionSiteState(): Promise<NotionSiteState> {
  const rootPageId = getNotionPageId();
  if (!isNotionConfigured()) {
    return {
      status: "unconfigured",
      site: emptySite(rootPageId),
    };
  }

  try {
    const configuredRootPageId = requireNotionPageId();
    const { databaseBlock } = await getChildPageDatabaseBlock(
      configuredRootPageId,
    );
    const dataSourceId = await resolveSingleDataSourceId(databaseBlock.id);
    const knowledgeBasePages = await queryAllPagesFromDataSource(dataSourceId);
    const knowledgeBases = await Promise.all(
      knowledgeBasePages.map((page) => loadKnowledgeBase(page.id)),
    );

    return {
      status: "ready",
      site: {
        rootPageId: configuredRootPageId,
        knowledgeBases,
        tree: buildTree(knowledgeBases),
      },
    };
  } catch (error) {
    return {
      status: "error",
      site: emptySite(rootPageId),
      message: formatNotionError(error),
    };
  }
}

export function getNotionSiteState(): Promise<NotionSiteState> {
  if (!siteStateCache) {
    siteStateCache = loadNotionSiteState();
  }

  return siteStateCache;
}

export async function getNotionKnowledgeBase(slug: string) {
  const { site } = await getNotionSiteState();
  return site.knowledgeBases.find((base) => base.slug === slug);
}

const articleCache = new Map<string, Promise<NotionArticle>>();

export async function getNotionArticle(
  knowledgeBaseSlug: string,
  articleSlug: string,
): Promise<NotionArticleResult | undefined> {
  const knowledgeBase = await getNotionKnowledgeBase(knowledgeBaseSlug);
  if (!knowledgeBase) return;

  const target = knowledgeBase.articlePages.find(
    (page) => page.slug === articleSlug,
  );
  if (!target) return;

  let articlePromise = articleCache.get(target.id);
  if (!articlePromise) {
    articlePromise = loadArticle(knowledgeBase, target.id);
    articleCache.set(target.id, articlePromise);
    void articlePromise.catch(() => {
      if (articleCache.get(target.id) === articlePromise) {
        articleCache.delete(target.id);
      }
    });
  }

  const article = await articlePromise;
  return {
    knowledgeBase,
    article,
  };
}

export async function getNotionDebugInfo(): Promise<NotionDebugInfo> {
  const rootPageId = getNotionPageId();
  const configured = isNotionConfigured();
  const state = await getNotionSiteState();
  const info: NotionDebugInfo = {
    configured,
    rootPageId,
    tokenPresent: Boolean(process.env.NOTION_TOKEN),
    siteError: state.status === "error" ? state.message : undefined,
  };

  if (!configured) {
    return info;
  }

  try {
    const configuredRootPageId = requireNotionPageId();
    const { databaseBlock } = await getChildPageDatabaseBlock(
      configuredRootPageId,
    );
    const dataSourceId = await resolveSingleDataSourceId(databaseBlock.id);
    const pages = await queryAllPagesFromDataSource(dataSourceId);

    info.rootDatabaseBlockId = databaseBlock.id;
    info.rootDataSourceId = dataSourceId;
    info.knowledgeBasePages = pages.map((page) => ({
      id: page.id,
      title: getPageTitle(page),
      slug:
        propertyToPlainText(page, "slug") ||
        propertyToPlainText(page, "Slug") ||
        undefined,
      description:
        propertyToPlainText(page, "description") ||
        propertyToPlainText(page, "Description") ||
        undefined,
    }));
  } catch (error) {
    info.siteError = formatNotionError(error);
  }

  return info;
}
