/* VOID.RNG — 角色混搭資料表（調性、服裝、姿勢、表情動作、身材、JOB、氛圍的選項、分組與關鍵字）。
   VOID Full（rng-engine.js 之前載入）與 Pocket 共用這一份；改選項或關鍵字只改這裡。 */

const TONE_MARKERS = {
  cute: ['cute','kawaii','playful','blush','heart','cheerful','adorable','innocent','ribbon','smile','soft','pastel','peace','idol','bunny','petite','fluffy','cozy','moe','chibi','sparkl','shy','pout','wink','twin','magical','sakura','fairy','plush','gentle','sweet','peace sign','head tilt','school uniform','pleated skirt','modest','innocent outfit','pastel dress','daily wear','casual dress','pure'],
  spicy: ['seductive','revealing','sheer','bikini','panties','no bra','see-through','sensual','sexy','micro','lace','thigh','cleavage','wet','sultry','allur','sideboob','suggestive','bare shoulder','midriff','crop top','fan-service','eroge','bedroom eyes','form-fitting','bodycon','latex','fishnet','garter','stockings','keyhole','wet shirt','halter','backless','tube top','hot pants','bodystocking','side slit','qipao','cheongsam'],
  tempt: ['tempting','provocative','teasing','inviting','alluring','bedroom','lingerie','garter','leotard','lift','pulling','straddl','arched','looking back','virgin killer','love hotel','intimate','steamy','glossy lips','parted lips','embarrassed','undressing','unbuttoned','pulled down','skirt lift','lifting skirt','pulling skirt','pantyshot','upskirt','panty peek','between legs','on bed','selfie','high angle','low angle','covering breasts','thigh gap','cameltoe','crotch seam','full body','biting lip','wall lean','kneeling','towel','wet hair','shirt lift','hip cocked','silhouette','boudoir','collar tug','adjusting stocking'],
  sex: ['lewd','erotic','explicit','nsfw','nude','naked','topless','bottomless','exposed','spread legs','all fours','cowgirl','missionary','intercourse','orgasm','heavy breathing','sweat','wet skin','nipple','areola','pussy','penetration','vaginal','insertion','spooning','prone bone','standing sex','wall sex','bondage','bdsm','groping','grabbing breasts','fingering','oral','fellatio','paizuri','mating press','riding'],
};

const JOB_TYPES = [
  { id:'none', label:'無' },
  { id:'all', label:'全部' },
  { id:'oral', label:'口交' },
  { id:'hand', label:'手交' },
  { id:'panty', label:'內褲夾' },
  { id:'cameltoe', label:'外陰夾' },
  { id:'breasts', label:'乳交' },
  { id:'feet', label:'足交' },
  { id:'cowgirl', label:'騎乘' },
  { id:'doggy', label:'後入' },
  { id:'missionary', label:'傳教式' },
];

const JOB_PRESET_GROUPS = [
  { label:'服務', ids:['none','all','oral','hand','panty','cameltoe'] },
  { label:'胸部・足', ids:['breasts','feet'] },
  { label:'體位', ids:['cowgirl','doggy','missionary'] },
];

/** JOB 可多選；僅「無」與其他類型在切換時互斥（見 toggleCharJobType） */
const JOB_TYPE_CONFLICTS = {};

const POSE_PRESET_GROUPS = [
  { label:'自拍', ids:['all','cute_outfit_normal','cute_outfit_underwear','cute_outfit_sleepwear','mirror_selfie','overhead_selfie','wall_lean_selfie'] },
  { label:'角度', ids:['tempt_high_collar','tempt_low_upskirt','tempt_sit_legs','tempt_jump_skirt'] },
  { label:'姿態', ids:['portrait_clean','full_body_stand','dutch_angle','dynamic_motion','lying_relaxed','from_behind','sitting_casual','kneeling_pose','squat_cute','back_arch','cosplay_stage'] },
];

const POSE_PRESETS = [
  { id:'all', label:'全部' },
  { id:'cute_outfit_normal', label:'清純日常' },
  { id:'cute_outfit_underwear', label:'內衣自拍' },
  { id:'cute_outfit_sleepwear', label:'睡衣慵懶' },
  { id:'mirror_selfie', label:'鏡子自拍' },
  { id:'overhead_selfie', label:'高角度俯拍' },
  { id:'tempt_high_collar', label:'俯拍·開領' },
  { id:'tempt_low_upskirt', label:'仰拍·裙底' },
  { id:'tempt_sit_legs', label:'坐姿露腿' },
  { id:'tempt_jump_skirt', label:'跳躍裙飛' },
  { id:'wall_lean_selfie', label:'靠牆自拍' },
  { id:'portrait_clean', label:'肖像特寫' },
  { id:'full_body_stand', label:'全身站立' },
  { id:'dutch_angle', label:'荷蘭角' },
  { id:'dynamic_motion', label:'動態抓拍' },
  { id:'lying_relaxed', label:'躺姿放鬆' },
  { id:'from_behind', label:'回眸背影' },
  { id:'sitting_casual', label:'坐姿生活' },
  { id:'kneeling_pose', label:'跪姿' },
  { id:'squat_cute', label:'深蹲可愛' },
  { id:'back_arch', label:'拱背曲線' },
  { id:'cosplay_stage', label:'cos舞台' },
];

const CUTE_SELFIE_OUTFIT_IDS = ['cute_outfit_normal','cute_outfit_underwear','cute_outfit_sleepwear','mirror_selfie','overhead_selfie'];
const TEMPT_SELFIE_IDS = ['tempt_high_collar','tempt_low_upskirt','tempt_sit_legs','tempt_jump_skirt','wall_lean_selfie'];
const SAFE_SELFIE_IDS = [...CUTE_SELFIE_OUTFIT_IDS, ...TEMPT_SELFIE_IDS];

