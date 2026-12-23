# 跨会话维护与分享

## 发布复验

检查单期交付用[单次交付检查](delivery_checks.md)。绘制 guided-steps 时传入镜头实际 duration、三个步骤从片段起点算的 stepTimes 秒数和实际反馈 feedbackTimes。例如 `{duration:12,stepTimes:[0,2,9],feedbackTimes:[3,null,11]}`，第 2 秒切到第二步，第 3 秒才给第一步打勾，第二步一直未获确认。无反馈传 null。兼容旧调用的比例切换只供试排，成片必须按实际口播填写切换点，省略反馈不显示完成。人物窗位置与冲突处理见[蒙版指南](../modules/masks/GUIDE.md)。

执行包的 `npm run skill:pack` 会先运行工作台测试、软件样片完整解码、浏览器状态和截图回归，再核验独立包和套装。用 `XL_FFMPEG` 指定 FFmpeg，用 `XIAOLIANG_CHROME` 固定浏览器路径。单独复测软件用 `npm run test:software`。发现目录存在额外文件时先人工核对，同步命令不会自动删除。

回归日志记录浏览器、字体栈、差异像素数和边界。Codex 写实版的静态桌面边缘需完整匹配原归档的另一帧。剪映时间轴缩略图和 GitHub 拖卡片在 Chrome 159.0.8154.58 和 159.0.8154.110 下有确定的栅格差异，另核对原始和稳定截图的完整 SHA-256 对。通用阈值保持不变。遇到新差异需检查原帧、来源、字体与界面状态，不能自动更新基准。

## 先定位再动手

先按[目录与入库规则](library.md)判断状态。试样单独维护，正式模块只收确认版本。

打开本目录上一级的 SKILL.md 和 catalog.json。一个小亮风格、一个总索引、每个模块一份动作清单。工作台只是浏览入口。项目内以 skills/xiaoliang-video 为维护源，.agents/skills/xiaoliang-video 为发现副本。独立分发时直接以解压后的 xiaoliang-video 为准。不要把新规则留在聊天记录、项目日志或工作台页面里。

## 反馈如何归档

1. 先对照本次口播、版本、时间点和实际画面。区分针对一条视频的改动与可反复使用的规则。记下触发条件、旧画面问题、修改动作、如何验收和例外。
2. 单期取舍保留在当期项目。通用决策写进对应模块的 GUIDE.md。跨模块的协作方式写进 recipes/overview.md。已经有详规时更新原条目，其他位置链接过去。新审美偏好先标待确认，经创作者确认后再改唯一的风格规范和参数，保留历史版本。
3. 试样通过检查且创作者明确确认该版本入库后，复制可分享源码、参数、预览和必要依赖到包内，使用新 ID 或新版本，原版留档。素材标明合成、实录或仅供参考。不要把客户原片、真实账号、个人头像、凭证、授权不明音乐和机器绝对路径放入分享包。
4. 素材加入 modules/模块名/catalog.json。每条至少有唯一 id、title、summary、tags、usage、version、kind、preview、source。时长用 seconds，视觉素材加 poster，竖版用 vertical。软件操作另带 keyframes（time 和 path）。文件路径统一相对 Skill 根目录。kind 取 demo、motion、audio。只含规则的模块允许空数组。新增模块在总索引 modules 声明 id、name、icon、summary、guide 和 catalog。不要靠工作台硬编码模块名称。
5. 用户要求更新某一模块时只加载相关指南和被引用的文件。无法直接复用的画面保留为参考，适配当前脚本、人物、画幅和授权后再用。仅有 Skill 时依然可以独立完成检索和制作，不要求安装工作台。

## 公开前核对

