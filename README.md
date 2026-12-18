# SOYS Prime Personal

Soy（黄泉上的夕阳）的个人知识库与导航门户，由 soys prime 维护。

当前站点由 Astro 静态生成，保留并整合原 GitHub Pages 仓库中的 Warframe 情报站。

## 栏目

- **知识库**：文章、笔记、标签、搜索、关于；使用 Markdown 作为长期资产，Astro 构建静态站点。
- **Warframe 情报站**（`public/warframe-news/`）：纯 Warframe 动态报纸，中文翻译、视频价值星级与选题角度。数据在 `public/warframe-news/data/posts.json`，页面与播放器已作为静态资源保留。
- **情报站音乐播放器**：只在 Warframe 情报站内使用；播放列表在 `public/warframe-news/music/playlist.json`。
- **旧首页备份**：`docs/legacy-index.html` 与 `docs/legacy-style.css` 保留，便于迁移对照。

## 本地运行

```bash
npm install
npm run dev
npm run build
npm run preview
```

## GitHub Pages 部署

站点按仓库子路径构建：

- `site`: `https://soys1.github.io`
- `base`: `/soys-prime-personal`

GitHub Pages：Settings → Pages → Build and deployment 选择 GitHub Actions，推送 `main` 后由 `.github/workflows/deploy.yml` 构建并部署。

网址：<https://soys1.github.io/soys-prime-personal/>

SOYS = Sunset Over Yellow Springs.
