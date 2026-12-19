/**
 * 复刻提示词模板库
 * ----------------
 * 内容来自实测拆解口径，直接对应推文里的两个档位与翻译对照表。
 * 这里只做参数填空，不替用户编造画面内容。
 */

                                      

/** 抽象夸奖词 → 可执行指令。Muse 读不懂「高级感」，只认这些。 */
export const translationTable                                        = [
    {
        vague: "高级感 / 电影级画质",
        concrete: "35mm 景深衰减、单侧柔窗光、中性略冷白平衡、暗部保留细节与轻微高感颗粒",
    },
    {
        vague: "氛围感十足 / 唯美动人",
        concrete: "黄昏蓝灰窗光叠加 3200K 暖黄床头灯、晚风带起颊边两缕碎发、背景散景光斑",
    },
    {
        vague: "绝美 / 精致五官 / 网红脸",
        concrete: "柔和鹅蛋脸、横向舒展杏眼配自然卧蚕、浅窄双眼皮、直窄鼻梁与浅珊瑚粉薄唇",
    },
    {
        vague: "动作流畅 / 张力很强",
        concrete: "实时 1 倍速无慢放、跨步重心落地、干脆顿点接 180 度转身甩发、快动作带轻微动态拖影",
    },
    {
        vague: "超写实 8K / 真实感强",
        concrete: "手机前置直出质感、720p 轻微压缩感、鼻翼可见微毛孔、轻微手持呼吸漂移，禁 HDR 锐化",
    },
];

                            
                
                  
                 
                     
  

/** 微生理档：近景特写、自拍、情绪微表情。目标 1200–3500 字。 */
export const microSlots                 = [
    { key: "seconds", label: "精确秒数", hint: "原片实测时长，目标 4–30 秒", fallback: "9.5" },
    { key: "ratio", label: "画面比例", hint: "竖屏填 9:16，横屏填 16:9", fallback: "9:16" },
    { key: "device", label: "设备定位", hint: "手机前置固定支架 / 手持轻呼吸漂移", fallback: "手机前置固定支架" },
    { key: "headTop", label: "头顶位于画高", hint: "0 秒帧用 10% 网格读出的百分比", fallback: "2%" },
    { key: "eyeLine", label: "双眼连线画高区间", hint: "如 26%–31%", fallback: "26%–31%" },
    { key: "anchor", label: "恒定锚点", hint: "始终不变的视觉参照，如左肩细黑肩带", fallback: "左肩细黑肩带" },
    { key: "subject", label: "主体描述", hint: "脸型、眼型、唇色、发型、服装", fallback: "柔和鹅蛋脸、横向舒展杏眼配自然卧蚕、浅珊瑚粉薄唇，长发披肩，米白针织毛衣" },
    { key: "light", label: "光线", hint: "光源位置与色温", fallback: "单侧柔窗光，中性略冷白平衡，暗部保留细节" },
    { key: "motion", label: "微表情与动作", hint: "眼球先动、眼皮慢半拍、头部随后", fallback: "眼球先动，眼皮慢半拍跟上，头部轻转，肩颈微带，发丝最后滞后滑落" },
    { key: "sound", label: "声音层", hint: "安静片也要写明底噪与呼吸", fallback: "仅环境底噪与轻浅呼吸声，无配乐、无对白" },
];

/** 强动词档：全身舞、多镜硬切、变装、分段长片。每段 500–1200 字。 */
export const motionSlots                 = [
    { key: "seconds", label: "本段秒数", hint: "目标 4–30 秒", fallback: "6.0" },
    { key: "ratio", label: "画面比例", hint: "竖屏填 9:16", fallback: "9:16" },
    { key: "segment", label: "第几段", hint: "首段填 1", fallback: "1" },
    { key: "total", label: "共几段", hint: "单段填 1", fallback: "1" },
    { key: "shotType", label: "机位类型", hint: "固定机位全身实拍 / 多镜头卡点短片", fallback: "固定机位全身实拍" },
    { key: "subject", label: "主体与穿搭", hint: "写死同色安全裤，避免旋转裙走光", fallback: "黑色短外套配高腰短裙，同色安全裤，长发高马尾" },
    { key: "bpm", label: "节拍", hint: "实测 BPM 与每拍秒数", fallback: "120 BPM，每 0.50 秒一拍" },
    { key: "beats", label: "强拍时间点", hint: "实测强拍秒数，动作对齐这些点", fallback: "2.00、4.00" },
    { key: "action", label: "动作时间轴", hint: "按秒写清每个动作", fallback: "0.00 秒起立定，2.00 秒强拍跨步重心落地，4.00 秒强拍接 180 度转身甩发" },
    { key: "sound", label: "声音层", hint: "版权歌先写同 BPM 纯节拍", fallback: "同 BPM 纯节拍鼓点，无旋律、无人声" },
];
