import { describe, expect, it } from "vitest";
import {
  createOutlineAnchorId,
  createPageAnchorId,
  createPDFOutlineItems,
  flattenPDFOutline,
  groupPDFOutlineByPage,
  pdfOutlineToToc,
  sanitizeOutlineTitle,
} from "./outline";
import type { PDFOutlineItem } from "./outline";

const outline = [
  {
    title: "0.1. Getting Started",
    dest: "start",
    items: [
      {
        title: "0.1.1. Install",
        dest: ["page-ref"],
        items: [],
      },
    ],
  },
  {
    title: "",
    dest: null,
    items: [],
  },
];

describe("PDF outline helpers", () => {
  it("creates scoped page and outline anchors", () => {
    expect(createPageAnchorId("pdf-1", 3)).toBe("pdf-1-page-3");
    expect(createOutlineAnchorId("pdf-1", "0.1.2", 4)).toBe(
      "pdf-1-outline-0-1-2-page-4",
    );
  });

  it("sanitizes only numeric outline prefixes", () => {
    expect(sanitizeOutlineTitle("0.1.2. Chapter")).toBe("Chapter");
    expect(sanitizeOutlineTitle("1. Chapter")).toBe("1. Chapter");
    expect(sanitizeOutlineTitle("  前言  ")).toBe("前言");
  });

  it("flattens outline items depth-first with stable paths", () => {
    expect(flattenPDFOutline(outline)).toEqual([
      {
        path: "0.1",
        level: 0,
        title: "Getting Started",
        destination: "start",
      },
      {
        path: "0.1.1",
        level: 1,
        title: "Install",
        destination: ["page-ref"],
      },
      {
        path: "0.2",
        level: 0,
        title: "未命名章节",
        destination: null,
      },
    ]);
  });

  it("returns an empty list for a missing outline", () => {
    expect(flattenPDFOutline(null)).toEqual([]);
    expect(flattenPDFOutline(undefined)).toEqual([]);
    expect(flattenPDFOutline([])).toEqual([]);
  });

  it("creates outline items with missing-page anchors", () => {
    const items = createPDFOutlineItems(
      [
        { path: "0.1", level: 0, title: "Intro", pageNumber: 2 },
        { path: "0.2", level: 1, title: "Appendix", pageNumber: null },
      ],
      "pdf-test",
    );

    expect(items).toEqual([
      {
        anchorId: "pdf-test-outline-0-1-page-2",
        level: 0,
        pageNumber: 2,
        title: "Intro",
      },
      {
        anchorId: "pdf-test-outline-0-2-missing-page",
        level: 1,
        pageNumber: null,
        title: "Appendix",
      },
    ]);
  });

  it("converts only resolved outline items to Fumadocs TOC entries", () => {
    const items: PDFOutlineItem[] = [
      { anchorId: "root", level: 0, pageNumber: 1, title: "Root" },
      { anchorId: "missing", level: 1, pageNumber: null, title: "Missing" },
      { anchorId: "deep", level: 5, pageNumber: 3, title: "Deep" },
    ];

    expect(pdfOutlineToToc(items)).toEqual([
      { title: "Root", url: "#root", depth: 2 },
      { title: "Deep", url: "#deep", depth: 6 },
    ]);
  });

  it("groups resolved outline items by page and skips missing pages", () => {
    const first: PDFOutlineItem = {
      anchorId: "first",
      level: 0,
      pageNumber: 1,
      title: "First",
    };
    const second: PDFOutlineItem = {
      anchorId: "second",
      level: 1,
      pageNumber: 1,
      title: "Second",
    };
    const missing: PDFOutlineItem = {
      anchorId: "missing",
      level: 0,
      pageNumber: null,
      title: "Missing",
    };
    const third: PDFOutlineItem = {
      anchorId: "third",
      level: 0,
      pageNumber: 3,
      title: "Third",
    };

    expect(groupPDFOutlineByPage([first, missing, second, third])).toEqual(
      new Map([
        [1, [first, second]],
        [3, [third]],
      ]),
    );
  });
});
