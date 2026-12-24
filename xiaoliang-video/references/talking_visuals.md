# 纯口播的画面编排

先确认剪定口播、SRT 和目标画幅。用一段同时包含观点、动作与结论的原声试剪。把听众需要看懂的关系写下来。用小亮风格做图解，讲到功能时不能把原创示意冒充实际运行结果。

## 三种剪法

- A 以真人为主。标出额头、眼镜、下巴和手势整个轨迹覆盖的区域。留出字幕、贴纸描边和阴影空间。优先选少量关键词，贴纸冲入后小幅回弹，重复出现的词组可在同一位置替换内容。
- B 以图解为主。先画动作前的状态，再让它发生改变。数字保留单位、范围和限定语。拆装、搜索和判断可以连续展示，最后留下可读结果。
- C 交替使用。表达判断时用真人，讲清复杂关系时用图解。人物用同一时钟连续收进保留背景的圆角窗。交接中等主区域让出再显示图解，返回时先淡出下层。短句连接同一组动作时可沿用上一镜构图。

## 先用字幕排第一遍

竖屏分镜检查 portraitCheck，绘制再查每帧的 portrait 与 flags。人脸保护区按实际轨迹填写，宽字幕重断句，人物窗保留描边与阴影。最后按[长屏检查](portrait_safety.md)核对成片。

在 Skill 根目录执行 `node scripts/plan-talk.mjs input.json shots.json`。需要 Node 22。输入文件里的 srt 相对计划文件，时长和关键词时点用秒，序号从 1 开始。新分镜包含原文和时间，留在本期工程。

```json
{
  "srt":"speech.srt", "duration":8, "mode":"C",
  "face":[[340,460,500,650]], "avoid":[], "size":1,
  "overrides":{
    "1":{"role":"host","label":"先查找","icon":"search","at":0.32},
    "2":{"role":"inset","title":"筛选","scene":{"kind":"search","choose":1.1}},
    "3":{"role":"host","sticker":false}
  }
}
```

先校对 review 列表。关键词规则识别百分比、删除、添加、读取、搜索、判断、对比、流程和结果，默认以句首为提示时刻。按原声更新 at，按口播决定起止状态。未提供复杂关系的输入时补上 scene 或自绘函数。否定、假设、超过 100% 的增幅和相邻多意图要回听，禁止捏造比例。示例序号和秒点须换成本期实际数据。

## 绑定实际画面

[绘制入口](../runtime/talk-frame.mjs) 接收一帧和同一时钟的分镜。在本地 Canvas 2D 环境调用。画布与传入的真人帧均为 1080 × 1920，或设 landscape 为 true 并用 1920 × 1080。先按最终画幅准备图像。用当前真实画面测量 focus 的头肩框，包含头顶、下巴和肩线余量，圆角窗建议传方形裁切。切勿使用固定示例坐标套用其他人物。

```js
import {talkFrame} from './runtime/talk-frame.mjs'
const check = talkFrame(canvas, shots, frameIndex / fps, {
  image: decodedFrame, focus: headAndShoulders,
  face: input.face, avoid: input.avoid, size: input.size
})
```

- [布局](../runtime/visual-plan.mjs)用 [左,上,宽,高]。face 为全屏时的人脸和手势保护区数组，avoid 为各状态都不能遮挡的区域。先放图解与单行字幕，再试人物窗大小和位置。没有安全位置时隐藏人物窗，缺少全屏人脸保护区时不画贴纸。用同一镜全部时点的占区固定窗位。size 从 0.65 到 1.25。稳定帧检查区域边界和间隔，交接帧需逐帧看真实主体与字幕。
- [图解](../runtime/diagram-scenes.mjs)可传 ratio 的 value、read、search 的 choose、modules 的 remove/add/finish、attach 的 lock、wheel 的 finish。时间都相对于本镜关键词。flow 和 compare 传 2–3 个带 at 与 label 的 items。自绘传 paint(ctx, beat, age)，中心为原点，在 860 × 640 范围内绘制。不同语句共用图解时以第一句时刻维持动画进度。
- [贴纸](../runtime/visual-art.mjs)的 icon 可选 folder、read、wheel、search、check、code、add、remove 等。标题保持简短。字幕用同一字号，超宽先断句。留意粗体的实际字宽，渲染环境需有中文字体。
- 输出记录 flags、boxes 与 transition。冲突时先换位置、减少对象或换构图。角标、安全区、明暗反差、运动中间帧、发丝和手势要通过真实画面复查，几何检查不代表审美通过。

## 声音与复核

使用分镜的 sound 作为候选，补上 kind 为 sound 和 voice 的剪定干声路径，按[本地配声](audio_edit.md)输出试听。对准实际落位修订 at。普通切换保持无声，关键落位、卡合和确认优先。纯口播分镜默认 sweeps 为 false，保留接触音和尾韵。多版比较时保持人声电平、片段和字幕一致，分别检查静音可理解性、完整口播的节奏及手机外放。确认过的版本才可作为下期依据。
