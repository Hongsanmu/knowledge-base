import type {
  PageObjectResponse,
  RichTextItemResponse,
} from "@notionhq/client";
import type { Root } from "fumadocs-core/page-tree";
import type { NotionKnowledgeBase } from "./types";

export function richTextToPlainText(items: RichTextItemResponse[] = []) {
  return items.map((item) => item.plain_text).join("").trim();
}

export function propertyToPlainText(
  page: PageObjectResponse,
  propertyName: string,
) {
  const property = page.properties[propertyName];
  if (!property) return "";

  switch (property.type) {
    case "title":
      return richTextToPlainText(property.title);
    case "rich_text":
      return richTextToPlainText(property.rich_text);
    case "select":
      return property.select?.name?.trim() ?? "";
    case "status":
      return property.status?.name?.trim() ?? "";
    case "url":
      return property.url?.trim() ?? "";
    case "email":
      return property.email?.trim() ?? "";
    case "phone_number":
      return property.phone_number?.trim() ?? "";
    case "number":
      return property.number != null ? String(property.number) : "";
    default:
      return "";
  }
}

export function getPageTitle(page: PageObjectResponse) {
  for (const property of Object.values(page.properties)) {
    if (property.type === "title") {
      return richTextToPlainText(property.title) || "Untitled";
    }
  }

  return "Untitled";
}

export function getPageSlug(page: PageObjectResponse) {
  const slug =
    propertyToPlainText(page, "slug") ||
    propertyToPlainText(page, "Slug");

  if (!slug) {
    throw new Error(
      `Notion page "${getPageTitle(page)}" is missing a slug property.`,
    );
  }

  return slug;
}

export function getPageDescription(page: PageObjectResponse) {
  return (
    propertyToPlainText(page, "description") ||
    propertyToPlainText(page, "Description") ||
    ""
  );
}

export function buildTree(knowledgeBases: NotionKnowledgeBase[]): Root {
  return {
    name: "Notion",
    children: knowledgeBases.map((base) => ({
      $id: `notion-folder-${base.slug}`,
      type: "folder" as const,
      name: base.title,
      description: base.description,
      defaultOpen: true,
      root: true,
      index: {
        $id: `notion-index-${base.slug}`,
        type: "page" as const,
        name: base.title,
        description: base.description,
        url: base.url,
      },
      children: base.articlePages.map((page) => ({
        $id: `notion-page-${base.slug}-${page.slug}`,
        type: "page" as const,
        name: page.title,
        description: page.description,
        url: page.url,
      })),
    })),
  };
}