const SPICY_OUTFIT_TYPES = [
  { id:'all', label:'全部' },
  { id:'none', label:'不篩選' },
  { id:'wet', label:'濕身' },
  { id:'sheer', label:'透明' },
  { id:'lingerie', label:'內衣' },
  { id:'garter', label:'吊帶襪' },
  { id:'stockings', label:'絲襪' },
  { id:'miniskirt', label:'迷你裙' },
  { id:'dress', label:'連身裙' },
  { id:'bodycon', label:'包臀' },
  { id:'keyhole', label:'開胸' },
  { id:'crop_top', label:'短上衣' },
  { id:'off_shoulder', label:'露肩' },
  { id:'fishnet', label:'網襪' },
  { id:'latex', label:'膠衣' },
  { id:'leather', label:'皮革' },
  { id:'school', label:'校服' },
  { id:'maid', label:'女僕' },
  { id:'nurse', label:'護士' },
  { id:'bunny', label:'兔女郎' },
  { id:'bikini', label:'比基尼' },
  { id:'one_piece_swim', label:'連身泳裝' },
  { id:'qipao', label:'旗袍' },
  { id:'ol', label:'OL' },
  { id:'gothic', label:'哥德' },
  { id:'idol', label:'偶像' },
  { id:'yukata', label:'浴衣' },
  { id:'kimono', label:'和服' },
  { id:'witch', label:'魔女' },
  { id:'gym', label:'運動' },
  { id:'sweater', label:'毛衣' },
  { id:'hoodie', label:'帽T' },
  { id:'pajama', label:'睡衣' },
  { id:'apron', label:'圍裙' },
  { id:'nun', label:'修女' },
  { id:'police', label:'警察' },
  { id:'teacher', label:'教師' },
  { id:'cosplay', label:'cos' },
];

const SPICY_OUTFIT_GROUPS = [
  { label:'', ids:['all','none'] },
  { label:'剪裁', ids:['wet','sheer','lingerie','garter','stockings','miniskirt','dress','bodycon','keyhole','crop_top','off_shoulder','fishnet','latex','leather'] },
  { label:'造型', ids:['school','maid','nurse','bunny','nun','police','teacher','ol','idol','witch','cosplay','sweater','hoodie','pajama','gym','apron','gothic','yukata','kimono','bikini','one_piece_swim','qipao'] },
];

const SPICY_OUTFIT_MARKERS = {
  wet:      ['wet white shirt','wet clothes','wet shirt','wet fabric','clinging to skin','soaked','transparent when wet','濕身','濕透','濕衫'],
  sheer:    ['semi-transparent','see-through','sheer fabric','sheer dress','sheer negligee','transparent fabric','透視','透明'],
  lingerie: ['lace lingerie','lingerie set','lace bra','bra and panties','underwear set','negligee','bralette','underwear selfie','蕾絲內衣','內衣套裝','lingerie'],
  garter:   ['garter belt','garter straps','garter peek','吊帶襪','吊帶'],
  stockings:['thigh-high stockings','sheer stockings','black stockings','fishnet pantyhose','pantyhose','knee socks','絲襪','過膝襪','thigh-highs'],
  miniskirt:['micro skirt','miniskirt','mini skirt','short hemline','pleated mini','tennis skirt','迷你裙','超短裙'],
  dress:    ['maxi dress','evening dress','sundress','cocktail dress','one-piece dress','flared dress','gown','連身裙','洋裝'],
  bodycon:  ['bodycon mini','bodycon dress','bodycon','hip-hugging fabric','race queen suit','包臀'],
  keyhole:  ['keyhole sweater','virgin killer','open chest cutout','open chest','sideboob','deep v','deep V','開胸'],
  crop_top: ['crop top','cropped','bare midriff','midriff','navel exposed','short top','tube top','短上衣','露臍'],
  off_shoulder:['off-shoulder','off shoulder','bare shoulders','one shoulder','slipping neckline','露肩'],
  fishnet:  ['fishnet bodystocking','fishnet pantyhose','fishnets','fishnet','mesh legwear','網襪'],
  latex:    ['latex tight','latex suit','shiny latex','latex dress','rubber suit','膠衣','乳膠'],
  leather:  ['leather micro','leather skirt','leather jacket','leather bikini','biker','皮革'],
  school:   ['school uniform','serafuku','sailor collar','sailor uniform','student look','校服','水手服','制服裙'],
  maid:     ['maid outfit','maid dress','frilled apron','女僕'],
  nurse:    ['nurse dress','nurse uniform','nurse cap','護士'],
  bunny:    ['bunny leotard','playboy bunny','bunny girl','兔女郎'],
  bikini:   ['micro bikini','string bikini','santa bikini','cow print bikini','bikini','比基尼'],
  one_piece_swim:['competitive swimsuit','competition swimsuit','one-piece swimsuit','school swimsuit','連身泳裝','競泳'],
  qipao:    ['cheongsam','qipao','mandarin collar','旗袍'],
  ol:       ['office blazer','pencil skirt','office lady','professional OL','OL seduction','ol look'],
  gothic:   ['gothic lolita','corset dress','victorian gothic','gothic','哥德'],
  idol:     ['idol stage outfit','cheerleader uniform','sparkly mini','performance wear','idol outfit','偶像'],
  yukata:   ['yukata','obi sash','summer festival wear','浴衣'],
  kimono:   ['furisode','kimono','traditional japanese kimono','和服'],
  witch:    ['witch hat','witch dress','魔女'],
  gym:      ['gym bloomers','buruma','yoga shorts','athletic crop','tennis skirt and polo','sporty fit physique','運動'],
  sweater:  ['knit sweater','oversized sweater','oversized knit','keyhole sweater','turtleneck','毛衣'],
  hoodie:   ['cropped hoodie','oversized pastel hoodie','hoodie','hooded sweatshirt','帽T','連帽'],
  pajama:   ['sleepwear','nightwear','pajama','pajamas','silky pajama','camisole sleep','睡衣','睡袍'],
  apron:    ['naked apron','frilled apron','apron only','圍裙'],
  nun:      ['nun habit','sister outfit','nun dress','修女'],
  police:   ['police uniform','officer uniform','police officer','警察'],
  teacher:  ['glasses teacher','blazer teacher','teacher outfit','教師'],
  cosplay:  ['devil costume','angel costume','Halloween cosplay','cosplay costume','角色扮演'],
};

/** 選定服裝類型時，若文案缺關鍵特徵就注入的短錨點（保證可見） */
const SPICY_OUTFIT_ANCHORS = {
  wet: 'wet fabric clinging to skin',
  sheer: 'sheer see-through fabric',
  lingerie: 'lace lingerie',
  garter: 'garter belt',
  stockings: 'thigh-high stockings',
  miniskirt: 'micro miniskirt',
  dress: 'dress',
  bodycon: 'bodycon mini dress',
  keyhole: 'keyhole open chest',
  crop_top: 'crop top, bare midriff',
  off_shoulder: 'off-shoulder neckline',
  fishnet: 'fishnet legwear',
  latex: 'shiny latex',
  leather: 'leather outfit',
  school: 'school uniform',
  maid: 'maid outfit, frilled apron',
  nurse: 'nurse uniform',
  bunny: 'bunny leotard',
  bikini: 'bikini',
  one_piece_swim: 'one-piece swimsuit',
  qipao: 'qipao, cheongsam',
  ol: 'office lady outfit, pencil skirt',
  gothic: 'gothic lolita dress',
  idol: 'idol stage outfit',
  yukata: 'yukata',
  kimono: 'kimono',
  witch: 'witch hat and dress',
  gym: 'athletic sportswear',
  sweater: 'knit sweater',
  hoodie: 'hoodie',
  pajama: 'sleepwear pajamas',
  apron: 'apron',
  nun: 'nun habit',
  police: 'police uniform',
  teacher: 'teacher outfit',
  cosplay: 'cosplay costume',
};

