# 鲸鱼娘散步 · whale-stroll

MiniMax Code 本地插件（Plugin Extension）：在输入框上方放一只 Q 版鲸鱼娘，平时随机散步、坐下歇脚、伸懒腰、抱尾打盹，偶尔自己吃白饭。外观与行为均可自行调整。

> 这是个人维护的本地插件，未提交到官方插件市场。

## 功能

- **随机走走停停**：行走用 12 帧补帧步态（每帧 85ms，一圈 1.02s），每段时长对齐到"双脚并拢"那一帧的起点加整数圈，配合 60ms 的调度 tick 交接下一幕，停下时与站立帧同图；起步缓入、到站缓出。
- **随机停顿动作**：走完一段后随机选一个——
  - 坐姿歇脚（约 38%，2.6–4.6 秒，带缓慢呼吸）
  - 伸懒腰打哈欠（约 32%，2.4–3.0 秒，两帧切换：举高打哈欠 → 放下手放松）
  - 抱尾巴打盹（约 30%，3.6–5.6 秒，缓慢点头 + 飘出 z/Z）
  - 不再有原地站立这一档（仅在"减少动态效果"或窗口极窄等边缘情况兜底）
- **自己吃白饭**：走完后约 13% 概率触发（35 秒冷却），4.2 秒；带"白饭！开饭啦！"气泡、音符和闭眼咀嚼；吃完直接起身再走。
- **互动**：
  - 单击她：摸摸头（爱心 + 随机台词气泡）
  - 双击她 或 输入 `/whale rice`：立即喂白饭（吃饭中再触发会延长吃饭时间）
  - 输入 `/whale`：开关鲸鱼娘散步
- **无障碍**：系统开启"减少动态效果"时静止站立，不随机走动，仍可手动喂饭。
- **零外部请求**：所有立绘内嵌为透明 WebP；气泡、爱心、音符等为 SVG 矢量绘制。

## 安装（本地插件）

把本仓库内容复制到 MiniMax Code 的本地插件目录，插件名文件夹必须是 `whale-stroll`：

- Windows: `%USERPROFILE%\.minimax\.minimax\plugins\whale-stroll\`
- 或当前数据目录下的 `plugins/whale-stroll/`

复制后等待自动扫描（或重启桌面端），在插件列表启用"鲸鱼娘散步"即可。  
`.minimax-plugin/types/` 由宿主按需生成，不属于插件包，本仓库未提交；`tsconfig.json` 仅用于编辑器里补全。

## 使用

| 操作 | 效果 |
| --- | --- |
| `/whale` | 开启 / 关闭 |
| `/whale rice` | 喂白饭（立刻原地开饭） |
| 单击鲸鱼娘 | 摸摸头 + 随机台词 |
| 双击鲸鱼娘 | 喂白饭 |

## 目录结构

```text
.minimax-plugin/plugin.json   插件清单（hooks 入口等）
hooks/hooks.json              扩展模块声明 ./register.tsx
hooks/register.tsx            入口：注册 /whale 命令，在 above-prompt 画两个 Island
hooks/stroll.tsx              交互层与行为状态机（walk / sit / yawn / doze / eat）
hooks/whale-art.ts            场景 SVG 生成与 CSS 动画（步态帧、坐/伸懒腰/打盹、吃饭、气泡）
hooks/whale-sprites.ts        素材内嵌模块（base64 透明 WebP，由素材生成，勿手改）
hooks/state.ts                /whale 命令的会话状态
hooks/strings.ts              文案
hooks/register.test.tsx       测试用例（注册、开关、喂饭、点击/双击）
icon.png / icon-dark.png      插件图标
tsconfig.json                 编辑器用 TS 配置
```

## 技术说明

- 基于 `@minimax/mcode-plugin-extension`（Hook 事件 + Island 声明式 UI），无额外依赖。
- 场景整体作为 SVG 文档渲染在宿主隔离的 `<img>` 中：位移用 CSS `@keyframes`，步态用 12 帧 `opacity` 轮播（每帧 85ms，一圈 1.02s；6 张原始帧 + 6 张 Farneback 光流补帧），休息/吃饭场景各带对应小动画。
- 宿主对一个 Island 渲染树有 100,000 字符上限（`ISLAND_LIMITS.maxTreeChars/maxPropsChars`），所以步态帧数和清晰度要卡预算：当前 12 帧按 0.62 密度、WebP q0.74 压缩，走路场景约 9.2 万字符，加上最多 3 个气泡仍在上限内。
- 行为层每个行为（walk / sit / yawn / doze / eat）带起止时间与起止坐标，只有行为切换时才重建场景字符串。
- 角色素材生成流程：AI 生成透明底/纯色底立绘 → 裁边、去底（黑色背景用泛洪填充）、统一 220 高坐标系、脚底基线对齐 → 压缩为 WebP → 写入 `hooks/whale-sprites.ts`。

## 素材与致谢

- 角色立绘（6 帧走路序列、坐姿歇脚、伸懒腰两帧、抱尾打盹、正面吃白饭）由本仓库作者用 AI 生成并提供；走路步态的另外 6 张中间帧由这 6 帧经 Farneback 光流补帧生成。
- 实现方式参考了 MiniMax Code 官方插件 snowfall 的扩展写法。

## License

未指定。如需开源许可请自行补充 LICENSE 文件。
