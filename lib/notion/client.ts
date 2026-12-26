import {
  Client,
  isFullBlock,
  isFullDatabase,
  isFullPage,
} from "@notionhq/client";
import type {
  BlockObjectResponse,
  ChildDatabaseBlockObjectResponse,
  PageObjectResponse,
} from "@notionhq/client";
import type { NotionBlock } from "./types";

let notionClient: Client | null = null;

function getClient() {
  if (!notionClient) {
    notionClient = new Client({ auth: process.env.NOTION_TOKEN });
  }

  return notionClient;
}

export function getNotionPageId() {
  return process.env.NOTION_PAGE_ID?.trim() ?? "";
}

export function isNotionConfigured() {
  return Boolean(getNotionPageId() && process.env.NOTION_TOKEN);
}

export function requireNotionPageId() {
  const pageId = getNotionPageId();
  if (!pageId) {
    throw new Error("Missing NOTION_PAGE_ID environment variable.");
  }

  return pageId;
}

export async function listAllBlockChildren(blockId: string) {
  const blocks: NotionBlock[] = [];
  let cursor: string | undefined;

  do {
    const response = await getClient().blocks.children.list({
      block_id: blockId,
      start_cursor: cursor,
      page_size: 100,
    });

    blocks.push(
      ...response.results.filter((block): block is BlockObjectResponse =>
        isFullBlock(block),
      ),
    );

    cursor = response.has_more ? response.next_cursor ?? undefined : undefined;
  } while (cursor);

  return blocks;
}

export async function getChildPageDatabaseBlock(pageId: string) {
  const children = await listAllBlockChildren(pageId);
  const databases = children.filter(
    (block): block is ChildDatabaseBlockObjectResponse =>
      block.type === "child_database",
  );

  if (databases.length !== 1) {
    throw new Error(
      `Expected page ${pageId} to contain exactly one child database block, received ${databases.length}.`,
    );
  }

  return {
    databaseBlock: databases[0],
    children,
  };
}

export async function resolveSingleDataSourceId(databaseId: string) {
  const database = await getClient().databases.retrieve({
    database_id: databaseId,
  });
  if (!isFullDatabase(database)) {
    throw new Error(
      `Notion database ${databaseId} is not a full database object.`,
    );
  }

  if (database.data_sources.length !== 1) {
    throw new Error(
      `Expected database ${databaseId} to contain exactly one data source, received ${database.data_sources.length}.`,
    );
  }

  return database.data_sources[0].id;
}

export async function queryAllPagesFromDataSource(dataSourceId: string) {
  const pages: PageObjectResponse[] = [];
  let cursor: string | undefined;

  do {
    const response = await getClient().dataSources.query({
      data_source_id: dataSourceId,
      page_size: 100,
      start_cursor: cursor,
      result_type: "page",
    });

    pages.push(
      ...response.results.filter((result): result is PageObjectResponse =>
        isFullPage(result),
      ),
    );

    cursor = response.has_more ? response.next_cursor ?? undefined : undefined;
  } while (cursor);

  return pages;
}

export async function retrievePage(pageId: string) {
  const page = await getClient().pages.retrieve({ page_id: pageId });
  if (!isFullPage(page)) {
    throw new Error(`Notion page ${pageId} is not a full page object.`);
  }

  return page;
}
