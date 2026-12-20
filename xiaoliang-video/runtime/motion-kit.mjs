export const ENGINE = 'xlvs-canvas-v1';
export const ASPECTS = { '9:16': [540, 960], '16:9': [960, 540] };
export const FAMILIES = {
  portrait: '人物蒙版', layout: '人物与内容', transition: '蒙版转场',
  screen: '录屏标注', comparison: '前后对比', flow: '图标流程', opener: '开场动效',
  step: '操作步骤', evidence: '证据与数据', argument: '观点结构',
};
export const MEDIA = {
  subject: '人物图片或视频', main: '内容图片或视频', second: '第二份图片或视频', third: '第三份图片或视频', matte: '黑白蒙版图片或视频',
};
export const CONTROLS = {
  anchor: { label:'人物位置', values:{ 'bottom-right':'右下', 'bottom-left':'左下', 'top-right':'右上', 'top-left':'左上', 'center-right':'右侧居中', 'center-left':'左侧居中' }, default:'bottom-right' },
  shape: { label:'蒙版形状', values:{ circle:'圆形', rounded:'圆角窗', arch:'拱形' }, default:'rounded' },
  direction: { label:'切换方向', values:{ 'to-window':'全屏收为人物窗', 'from-window':'人物窗展开全屏' }, default:'to-window' },
  layout: { label:'分屏顺序', values:{ lead:'人物在左／上', follow:'人物在右／下' }, default:'lead' },
  size: { label:'人物窗口大小', min:.24, max:.62, step:.01, default:.37 },
  subjectX: { label:'人物横向取景', min:0, max:1, step:.01, default:.5 },
  subjectY: { label:'人物纵向取景', min:0, max:1, step:.01, default:.34 },
  transition: { label:'变化时长（秒）', min:.2, max:2, step:.05, default:.85 },
  zoom: { label:'聚焦倍率', min:1, max:2.5, step:.05, default:1.52 },
  focusX: { label:'录屏横向焦点', min:.08, max:.92, step:.01, default:.69 },
  focusY: { label:'录屏纵向焦点', min:.08, max:.92, step:.01, default:.42 },
  axis: { label:'擦拭方向', values:{ auto:'随画幅', horizontal:'横向', vertical:'纵向' }, default:'auto' },
  title: { label:'开场标题（可选）', maxLength:24, default:'' },
  valueA: { label:'左／第一项数值', min:0, max:10000, step:1, default:42 },
  valueB: { label:'右／第二项数值', min:0, max:10000, step:1, default:68 },
  duration: { label:'片段时长（秒）', min:2.4, max:10, step:.05, default:4.5 },
};
const avatarControls = ['anchor','shape','size','subjectX','subjectY','transition'];

