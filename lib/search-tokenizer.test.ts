import { describe, expect, it } from "vitest";
import { createSearchTokenizer } from "./search-tokenizer";

function tokenize(input: string) {
  return createSearchTokenizer().tokenize(input);
}

describe("createSearchTokenizer", () => {
  it("creates overlapping bigrams for Chinese text", () => {
    expect(tokenize("生命周期")).toEqual(["生命", "命周", "周期"]);
    expect(tokenize("Rust 生命周期")).toEqual(["rust", "生命", "命周", "周期"]);
  });

  it("keeps a single Chinese character as a token", () => {
    expect(tokenize("书")).toEqual(["书"]);
    expect(tokenize("书，书")).toEqual(["书"]);
  });

  it("splits Chinese text at punctuation", () => {
    expect(tokenize("知识，库")).toEqual(["知识", "库"]);
  });

  it("normalizes Latin case and removes diacritics", () => {
    expect(tokenize("Café Déjà")).toEqual(["cafe", "deja"]);
  });

  it("removes duplicate tokens while preserving first-seen order", () => {
    expect(tokenize("生命周期，生命周期 Rust rust")).toEqual([
      "生命",
      "命周",
      "周期",
      "rust",
    ]);
  });

  it("splits on punctuation and keeps allowed word characters", () => {
    expect(tokenize("hello, WORLD! don't stop")).toEqual([
      "hello",
      "world",
      "don't",
      "stop",
    ]);
  });

  it("returns no tokens when the input contains no searchable text", () => {
    expect(tokenize("，。！？ ()")).toEqual([]);
  });
});
