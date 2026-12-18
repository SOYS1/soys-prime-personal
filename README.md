# SOYS Prime Personal

Soy（黄泉上的夕阳）的个人知识库与导航门户，由 soys prime 维护。

当前站点由 Astro 静态生成，保留并整合原 GitHub Pages 仓库中的 Warframe 情报站。

## 栏目

- **知识库**：文章、笔记、标签、搜索、关于；使用 Markdown 作为长期资产，Astro 构建静态站点。
- **Warframe 情报站**（唯一事实源：`public/warframe-news/`）：纯 Warframe 动态报纸，中文翻译、视频价值星级与选题角度。数据在 `public/warframe-news/data/posts.json`，页面与播放器作为静态资源随 Astro 构建复制到 `dist/warframe-news/`。
- **情报站音乐播放器**：只在 Warframe 情报站内使用；播放列表与音频都在 `public/warframe-news/music/`（`playlist.json` 与按专辑分文件夹的音频文件）。
- **旧首页备份**：`docs/legacy-index.html` 与 `docs/legacy-style.css` 保留，便于迁移对照；不参与构建发布。

> Warframe 动态数据当前由人工/外部流程维护在 `public/warframe-news/data/posts.json`，仓库内没有自动抓取的定时任务。更新该 JSON 后推送到 `main`，GitHub Actions 会自动构建并部署。

## 环境要求

- Node.js `>=22.23.4`（见 `.nvmrc`；本地可用 `nvm use`）
- npm `>=9.6.5`

## 本地运行

```bash
npm install
npm run dev
npm run build
npm run preview
```

构建产物位于 `dist/`，预览地址默认是 `http://127.0.0.1:4321/soys-prime-personal/`。

## GitHub Pages 部署

站点按仓库子路径构建：

- `site`: `https://soys1.github.io`
- `base`: `/soys-prime-personal`

GitHub Pages：Settings → Pages → Build and deployment 选择 GitHub Actions，推送 `main` 后由 `.github/workflows/deploy.yml` 构建并部署。

> 说明：`public/robots.txt` 会发布到 `/soys-prime-personal/robots.txt`；GitHub Pages 项目页的爬虫默认读取域名根 `/robots.txt`，如需根级生效需在用户站点仓库提供。

网址：<https://soys1.github.io/soys-prime-personal/>

SOYS = Sunset Over Yellow Springs.
