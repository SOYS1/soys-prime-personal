# SOYS Prime Personal

Soy（黄泉上的夕阳）的个人导航与知识库，一个网址访问全部内容。由 soys prime 维护。

## 栏目

- **Warframe 情报站**（`warframe-news/`）：纯 Warframe 动态报纸，中文翻译、视频价值星级与选题角度，每小时更新。数据在 `warframe-news/data/posts.json`，更新时只需推送该文件。
- **情报站音乐播放器**：只在 Warframe 情报站内，边看报纸边听歌；记住上次曲目、进度与播放模式，下次进来续播。
- 想法与项目、知识库：筹备中。

## 音乐怎么加歌

1. 在 `warframe-news/music/` 下按专辑建子文件夹（如 `warframe-news/music/tau-ost/`），把音频文件上传进去。
2. 编辑 `warframe-news/music/playlist.json` 登记专辑与曲目，`file` 写相对 `warframe-news/music/` 的路径：

```json
{"albums":[{"name":"Tau 原声带","artist":"Warframe","tracks":[
  {"title":"Lifeline","artist":"Francesca Hauser","file":"tau-ost/lifeline.mp3"}
]}]}
```

3. 提交后刷新音乐页即可。删歌 = 删曲目登记（音频可一并删）。页面内的临时添加只存本机浏览器，不写回仓库。

## 部署

GitHub Pages：Settings → Pages → Build and deployment 选择 Deploy from a branch，分支 `main`，目录 `/ (root)`。

网址：https://soys1.github.io/soys-prime-personal/

SOYS = Sunset Over Yellow Springs。