/** 辭庫完全無匹配時的完整 fallback 條目 */
const SPICY_OUTFIT_FALLBACKS = {
  wet: 'wet white shirt clinging to skin, soaked transparent fabric, no bra underneath, nipple outline hint',
  sheer: 'sheer semi-transparent dress, see-through fabric layers, delicate lace underlayer visible',
  lingerie: 'lace lingerie set, bra and matching panties, garter straps, delicate underwear styling',
  garter: 'garter belt, sheer black stockings, lace panties, boudoir styling',
  stockings: 'thigh-high stockings, sheer black hose, garter clips optional, leg emphasis',
  miniskirt: 'micro miniskirt, short hemline, pleated skirt, thigh emphasis',
  dress: 'fitted dress, elegant silhouette, flowing hem, feminine one-piece',
  bodycon: 'bodycon mini dress, hip-hugging fabric, deep neckline, curve-accent silhouette',
  keyhole: 'keyhole sweater, open chest cutout, sideboob peek, tight knit fabric',
  crop_top: 'crop top, bare midriff, navel exposed, short hem top',
  off_shoulder: 'off-shoulder top, bare shoulders, slipping neckline, collarbone emphasis',
  fishnet: 'fishnet bodystocking, mesh legwear, layered erotic street style',
  latex: 'latex tight dress, glossy black material, curve-hugging shiny silhouette',
  leather: 'leather micro skirt, cropped leather top, edgy nightlife outfit',
  school: 'school uniform, pleated skirt, blouse, sailor collar optional, student look',
  maid: 'maid outfit, short frilled apron, thigh-highs, classic maid dress',
  nurse: 'nurse dress uniform, white stockings, nurse cap, fitted clinical look',
  bunny: 'bunny leotard, fishnet pantyhose, bow tie collar, playboy bunny aesthetic',
  bikini: 'micro bikini, string top, side-tie bottom, minimal swimwear coverage',
  one_piece_swim: 'competitive one-piece swimsuit, high leg cut, wet shine, athletic swimwear',
  qipao: 'cheongsam qipao, high side slit, mandarin collar, silk fabric hugging hips',
  ol: 'office blazer and pencil skirt, unbuttoned blouse, professional OL look',
  gothic: 'gothic lolita dress, black lace trim, frilled petticoat, dark romantic fashion',
  idol: 'idol stage outfit, sparkly mini skirt, crop top, colorful performance wear',
  yukata: 'yukata, floral pattern, obi sash, summer festival wear',
  kimono: 'kimono, traditional japanese layers, elegant sash, formal japanese dress',
  witch: 'witch hat and dress, dark palette, striped thigh-highs, Halloween styling',
  gym: 'athletic crop top and sports shorts, toned midriff, sporty activewear',
  sweater: 'knit sweater, soft oversized knit, cozy silhouette',
  hoodie: 'oversized hoodie, casual hooded top, loungewear styling',
  pajama: 'cute sleepwear pajamas, soft nightwear, relaxed bedroom outfit',
  apron: 'frilled apron over outfit, domestic apron styling',
  nun: 'nun habit, modest sister outfit, traditional religious dress',
  police: 'police uniform, officer styling, fitted authority look',
  teacher: 'teacher blazer outfit, professional academic styling, glasses optional',
  cosplay: 'themed cosplay costume, character-inspired outfit, costume details',
};

/** 有服裝篩選時，調性只加「質感」不覆寫服裝本體 */
const TONE_OUTFIT_SOFT_ACCENTS = {
  cute: ['ribbon accents', 'pastel color accents', 'kawaii styling details'],
  spicy: ['form-fitting silhouette', 'subtle skin reveal', 'alluring fabric tension'],
  tempt: ['teasing silhouette', 'fabric pulled slightly', 'suggestive styling'],
  sex: ['disheveled clothing state', 'erotic fabric detail', 'explicit styling hints'],
};

/** 服裝類可複選，不再互斥 */
const SPICY_OUTFIT_CONFLICTS = {};

/** 姿勢預設可多選混搭 */
const POSE_PRESET_CONFLICTS = {};

/** 保留常數供舊邏輯引用；不再用於互斥 */
const JOB_POSE_SELFIE_BLOCK = [];

const OUTFIT_EXPLICIT_MARKERS = [
  'nude', 'topless', 'completely nude', 'fully nude', 'no coverage', 'explicit nsfw',
  'graphic sexual', 'bottomless',
];

const OUTFIT_SKIRT_MARKERS = [
  'skirt', 'pleated', 'miniskirt', 'micro skirt', 'sailor', 'dress hem', 'cheerleader',
  'tennis skirt', 'uniform', 'yukata', 'qipao', 'cheongsam',
];

const OUTFIT_NO_SKIRT_MARKERS = [
  'bikini only', 'hot pants only', 'leotard only', 'bodysuit only', 'swimsuit only',
  'completely nude', 'topless', 'naked apron only', 'cow print bikini', 'santa bikini',
];

const POSE_NEEDS_SKIRT_MARKERS = [
  'upskirt', 'skirt lift', 'lifting skirt', 'skirt flying', 'skirt flutter', 'skirt hem',
  'pleated skirt flipping', 'skirt up', 'jumping pose, both feet', 'playful jump selfie',
  'cute jump pose', 'twirling in dress',
];

