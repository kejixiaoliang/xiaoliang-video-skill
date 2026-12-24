# 小亮剪辑 Skill

为科技类口播、真实录屏教程和软件操作动画准备的剪辑规则、组件与合成示例。使用小亮孟菲斯风格，支持按任务查找镜头、做单行字幕、安排声画节奏和复核成片。

## 使用

下载仓库，保留整个 [xiaoliang-video](xiaoliang-video/) 目录。使用支持 Skill 的工具时，将这个目录放到工具的技能目录下。也可以直接从 [SKILL.md](xiaoliang-video/SKILL.md) 和 [模块索引](xiaoliang-video/catalog.json) 开始阅读。

例如，可以让剪辑助手处理这样的任务。

> 只有一段操作稿。先从浏览器下载仓库，再打开终端安装依赖。请找出能复用的合成镜头，列出竖屏需要调整的部分，停在安装完成的画面。

在仓库根目录使用 Node.js 22 查询和检查本地样例。

```sh
cd xiaoliang-video
node scripts/check-catalog.mjs
node scripts/find-ui-shot.mjs --check
node scripts/find-ui-shot.mjs "下载仓库并安装依赖"
```

## 内容与版本

### v0.14.0 竖屏长屏适配

竖屏分镜和成片检查增加[长屏裁切与控件遮挡复核](xiaoliang-video/references/portrait_safety.md)。双栏、卡片、代码窗分别检查最外轮廓和内容。使用本机 FFmpeg 检查成片时自动扫描竖屏视频。支持填写布局坐标、时间区间和附加控件。长屏预演按经验比例模拟，保留实机复看。

### v0.13.0 自适应人声降噪

在独立口播配声前自动检查录音。底噪很低或缺乏稳定参考时保留原声。处理时轻压持续背景声、停顿中的气声和过亮的齿音，保留时长和声道。短促音效默认减少噪声层。

使用 Node.js 22 和本机 FFmpeg。在 `xiaoliang-video` 内运行 `node scripts/edit-audio.mjs plan.json --out voice-01`。只处理口播时，计划可写成 `{"kind":"denoise","voice":"speech.wav"}`。原有 sound 计划自动包含此步骤，不必重复执行。先对照试听，再选择保留默认、减轻或关闭。[查看参数、输出和旁路条件](xiaoliang-video/references/audio_edit.md)。

### v0.12.0 纯口播画面编排与动效

没有录屏时，可按单行字幕做真人贴纸、全屏图解或真人与图解交替三种分镜。在 `xiaoliang-video` 目录运行 `node scripts/plan-talk.mjs input.json shots.json`，将动作和结果绑定到本期内容，再调用 Canvas 2D 绘制。参见[画面编排与几何检查](xiaoliang-video/references/talking_visuals.md)。

支持弹入花字、关键词图标、数字、查找、模块拆装和同源人物收窗。画面按标出的头肩、手势和字幕区域试排，复杂语义及真实取景仍需人工核对。纯口播声点计划默认关闭扫风和翻页。其他任务可用 `sweepGap` 控制间隔。

### v0.11.0 口播试拼、字幕复核和智能配声

在 [本地剪辑指南](xiaoliang-video/references/audio_edit.md) 里任选一种计划，在 `xiaoliang-video` 目录运行 `node scripts/edit-audio.mjs plan.json --out review-01`。处理音视频需要 FFmpeg。可以用已有的词级转录，或额外指定本地 faster-whisper 环境与模型。

- speech 从相邻短句和静音区间生成删点建议、原声对照、试拼与源时间映射。保护纠正、强调和必要停顿。
- terms 按项目词表、原声和 SRT 列出需复听的专名、数字、否定及首提冲突。保留原字幕。
- sound 结合画面变化与口播节拍找声点，合成轻量或丰富的立体声版本。可分别试听效果轨和完整混音。点击和完成音需要真实动作或结果证据。

这些是本地审阅工具。导出前请核对删点、操作证据、字幕与实际听感。计划、转录和个人媒体请保留在自己的项目目录。

### v0.10.0 普通箭头跟随和语音运镜

电脑录屏转竖屏时，自动复查停留、滚动中的黑白箭头。结合指针轨迹和画面变化判断何时保持、何时移动，避免整页滚动时再叠加放大。可查看 `camera.json` 中的指针位置、操作区间、口播提示和检查结果。箭头检出与局部反馈都需要对照原片确认。

在 `xiaoliang-video` 目录运行。前两条只需 Node.js 22 和支持相关滤镜的 FFmpeg。第三条直接分析中文口播，需另备安装了 faster-whisper 的 Python 环境和本地多语种模型，脚本不会下载模型。

```sh
node scripts/smart-reframe.mjs --video screen.mp4 --out preview-01
node scripts/smart-reframe.mjs --video screen.mp4 --voice voice.wav --srt voice.srt --out preview-02
node scripts/smart-reframe.mjs --video screen.mp4 --voice voice.wav --asr-model ./models/whisper-turbo --python python --out preview-03
```

