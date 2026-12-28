# dsh-image-search

多引擎反向图片搜索 + 以图搜图插件，为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 而生。

Reverse image search for DeepSeek Harness: build multi-engine search links, or run a real Baidu 识图 lookup from a local or remote image.

## 特性 / Features

- **`image_search`** — 真正的以图搜图：给本地图片路径或图片 URL，打开百度识图，返回识别语（`recognition`）、相似图片（`images`）、匹配页面（`pages`）和结果页链接（`resultUrl`）。不需要 API key，不需要代理。
- **`image_download`** — 下载图片 URL 到工作区，例如把 `image_search` 返回的相似图片保存下来。
- **`image_search_urls`** — 把公网图片 URL 转成 Google Lens / 百度识图 / Yandex / TinEye / Bing 视觉搜索 / 搜狗识图 / SauceNAO / IQDB / Ascii2d 的搜索链接（纯 URL 构造，零网络请求）。
- **`image_search_engines`** — 按分组列出 9 个搜索引擎及模板。
- **`image_search_best`** — 返回 Markdown 格式的多引擎搜索链接摘要。
- 附 `image-search` skill，指导 agent 何时以及如何使用以图搜图。
- 支持 DSH 0.1.x ～ 0.4.x 的常规预发布线；`@deepseek-ai/dsh-tools` 是 optional peer，不会被硬性安装。

## 安装 / Install

```bash
dsh plugin --profile <profile> add @eternalsparks/dsh-image-search

# 或者从 GitHub 安装
dsh plugin --profile <profile> add github:EternalSparks/dsh-image-search
```

> 如果旧版把 `@deepseek-ai/dsh-tools` 硬依赖装进了 profile，请确认 profile 的 `node_modules/@deepseek-ai/dsh-tools` 没有旧核心包残留。本插件 `0.1.1+` 已改为 optional peer。

## 工具参考 / Tool Reference

| Tool | 参数 Parameters | 返回 Returns |
|---|---|---|
| `image_search` | `image_path?` 或 `image_url?`（二选一），`limit?`（默认 8，最大 24，`engine` 目前仅 `baidu`） | JSON：`query`、`engine`、`resultUrl`、`recognition`、`similarUrl`、`images`、`pages`、`notes` |
| `image_download` | `url`（必填），`path?` | JSON：写入路径、字节数、content-type、来源 URL |
| `image_search_urls` | `imageUrl`（必填），`engines?`，`group?` | JSON 数组 `[{ id, name, group, url }]` |
| `image_search_engines` | — | 按 `group` 分组的引擎列表 |
| `image_search_best` | `imageUrl`（必填），`engines?` | Markdown：总览行 + 每个引擎一条链接 |

### 以图搜图用法 / Search by image

```json
{
  "image_path": "attachments/photo.png"
}
```

或者：

```json
{
  "image_url": "https://example.com/photo.jpg",
  "limit": 12
}
```

返回示例（截取）：

```json
{
  "query": { "source": "path", "value": "attachments/photo.png" },
  "engine": "baidu",
  "resultUrl": "https://graph.baidu.com/s?...",
  "recognition": "图中可能是……",
  "images": [{ "thumbnailUrl": "https://...", "pageUrl": "https://...", "title": "..." }],
  "pages": [{ "url": "https://...", "host": "example.com", "title": "..." }]
}
```

注意：百度返回的是“识别候选 + 相似图片”，不保证是已核实的原图出处；报告时请把它当作候选结果，并引用 `pageUrl` / `pages` 作为依据。

### 多引擎链接用法

```json
{
  "imageUrl": "https://example.com/img.png",
  "engines": "google,saucenao",
  "group": "插画/动漫"
}
```

### 浏览器与依赖

`image_search` 需要 `playwright` 和可用的 Chrome/Edge（或 Playwright 自带 Chromium）。启动顺序：
1. Playwright 自带 Chromium
2. 已安装的 Google Chrome
3. 已安装的 Microsoft Edge

可选环境变量（在 DSH 主进程环境中设置，修改后需重启 DSH）：
- `DSH_IMAGE_SEARCH_BROWSER=chrome` 或 `msedge`：固定浏览器通道
- `DSH_IMAGE_SEARCH_HEADLESS=false`：显示浏览器窗口，便于排查

只有 `image_search` / `image_download` 才会发起网络或写文件；`image_search_urls` / `image_search_engines` / `image_search_best` 纯本地构造。

## 来源与许可 / Credits & License

- 多引擎搜索链接工具：来自 [zimai233/dsh-image-search](https://github.com/zimai233/dsh-image-search)，MIT。
- `image_search` / `image_download` / 百度识图引擎与浏览器启动器：改编自 `dsh-reverse-image-search`（dsh-zcode-plugins contributors），MIT。详见 [NOTICE](./NOTICE)。
- 本项目为 MIT 许可。

## 变更记录 / Changelog

### 0.2.1
- 修复 `cordis.patch.yml` 的 UTF-8 BOM，确保 DSH 0.4.x 能正常解析并加载插件。

### 0.2.0
- 集成 `image_search`（百度识图真实以图搜图）和 `image_download`，并附带 `image-search` skill。
- 依赖 `playwright@1.59.1`（非核心包）；修复与 DSH 0.4.x 的兼容性声明，`@deepseek-ai/dsh-tools` 保持 optional peer。
- 保留全部多引擎链接工具。

### 0.1.1
- **修复**：`@deepseek-ai/dsh-tools` 从硬依赖（`^0.0.1-rc.1`）改为可选 peer 依赖，不再覆盖 DSH 核心包、不再导致宿主启动失败。
- **文档**：安装命令改为指向本仓库；补充故障说明与迁移提示。

### 0.1.0
- 初始版本，作者 [zimai233](https://github.com/zimai233)。