const SPICY_ACTION_TYPES = [
  { id:'all', label:'全部' },
  { id:'none', label:'不篩選' },
  { id:'seductive_smile', label:'誘惑微笑' },
  { id:'blush', label:'臉紅' },
  { id:'bedroom_eyes', label:'媚眼' },
  { id:'bite_lip', label:'咬唇' },
  { id:'embarrassed', label:'害羞' },
  { id:'peace_sign', label:'比耶' },
  { id:'finger_heart', label:'手指愛心' },
  { id:'skirt_lift', label:'撩裙' },
  { id:'shirt_lift', label:'撩衣' },
  { id:'off_shoulder', label:'露肩' },
  { id:'unbutton', label:'解扣' },
  { id:'on_bed', label:'床上' },
  { id:'shower', label:'淋浴' },
  { id:'all_fours', label:'四肢著地' },
  { id:'cover_chest', label:'遮胸' },
  { id:'straddle', label:'跨坐' },
  { id:'wet_hair', label:'濕髮' },
  { id:'cleavage', label:'乳溝' },
  { id:'midriff', label:'露腰' },
  { id:'thigh_focus', label:'大腿' },
  { id:'looking_back', label:'回眸' },
  { id:'panty_peek', label:'裙底暗示' },
  { id:'mirror_gaze', label:'鏡中眼神' },
  { id:'kneeling_cute', label:'跪姿可愛' },
  { id:'oral_ready', label:'口交準備' },
  { id:'hand_focus', label:'手部焦點' },
];

const SPICY_ACTION_GROUPS = [
  { label:'', ids:['all','none'] },
  { label:'表情', ids:['seductive_smile','blush','bedroom_eyes','bite_lip','embarrassed','peace_sign','finger_heart'] },
  { label:'裸露・服裝', ids:['skirt_lift','shirt_lift','off_shoulder','unbutton','midriff','cleavage','panty_peek','cover_chest'] },
  { label:'姿勢', ids:['on_bed','shower','all_fours','straddle','wet_hair','thigh_focus','looking_back','kneeling_cute','mirror_gaze','oral_ready','hand_focus'] },
];

/** 瑟瑟動作可多選混搭 */
const SPICY_ACTION_CONFLICTS = {};

/** JOB 含男性生殖器標記時，主體自動補 1boy */
const JOB_MALE_PARTNER_MARKERS = [
  'penis', 'cock', 'precum', 'ejacul', 'testicle', 'shaft', 'glans', 'dick',
  'stroking penis', 'on penis', 'with penis', 'his penis', 'penis in', 'penis between',
  'riding penis', 'grinding on penis', 'rubbing on penis', 'feet on penis',
  'hand on penis', 'between labia', 'cock between', 'deep penetration', 'rear entry',
];

const SPICY_ACTION_FACE_MARKERS = {
  seductive_smile: ['seductive smile','teasing smile','sultry smile','inviting smirk'],
  blush:           ['blush','flushed cheeks','flushed face','rosy cheeks'],
  bedroom_eyes:    ['bedroom eyes','half-lidded','seductive gaze','sultry gaze'],
  bite_lip:        ['biting lip','lip bite'],
  embarrassed:     ['embarrassed','shy blush','flustered'],
  peace_sign:      ['peace sign','v sign','cheerful smile'],
  finger_heart:    ['finger heart','heart hands','cute gesture'],
};

const SPICY_ACTION_POSE_MARKERS = {
  skirt_lift:   ['skirt lift','lifting skirt','skirt hem','panty peek','upskirt'],
  shirt_lift:   ['shirt lift','lifting shirt','lifting hem','exposed midriff'],
  off_shoulder: ['off-shoulder','bare shoulders','slipping neckline','one shoulder bare'],
  unbutton:     ['unbutton','unbuttoned','buttons undone','open blouse','open collar'],
  on_bed:       ['on bed','lying on bed','bed sheets','pillow'],
  shower:       ['shower','wet skin','steamy bathroom'],
  all_fours:    ['all fours','on all fours'],
  cover_chest:  ['covering breasts','arm across chest','hands covering'],
  straddle:     ['straddling','straddle chair','straddling lap'],
  wet_hair:     ['wet hair','dripping wet hair'],
  cleavage:     ['cleavage','neckline','deep v','collarbone'],
  midriff:      ['midriff','navel','bare midriff','crop hem','exposed stomach'],
  thigh_focus:  ['thigh focus','thighs','thick thighs','inner thighs'],
  looking_back: ['looking back','over shoulder','back glance'],
  panty_peek:   ['pantyshot','panty peek','upskirt tease'],
  mirror_gaze:  ['mirror gaze','looking at reflection','mirror eye contact'],
  kneeling_cute:['kneeling','cute kneeling','on knees'],
  oral_ready:   ['kneeling oral','looking up','mouth open','oral pose','face close'],
  hand_focus:   ['hands in frame','handjob pose','hands detailed','hands on lap'],
};

const ENV_PRESET_TYPES = [
  { id:'all', label:'全部' },
  { id:'none', label:'不篩選' },
  { id:'indoor', label:'室內' },
  { id:'bedroom', label:'臥室' },
  { id:'outdoor', label:'戶外' },
  { id:'beach', label:'海邊' },
  { id:'city', label:'都市' },
  { id:'studio', label:'棚拍' },
  { id:'nature', label:'自然' },
  { id:'night', label:'夜景' },
  { id:'nsfw_room', label:'親密' },
];

const ENV_PRESET_GROUPS = [
  { label:'', ids:['all','none'] },
  { label:'日常', ids:['indoor','outdoor','nature','city','studio'] },
  { label:'情境', ids:['bedroom','beach','night','nsfw_room'] },
];

const ENV_PRESET_MARKERS = {
  indoor:    ['indoor', 'indoors', 'room', 'classroom', 'cafe', 'library', 'window', '室內'],
  bedroom:   ['bedroom', 'pastel pink bedroom', 'plush toys', 'fairy lights', 'rumpled sheets', 'bed sheets', '臥室'],
  outdoor:   ['outdoor', 'outdoors', 'rooftop', 'sakura', 'spring breeze', '戶外'],
  beach:     ['beach', 'ocean', 'sunlit beach', 'waves', 'summer atmosphere', '海邊'],
  city:      ['city', 'street', 'neon', 'skyline', 'urban', 'rainy street', '都市'],
  studio:    ['studio', 'backdrop', 'gradient background', 'soft box', 'minimal studio', '棚拍'],
  nature:    ['forest', 'ginkgo', 'nature', 'dappled sunlight', 'mist', 'dreamy nature', '自然'],
  night:     ['night', 'neon-lit', 'evening', 'sunset', 'golden hour', 'moody atmospheric night', '夜景'],
  nsfw_room: ['love hotel', 'steamy bathroom', 'onsen', 'dim red', 'intimate mood', 'explicit nsfw setting', '親密'],
};

