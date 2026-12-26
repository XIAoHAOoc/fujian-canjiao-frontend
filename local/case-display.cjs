// Only transform classroom copy. Keep original records, media paths, keys and source links intact.
const aliases = {
  福建泉港:'福建省Q市QG区', 福建漳州:'福建省Z市', 湖北枣阳:'湖北省ZY市',
  广州天河:'广东省G市TH区', 黑龙江伊春:'黑龙江省YC市', 江苏镇江:'江苏省ZJ市', 四川乐山:'四川省LS市',
  泉州:'Q市', 泉港:'QG区', 肖厝:'XC', 上西村:'SX村', 峰前村:'FQ村', 沙格村:'SG村', 厝后四:'CHS',
  湄洲湾:'MZ湾', 东港石化:'DG石化', 东港石油:'DG石油',
  漳州:'Z市', 古雷腾龙:'GL港腾龙', 古雷:'GL', 杜浔:'DX', 浔阳:'XY', 港口村:'GK村', 西林村:'XL村', 下堀村:'XK村',
  枣阳:'ZY市', 宝林山:'BL山', 上海:'SH市', 宝山:'BS', 丰翔路1258号:'FX路', 丰翔路:'FX路', 业绩路:'YJ路',
  广州日报:'G市日报', 广州:'G市', 天河:'TH区', 黄埔:'HP区', 科学城:'KX城', 科学广场:'KX广场',
  车陂:'CB', 珠吉:'ZJ', 员村:'YC村', 大沙地:'DSD', 猎德:'LD', 珠江:'Z江',
  伊春:'YC市', 鹿鸣:'LM', 依吉密河:'YJM河', 呼兰河:'HL河', 松花江:'SH江', 铁力:'TL', 兰西:'LX',
  镇江:'ZJ市', 润扬:'RY', 长江:'C江', 嘉陵江:'JL江', 广元:'GY市', 朝天城区:'CT城区',
  略阳:'LY', 西湾水厂:'XW水厂', 青泥河:'QN河', 东渡河:'DD河', 南河:'N河',
  乐山:'LS市', 五通桥:'WTQ区', 竹根市场:'ZG市场', 天津港:'TJ港', 天津:'TJ市',
  滨海新区:'BH新区', 吉运二道95号:'JY二道', 东疆港区:'DJ港区',
};
for (const [name, alias] of Object.entries(aliases)) {
  if (/[市区]$/.test(alias)) aliases[name + alias.slice(-1)] = alias;
}
const places = new RegExp(Object.keys(aliases).sort((a,b) => b.length-a.length).join('|'), 'g');

function caseDisplay(value) {
  if (typeof value === 'string') {
    if (/^(?:https?:|data:|blob:|\/)/i.test(value)) return value;
    return value.replace(places, match => aliases[match]);
  }
  if (Array.isArray(value)) return value.map(caseDisplay);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) =>
    [key, /^(key|id|path|url|src)$/i.test(key) ? entry : caseDisplay(entry)]));
}
module.exports = { caseDisplay };