有校对字幕时优先传 SRT。自动识别与 SRT 二选一。两种方式均要求口播已与录屏对齐。程序按讲解短语和可见目标安排镜头，不保存识别原文。查看[录屏指南](xiaoliang-video/references/screen_recording.md#按口播安排镜头)了解原音轨、低置信度处理和手动区域。

### v0.9.0 真实录屏智能取景

把已经剪好的电脑录屏转成 9:16 竖屏。镜头根据光标和局部变化判断何时移动。同一组操作尽量保持构图，长距离拖动尽量一次跟完。可用已对齐的 SRT 提示讲解重点，或指定菜单和结果必须保留的区域。

在 `xiaoliang-video` 目录内用 Node.js 22 和本机 FFmpeg 运行，每次选择一个新输出目录。

```sh
node scripts/smart-reframe.mjs --video screen.mp4 --out review-01
node scripts/smart-reframe.mjs --video screen.mp4 --srt voice.srt --voice voice.wav --out review-02
```

默认导出静音的 1080 × 1920、60 fps 视频。需要原声时加 `--keep-audio`。只看计划可加 `--plan-only`。独立音频和字幕需事先与画面对齐，脚本不会自动转写。滚动页面、隐藏光标或小白箭头可能导致跟踪不稳，请查看 `camera.json` 中的复核提示，检查点击位置、菜单和操作反馈。[录屏要求和区域引导示例](xiaoliang-video/references/screen_recording.md#真实录屏智能取景)

### v0.8.0 横屏页面宽取景

竖屏视频可以保留电脑端窗口布局。先把文件、操作控件与反馈放进同一画面，鼠标跨区时镜头再跟进。连续操作和读结果时保持构图。

在独立制作副本的仓库根目录运行下列命令，需要 Node.js 22、Chrome 或 Edge 和 FFmpeg。该模式目前适配 GitHub 安装完成即停，导出 17 秒、1080 × 1920、60 fps 的有声合成演示。省略 `--framing wide` 可导出原有竖屏重排版。

```sh
cd xiaoliang-video/modules/software/ui-operation-animations
node runtime/render.mjs verify-wide 20261213-github-install
node runtime/render.mjs render 20261213-github-install ffmpeg install_wide_v001.mp4 9:16 --until installed --framing wide
```

其他场景可参考[运镜指南与取景计算示例](xiaoliang-video/references/ui_operation_animation.md#横屏页面宽取景)，按真实控件位置重新分组。

### v0.7.1 竖屏安装演示

- GitHub 安装演示将下载菜单、解压窗口和终端排在同一竖屏取景区。鼠标沿轻微弧线移向下一步，镜头只做小幅推近和回稳，点按和读结果时保持静止。
- 按[竖屏导出说明](xiaoliang-video/references/ui_operation_animation.md)生成视频。使用 `--until installed` 可停在安装成功画面，保留原来的操作时点和音效。

### v0.7.0 使用变化

- 只做口播粗剪时优先交付重说、纠正数字或自然停顿处的短样，附原声时间映射。只要 SRT 时可直接运行 `node scripts/captions.mjs --durationMs 30000 voice.srt`，时长换成实际毫秒数。
- [单次交付检查](xiaoliang-video/references/delivery_checks.md)按任务核对片源、剪点、实录证据、字幕、局部配音和导出规格，分别记录通过、失败与未测。可指定本机字体实测单行字宽。
- [人物窗](xiaoliang-video/modules/masks/GUIDE.md)可避让平台栏、控件和字幕。三步操作按口播切换，收到反馈再打勾。GitHub 安装演示支持[停在结果画面](xiaoliang-video/references/ui_operation_animation.md#安装完成即停)，同步截停键音。

### v0.6.0 使用变化

- 查询 `node scripts/find-ui-shot.mjs --aspect 9:16 "在 GitHub 打开终端安装依赖"`，可看到动作时间段、版本和缺失画幅。检索按动作合并同义词。
- GitHub 安装和 Codex 浅色版支持从场景导出 1080 × 1920 视频，见[竖屏验证与导出](xiaoliang-video/references/ui_operation_animation.md)。包内仍是 15 条横屏示例，竖屏输出在本地生成。
- [节奏扫描](xiaoliang-video/references/editing_review.md)区分观察跨度和估计覆盖时长，支持变帧率边界表。目录检查同步验证样片的音视频轨道、时长、版本和关键帧。

### v0.5.3 使用变化

- `drawMotion` 默认使用本期素材。缺少必需的画面、文案或数据来源时停止绘制。旧版示例调用需明确传入 `{mode:'preview'}`，不要把示例参数整批传入成片。
- 公开样例可以查看。自动选材请用 `node scripts/find-ui-shot.mjs --reusable "安装依赖"`，当前历史样例尚无逐项入库确认，结果可能为空。核对[素材权限](xiaoliang-video/references/library.md)后再用。
- 复剪前按[底版核验](xiaoliang-video/references/editing_workflows.md#底版核验)区分指定版本和已确认版本。只改配音时可核对视频包、字幕包和改动区间外的音频。

### 使用范围

- [软件操作动画](xiaoliang-video/references/ui_operation_animation.md)中的操作与结果为合成演示。真实测评请按[录屏指南](xiaoliang-video/references/screen_recording.md)保留原始证据。
- [维护说明](xiaoliang-video/references/maintenance.md)介绍模板、声音和预览渲染。渲染示例还需本机浏览器和 FFmpeg。建议在新目录改编，先检查素材替换与操作时点。
- 版本号见 [catalog.json](xiaoliang-video/catalog.json)。仓库提供独立 Skill，个人剪辑工程、原始媒体、本地素材库和工作台另行管理。
- 包内第三方依赖保留原始声明，详见 [GSAP](xiaoliang-video/modules/software/ui-operation-animations/runtime/vendor/gsap.min.js) 文件头。