export const KIT = [
  { id:'portrait-pip', title:'人物蒙版 · 画中画', family:'portrait', inputs:['subject','main'],
    controls:avatarControls, description:'录屏保留主面积，人物窗随动作入场，支持六个落位和三种几何蒙版。', tags:['人物','圆形','画中画'] },
  { id:'portrait-cutout', title:'人物前景 · 透明叠放', family:'portrait', inputs:['subject','main','matte'],
    controls:['anchor','size','subjectX','subjectY','transition'], defaults:{ size:.49 },
    description:'透明前景直接叠放，也可用黑白蒙版提取同一镜头的人物；落位与大小可调。', tags:['人物','Alpha','黑白蒙版'] },
  { id:'portrait-split', title:'人物与内容 · 自适应分屏', family:'layout', inputs:['subject','main'],
    controls:['layout','subjectX','subjectY','transition'],
    description:'竖版上下分屏，横版左右分屏。人物直接带入内容，交换前后顺序。', tags:['人物','录屏','分屏'] },
  { id:'mask-switch', title:'蒙版切换 · 全屏收窗', family:'transition', inputs:['subject','main'],
    controls:[...avatarControls,'direction'],
    description:'人物全屏平滑归位为小窗，露出底层内容；支持正向收窗和反向展开。', tags:['人物','蒙版','转场','归位'] },
  { id:'screen-focus', title:'录屏聚焦 · 推近回落', family:'screen', inputs:['main'],
    controls:['focusX','focusY','zoom','transition'],
    description:'选中录屏中的一个坐标，沿同一焦点推近，停留后回到全局。', tags:['录屏','缩放','批注'] },
  { id:'comparison-wipe', title:'前后对比 · 擦拭', family:'comparison', inputs:['main','second'],
    controls:['axis','transition'],
    description:'沿画幅自适应轴做单次擦拭，可换入两套真实画面。', tags:['对比','擦拭','产品测评'] },
  { id:'paper-flow', title:'图标动效 · 双路归档', family:'flow', inputs:[],
    controls:['transition'],
    description:'两个材料图标沿路径汇入素材盒，状态随归档发生变化。', tags:['图标','流程','原理解释'] },
  { id:'memphis-opener', title:'开场 · 几何拼合', family:'opener', inputs:['main'],
    controls:['title','transition'], defaults:{ treatment:'memphis' },
    description:'孟菲斯几何围绕一块主画面拼合，可选填一个标题。', tags:['孟菲斯','开场','剪纸'] },
  { id:'click-loupe', title:'操作细看 · 局部放大镜', family:'screen', inputs:['main'],
    controls:['focusX','focusY','zoom','transition'], defaults:{ zoom:1.9 },
    description:'保留整张录屏，用蓝色放大镜看清一处菜单、按钮或读数。', tags:['实操','录屏','局部放大'] },
  { id:'guided-steps', title:'实操步骤 · 三步换片', family:'step', inputs:['main','second','third'],
    controls:['transition'],
    description:'三段实录顺序接替，观看位置保持一致，下方只提示步骤进度。', tags:['教程','录屏','步骤'] },
  { id:'evidence-card', title:'证据入画 · 截图展开', family:'evidence', inputs:['main'],
    controls:['transition'],
    description:'用大画面展开真实截图、输出或文档局部，动作结束后留出阅读时间。', tags:['证据','截图','停留'] },
  { id:'dual-proof', title:'产品验证 · 同屏对照', family:'comparison', inputs:['main','second'],
    controls:['transition'],
    description:'同时保留两份实际结果。竖屏上下摆放，横屏左右对齐。', tags:['产品测评','截图','并排对照'] },
  { id:'opinion-fork', title:'观点转折 · 双路径', family:'argument', inputs:[],
    controls:['transition'],
    description:'共用起点后分成两条路径，分别展示两种方法的结果。', tags:['观点','分支','示意'] },
  { id:'data-bars', title:'数据证据 · 双柱比较', family:'evidence', inputs:[],
    controls:['valueA','valueB','transition'],
    description:'两柱按相同标尺展开，数字可换成经核实的两项实际值。', tags:['数据','图表','比较'] },
  { id:'chapter-divider', title:'话题切换 · 分片', family:'transition', inputs:['main'],
    controls:['title','transition'], defaults:{ treatment:'memphis' },
    description:'同一画面沿三段遮罩错时展开，用于章节转折。标题按需填写。', tags:['章节','孟菲斯','分片'] },
  { id:'result-to-host', title:'讲解收束 · 成果带回真人', family:'layout', inputs:['subject','main'],
    controls:['anchor','shape','size','subjectX','subjectY','transition'],
    description:'先留住真实成果，再将人物扩大到主画面，成果收进角落。', tags:['真人','成果','交接'] },
];

export const SCENES = {
  tutorial:'教程实操', walkthrough:'录屏讲解', review:'产品测评', opinion:'观点口播', explainer:'原理科普',
};
export const SCENE_MEMBERS = {
  tutorial:['portrait-pip','portrait-split','mask-switch','screen-focus','click-loupe','guided-steps','evidence-card','result-to-host'],
  walkthrough:['portrait-pip','portrait-cutout','portrait-split','mask-switch','screen-focus','click-loupe','evidence-card','result-to-host'],
  review:['portrait-cutout','comparison-wipe','evidence-card','dual-proof','data-bars','chapter-divider','result-to-host'],
  opinion:['mask-switch','opinion-fork','evidence-card','dual-proof','chapter-divider','memphis-opener','result-to-host'],
  explainer:['paper-flow','opinion-fork','data-bars','guided-steps','evidence-card','chapter-divider','memphis-opener'],
};
export const FOUNDATION = KIT.slice(8).map(item=>item.id);
export const scenesFor = id => Object.keys(SCENE_MEMBERS).filter(scene=>SCENE_MEMBERS[scene].includes(id));

export function templateById(id) {
  return KIT.find(template => template.id === id) ?? KIT[0];
}
export function controlsFor(template) {
  return ['duration', ...template.controls];
}
export function preset(template, values = {}) {
  const options = {};
  for (const key of controlsFor(template)) {
    const control = CONTROLS[key];
    const fallback = template.defaults?.[key] ?? control.default;
    const value = values[key];
    if (control.values) options[key] = Object.hasOwn(control.values, value ?? '') ? value : fallback;
    else if (control.maxLength) options[key] = typeof value === 'string' ? value.slice(0, control.maxLength) : fallback;
    else options[key] = typeof value === 'number' && Number.isFinite(value) ? Math.max(control.min, Math.min(control.max, value)) : fallback;
  }
  return options;
}
export function parameterSchema(template) {
  return Object.fromEntries(controlsFor(template).map(key => {
    const { label, values, min, max, maxLength } = CONTROLS[key];
    const initial = template.defaults?.[key] ?? CONTROLS[key].default;
    const constraints = values ? { enum:Object.keys(values) } : maxLength ? { maxLength } : { min, max };
    return [key, { label, type:typeof initial, ...constraints, default:initial }];
  }));
}
