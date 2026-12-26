import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { baseOptions } from "@/lib/layout.shared";
import { DocsThemeProvider } from "@/components/docs-theme-provider";
import { getNotionSiteState } from "@/lib/notion/service";

export default async function Layout({ children }: LayoutProps<"/notion">) {
  const { site } = await getNotionSiteState();

  return (
    <DocsThemeProvider>
      <DocsLayout
        tree={site.tree}
        tabs={false}
        sidebar={{ defaultOpenLevel: 1 }}
        {...baseOptions()}
      >
        {children}
      </DocsLayout>
    </DocsThemeProvider>
  );
}
