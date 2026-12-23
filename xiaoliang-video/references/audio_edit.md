# 从口播试拼到声画复核

在独立 Skill 目录运行。需要 Node.js 22 和本机 FFmpeg。计划文件用 UTF-8，文件位置相对计划，时间用秒。每次输出到新目录，媒体、文字和计划都保存在本地项目。用独立人声做基准，留好干声、效果轨和混音。长片按段制作，音频一次最多十分钟，画面扫描建议按 30–60 秒分段。音画从同一时刻开始，视频需去掉头尾多余帧。

```powershell
node scripts/edit-audio.mjs speech.json --out take-01 --ffmpeg ffmpeg
node scripts/edit-audio.mjs terms.json --out check-01
node scripts/edit-audio.mjs denoise.json --out voice-01 --ffmpeg ffmpeg
node scripts/edit-audio.mjs sound.json --out mix-01 --ffmpeg ffmpeg
```

### 1. 选一遍完整的说法

```json
{"kind":"speech","voice":"raw.mp4","transcript":"asr.json","from":0,"to":20,"protect":[{"start":8,"end":10,"role":"emphasis"}]}
```

转录是按原声排序的数组，例如 `[{"start":1,"end":2,"text":"现在打开"},{"start":2.6,"end":4,"text":"现在打开终端"}]`。每项一个短句，可带 words 数组，词用 start、end、word 和概率 p。没有转录时去掉 transcript，命令另加 `--python 本机Python路径 --model 本地模型目录`，使用已有的 faster-whisper 环境和中文多语模型，离线运行。需要保存识别文字供复核时计划加 `"saveTranscript":true`。复查 warnings.json 里的低可信区间。建议先用原片挑一段，转录仍用原片时钟。

- 先标不能动的呼吸、关键数字、否定句和刻意重复。程序在相邻短句找重新起句、重复和数字纠正线索，再参考 10 毫秒窗口的能量找接缝。安静区可能是气口、留白或轻声尾音。
- 看 speech.json 的 candidates。默认试拼采用 preview 项。listen 逐条回听，protected 禁删。可以把 `"select":[0,2]` 加回同一计划另存试拼，序号从零起。空数组保留全部。改了输入、保护区或时间范围，要重新核对序号。成片位置见 preview.map。
- 比较 original.wav 和 preview.wav，均为单声道试听。听前后半句，保住最终纠正、情绪和尾音，再按源区间查看原片口型、眼神和跳切。连说没有断句、方言和多次改口可能漏报。确认剪点后再剪视频。

### 2. 把听错的词和有意省略的词分开

```json
{"kind":"terms","srt":"edit.srt","duration":20,"tracks":["aligned.json"],"terms":[{"name":"Nova","aliases":["诺瓦"],"required":true,"firstOnly":true}],"omit":[{"start":18,"end":19}]}
```

只读结构合格的单行字幕。tracks 可以放多路**剪定后**的秒级转录，格式同上。有词时按词中点，否则按整句中点比对。也可指定 voice 并传入本地模型参数直接复识。字幕、音频与时间表必须同版。omit 只用于已确认仅留口播的时间段，firstOnly 只在该项目限定品牌首提时使用。

