import {caveLines} from './caveLines'
// Chinese source strings double as catalogue keys. The game retains the key
// until a message expires, so changing language never restarts its timer.
import wildlife from './wildlife.json'
export const voiceLines={
  ...caveLines,
  '没听清，再说一次吧':'Please say that again.',
  '站在地上才能跳哦':'Stand on land to jump.',
  ...wildlife,
  '跟我读一读吧':'Say it with me!',
  '没听到声音哦，请再读一次':"I didn't hear anything. Please say it again.",
  '声音有点小，靠近麦克风试试':'Try moving closer to the microphone.',
  '听到声音啦，再慢慢读一次吧':'I heard something. Try saying it slowly.',
  '再听一遍，跟我一起读吧':'Listen again and say it with me.',
  '暂时无法识别':'I can’t check that right now.',
  '没有找到麦克风':'No microphone found.',
  '读对啦！':'You got it!',
  '请将助推倍速调至 1 倍以上':'Set the boost multiplier above 1×.',
  '能量已耗尽，恢复后可再次开启':'Out of energy. Turn boost on again after it recharges.',
  '西瓜':'Watermelon','草莓':'Strawberry','葡萄':'Grapes','苹果':'Apple',
  '用方向键移动，或点击目的地':'Use the arrow keys or click a destination.',
  '可以打开阳台看看啦':'Open the balcony to enjoy the view.',
  '开始行走啦':'Walking now.',
  '这根柱子太细啦':'This pillar is too thin.',
  '这里站不下，往旁边或下面爬吧':'No room to stand. Climb sideways or down.',
  '开始攀爬啦':'Ready to climb.',
  '开始游泳啦':'Ready to swim.',
  '我们起飞啦':'We’re airborne!',
  '已降落到地面':'Landed on the ground.',
  '已降落到水面':'Landed on the water.',
  '阳台打开啦':'The balcony is open.',
  '阳台收好啦':'The balcony is closed.',
  '阳台打开啦，收到一张新明信片':'Balcony open! You got a new postcard.',
  '继续上次的旅行吧':'Continue your last trip.',
  '这里暂时无法到达':'You can’t reach that spot.',
}
export const english={
  '听听正确读音':'Listen to the word','跟读成功恢复能量':'Restore energy on success','能量恢复比例':'Energy restored',
  '听听我的录音':'Play my recording','停止回放':'Stop playback','输入音量':'Input level',
  '听到声音啦，读完请确认':'Sound detected. Confirm when ready.',
  '暂时无法回放':'Playback unavailable.',
  '采集后跟读':'Repeat after collecting','确认':'Confirm','跳过':'Skip',
  '正在听，请读出名称':'Listening… Say the name.',
  '准备中':'Getting ready…',
  '一键补满助推能量':'Refill boost energy','助推':'Boost','助推倍速':'Boost multiplier','能量':'Energy',
  '待移动':'Ready','助推中':'Active','已关闭':'Off','不可用':'Unavailable',
  '采摘':'Pick','捕获':'Catch','水果':'Fruit','海鱼':'Sea fish','小鸟':'Birds','包裹':'Bag',
  '包裹还是空的，去摘水果、捕鱼或捕鸟吧':'Your bag is empty. Pick fruit or catch fish and birds!',
  '关闭包裹':'Close bag',
  ...voiceLines,
  '':'',
  '哈儿的移动城堡':"Haer's Moving Castle",
  '城堡暂时无法出发。请用支持 WebGL 2 的电脑浏览器打开，并开启硬件加速。':'The castle can’t start. Use a desktop browser with WebGL 2 and turn on hardware acceleration.',
  '设置':'Settings','回到中心点':'Return to Start','语言':'Language','关闭设置':'Close settings',
  '静音':'Mute','打开声音':'Unmute','旅行地图':'Travel map','旅行相册':'Travel album',
  '返回':'Back','未发现':'Undiscovered','相册翻页':'Album pages','上一页':'Previous page','下一页':'Next page',
  '方向键移动':'Move with arrow keys','点击目的地':'Click a destination','移动方式':'Travel mode',
  '行走':'Walk','攀爬':'Climb','游泳':'Swim','飞行':'Fly','空格':'Space',
  '起飞':'Take off','起飞中':'Taking off','降落中':'Landing','降落':'Land',
  '落到地面':'Land on ground','落到海面':'Land on sea','落到湖面':'Land on lake',
  '展开':'Open','收拢':'Close','展开中':'Opening','收拢中':'Closing','阳台':'Balcony',
  '继续游戏':'Continue','重试':'Retry','临时游玩':'Play without saving',
  '暂时读不到上次的旅行':'We can’t load your last trip.',
  '还是读不到上次的旅行，请稍后再试':'We still can’t load your trip. Try again later.',
  '临时游玩不会保存，也不会覆盖原来的进度':'This trip won’t be saved. Your previous progress will stay safe.',
  '临时游玩 · 进度不会保存':'Temporary trip · Progress won’t be saved',
  '已保存':'Saved','这次旅行还没保存好':'Couldn’t save this trip',
  '原来的位置不安全，已回到最近的落脚点':'Your last spot was unsafe. You’re back on safe ground.',
  '原来的位置不安全，已回到草坡岔路口':'Your last spot was unsafe. You’re back at the meadow crossroads.',
  '先降落，再打开阳台':'Land before opening the balcony.',
  '爬到平地再打开阳台吧':'Climb to level ground before opening the balcony.',
  '先收起阳台，再出发':'Close the balcony before moving.',
  '先降落吧':'Land first.','换个空旷的地方吧':'Find an open space.',
  '先爬到平地':'Climb to level ground first.','先选行走，收起抓地爪':'Choose Walk to retract the claws.',
  '先游到岸边':'Swim to shore first.','沿岸找一找浅色沙滩':'Look for pale sand along the shore.',
  '靠近山或粗柱再试试':'Move closer to a mountain or a wide pillar.','先到水边的沙滩吧':'Go to the sandy shore first.',
  '选起飞，飞到对面吧':'Choose Take off to fly across.',
  '先在岸边的沙滩选游泳吧':'Choose Swim on the sandy shore.',
  '靠近山壁或粗柱后选攀爬吧':'Choose Climb beside a mountain or a wide pillar.',
  '二十处风景，都带回家啦':'You’ve collected all 20 postcards!',
  '东山脚':'East Foothills','西山脚':'West Foothills','山顶':'Summit',
  '月牙湖缓岸':'Crescent Lake Shore','月牙湖入水处':'Crescent Lake Entry',
  '码头缓岸':'Pier Shore','码头入水处':'Pier Water Entry','湖心':'Lake Center','雪山脚':'Snowy Foothills',
  '灯塔沙滩':'Lighthouse Beach','灯塔入水处':'Lighthouse Water Entry',
  '海岛沙滩':'Island Beach','海岛入水处':'Island Water Entry','峡谷起飞点':'Canyon Launch Point',
  '青青草坡':'Green Hills','蓝色湖畔':'Blue Lakeside','神秘森林':'Mystic Forest',
  '北方雪山':'Snowy North','东南海岸':'Southeast Coast','西部峡谷':'Western Canyon',
  '西南沙漠绿洲':'Desert Oasis','东北火山温泉':'Volcanic Springs','南部热带雨林与珊瑚群岛':'Rainforest & Coral Isles','极北冰原':'Polar Icefield',
  '绿洲泉眼':'Oasis Spring','鸣沙丘':'Singing Dune','雾中温泉':'Misty Springs','火山口观景台':'Crater Lookout',
  '林中瀑布':'Forest Falls','海龟环礁':'Turtle Atoll','蓝冰洞':'Blue Ice Cave','冰山之巅':'Iceberg Summit',
  '风车山丘':'Windmill Hill','彩色花田':'Rainbow Fields','月牙湖':'Crescent Lake','白石码头':'White Stone Pier',
  '巨树花园':'Giant Tree Garden','萤火虫谷':'Firefly Valley','雪松小屋':'Cedar Cabin','冰晶雪峰':'Crystal Peak',
  '海边灯塔':'Coastal Lighthouse','贝壳海岛':'Seashell Island','回声山谷':'Echo Valley','云端高台':'Cloud Terrace'
}
export type Copy=keyof typeof english
export type Language='zh'|'en'
const key='haer.language.v1'
export let language:Language='zh'
export const t=(source:Copy)=>language==='en'?english[source]:source

function apply(value:Language){
  language=value
  document.documentElement.lang=value==='zh'?'zh-CN':'en'
  document.title=t('哈儿的移动城堡')
}

export function initLanguage(){
  let saved
  try{saved=localStorage.getItem(key)}catch{/* Storage can be blocked for local files. */}
  apply(saved==='zh'||saved==='en'?saved:/^zh(?:-|$)/i.test(navigator.language)?'zh':'en')
}

export function chooseLanguage(value:Language){
  apply(value)
  try{localStorage.setItem(key,value)}catch{/* Keep the choice for this session. */}
}
