import type { PageObjectResponse } from "@notionhq/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function notionPage(
  id: string,
  title: string,
  slug: string,
  description = "",
): PageObjectResponse {
  return {
    id,
    properties: {
      title: { type: "title", title: [{ plain_text: title }] },
      slug: { type: "rich_text", rich_text: [{ plain_text: slug }] },
      description: {
        type: "rich_text",
        rich_text: [{ plain_text: description }],
      },
    },
  } as unknown as PageObjectResponse;
}

function mockClient() {
  const pages: Record<string, PageObjectResponse> = {
    "kb-page": notionPage("kb-page", "Knowledge Base", "kb-slug"),
    "article-page": notionPage(
      "article-page",
      "Article",
      "article-slug",
      "Article description",
    ),
    "retry-page": notionPage("retry-page", "Retry", "retry-slug"),
  };

  return {
    getNotionPageId: vi.fn(() => "root-page"),
    isNotionConfigured: vi.fn(() => true),
    requireNotionPageId: vi.fn(() => "root-page"),
    getChildPageDatabaseBlock: vi.fn(async (pageId: string) => {
      if (pageId === "root-page") {
        return { databaseBlock: { id: "root-db" }, children: [] };
      }
      if (pageId === "kb-page") {
        return {
          databaseBlock: { id: "kb-db" },
          children: [{ id: "kb-db" }, { id: "kb-block" }],
        };
      }
      throw new Error(`Unexpected page: ${pageId}`);
    }),
    resolveSingleDataSourceId: vi.fn(async (databaseId: string) =>
      databaseId === "root-db" ? "root-ds" : "kb-ds",
    ),
    queryAllPagesFromDataSource: vi.fn(async (dataSourceId: string) =>
      dataSourceId === "root-ds"
        ? [pages["kb-page"]]
        : [pages["article-page"], pages["retry-page"]],
    ),
    retrievePage: vi.fn(async (pageId: string) => {
      const page = pages[pageId];
      if (!page) throw new Error(`Unexpected page: ${pageId}`);
      return page;
    }),
    listAllBlockChildren: vi.fn(async (blockId: string) =>
      blockId === "article-page" ? [{ id: "article-block" }] : [],
    ),
  };
}

describe("Notion service", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doUnmock("./client");
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.doUnmock("./client");
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("returns an unconfigured state without loading the site", async () => {
    vi.stubEnv("NOTION_PAGE_ID", "");
    vi.stubEnv("NOTION_TOKEN", "");
    const { getNotionSiteState } = await import("./service");

    const state = await getNotionSiteState();

    expect(state.status).toBe("unconfigured");
    expect(state.site.rootPageId).toBe("");
    expect(state.site.knowledgeBases).toEqual([]);
    expect(state.site.tree.children).toEqual([]);
  });

  it("loads and caches the site, and caches an article by page id", async () => {
    vi.stubEnv("NOTION_PAGE_ID", "root-page");
    vi.stubEnv("NOTION_TOKEN", "token");
    const client = mockClient();
    vi.doMock("./client", () => client);
    const { getNotionArticle, getNotionSiteState } = await import("./service");

    const first = await getNotionSiteState();
    const second = await getNotionSiteState();

    expect(first.status).toBe("ready");
    expect(second).toBe(first);
    expect(first.site.knowledgeBases).toHaveLength(1);
    expect(first.site.knowledgeBases[0]).toMatchObject({
      title: "Knowledge Base",
      slug: "kb-slug",
    });
    expect(first.site.knowledgeBases[0].articlePages[0]).toMatchObject({
      title: "Article",
      url: "/notion/kb-slug/article-slug",
    });
    expect(first.site.tree.children[0]).toMatchObject({
      name: "Knowledge Base",
      type: "folder",
    });
    expect(
      client.getChildPageDatabaseBlock.mock.calls.filter(
        ([pageId]) => pageId === "root-page",
      ),
    ).toHaveLength(1);

    const article = await getNotionArticle("kb-slug", "article-slug");
    const cachedArticle = await getNotionArticle("kb-slug", "article-slug");

    expect(article).toMatchObject({
      knowledgeBase: { slug: "kb-slug" },
      article: {
        id: "article-page",
        title: "Article",
        blocks: [{ id: "article-block" }],
      },
    });
    expect(cachedArticle).toEqual(article);
    expect(cachedArticle?.article).toBe(article?.article);
    expect(
      client.retrievePage.mock.calls.filter(
        ([pageId]) => pageId === "article-page",
      ),
    ).toHaveLength(1);
    expect(client.listAllBlockChildren).toHaveBeenCalledTimes(1);
    expect(await getNotionArticle("missing", "article-slug")).toBeUndefined();
  });

  it("returns an error state with an empty site when loading fails", async () => {
    vi.stubEnv("NOTION_PAGE_ID", "root-page");
    vi.stubEnv("NOTION_TOKEN", "token");
    const client = mockClient();
    client.getChildPageDatabaseBlock.mockRejectedValueOnce(
      new Error("Notion request failed"),
    );
    vi.doMock("./client", () => client);
    const { getNotionSiteState } = await import("./service");

    const state = await getNotionSiteState();

    expect(state).toMatchObject({
      status: "error",
      message: "Notion request failed",
      site: { rootPageId: "root-page", knowledgeBases: [] },
    });
  });

  it("does not keep a failed article promise in the cache", async () => {
    vi.stubEnv("NOTION_PAGE_ID", "root-page");
    vi.stubEnv("NOTION_TOKEN", "token");
    const client = mockClient();
    vi.doMock("./client", () => client);
    const { getNotionArticle, getNotionSiteState } = await import("./service");
    await getNotionSiteState();

    client.retrievePage.mockRejectedValueOnce(new Error("Temporary failure"));
    await expect(
      getNotionArticle("kb-slug", "retry-slug"),
    ).rejects.toThrow("Temporary failure");

    const result = await getNotionArticle("kb-slug", "retry-slug");
    expect(result?.article.id).toBe("retry-page");
    expect(
      client.retrievePage.mock.calls.filter(
        ([pageId]) => pageId === "retry-page",
      ),
    ).toHaveLength(2);
  });
});
