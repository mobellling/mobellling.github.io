<div align="center">

# MobellSite

**A Personal Blog & Digital Garden Built with Astro**  
*记录技术折腾、随笔创作与灵感的个人静态空间*

[![Astro](https://img.shields.io/badge/Built%20with-Astro-BC52EE?style=for-the-badge&logo=astro&logoColor=white)](https://astro.build/)
[![Tailwind CSS](https://img.shields.io/badge/Styled%20with-Tailwind%20CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![GitHub Pages](https://img.shields.io/badge/Hosted%20on-GitHub%20Pages-181717?style=for-the-badge&logo=github&logoColor=white)](https://mobellling.github.io)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](#license)

[在线访问 (Live Demo)](https://mobellling.github.io) · [博客归档 (Blog)](https://mobellling.github.io/blog) · [友情链接 (Friends)](https://mobellling.github.io/friends) · [反馈与建议 (Issues)](https://github.com/mobellling/mobellling.github.io/issues)

</div>

---

## 项目简介 (Introduction)

**MobellSite** 是由 [Mobell](https://github.com/mobellling) 基于 [Astro](https://astro.build/)（AstroWind 架构魔改）搭建并维护的个人静态网站与数字花园。

这里不仅用于沉淀日常学习与技术折腾的笔记，也是一个持续迭代的个人主页。项目追求**零冗余加载、优雅的阅读排版与纯静态高可用性**，目前功能仍在持续完善中，未来会逐步加入更多互动模块与原创内容。

---

## 核心特性 (Features)

- **极致性能与静态构建**：依托 Astro 孤岛架构（Islands Architecture），默认零客户端 JavaScript 负载，页面秒开。
- **现代视觉与双色模式**：基于 Tailwind CSS 与 Shadcn UI 风格组件构建，内置精心调校的**深色模式（Dark Mode）**与响应式布局，适配桌面端与移动端阅读。
- **完整的 Markdown / MDX 增强**：
  - 支持 **LaTeX 数学公式渲染**（行内与块级公式），满足理工科笔记与推导需求。
  - 内置代码高亮、一键复制剪贴板提示（Toast 交互）以及文章目录导航。
- **站内快速检索**：支持按标题、标签与摘要快速过滤与检索历史博文。
- **轻量化访问统计**：集成 `site-counter` 统计模块，实时展示全站总访问量与单篇阅读数据。
- **无后端表单与互动**：通过 Static Forms 接入站内联系与客座投稿通道，纯静态部署也能接收消息。
- **友情链接与致谢**：独立维护的友链墙（Friends），连接更多有趣的灵魂与技术站点。

---

## 技术栈 (Tech Stack)

| 类别 | 技术 / 工具 | 说明 |
| :--- | :--- | :--- |
| **核心框架** | [Astro](https://astro.build/) | 现代静态站点生成器 (SSG) |
| **样式方案** | [Tailwind CSS](https://tailwindcss.com/) | 原子化 CSS 框架与定制暗色主题 |
| **内容格式** | Markdown / MDX + KaTeX | 支持组件嵌入与数学公式排版 |
| **交互与表单** | Static Forms / Vanilla JS | 剪贴板交互、暗色切换与表单提交 |
| **部署托管** | GitHub Pages + GitHub Actions | 推送至主分支自动触发构建与发布 |

---

## 目录结构 (Project Structure)

```text
mobellling.github.io/
├── .github/
│   └── workflows/          # GitHub Actions 自动构建与部署工作流
├── public/                 # 静态资源（Favicon、字体、无需编译的图片等）
├── src/
│   ├── assets/             # 经过 Astro 优化处理的本地图片与媒体资源
│   ├── components/         # 可复用 UI 组件（导航栏、页脚、卡片、统计器等）
│   ├── content/            # 内容集合（Content Collections）
│   │   └── post/           # 博客文章 Markdown/MDX 源文件存放处
│   ├── layouts/            # 页面基础布局模板（BaseLayout, MarkdownLayout 等）
│   ├── pages/              # 路由页面（主页、博客列表、友链、隐私政策、404等）
│   ├── styles/             # 全局样式表与 Tailwind 自定义配置
│   └── utils/              # 工具函数（日期格式化、文章排序、标签提取等）
├── astro.config.mjs        # Astro 核心配置文件（集成、Markdown 插件等）
├── tailwind.config.cjs     # Tailwind CSS 主题与配色扩展配置
├── package.json            # 项目依赖与脚本命令
└── tsconfig.json           # TypeScript 路径别名与编译配置
```

---

## 本地开发指南 (Getting Started)

如果你想在本地运行、调试或二次开发本项目，请按照以下步骤操作：

### 1. 环境准备
确保你的本地环境已安装 **Node.js**（推荐 `v18.17.1` 或 `v20+` LTS 版本）以及包管理器（`npm`、`pnpm` 或 `yarn`）。

### 2. 克隆仓库与安装依赖
```bash
# 克隆本仓库到本地
git clone [https://github.com/mobellling/mobellling.github.io.git](https://github.com/mobellling/mobellling.github.io.git)

# 进入项目目录
cd mobellling.github.io

# 安装项目依赖（推荐使用 npm 或 pnpm）
npm install
```

### 3. 启动本地开发服务器
```bash
npm run dev
```
启动成功后，在浏览器中打开 `http://localhost:4321` 即可实时预览修改效果。

### 4. 构建与预览生产版本
```bash
# 生成静态构建产物至 dist/ 目录
npm run build

# 在本地预览生产环境构建结果
npm run preview
```

---

## 内容创作规范 (Writing Posts)

所有博客文章均存放在 `src/content/post/` 目录下。新建 `.md` 或 `.mdx` 文件时，请在顶部添加如下 Frontmatter 元数据：

```yaml
---
publishDate: 2026-12-07T00:00:00Z
title: '你的文章标题'
excerpt: '简短的文章摘要，将显示在博客列表卡片与 SEO 描述中。'
category: '技术折腾'
tags:
  - Astro
  - 随笔
draft: false
---
```

---

## 开发路线图 (Roadmap)

- [x] 完成 Astro 基础框架搭建与深色模式适配
- [x] 上线博客归档、标签分类与站内搜索功能
- [x] 接入全站访问量统计与友情链接页面
- [ ] 优化移动端菜单动画与阅读进度条体验
- [ ] 增加更多技术专栏与原创随笔内容
- [ ] 完善作品集（Projects）与相册/灵感碎片展示区

---

## 特别鸣谢 (Acknowledgements)

- 感谢 [Astro](https://astro.build/) 与 [AstroWind](https://github.com/onwidget/astrowind) 开源社区提供的优秀基础架构。
- 特别感谢 **neonmz** 以及友链列表中的各位伙伴对本站在设计与建设过程中的支持与启发。

---

## 开源协议与版权 (License & Copyright)

- 网站源代码采用 [MIT License](LICENSE) 开源，欢迎学习与参考。
- **版权声明**：站内所有原创博客文章、个人随笔及定制视觉素材版权归 **Mobell** 所有（All rights reserved），未经许可请勿用于商业用途，转载请注明出处。

<div align="center">
  <sub>Made by <a href="https://github.com/mobellling">Mobell</a> · <a href="https://mobellling.github.io">mobellling.github.io</a></sub>
</div>