按[权限记录](library.md#状态复用和公开)分别核对入库、复用与分享。执行包用 tools/public-files.json 固定已审路径和 SHA-256。仅在逐项复查变化后更新清单。两套包都排除试样区，shots.json 的 template 条目只是通用参数和示例输入。内置 [GSAP 3.15.0](../modules/software/ui-operation-animations/runtime/vendor/gsap.min.js) 供操作示例本地播放和渲染，保留原文件头。来源见[上游仓库](https://github.com/greensock/GSAP)，其他使用范围按[原许可](https://gsap.com/standard-license/)核对。

## 用自己的镜头替换预览

默认按成片绘制。不要把示例 defaults 整体传入。只有单独预览可以用 mode 为 preview。成片缺输入时修正素材或换镜头，不自动退回示意。

- 人物镜头传 main 和 subject，不显示人物时显式设 hidden 为 true。竖版跟随位置和 slideTitle、slideSub 用本期值，不填则居中且无示例标题。对比和章节交接同时传 main、second，真实对比不自动圈选。聚焦和放大镜明确给出 focusX、focusY。
- 三步录屏传 main、second、third 及三个 steps。图形面板传 steps，panel 和 paper-flow 传三个文件标识 labels。带文字的图解传 title、sub，分叉与柱图再传 labelA、labelB。柱图传两项非负整数 valueA、valueB 和真实来源短名 source。speech-cut 的波形仅用于预览。

软件操作库在 modules/software/ui-operation-animations。复制到新的工作目录再做改版。运行 `node scripts/find-ui-shot.mjs --check` 核对操作索引。

九个视觉模块共用 [绘制程序](../runtime/editorial.mjs) 和 [镜头配置](../runtime/shots.json)。按 ID 找模板，正式制作只取通用布局参数。defaults 中的示例文案及 assets 中的参考图仅供预览。旧 motion-scene 和旧面板保留作版本回溯，不再列入工作台或用来生成新预览。工作台“素材来源”显示制作方式和包内路径。软件项目可从源文件定位同目录下的 exports 和 review。

在浏览器模块中导入 drawMotion。传入已解码的图片、画布或已定位到目标时刻的视频帧，main、second、third 为主画面及后续输入，subject 为带原背景的人物帧，画布用圆形或圆角路径裁切。不要把路径字符串直接传给绘制函数。以预览所用的固定画幅布置画布，成片可提高等比例像素尺寸。示意人物、波形、虚构图表与合成界面只用于设计预览。使用实拍证据时逐一替换输入。

```js
// 在 Skill 根目录的网页模块中，frame 是当前时刻已解码的画面。
import {drawMotion} from './runtime/editorial.mjs'
canvas.width = 1920
canvas.height = 1080
drawMotion(canvas, 'screen-focus', '16:9', 2.2,
  {duration: 5, focusX: 0.62, focusY: 0.42, zoom: 2.15, sub: 'Code'},
  {main: frame})
```

含桌面的镜头设为 layout = desktop，横屏直接满幅绘制一次。竖屏的 camera 各项为 [秒点, 横向中心占源宽比例]，用同一个画面平移。步骤切换可逐步设置 centers，局部推近使用 focusX、focusY。不要在 drawMotion 外再包背景或套框。

时间从镜头起点计算。duration 按比例伸缩五秒设计稿，分段要跟不同重音时修改对应 gate 和 pop 的时点，并重新对齐声音。实剪保留原声。步骤用三个短词。标签过长时先缩短文案。真实屏幕录制中鼠标已存在时不要开启 addCursor。

在完整 Skill 根目录运行 `node scripts/render-editorial.mjs 新目录 ffmpeg --proof` 检查两种画幅的预览图。把 --proof 换成模板 ID 单独渲染，省略则生成全部模板预览和封面。人物预览取操作动画的连续五秒与操作音轨，其他静音。FFmpeg 不在 PATH 时把 ffmpeg 换成完整路径。需要 Node.js 22、Chrome 或 Edge、FFmpeg。导出目录使用新路径。浏览器驱动只加载可信的本地项目。

声音使用 runtime/audio.mjs。调用 synth(秒数,事件列表) 获得 48 kHz 单声道 WAV。事件按 [秒点,类型,频率,增益] 排列，现成音色配置见 bank。要改键速就修改事件，保留台词音轨。素材可直接播放，生成工具按需运行。

## 移交检查

在 Skill 根目录运行 node scripts/check-catalog.mjs 和 node scripts/find-ui-shot.mjs --check。执行包维护者另在执行包根目录运行 npm run workbench:build 刷新双击版，运行 tools/sync-skill.ps1 -Update 后无参数重跑比对，再运行 npm test。用工作台查看改动涉及的模块、试听或播放，核对源码和说明。记录实际通过项、未验项和版本。使用 tools/package-skill.mjs 创建本地完整包和工作台套装，解压到独立目录复测，分享前再确认第三方使用范围。