const BODY_FRAME_TYPES = [
  { id:'none', label:'不篩選' },
  { id:'petite', label:'嬌小' },
  { id:'slim', label:'纖細' },
  { id:'average', label:'標準' },
  { id:'tall', label:'高挑' },
  { id:'curvy', label:'豐滿' },
  { id:'athletic', label:'運動' },
];

const BODY_BREAST_TYPES = [
  { id:'none', label:'不篩選' },
  { id:'flat', label:'貧乳' },
  { id:'small', label:'小乳' },
  { id:'medium', label:'正常美胸' },
  { id:'large', label:'大胸' },
  { id:'huge', label:'巨乳' },
];

const BODY_FIGURE_TYPES = [
  { id:'none', label:'不篩選' },
  { id:'slim_waist', label:'細腰' },
  { id:'wide_hips', label:'寬臀' },
  { id:'long_legs', label:'長腿' },
  { id:'thick_thighs', label:'肉腿' },
  { id:'hourglass', label:'沙漏' },
  { id:'girlish', label:'少女感' },
];

const BODY_FRAME_GROUPS = [
  { label:'體型', ids:['none','petite','slim','average','tall','curvy','athletic'] },
];

const BODY_BREAST_GROUPS = [
  { label:'胸部', ids:['none','flat','small','medium','large','huge'] },
];

const BODY_FIGURE_GROUPS = [
  { label:'身材', ids:['none','slim_waist','wide_hips','long_legs','thick_thighs','hourglass','girlish'] },
];
/** 嵌入分頁：身形（腰線等） */
const BODY_FIGURE_SHAPE_GROUPS = [
  { label:'腰線・曲線', ids:['none','slim_waist','hourglass','girlish'] },
];
/** 嵌入分頁：腿・臀 */
const BODY_FIGURE_LEG_GROUPS = [
  { label:'腿・臀', ids:['none','long_legs','thick_thighs','wide_hips'] },
];

const BODY_FRAME_MARKERS = {
  petite:   ['petite', 'petite body', 'petite figure', 'petite adult', 'small frame', 'loli-style', 'loli body', 'tiny frame', 'delicate proportions', '嬌小', '嬌小體型', '小隻', '蘿莉'],
  slim:     ['slim figure', 'slim body', 'slender', 'slim build', 'slim frame', '纖細', '苗條', '纖細身材', '瘦'],
  average:  ['average build', 'balanced proportions', 'natural feminine', 'approachable beauty', '標準'],
  tall:     ['tall', 'tall frame', 'tall slender', 'model proportions', 'long-legged', 'long legs', '高挑', '長身'],
  curvy:    ['curvy', 'curvy figure', 'voluptuous', 'full figure', '豐滿'],
  athletic: ['athletic', 'athletic build', 'toned body', 'fit figure', 'sporty', '運動'],
};

const BODY_BREAST_MARKERS = {
  flat:   ['flat chest', 'flat breasts', 'flat-chested', '貧乳', '平胸'],
  small:  ['small breasts', 'small breast', 'modest chest', 'modest bust', '小胸', '小乳'],
  medium: ['medium breasts', 'natural bust', 'moderate chest', 'balanced upper body', 'normal breasts', '中胸', '正常美胸', '美胸'],
  large:  ['large breasts', 'big breasts', 'ample bust', 'voluptuous upper', '大胸'],
  huge:   ['huge breasts', 'gigantic breasts', 'massive breasts', 'heavy bust', '巨乳'],
};

const BODY_FIGURE_MARKERS = {
  slim_waist:   ['slim waist', 'narrow waist', 'cinched waist', 'toned waist', '細腰'],
  wide_hips:    ['wide hips', 'curvy hips', 'hip sway', 'thick hips', '寬臀'],
  long_legs:    ['long legs', 'elongated legs', 'leggy', 'slender limbs', 'long-legged', 'lengthy legs', '長腿', '美腿'],
  thick_thighs: ['thick thighs', 'meaty thighs', 'plump thighs', 'soft leg curves', 'thick legs', 'plump legs', 'full thighs', '肉腿', '豐滿腿'],
  hourglass:    ['hourglass', 's-curve', 's curve silhouette', 'classic feminine curves', '沙漏'],
  girlish:      ['girlish', 'girlish charm', 'youthful feminine', 'innocent girl', 'young girl vibe', '少女感', 'youthful beauty', 'soft youthful aura'],
};

const BODY_COMBOS = {
  loli_max:     { label:'蘿莉最優', frame:['petite'], breast:['flat','small'], figure:['girlish','slim_waist'] },
  loli_petite_slim: { label:'蘿莉纖細', frame:['petite','slim'], breast:['flat'], figure:['girlish','slim_waist','long_legs'] },
  loli_thick_thigh: { label:'蘿莉肉腿', frame:['petite'], breast:['small','flat'], figure:['girlish','thick_thighs','slim_waist'] },
  petite_cute:  { label:'嬌小可愛', frame:['petite','slim'], breast:['small'], figure:['slim_waist','girlish'] },
  petite_flat:  { label:'清純貧乳', frame:['petite','slim'], breast:['flat','small'], figure:['girlish','slim_waist'] },
  model_slim:   { label:'纖細長腿', frame:['slim','tall'], breast:['medium'], figure:['long_legs','slim_waist'] },
  curvy_sexy:   { label:'豐滿色氣', frame:['curvy'], breast:['large'], figure:['wide_hips','hourglass'] },
  athletic_fit: { label:'運動健美', frame:['athletic','slim'], breast:['medium'], figure:['slim_waist','long_legs'] },
  plush_soft:   { label:'肉感豐腴', frame:['curvy'], breast:['large'], figure:['thick_thighs','wide_hips'] },
  tall_slim_flat: { label:'高挑纖細貧乳', frame:['slim','tall'], breast:['flat'], figure:['long_legs','slim_waist'] },
  tall_slim_small:{ label:'高挑纖細小乳', frame:['slim','tall'], breast:['small'], figure:['long_legs','slim_waist'] },
  tall_leggy_onee:{ label:'長腿姊姊', frame:['tall','slim'], breast:['medium','large'], figure:['long_legs','slim_waist'] },
  tall_leggy_flat: { label:'姊姊貧乳', frame:['tall'], breast:['flat'], figure:['long_legs','slim_waist'] },
  tall_leggy_small:{ label:'姊姊小胸', frame:['tall'], breast:['small'], figure:['long_legs','slim_waist'] },
  tall_thick_legs:{ label:'高挑肉腿', frame:['tall','curvy'], breast:['medium','large'], figure:['thick_thighs','wide_hips'] },
  busty_nsfw:   { label:'巨乳色氣', frame:['curvy'], breast:['huge','large'], figure:['hourglass','wide_hips','slim_waist'] },
  mature_onee:  { label:'御姐高挑', frame:['tall','curvy'], breast:['large'], figure:['long_legs','hourglass','slim_waist'] },
};

