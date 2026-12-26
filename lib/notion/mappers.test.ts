import type {
  PageObjectResponse,
  RichTextItemResponse,
} from "@notionhq/client";
import { describe, expect, it } from "vitest";
import {
  buildTree,
  getPageDescription,
  getPageSlug,
  getPageTitle,
  propertyToPlainText,
  richTextToPlainText,
} from "./mappers";
import type { NotionKnowledgeBase } from "./types";

function richText(plainText: string): RichTextItemResponse {
  return { plain_text: plainText } as unknown as RichTextItemResponse;
}

function page(properties: Record<string, unknown>): PageObjectResponse {
  return { properties } as unknown as PageObjectResponse;
}

describe("Notion mappers", () => {
  it("joins and trims rich text", () => {
    expect(richTextToPlainText([richText(" Hello "), richText("world ")])).toBe(
      "Hello world",
    );
    expect(richTextToPlainText()).toBe("");
  });

  it("reads the supported Notion property types", () => {
    const cases: Array<[string, Record<string, unknown>, string]> = [
      ["title", { type: "title", title: [richText(" Title ")] }, "Title"],
      [
        "rich_text",
        { type: "rich_text", rich_text: [richText(" Notes ")] },
        "Notes",
      ],
      [
        "select",
        { type: "select", select: { name: " Draft " } },
        "Draft",
      ],
      [
        "status",
        { type: "status", status: { name: " Published " } },
        "Published",
      ],
      [
        "url",
        { type: "url", url: " https://example.com " },
        "https://example.com",
      ],
      ["email", { type: "email", email: " a@example.com " }, "a@example.com"],
      [
        "phone_number",
        { type: "phone_number", phone_number: " 123 " },
        "123",
      ],
      ["number", { type: "number", number: 42 }, "42"],
      ["zero", { type: "number", number: 0 }, "0"],
      ["null number", { type: "number", number: null }, ""],
      ["unsupported", { type: "checkbox", checkbox: true }, ""],
    ];

    for (const [name, property, expected] of cases) {
      expect(propertyToPlainText(page({ value: property }), "value"), name).toBe(
        expected,
      );
    }
    expect(propertyToPlainText(page({}), "missing")).toBe("");
  });

  it("uses the first title property and falls back to Untitled", () => {
    expect(
      getPageTitle(
        page({
          first: { type: "rich_text", rich_text: [richText("Ignored")] },
          second: { type: "title", title: [richText(" Page title ")] },
        }),
      ),
    ).toBe("Page title");
    expect(
      getPageTitle(page({ title: { type: "title", title: [] } })),
    ).toBe("Untitled");
    expect(getPageTitle(page({}))).toBe("Untitled");
  });

  it("reads lowercase slug first, then falls back to Slug", () => {
    expect(
      getPageSlug(
        page({
          slug: { type: "rich_text", rich_text: [richText("first")] },
          Slug: { type: "rich_text", rich_text: [richText("second")] },
        }),
      ),
    ).toBe("first");
    expect(
      getPageSlug(
        page({
          Slug: { type: "rich_text", rich_text: [richText("fallback")] },
        }),
      ),
    ).toBe("fallback");
    expect(() => getPageSlug(page({}))).toThrow(
      'is missing a slug property',
    );
  });

  it("reads lowercase description first, then falls back to Description", () => {
    expect(
      getPageDescription(
        page({
          description: { type: "rich_text", rich_text: [richText("lower")] },
          Description: { type: "rich_text", rich_text: [richText("upper")] },
        }),
      ),
    ).toBe("lower");
    expect(
      getPageDescription(
        page({
          Description: {
            type: "rich_text",
            rich_text: [richText("fallback")],
          },
        }),
      ),
    ).toBe("fallback");
    expect(getPageDescription(page({}))).toBe("");
  });

  it("builds a Fumadocs page tree from Notion knowledge bases", () => {
    const knowledgeBase: NotionKnowledgeBase = {
      id: "kb-id",
      title: "Knowledge Base",
      slug: "knowledge-base",
      description: "Description",
      url: "/notion/knowledge-base",
      contentBlocks: [],
      articlePages: [
        {
          id: "article-id",
          title: "Article",
          slug: "article",
          description: "Article description",
          url: "/notion/knowledge-base/article",
        },
      ],
    };

    expect(buildTree([knowledgeBase])).toEqual({
      name: "Notion",
      children: [
        {
          $id: "notion-folder-knowledge-base",
          type: "folder",
          name: "Knowledge Base",
          description: "Description",
          defaultOpen: true,
          root: true,
          index: {
            $id: "notion-index-knowledge-base",
            type: "page",
            name: "Knowledge Base",
            description: "Description",
            url: "/notion/knowledge-base",
          },
          children: [
            {
              $id: "notion-page-knowledge-base-article",
              type: "page",
              name: "Article",
              description: "Article description",
              url: "/notion/knowledge-base/article",
            },
          ],
        },
      ],
    });
  });
});
