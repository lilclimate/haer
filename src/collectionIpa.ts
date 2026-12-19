import type {names} from './fruit'

// American English, matching the Samantha voice used by scripts/voices.mjs.
// Use catalogue keys, independent of save IDs and inventory ordering.
export const collectionIpa: Record<typeof names[number],string> = {
  西瓜:'ˈwɔ.t̬ɚˌmel.ən', 草莓:'ˈstrɔˌber.i', 葡萄:'ɡreɪps', 苹果:'ˈæp.əl',
  梨:'per', 樱桃:'ˈtʃer.i', 蓝莓:'ˈbluˌber.i', 蔓越莓:'ˈkrænˌber.i',
  椰子:'ˈkoʊ.kəˌnʌt', 菠萝:'ˈpaɪnˌæp.əl', 无花果:'fɪɡ', 石榴:'ˈpɑmˌɡræn.ɪt',
  椰枣:'deɪt', 哈密瓜:'ˈhæ.mi ˈmel.ən', 火龙果:'ˈdræɡ.ən frut', 柿子:'pɚˈsɪm.ən',
  香蕉:'bəˈnæn.ə', 芒果:'ˈmæŋ.ɡoʊ', 云莓:'ˈklaʊdˌber.i', 越橘:'ˈlɪŋ.ɡənˌber.i',

  小丑鱼:'ˈklaʊn.fɪʃ', 蓝拟刺尾鲷:'blu tæŋ', 蝴蝶鱼:'ˈbʌt̬.ɚ.flaɪˌfɪʃ', 海马:'ˈsi.hɔrs',
  飞鱼:'ˈflaɪ.ɪŋ fɪʃ', 河豚:'ˈpʌf.ɚˌfɪʃ', 金枪鱼:'ˈtu.nə', 沙丁鱼:'sɑrˈdin',
  鲭鱼:'ˈmæk.rəl', 石斑鱼:'ˈɡru.pɚ', 比目鱼:'ˈflæt.fɪʃ', 旗鱼:'ˈseɪl.fɪʃ',
  鹦嘴鱼:'ˈper.ətˌfɪʃ', 狮子鱼:'ˈlaɪ.ənˌfɪʃ', 神仙鱼:'ˈeɪn.dʒəlˌfɪʃ', 蝠鲼:'ˈmæn.tə reɪ',
  鳕鱼:'kɑd', 鲑鱼:'ˈsæm.ən', 鲱鱼:'ˈher.ɪŋ', 毛鳞鱼:'ˈkæp.ə.lɪn',

  麻雀:'ˈsper.oʊ', 燕子:'ˈswɑ.loʊ', 蜂鸟:'ˈhʌm.ɪŋˌbɝd', 知更鸟:'ˈrɑ.bɪn',
  画眉:'ˌtʃaɪˈniz ˈhwɑ.mə.i', 翠鸟:'ˈkɪŋˌfɪʃ.ɚ', 云雀:'ˈskaɪ.lɑrk', 金丝雀:'kəˈner.i',
  大山雀:'ɡreɪt tɪt', 啄木鸟:'ˈwʊdˌpek.ɚ', 鹡鸰:'ˈwæɡ.teɪl', 文鸟:'ˈmju.ni.ə',
  星鸦:'ˈnʌtˌkræk.ɚ', 雷鸟:'ˈtɑr.mə.ɡən', 鹈鹕:'ˈpel.ə.kən', 游隼:'ˈper.ə.ɡrɪn ˈfɔl.kən',
  戴胜:'ˈhu.poʊ', 走鹃:'ˈroʊdˌrʌn.ɚ', 丹顶鹤:'red kraʊnd kreɪn', 渡鸦:'ˈreɪ.vən',
  巨嘴鸟:'ˈtu.kæn', 鹦鹉:'ˈper.ət', 雪鸮:'ˈsnoʊ.i aʊl', 海鹦:'ˈpʌf.ɪn',
}
