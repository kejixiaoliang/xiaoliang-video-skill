# 素材放在哪里

日常只看工作台的「正式素材」和「试样区」。想看某个文件的实际位置，打开卡片，展开「素材来源」里的路径。分享包只有正式区。项目中有源码可用，不代表该样片已获确认。

## 三个常用位置

| 你要做什么 | 项目内的路径 | 用途 |
|---|---|---|
| 看已入库内容 | skills/xiaoliang-video/modules/ | 正式索引、模块指南与可复用素材 |
| 试做和审片 | workspace/motion-lab/ | 新动效放在 版本号/镜头ID/，index.json 登记当前版本，archive 保存历史 |
| 做一期视频 | workspace/projects/ | 每期一个项目，generated 存制作过程，exports 存交付版本 |

软件操作项目在 modules/software/ui-operation-animations/projects/，每个项目自带源码、检查帧和 exports。音效在 modules/effects/，音乐在 modules/music/。今后确认入库的动效放在 modules/对应模块/assets/镜头ID/版本号/。文件名统一为 16x9.mp4、9x16.mp4 和 poster.jpg。模块有指南但素材数为零时，表示尚无正式样片。

## 试做到入库

1. **试做**　在本地工作区按新版本制作。只有草稿时不填正式索引。已可播放的草稿可用 draft 标记，仅在试样区展示。
2. **待审**　检查横竖版、人物遮挡、指针与音效、来源、使用许可和隐私。记录对应版本及文件哈希，将状态设为 review。改内容就另存版本，不覆盖旧导出。
3. **正式**　创作者明确指定镜头和版本可以入库后，保存确认记录和哈希，复制这一版至对应模块，更新模块索引。只确认一条就只入这一条。表扬某一处效果、生成成功、收藏或通过技术检查均不等于入库。
4. **归档**　被替换的版本保留供回看，不参与默认选材。修改正式素材也从新试样开始，审阅期间继续使用原先的正式版。

项目维护者可运行 `node tools/motion-review.mjs check` 核验试样。获得明确确认后，用 `node tools/motion-review.mjs publish 镜头ID 版本号 "确认日期及原话"` 登记该版本。重建离线页面并同步发现副本，分享前重新打包验证。独立 Skill 使用者可按相同约定手动登记。

## 哪些目录不用管

skill-workbench/ 是查看入口，只生成索引，不存视频。skills/xiaoliang-video/ 是规则与正式素材维护源。.agents/skills/ 为自动发现副本，避免两头修改。项目根下 ui-operation-animations/ 存早期原工程。library/ 是独立的本机素材管理库，含数据库和项目引用，不能整库分享。reports/ 只存验收、合辑和版本快照。原片保留在指定输入位置，不随 Skill 分享。
