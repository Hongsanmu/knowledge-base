import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

const outputRoot = path.resolve("out");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function outputPath(relativePath) {
  return path.join(outputRoot, relativePath);
}

const files = [
  "index.html",
  "404.html",
  "api/search",
  "docs/team/index.html",
  "docs/rust/index.html",
  "docs/zhihu/index.html",
  "docs/team/getting-started/content-model/index.html",
  "docs/team/test/beamer/index.html",
  "docs/team/test/frp/index.html",
  "files/beamer.pdf",
  "files/frp.pdf",
  "notion/index.html",
  "notion/debug/index.html",
  "og/docs/team/getting-started/content-model/image.png",
];

for (const file of files) {
  assert(existsSync(outputPath(file)), `Missing static export file: out/${file}`);
}

if (process.env.NOTION_PAGE_ID?.trim() && process.env.NOTION_TOKEN) {
  assert(
    existsSync(outputPath("notion/index.html")),
    "Missing generated Notion home page",
  );
} else {
  assert(
    existsSync(outputPath("notion/__notion_placeholder__/index.html")),
    "Missing Notion knowledge-base placeholder page for an unconfigured build",
  );
  assert(
    existsSync(
      outputPath("notion/__notion_placeholder__/__page_placeholder__/index.html"),
    ),
    "Missing Notion placeholder pages for an unconfigured build",
  );
}

assert(
  !existsSync(outputPath("docs/diary")),
  "Found a static page for the removed diary knowledge base",
);

const homepage = await readFile(outputPath("index.html"), "utf8");
for (const href of ["/docs/team/", "/docs/rust/", "/docs/zhihu/"]) {
  assert(homepage.includes(`href="${href}"`), `Missing homepage link: ${href}`);
}
assert(
  !homepage.includes('href="/docs/diary'),
  "Homepage still links to the removed diary knowledge base",
);

const searchPayload = JSON.parse(
  await readFile(outputPath("api/search"), "utf8"),
);
assert(
  searchPayload && typeof searchPayload === "object",
  "Static search payload is not a JSON object",
);

console.log(`Static export verified (${files.length} files and search payload).`);
