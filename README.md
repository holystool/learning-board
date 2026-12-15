# 学习资源管理

<img src="assets/readme/hero.svg" alt="学习资源管理界面示意：顶部方向与类型双轴导航，内容区按类型分板块，两列可着色卡片" width="100%" />

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-1c1917?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white" />
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white" />
  <img alt="PWA Manifest" src="https://img.shields.io/badge/PWA-Manifest_与图标-f59e0b" />
  <img alt="License MIT" src="https://img.shields.io/badge/License-MIT-10b981" />
</p>

一个纯前端的学习资源看板：把散落在纸质书、微信读书、B 站、小宇宙、云盘里的书与课程，收进同一份清单，按**学习方向 × 资源类型**浏览，点一下就能跳回原来的应用。

无需注册、无需后端，数据默认只存在你的浏览器里；需要跨设备时，可以接入一个属于你自己的私有 GitHub Gist。

**在线体验**：<https://37pg38lu74lj448s2wk.traesite.cn>

> 在线版只是应用外壳，打开后是一份空白数据；你填入的内容只保存在你自己的浏览器中。

## 它解决什么

- **资源散在十几个 App 里**：纸质书、电子书、视频课、播客、邮件订阅、公众号——没有一个地方能同时看到「我在学什么、还剩什么」。
- **清单越写越长，却越来越不想看**：纯文本清单没有层次，几十条之后就失去焦点。
- **想开始学的时候找不到入口**：知道有一门课在云盘，但要翻三层目录才能打开。

这个项目的做法是：结构化登记 → 双轴浏览 → 一键直达。

## 功能

| 功能 | 说明 |
| --- | --- |
| 方向 × 类型双轴导航 | 一级导航是学习方向（AI、正念与佛学、摄影…），二级导航是资源类型（书籍 / 视频课 / 音频课 / 碎片化…），两者都能自己增删改名 |
| 按类型分板块 | 选中方向后，内容区按类型切成板块，空板块自动隐藏；也可切到「全部」看整体 |
| 卡片看板 | 两列网格，类型图标按类型配色，卡片底色可自定义，一眼区分不同方向的内容 |
| 正在学习 | 置顶即进入第一个板块，并自动按类型设置里的顺序排好 |
| 已完成 | 默认隐藏，勾选「显示已完成」后才出现，卡片转为半透明划线状态 |
| 深链直达 | 支持 `?add=1&title=…&url=…` 唤起添加窗口并预填，可配合 iOS 快捷指令从分享菜单收进来 |
| 批量导入 | 粘贴多行文本批量建档，内置「合并同名项」，重复导入不会造出一堆重复方向 |
| 备份与恢复 | 一键导出 / 导入 JSON，换设备、换浏览器都不丢 |
| 私有 Gist 同步 | 填入自己的 Token 与 Gist，多设备共用一份清单；不填就只存本地、不联网 |
| 深色模式 / PWA | 跟随系统或手动切换；带 Web App Manifest 与图标，可添加到主屏幕以独立窗口打开（无 Service Worker，无离线缓存） |

## 快速开始

```bash
# 需要 Node.js 20+
npm install
npm run dev      # http://localhost:5173
npm run build    # 产物在 dist/
npm run preview  # 本地预览构建结果
```

界面 → 「备份 / 导入」可以导入示例数据，或直接从「添加」开始建自己的第一条。

## 从分享菜单直接添加

在支持分享面板的 App 里，把链接交给系统分享，再用一个快捷指令打开下面这种地址，应用会直接弹出添加窗口并预填：

```
https://<你的站点>/?add=1&title=<标题>&url=<链接>
```

| 参数 | 作用 |
| --- | --- |
| `add` | 占位参数，带上任意一个下述字段即触发 |
| `title` | 预填标题；缺省时从链接或文本中提炼 |
| `url` | 预填链接 |
| `text` | 分享文本，自动从中提取第一个链接，其余内容进备注 |
| `type` | 预填类型 id，缺省为「碎片化」 |

调用后地址栏会自动还原，刷新不会重复弹窗。具体做法：

1. 快捷指令新建一个动作，开启「在共享表单中显示」，接收类型勾选 **URL 和文本**。
2. 用「URL 编码」处理标题与链接变量（标题里的空格、`#`、`&` 会把后面的参数截断）。
3. 拼成 `?add=1&url=<链接>&title=<标题>`，再用「打开 URL」打开，保存即可。

一点现实限制：能否在某个 App 里唤起，取决于它是否把内容交给系统分享面板。B 站、小红书、Instagram 等用的是自家分享入口，系统层面不会出现快捷指令项——这类情况建议复制链接后在应用里粘贴。

## 数据与隐私

<img src="assets/readme/flow.svg" alt="数据流：多个入口写入浏览器本地存储，再经私有 Gist 同步到其他设备" width="100%" />

- 没有服务端，没有账号体系，没有埋点。
- 所有数据默认写入本机 `localStorage`，浏览器清数据会一并清除，重要内容请定期导出备份。
- Gist 同步使用你自己创建的 Token 与 Gist，Token 只保存在本机浏览器。
- 在线演示站是「空壳应用」：任何人打开都是空白数据，看不到你的清单。

## 技术栈

React 19 · TypeScript · Vite · Tailwind CSS v4 · Zustand（含 persist）· lucide-react 图标。

```
src/
├── components/          # 顶部导航、卡片、表单、色盘、各类弹窗
├── lib/                 # 常量、筛选、图标、GitHub Gist、URL 唤起
├── store/               # Zustand 状态、持久化、同步
└── types/               # 数据模型
assets/readme/           # README 配图（纯 SVG）
```

数据模型很小：资源属于一个方向、一个类型、一个载体（平台），载体可配置链接 Scheme（如 `weread://`、`qlchat://`），选中载体时自动填入链接。

## 已知限制

- 卡片视图按类型分板块，尚无自定义排序与标签系统。
- 同步是「手动 / 自动整份覆盖」式的 JSON 快照，没有逐条冲突合并。
- 深链唤起依赖系统分享面板，部分 App 不支持（见上文）。
- 中文优先，未做多语言。
- 只有 Web App Manifest 与图标，没有 Service Worker，因此没有离线缓存：断网时无法打开应用，数据仍在本地 `localStorage` 中不受影响。

## License

[MIT](LICENSE)