/** 蘿莉／嬌小優先顯示與預設 */
const BODY_COMBO_UI_ORDER = [
  'loli_max', 'loli_petite_slim', 'loli_thick_thigh',
  'petite_cute', 'petite_flat',
  'tall_slim_flat', 'tall_slim_small',
  'tall_leggy_onee', 'tall_leggy_flat', 'tall_leggy_small',
  'model_slim', 'tall_thick_legs', 'mature_onee',
  'athletic_fit', 'curvy_sexy', 'busty_nsfw', 'plush_soft',
];

const PRESET_BODY_MAP = {
  pure_selfie: 'loli_max',
  spicy_selfie: 'loli_petite_slim',
  super_spicy: 'loli_max',
  full_nsfw: 'loli_thick_thigh',
  sex_lover: 'loli_max',
};

const LOLI_PRIORITY_COMBOS = new Set(['loli_max', 'loli_petite_slim', 'loli_thick_thigh', 'petite_cute', 'petite_flat']);

/** 體型・胸部・身形可自由複選混搭 */
const BODY_SOFT_CONFLICTS = [];
const BODY_FRAME_CONFLICTS = {};
const BODY_FRAME_CLEAR_FIGURE = {};
const BODY_BREAST_MUTEX = [];
const BODY_FRAME_ANTI_MARKERS = {};

const POSE_PRESET_LEGACY_MAP = {
  cute_tempt_selfie:'cute_outfit_normal', sexy_angle:'cute_outfit_normal', collar_peek:'tempt_high_collar',
  skirt_butt:'tempt_low_upskirt', extreme_angle:'tempt_low_upskirt', sit_thigh:'tempt_sit_legs',
  selfie_hot:'tempt_high_collar', high_selfie:'tempt_high_collar', low_tempt:'tempt_low_upskirt',
  cover_chest:'tempt_high_collar', skirt_pull:'tempt_jump_skirt', full_body:'cute_outfit_normal',
};
const JOB_TYPE_LEGACY_MAP = { panties:'panty', grind:'hand' };

const OUTFIT_PRESET_MARKERS = {
  cute_outfit_normal:    ['school uniform','casual','hoodie','dress','sweater','sailor','blouse','skirt','crop top','denim','cardigan','jacket','oversized','daily wear','normal clothes','frilly dress','sailor collar','yukata','tennis skirt','cheerleader','parka','cardigan','library','cafe','reading'],
  cute_outfit_underwear: ['lingerie','bra','panties','underwear','lace lingerie','white lace','black lace','蕾絲內衣','lace bra','lace panties','garter','thigh-high','stockings','bra and panties','underwear set','lace bodysuit','bra visible','panties visible','lingerie set','delicate lace','floral lace','bralette','boyfriend shirt only'],
  cute_outfit_sleepwear: ['negligee','pajama','nightgown','sleepwear','robe','babydoll','sheer negligee','silk nightwear','camisole','loungewear','sleep','nightwear','satin robe','silky pajama','oversized sweater','loungewear tease','morning wake'],
};

const POSE_EXPLICIT_BLOCK = [
  'intercourse','mating press','cowgirl position','explicit sexual','penetration','handjob','fellatio',
  'fingering','deepthroat','ahegao','orgasm','fully nude','pulling panties aside','penis in','on penis',
  'between legs explicit','spread legs slightly, pulling','vagina','pussy,','nsfw state','graphic sexual',
];

const POSE_SELFIE_CONFLICT_MARKERS = [
  'peace sign', 'heart shape', 'cute idol pose', 'kawaii pout', 'playful jump selfie',
  'mirror selfie', 'arm extended above head', 'dutch tilt selfie', 'bird eye selfie',
  'playful expression', 'making heart shape',
];

const POSE_JOB_AFFINITY = {
  oral:     ['kneeling', 'looking up', 'close-up face', 'on bed', 'submissive', 'inviting angle', 'face between', 'lying on', 'portrait', 'upward gaze', 'bedroom pov', 'oral pose', 'mouth open', 'on knees'],
  breasts:  ['leaning forward', 'presenting chest', 'chest forward', 'arched back', 'deep neckline', 'cleavage', 'bent forward', 'pressing', 'leaning toward', 'upper body'],
  hand:     ['close-up', 'hands in frame', 'sitting', 'lying on bed', 'intimate', 'lap', 'hands visible', 'hand on', 'handjob pose', 'hands detailed'],
  panty:    ['straddling', 'grinding', 'skirt lift', 'skirt lifted', 'lap', 'hips', 'from behind', 'panty', 'crotch focus', 'low angle', 'sitting'],
  feet:     ['sitting', 'legs angled', 'soles', 'foot', 'lying on back', 'kneeling', 'thighs', 'legs extended', 'feet up'],
  cameltoe: ['low angle', 'thighs', 'sitting', 'squatting', 'crotch', 'from below', 'panty', 'inner thighs', 'worm eye', 'legs apart'],
  cowgirl:  ['riding', 'straddling', 'on top', 'cowgirl', 'hips', 'bouncing', 'lap', 'girl on top', 'hip grind', 'lotus', 'squatting'],
  doggy:    ['all fours', 'from behind', 'doggy', 'rear', 'arched back', 'on hands and knees', 'prone', 'bent over', 'looking back', 'ass raised'],
  missionary:['lying on back', 'on back', 'missionary', 'legs spread', 'bed', 'face up', 'legs wrapped', 'face to face', 'mating press', 'spooning', 'standing sex', 'wall sex', 'folded'],
};

