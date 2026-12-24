# 单次交付检查

在独立 Skill 根目录运行以下命令。计划和报告留在本期工程。所有时间从零开始，以秒为单位，区间含起点不含终点。文件名相对计划所在目录，也可使用本地绝对路径。只用可信的本机 FFmpeg。先用 [底版核验](editing_workflows.md#底版核验)确认来源，核验时不修改原片和审批。

```powershell
node scripts/review-delivery.mjs plan.json --ffmpeg "<本地 FFmpeg 绝对路径>" --out review-v001.json
```

[检查脚本](../scripts/review-delivery.mjs)分项给出 pass、fail、untested，分别代表通过、失败和未测。失败返回非零状态。缺少声画证据、没有量字宽、没有实际听看，均不能写为已验收。新报告独占创建。脚本记录文件路径和哈希，报告不要公开。机器检查不能继承创作者审批。

竖屏视频会自动做[长屏裁切与控件遮挡检查](portrait_safety.md)。通过 portrait.regions 交给检查器实际外框和内容坐标。即使没有布局记录，仍会逐帧扫描已解码的竖屏输出，标注待复看的边缘与控件位置。

## 仅口播

```json
{
  "kind": "speech",
  "source": "voice.mp4",
  "sourceSeconds": 8,
  "duration": 6,
  "cuts": [
    {"start":0,"end":2,"keep":false,"reason":"三十，不对，口误"},
    {"start":2,"end":5,"keep":true,"reason":"保留最终数字十三","role":"correction"},
    {"start":5,"end":8,"keep":true,"reason":"强调性重说","role":"emphasis"}
  ]
}
```

按原声时间排列。人工先标出最终纠正 correction、强调 emphasis、必要停顿 breath。标出的保护段不能直接删除。交叠在后一保留段写 overlap，单位为秒。工具只校验标注和映射，不自动识别语义。对照原声重听删点两侧，试听样片尚未生成时保留未测状态。

## 仅字幕

```json
{
  "kind":"srt", "source":"rough.mp4", "duration":30,
  "captions":{"file":"voice.srt","font":"Microsoft YaHei","weight":600,"fontSize":50,"stroke":2,"maxWidth":846,"terms":["OpenAI","13 GB"]}
}
```

duration 用本次粗剪的实际音轨时长。也可直接运行 [字幕脚本](../scripts/captions.mjs)。

```powershell
node scripts/captions.mjs --durationMs 30000 --font "Microsoft YaHei" --fontSize 50 --weight 600 --stroke 2 --maxWidth 846 --terms "13 GB" voice.srt
```

只验结构时省略字体等参数。指定字体时需提供字号和安全区可用宽度，单位为最终画幅像素。用本机 Chrome 或 Edge 的 Canvas 量字宽，计入左右描边。字体不可用时报告失败。按 overflow 中的条号和起点修订长句，保持字号一致。listenAt 给出头中尾及指定词所在区间，按原声逐处核对。未覆盖的字形可能使用系统回退字体，实际烧录、剪映导入、遮挡与语义另验。

## 含真实录屏的成片

```json
{
  "kind":"screen", "source":"voice.mp4", "duration":12,
  "output":"preview.mp4", "target":{"width":1920,"height":1080,"fps":30,"frames":360,"audio":true},
  "shots":[{
    "claim":"提交后返回成功回执","action":"点击提交","result":"显示成功",
    "start":0,"end":12,"source":"recording.mp4","sourceSeconds":30,"sourceStart":5,"sourceEnd":17,
    "actionAt":4,"feedbackAt":8.2,"completedAt":8.2,
    "privacy":"masked","maskTracking":"账号区跟随滚动和浮层","presenter":"左上角，菜单展开时隐藏",
    "sound":"original","soundAt":4.01
  }]
}
```

每个实录镜头单独记录。start、end、actionAt、feedbackAt、completedAt 和 soundAt 使用成片时间，sourceStart 与 sourceEnd 使用原录屏时间。反馈前不能显示完成。未逐帧核对时，actionAt 和 feedbackAt 同时填 null，不写完成时点。privacy 填 none、masked 或 pending。sound 填 original、added 或 none，补声时必须确认 originalAudible 为 false。声画差值为声明的时点差，需结合真机播放和波形复核。无声点时用 none。

sourceSha256 可与已记录的片源哈希比对，每条实录用 sha256。没有预期哈希时只登记本次哈希，身份校验保持未测。提供 FFmpeg 时核对实录时长、完整解码成片、检查尺寸、帧率、时长和有无音轨。指定 frames 时另核对帧数。变帧率材料先确认目标导出规格。

## 操作稿、返修和导出

沿用上例的 source、duration、output 和 target，去掉 shots，按任务修改以下字段。

| kind | 另填字段和交付判断 |
|---|---|
| demo | source 指向场景文件，synthetic 为 true，narrationBound 标明是否绑定原声，stop 写目标结果，sourceCut 写从零开始的截停点。若结尾定格，duration 包括读数时间。[安装示例](ui_operation_animation.md#安装完成即停) |
| audio-only | source 指向已核对底版，range 如 [2.5,4.1]。比较画面与内嵌字幕数据包和时点、区间外首音轨，并检查区间内确有变化。另听接缝、核替换文字以及其他音轨、外置字幕。 |
| export | source 指向实际母版。报告原分辨率和输出规格。任一维度放大时提示 upscaled，仍需核对裁切、旋转、重渲来源和时序。 |

任意计划可加 `"templateGuards":true`，运行双画幅的模板输入反例，覆盖人物窗、真实对比、数据来源和三步录屏。该项只验证绘制调用，像素和实际素材匹配另查。
