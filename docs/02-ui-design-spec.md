# UI 设计规范：现代极简 B 端风格 (Linear / shadcn 范式)

## 1. 整体视觉基调
- 风格参考：Linear、Vercel、shadcn/ui、Notion。
- 核心特征：极简、高秩序感、克制、清爽、无多余装饰。禁止厚重阴影、花哨渐变、大圆角或 3D 装饰插画。

## 2. 色彩系统 (Color Tokens)
- 页面底色 (Background)：`#F8FAFC`
- 卡片/容器底色 (Surface)：`#FFFFFF`
- 边框分割线 (Border)：`1px solid #E2E8F0`
- 主文字色 (Text Primary)：`#0F172A`
- 次要文字/表头色 (Text Secondary)：`#64748B`
- 弱化/占位符文字 (Text Muted)：`#94A3B8`
- 主品牌强调色 (Primary)：`#2563EB`（悬浮态 `#1D4ED8`）
- 语义状态色（低饱和度柔和标签）：
  - 成功/已完成：底色 `#ECFDF5`，文字 `#047857`，边框 `#A7F3D0`
  - 警告/进行中：底色 `#FFFBEB`，文字 `#B45309`，边框 `#FDE68A`
  - 错误/异常：底色 `#FEF2F2`，文字 `#B91C1C`，边框 `#FECACA`
  - 中性/待处理：底色 `#F1F5F9`，文字 `#475569`，边框 `#E2E8F0`

## 3. 排版与字体 (Typography)
- 字体族：`Inter`, `-apple-system`, `PingFang SC`, `Microsoft YaHei`, `sans-serif`
- 字号层级：页面主标题 `20px` (600)、卡片标题 `15px` (500)、正文与表格内容 `14px` (400)、辅助信息/表头 `12px` (500)
- 所有数据、能耗指标、日期、编码统一启用 `font-variant-numeric: tabular-nums;`

## 4. 布局、表格与图标/图表规范
- 左侧固定导航栏 `220px` 纯白底色 + 右侧 `1px #E2E8F0` + 激活态左侧 `2px #2563EB` 指示线
- 顶部状态栏 `56px` 纯白底色 + 底部 `1px #E2E8F0` + 面包屑 + 全局快速搜索（Ctrl+K）
- 主工作区底色 `#F8FAFC`，内边距 `24px`，卡片间距 `16px–20px`
- 表格：表头 `#F8FAFC`，行高 `48px`，**无竖向边框**，仅底部 `1px solid #E2E8F0` 横向分割线，悬停 `#F8FAFC`
- 图标库：`lucide-vue-next`（统一 `1.5px` 细线条描边）
- 图表库：`echarts`（隐藏多余网格线、柔和单色渐变填充、清晰悬浮 Tooltip）