const POSE_PRESET_MARKERS = {
  cute_outfit_normal:    ['selfie','kawaii','cute','blush','peace sign','head tilt','playful','shy','looking at viewer','mirror selfie','arm extended','selfie angle','cute idol pose','standing','upper body','slight smile','portrait','cowboy shot','wink','finger heart','salute','curtsy','reading book','cafe sitting','hand on cheek'],
  cute_outfit_underwear: ['selfie','kawaii','cute','blush','shy','teasing smile','looking at viewer','innocent','seductive smile','embarrassed','close-up','upper body','covering breasts','concealing','bedroom'],
  cute_outfit_sleepwear: ['selfie','cozy','cute','blush','bedroom','lazy morning','soft smile','hugging pillow','bare shoulders','sitting','relaxed','towel wrap','onsen','overhead arms stretch','yawn'],
  tempt_high_collar:     ['high angle','from above','selfie','collarbone','neckline','unbuttoned','open collar','cleavage hint','open shirt','pulling collar','off-shoulder','slightly open','camera looking down','leaning toward','intimate framing','shirt lift','collar tug'],
  tempt_low_upskirt:     ['low angle','from below','upskirt','pantyshot','panties','butt','from behind','looking back','buttocks','hip','inner thighs','cameltoe','crotch seam','worm eye','thigh gap','back view','worm eye view','skirt lift','lifting skirt'],
  tempt_sit_legs:        ['sitting selfie','sitting pose','thighs','crossed legs','on chair','on bed edge','knees together','lap sit','thick thighs sitting','legs visible','legs angled','sitting','crossed legs','pool edge','car passenger','locker room'],
  tempt_jump_skirt:      ['jumping','jump','mid-air','skirt flying','skirt flutter','skirt lift','bouncing','dynamic pose','skirt up','embarrassed','playful jump','walking','mid-step','twirling in dress','wardrobe malfunction'],
  portrait_clean:        ['portrait','close-up','cowboy shot','upper body','looking at viewer','slight smile','clean portrait','face focus','shallow depth','profile angle','standing straight'],
  dynamic_motion:        ['walking','mid-step','twirling','hair flip','jumping','dynamic motion','spinning','wind effect','stage performance','reaching toward','foreshortening'],
  lying_relaxed:           ['lying on side','lying on stomach','lying on back','on bed','relaxed sensual','feet kicked up','chin on hands','on stomach','pillow','bed sheets'],
  from_behind:             ['from behind','looking back','over shoulder','back view','back glance','butt curve','hip sway','shoulder glance'],
  sitting_casual:          ['sitting','crossed legs','cafe','chair sit','seiza','reading book','hand on cheek','coffee cup','library','passenger seat'],
  cosplay_stage:           ['cosplay','stage performance','convention','character pose','idol spotlight','mic','salute','curtsy','peace sign','fan event'],
  mirror_selfie:           ['mirror selfie','reflection','mirror shot','phone in mirror','bathroom mirror','full mirror'],
  overhead_selfie:         ['overhead shot','from above selfie','high angle selfie','arm extended above','looking up at camera'],
  wall_lean_selfie:        ['leaning on wall','wall lean','against wall','casual wall pose','sideways lean'],
  full_body_stand:         ['full body','standing full','head to toe','full length','standing straight full'],
  dutch_angle:             ['dutch angle','tilted frame','canted angle','dynamic diagonal'],
  kneeling_pose:           ['kneeling','on knees','seiza','kneeling pose','kneeling on floor'],
  squat_cute:              ['squatting','squat pose','crouching','low squat'],
  back_arch:               ['arched back','back arch','spine curve','arching spine','emphasized curve'],
};

const JOB_TYPE_MARKERS = {
  breasts:  ['paizuri','titjob','breast squeeze','breasts pressed','breasts covering','breast play','nipple stimulation','between breasts','grabbing own breasts','presenting chest','penis between breasts','flat chest paizuri','small breasts titjob'],
  hand:     ['handjob','stroking penis','fingering','fingers inside','two-handed','mutual hand','hand guiding','hand inside','hand stimulation','hand on penis','petite adult handjob','small hands stroking'],
  oral:     ['fellatio','blowjob','oral sex','deepthroat','cunnilingus','licking penis','licking pussy','licking nipple','sucking finger','saliva trail','drool','tongue on','penis in mouth','face between legs','sloppy blowjob','oral teasing'],
  panty:    ['pantyjob','panty job','through panties','panties on','wet panties','grinding against panties','penis under panties','fabric friction','clothed outercourse','panty crotch','cotton panties','side-tie panties pantyjob','skirt lifted pantyjob'],
  cameltoe: ['pussyjob','pussy job','labia','labia grip','labia clamp','vulva','vulva squeeze','pussy lips','penis between labia','cock between labia','genital rub','external stimulation','outercourse','labia sandwich','panties aside pussyjob'],
  feet:     ['footjob','foot job','stocking footjob','feet on penis','foot pressing','double footjob','soles rubbing','toes stroking','barefoot footjob','oily soles','petite footjob'],
  cowgirl:  ['cowgirl','girl on top','riding','straddling sex','bouncing on','riding penis','woman on top','reverse cowgirl','lotus cowgirl','squatting cowgirl','hip grind','lap sitting vaginal'],
  doggy:    ['doggy style','doggystyle','from behind sex','all fours sex','rear entry','on all fours penetration','prone bone','standing doggy','from behind kneeling','bent over'],
  missionary:['missionary','missionary position','lying on back sex','legs spread sex','face to face sex','mating press','spooning sex','side-lying','standing sex','wall sex','full body press','folded missionary','vaginal penetration'],
};

const JOB_TYPE_FALLBACK = {
  breasts:  'paizuri, titjob, penis between breasts, breasts pressed together, breast squeeze, looking at viewer, 1boy',
  hand:     'handjob, stroking penis with small hands, precum on fingers, two-handed stroke, petite adult, looking at viewer, 1boy',
  oral:     'fellatio, blowjob, oral sex, licking penis tip, saliva trail, looking up, petite face, 1boy',
  panty:    'pantyjob, grinding penis against wet panties, fabric friction, clothed outercourse, no penetration, looking at viewer, 1boy',
  cameltoe: 'pussyjob, labia gripping penis shaft, grinding through panties, outercourse, no penetration, looking at viewer, 1boy',
  feet:     'footjob, petite soles on penis, toes stroking shaft, looking at viewer, 1boy',
  cowgirl:  'cowgirl vaginal sex, girl on top, slow hip grind, shy smile looking down, cute aroused blush, 1boy',
  doggy:    'doggy style vaginal sex, rear entry, looking back with seductive smile, arched back, soft moan face, 1boy',
  missionary:'missionary vaginal sex, lying on back, legs wrapped, face to face, bedroom eyes, soft blush, 1boy',
};

