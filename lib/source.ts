import { docs } from "collections/server";
import { loader } from "fumadocs-core/source";
import { lucideIconsPlugin } from "fumadocs-core/source/lucide-icons";
import { siteConfig } from "@/config/site";

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader({
  baseUrl: siteConfig.docs.route,
  source: docs.toFumadocsSource(),
  plugins: [lucideIconsPlugin()],
});

export function getPageImage(page: (typeof source)["$inferPage"]) {
  const segments = [...page.slugs, "image.png"];

  return {
    segments,
    url: `${siteConfig.docs.imageRoute}/${segments.join("/")}`,
  };
}
