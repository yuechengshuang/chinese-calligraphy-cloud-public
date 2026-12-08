# 中国书法云 · 公开源码版

**把中国书法放进一片星海。** [体验中国书法云完整版](https://chinese--calligraphy-animation.pages.dev/?scene=galaxy)。

中国书法云以 [Cohenjikan 的《诗云》](https://github.com/Cohenjikan/shiyun) 为代码与视觉基础，将原版星空渲染与漫游方式用于书法作品的探索。完整版支持星图漫游、作品搜索、按朝代和书体筛选、放大观帖、查看传本与图像来源。

这是独立发布的源码快照，不是生产仓库的镜像。包含主要前端源码、星图渲染及交互代码，以及单件可运行的《兰亭序》目录示例。不含生产部署设置、旧提交、私有服务、完整作品库或藏品影像。公开示例不运行完整星图；在目录点「打开线上完整星图」进入正式网站。

## 本地体验

需要 Node.js 22.12+ 或 24。

```sh
npm ci
npm run dev
```

浏览器打开 http://localhost:5199/?view=catalog ，搜索「兰亭序」并打开示例。运行 `npm run build` 构建至 `dist/`。

- `src/three/`：Three.js 星图、相机、星点与光丝。
- `src/calligraphy/`：作品目录、检索与图像浏览。
- `src/state/`：交互、收藏和分享状态。

## 来源及许可

Required Notice: Copyright © 2026 Cohenjikan — 诗云 / Poetry Cloud  
<https://github.com/Cohenjikan/shiyun>

特别感谢原作者 Cohenjikan。上游《诗云》代码依据 [PolyForm Noncommercial 1.0.0](LICENSE-SHIYUN) 提供；本快照保留其署名和许可，不授予上游代码的商业使用权。来自上游的字库或词典元数据继续适用 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)；其他第三方依赖遵循各自许可。

示例图：传冯承素摹《兰亭序》神龙本，Wikimedia Commons / Public Domain（见[图像权利与来源](https://chinese--calligraphy-animation.pages.dev/?view=catalog#p=work:lanting)）。生产站其他图像的许可依各作品条目，不随本源码公开。
