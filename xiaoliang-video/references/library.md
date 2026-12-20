# 素材放在哪里

动效入库前核对待审版本、三件预览文件的哈希和创作者原话。执行包在本地暂存，验证后才更新模块和待审索引。新版本把绘制源码、对应参数和风格配置固定在版本目录，确认指纹同时覆盖示例输入。每个版本的完整快照在本地 `workspace/motion-lab/archive/published/<id>/<version>/`。按 entry.json 中的路径读取，保留历史文件，公开包只允许当前版本。入库后仍需分别核对复用和公开权限。

工作台的「素材目录」包含已确认条目和历史参考，「试样区」只在本机展示。查看卡片状态和「素材来源」。公开分享仅表示该版本获准分发。历史待核实条目保留参考用途，不能自动剪入成片。

## 三个常用位置

| 你要做什么 | 项目内的路径 | 用途 |
|---|---|---|
| 查看素材目录 | skills/xiaoliang-video/modules/ | 模块指南与按权限区分的素材索引 |
| 试做和审片 | workspace/motion-lab/ | 新动效放在 版本号/镜头ID/，index.json 登记当前版本，archive 保存历史 |
| 做一期视频 | workspace/projects/ | 每期一个项目，generated 存制作过程，exports 存交付版本 |

软件操作项目在 modules/software/ui-operation-animations/projects/，每个项目自带源码、检查帧和 exports。音效在 modules/effects/，音乐在 modules/music/。今后确认入库的动效放在 modules/对应模块/assets/镜头ID/版本号/。文件名统一为 16x9.mp4、9x16.mp4 和 poster.jpg。模块有指南但素材数为零时，表示尚无正式样片。

## 试做到入库

1. **试做**　在本地工作区按新版本制作。只有草稿时不填正式索引。已可播放的草稿可用 draft 标记，仅在试样区展示。
2. **待审**　检查横竖版、人物遮挡、指针与音效、来源、使用许可和隐私。记录对应版本及文件哈希，将状态设为 review。改内容就另存版本，不覆盖旧导出。
3. **正式**　创作者明确指定镜头和版本可以入库后，保存确认记录和哈希，复制这一版至对应模块，更新模块索引。只确认一条就只入这一条。表扬某一处效果、生成成功、收藏或通过技术检查均不等于入库。
4. **归档**　被替换的版本保留供回看，不参与默认选材。修改正式素材也从新试样开始，审阅期间继续使用原先的正式版。

项目维护者可运行 `node tools/motion-review.mjs check` 核验试样。获得明确确认后，用 `node tools/motion-review.mjs publish 镜头ID 版本号 "确认日期及原话"` 登记该版本。重建离线页面并同步发现副本，分享前重新打包验证。独立 Skill 使用者可按相同约定手动登记。

## 状态、复用和公开

软件与声音试样在工作区独立目录中准备 trial.json，字段参考对应模块条目，路径相对试样根。status 为 draft，reuse 为 reference_only，不写 approval、share 或旧 contentSha256。用 `node scripts/check-trial.mjs "<试样目录>"` 检查文件，记录返回的 contentSha256 后改为 review 再验。软件示例保留 source、review 目录、检查帧和音轨，额外依赖列入 dependencies。声音预览使用 48 kHz 单声道 16 位 PCM WAV。技术通过后仍需人工审核。已有动效试样继续用执行包的 motion-review。

- 入库后 status 为 approved，approval 记录 id、version、sha256 和 evidence（日期及确认依据）。sha256 使用 [fingerprint](../scripts/asset-policy.mjs) 在目标路径重新计算的 contentSha256。版本、内容或用途变动后重新核对。历史未核实条目为 unverified，不补签。
- reuse 取 reference_only、project_only 或 reusable。只有明确允许自动复用，且 approval.reuse 也为 reusable 时才可作为候选。查操作示意可用普通检索，自动选材用 `node scripts/find-ui-shot.mjs --reusable "动作"`。所有模块以 [catalog()](../scripts/check-catalog.mjs) 核验后的 canReuse 为准。
- share 单独记录 id、version、sha256、evidence。只有明确获准公开的原版本才可随包分享，历史公开样例仍按原范围作参考。个人确认原话留在本地，公开的 evidence 仅用适合公开的摘要。分享前运行 `node scripts/check-catalog.mjs --public`。入库或收藏不会自动授予分享权限。

## 哪些目录不用管

skill-workbench/ 是查看入口，只生成索引，不存视频。skills/xiaoliang-video/ 是规则与正式素材维护源。.agents/skills/ 为自动发现副本，避免两头修改。项目根下 ui-operation-animations/ 存早期原工程。library/ 是独立的本机素材管理库，含数据库和项目引用，不能整库分享。reports/ 只存验收、合辑和版本快照。原片保留在指定输入位置，不随 Skill 分享。
