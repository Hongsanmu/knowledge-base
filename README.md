# Atlas Knowledge Base

基于 [Fumadocs](https://fumadocs.dev) 和 Next.js App Router 的静态知识库。文档以 MDX 保存在 `content/docs/`，构建时静态导出到 `out/`，由 GitHub Pages 发布到 `note.hongsanmu.top`。

## 本地开发

需要 Node.js 22。安装依赖后启动开发服务器：

```bash
npm install
npm run dev
```

在 http://localhost:3000 查看站点。

| 命令 | 用途 |
|---|---|
| `npm run dev` | 使用 webpack 开发服务器 |
| `npm run build` | 生产构建，静态导出到 `out/` |
| `npm run types:check` | 生成 `.source/` 和 Next.js 路由类型，再执行 `tsc --noEmit` |
| `npm test` | 运行 Vitest 单元测试 |
| `npm run verify:export` | 检查现有 `out/` 的关键页面、资源、搜索 JSON 和 Notion 占位路由，需先构建 |

项目没有 `npm start`：静态导出不兼容 `next start`。本地预览构建产物可使用任意静态文件服务器，例如：

```bash
npm run build
npx serve out
```

`postinstall` 会执行 `fumadocs-mdx` 生成 `.source/`；该目录已被忽略，不应手工编辑。完整构建和类型检查也会重新生成它。

## 路由

| 路由 | 作用 |
|---|---|
| `/` | 首页、知识库卡片和文档入口 |
| `/docs/...` | Fumadocs 文档页，按 `team`、`rust`、`zhihu` 等内容根组织 |
| `/notion`、`/notion/[knowledgeBase]`、`/notion/[knowledgeBase]/[page]` | Notion 内容及其侧栏导航 |
| `/notion/debug` | Notion 配置和解析结果调试页 |
| `/api/search` | `staticGET` 生成的静态搜索索引，不是运行时 API |
| `/og/docs/.../image.png` | 每篇 MDX 文档的 Open Graph 图片 |

## 架构

```text
content/docs + source.config.ts
  → .source（生成文件）
  → lib/source.ts（Fumadocs loader）
      ├─ app/docs：文档布局与页面
      ├─ app/api/search：静态搜索数据
      └─ app/og/docs：OG 图片

config/site.ts → 全站 metadata、仓库和评论配置
config/knowledge-bases.ts → 知识库标题、内容根、图标与主题
lib/knowledge-bases.ts → 从 Fumadocs 页面计算卡片数据

app/notion → lib/notion（client / mappers / service）→ NotionPageRenderer
  └─ 复用 DocsLayout，但不是 Fumadocs collection，也不进入搜索索引

app/docs 页面 → components/mdx/registry.tsx
  ├─ Bookmark、NetEaseMusic、Twoslash、Steps
  ├─ PDFViewer（components/pdf）
  └─ Giscus
```

### 目录边界

- `app/` 只放路由、布局、metadata、静态参数和页面级数据选择。
- `components/mdx/` 放 MDX 注册表和正文使用的自定义块；`components/pdf/` 是完整的 PDF 功能模块。其余组件只有单个文件，直接放在 `components/` 根目录。
- `lib/source.ts` 是唯一的 Fumadocs 内容适配入口；`lib/notion/` 分离 SDK 访问、纯字段转换和对外读取状态；搜索分词和书签 remark 插件各自独立。
- `config/` 只放浏览器和服务端都可安全导入的静态配置，不访问文件系统、网络或 Notion。
- `types/` 只放第三方库缺失的类型声明。项目领域类型与所属模块放在一起。
- 当前没有需要共享的 React hook，因此没有 `hooks/` 目录。

### 组件边界

- `components/mdx/registry.tsx` 把 Fumadocs 默认组件、Twoslash 和项目 MDX 块注入文档页。
- `components/docs-theme-provider.tsx` 是客户端 Provider；主题解析本身是 `config/knowledge-bases.ts` 的纯函数。
- PDF 使用 Fumadocs `DocsPage` 的 TOC slots；`components/pdf/outline.ts` 是可单测的纯计算，`viewer.tsx` 负责浏览器端 PDF 生命周期。
- 服务端页面先将知识库卡片等数据算好，再传给展示组件；客户端组件不得导入 `lib/source.ts` 或 Notion 的 `client.ts`/`service.ts`。

### 知识库配置

`config/knowledge-bases.ts` 中每个知识库只有唯一的 `root`，它对应 `content/docs/<root>/`。链接由 `siteConfig.docs.route` 和 `root` 派生，主题默认值共用一份，卡片顺序就是数组顺序。新增知识库时必须同时提供真实内容目录。

### Notion

Notion 是可选内容源，构建时读取：

```bash
NOTION_PAGE_ID=...
NOTION_TOKEN=...
```

未配置时站点仍可构建，并生成 `/notion` 占位页面。Notion 内容变更需要重新构建部署。当前部署工作流没有向构建注入这两个变量；如需启用，应在仓库 Secrets 中配置，并在工作流构建步骤中显式映射。`lib/notion/service.ts` 返回 `unconfigured`、`ready` 或 `error` 状态，页面统一消费该状态。

Notion 目前只渲染已支持的 block，且只读取当前层级；它不参与 Fumadocs 搜索、OG 或评论。

## 测试与检查

- `npm test` 目前覆盖中文搜索分词、PDF 大纲纯函数、知识库配置与主题解析、Notion 字段映射及服务状态/缓存。
- `npm run types:check` 检查 TypeScript 与 Next.js 路由类型。
- `npm run build` 必须通过，随后运行 `npm run verify:export`。
- 项目尚未配置 ESLint、格式化器或端到端测试；不要假设存在 `npm run lint`。

## 部署

[部署工作流](.github/workflows/deploy-gh-pages.yml) 在推送到 `main` 或手动触发时运行：`npm ci` → `npm run types:check` → `npm test` → `npm run build` → `npm run verify:export`，然后上传 `out/` 到 GitHub Pages。Node 版本为 22。

`next.config.mjs` 使用 `createMDX()`、`output: 'export'`、`trailingSlash: true`，并显式以 webpack 运行开发和构建。PDF worker 与 Twoslash 的构建行为依赖这套设置，切换打包器需要单独验证。