const JOB_POSE_FALLBACK = {
  oral:     'kneeling, looking up at viewer, close-up face, mouth level, submissive oral service pose, on knees POV',
  hand:     'sitting, hands in frame, intimate lap pose, hands detailed, looking at viewer',
  panty:    'straddling lap, hips grinding, skirt lifted, panty crotch focus, looking at viewer',
  breasts:  'leaning forward, presenting chest, cleavage or flat press focus, arched back',
  feet:     'sitting, legs extended, soles visible, feet in frame, thighs angled to camera',
  cameltoe: 'low angle, thighs visible, sitting or squatting, crotch emphasis, from below, inner thighs',
  cowgirl:  'cowgirl riding pose, straddling, hands on chest, hip roll, looking at partner, cute flush',
  doggy:    'on all fours, looking back over shoulder, arched back, sensual doggy pose',
  missionary:'lying on back, legs open or wrapped, face to face intimate missionary angle, soft eye contact',
};

const JOB_POSE_EXCLUDE = {
  oral:     ['handjob', 'footjob', 'paizuri', 'titjob', 'pussyjob', 'pantyjob', 'labia grip'],
  hand:     ['fellatio', 'blowjob', 'deepthroat', 'footjob', 'paizuri', 'titjob', 'cunnilingus', 'pantyjob'],
  panty:    ['fellatio', 'blowjob', 'deepthroat', 'handjob only', 'footjob', 'paizuri', 'titjob', 'deep penetration'],
  feet:     ['handjob', 'fellatio', 'blowjob', 'paizuri', 'titjob', 'pussyjob', 'pantyjob', 'fingering'],
  breasts:  ['handjob', 'footjob', 'fellatio', 'blowjob', 'pussyjob', 'pantyjob', 'deepthroat'],
  cameltoe: ['handjob', 'footjob', 'fellatio', 'blowjob', 'paizuri', 'titjob'],
  cowgirl:  ['doggy style', 'doggystyle', 'missionary', 'fellatio', 'footjob', 'handjob only'],
  doggy:    ['cowgirl', 'missionary position', 'fellatio', 'paizuri', 'footjob'],
  missionary:['cowgirl', 'doggy style', 'from behind sex', 'footjob', 'oral only'],
};

const JOB_TONE_BOOST = {
  tempt: {
    oral:     'glossy lips, teasing oral implication, inviting upward gaze, petite face',
    hand:     'finger in mouth tease, small hands, intimate hand focus',
    panty:    'panties on, fabric friction tease, skirt lift hint, wet fabric',
    breasts:  'breast press tease, inviting paizuri hint, leaning forward',
    feet:     'foot tease on lap, legs angled, sole peek',
    cameltoe: 'panties on, labia rub tease hint, thigh squeeze',
    cowgirl:  'riding tease, straddling hint, girl on top implication',
    doggy:    'from behind tease, arched back, rear view hint',
    missionary:'lying on bed tease, intimate face to face hint',
  },
  sex: {
    oral:     'fellatio, saliva trail, glossy lips, looking up with wet eyes, cute oral',
    hand:     'two-handed handjob, precum drip, stroking penis, petite grip, shy smile',
    panty:    'pantyjob, wet panties grinding on penis, fabric stretched, outercourse',
    breasts:  'paizuri, titjob, penis between breasts, breast squeeze',
    feet:     'footjob, soles on penis, oily soles, toe curl',
    cameltoe: 'pussyjob through panties, labia gripping penis, outercourse friction',
    cowgirl:  'cowgirl vaginal sex, hip grind, girl on top, eye contact, cute aroused flush',
    doggy:    'doggy style vaginal, rear entry, looking back seductively, arched back',
    missionary:'missionary vaginal, deep tender penetration, legs wrapped, face to face, bedroom eyes',
  },
};

/** 正常服裝 + 色氣裸露層（可疊在校服／帽T／毛衣等之上） */
const OUTFIT_SPICE_LAYERS = {
  off_shoulder: ['off-shoulder neckline', 'bare shoulders', 'collarbone exposed', 'slipping straps'],
  unbuttoned:   ['unbuttoned blouse', 'open collar', 'buttons undone', 'cleavage peek'],
  midriff:      ['bare midriff', 'navel exposed', 'crop hem', 'stomach peek'],
  sheer_hint:   ['slightly sheer fabric', 'see-through hint', 'fabric cling'],
  no_bra:       ['no bra', 'braless', 'nipple outline under fabric'],
  panty_show:   ['panties visible', 'panty peek under skirt', 'white panties flash'],
  skirt_short:  ['micro skirt hem', 'short hemline', 'thigh exposure'],
  side_slit:    ['high side slit', 'thigh flash', 'leg exposure'],
  pulled:       ['clothes pulled aside', 'fabric shifted', 'disheveled clothing'],
  wet_cling:    ['wet fabric clinging', 'transparent when wet hint'],
};

const OUTFIT_SPICE_BY_ACTION = {
  off_shoulder: ['off_shoulder'],
  unbutton:     ['unbuttoned', 'no_bra'],
  shirt_lift:   ['midriff', 'no_bra'],
  skirt_lift:   ['panty_show', 'skirt_short'],
  midriff:      ['midriff'],
  cleavage:     ['unbuttoned', 'no_bra'],
  panty_peek:   ['panty_show', 'skirt_short'],
  wet_hair:     ['wet_cling', 'sheer_hint'],
};

/** 判定「正常／日常服裝」基底，適合疊色氣標籤 */
const NORMAL_OUTFIT_MARKERS = [
  'school uniform', 'sailor', 'serafuku', 'hoodie', 'sweater', 'cardigan', 'blouse',
  'office', 'pencil skirt', 'polo', 'yukata', 'kimono', 'parka', 'daily wear',
  'casual', 'sundress', 'frilly dress', 'tennis', 'blazer', '校服', '制服',
];

const TONE_LABELS = {
  balance: '均衡', cute: '可愛', spicy: '色氣', tempt: '誘惑', sex: 'SEX',
  contrast: '反差', cute_spicy: '誘惑',
};

const INTENSITY_LABELS = {
  cute:  ['', '淡可愛', '輕可愛', '中可愛', '強可愛', '極可愛'],
  spicy: ['', '微色氣', '輕色氣', '中色氣', '強色氣', '極色氣'],
  tempt: ['', '微誘惑', '輕誘惑', '中誘惑', '強誘惑', '極誘惑'],
  sex:   ['', '暗示', '輕度', '中度', '強烈', '極限'],
  contrast: ['', '淡反差', '輕反差', '中反差', '強反差', '極反差'],
  balance: ['', 'Lv1', 'Lv2', 'Lv3', 'Lv4', 'Lv5'],
};