terms.json 列出毫秒位置和核对原因。alias 为词表中的疑似误写，missing 为未找到必需词，verifySpelling 和 checkAudio 为字幕与原声转写不同，numbers 和 negation 要回听数量、单位和否定。repeatBrand 和 voiceOnly 按项目约定裁决。changes 仅供审阅，不修改 SRT。数字检查侧重阿拉伯数字，听写成汉字、跨行英文和主动改述需人工复核。最后再做[字宽与烧录检查](delivery_checks.md#仅字幕)。

### 3. 剪定后自动判断是否降噪

有音效时直接执行下一节的 sound，它在配声前自动调用[人声处理脚本](../runtime/voice-cleanup.mjs)。不配声时使用以下 denoise 计划。两种入口共用选项。传入单独的人声轨，保留剪定时间轴，不先增益或重复滤波。解码读取第一个音轨，混合录音需明确标记。

```json
{"kind":"denoise","voice":"speech.wav"}
```

| 选项 | 如何选择 |
|---|---|
| denoise | 默认 auto。light 降低力度，off 原样保留人声。只影响人声，与配声密度 mode、画面扫描 auto 独立。 |
| voiceType | 默认 speech。已有处理填 processed，混有音乐、环境或系统声且取不到独立人声填 mixed。两者都跳过。程序无法可靠识别所有混音。 |
| noiseProtect | 用剪定后的秒数标记必须原样保留的片段，例如 `[[1.2,1.7],[5,5.4]]`。边界外 30 毫秒平滑过渡。 |

程序从多段较安静的波形估计背景，排除数字静音。底噪低、过短、接近削波、声道差异大、强弱差异不足或缺少稳定参考时保留原声。只有证据明确才压低稳定底噪，缓和短时齿音与停顿中的持续气声。两个声道使用相同的衰减，不剪掉采样，不主动抬升人声。

查看 denoise.json 的 applied、reason、floorDb、activeDb 和 pauses。测量值按能量估计，pauses 是建议回听的气声区间。对比度不足时不要强行降噪。自动档的频谱底噪衰减上限为 7.5 dB，轻量档为 3.8 dB。另有气声与齿音处理，合计频带衰减不超过本次底噪强度的 1.65 倍。较响语音区整体电平变化超过 0.6 dB 或触发峰值保护时回退，报告 safetyFallback。这些检查无法替代试听。

denoise 输出 original.wav 与 voice.wav，sound 输出 voice.wav、effects.wav、mix.wav。voice.wav 是混音前的 48 kHz 浮点双声道。将同目录 voice.wav 和 denoise.json 一起保留，再次作为输入时自动比对音频指纹。若另行转码或只移动音频，显式设置 processed。直接调用底层 mix 时先对独立人声调用一次 cleanVoice，mix 本身不会重复处理。

同音量对比原声和 voice.wav，在 pauses 前后听弱字、吸气和尾音。若出现含混、金属音、底噪起伏或情绪丢失，回到原始干声改用 light、保护局部或 off。不要用清理后的波形重新判断粗剪删点。

### 4. 先找节奏，再给关键动作配声

sound 默认开启 softContacts，减少短促接触声中的噪声层。若要保留原音效质感，可设为 false。只做原样导出或局部配音替换时不要整片重新混音。

```json
{
  "kind":"sound","mode":"rich","auto":true,
  "video":"picture.mp4","voice":"dry.wav","srt":"edit.srt",
  "holds":[[4.5,5.6]],
  "events":[
    {"at":1.3,"kind":"click","key":true,"evidence":"action","originalAudible":false},
    {"at":2.1,"kind":"card","group":"steps","pan":-0.18},
    {"at":2.7,"kind":"card","group":"steps","pan":0},
    {"at":3.3,"kind":"card","group":"steps","pan":0.18},
    {"at":6,"kind":"success","evidence":"result","originalAudible":false}
  ]
}
```

1. 开始时可以留空 events。取 video 的画面，以 30 fps 扫描局部变化峰值，结合字幕起点和相邻间隔找交接与连贯动作。auto 开启后试配非操作类声音。滚屏、硬切和闪动都可能误判。只从音轨或文字推断不出操作成立。只有声点表时可以省略 video 和 srt。
2. 看 sound.json 的 analysis，回到原片确认按下、结果和图形落位。把重点写进 events。读取现场音清楚的动作，先在底轨中保留原声，设置 originalAudible 为 true 后不再补。静态菜单设 static，等待设 waiting，阅读和留白写 holds。要精确控制全部声点时关闭 auto，重跑新目录。
3. click、key、select、drop 用 action 证据，success 用 result，均要求明确声明缺少可听原声。chapter 用于转段，transition 做短滑接，paper 做轻翻页，accent 点重音，card 适合连续落位，reveal 给结果留尾韵。扫描不会自动认定点击或成功。每个 at 是接触或落位时刻，滑入会有提前量。
4. key 为 true 让关键反馈优先。同组用同一个 group 形成音阶，step 可指定相对 440 Hz 的半音数（±18），pan 在 −1 至 1 之间，gainDb 在 ±9 dB 内。现场按语气和动作稀疏处理，避免每个字都响。light 省去翻页并收短配器，rich 增加共鸣与接触层。声音临时合成，不读取参考库存。
5. 对比 effects.wav 和带完整口播的 mix.wav。参考人声局部电平调节短音，混音采样峰值预留 1 dB。底轨本身过高时先做电平整理。看 skipped 和 trimDb，检查删掉的事件、留白前后、连续尖音、编码真峰值和手机外放。静音看动作，再带声音看一遍。需要输出视频时用同一画面流和混音另存，复查帧数和音轨起点。声点计划的时间准确性与观众听感分别验收。
