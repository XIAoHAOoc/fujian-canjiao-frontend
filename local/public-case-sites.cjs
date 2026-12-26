const sources = {
  luming: 'https://www.mee.gov.cn/ywgz/hjyj/yjxy/202105/t20210520_833709.shtml',
  zhenjiang: 'https://www.mee.gov.cn/gkml/hbb/bgth/201204/t20120401_225631.htm',
  jialing: 'https://www.mee.gov.cn/ywgz/hjyj/yjxy/202107/t20210716_847470.shtml',
  wutongqiao: 'https://m.top.cnr.cn/sogoudh/wzy/20200822/t20200822_525222333.html',
  tianjin: 'https://www.mem.gov.cn/gk/sgcc/tbzdsgdcbg/2016/201602/P020190415543917598002.pdf',
};

const regions = {
  [sources.luming]: [
    ['铁力城区', [128.0257, 46.9842], 'https://mapcarta.com/16414558', 13, '沿河城市与供水保护的区域参照。'],
    ['兰西城区', [126.2814, 46.2536], 'https://mapcarta.com/16418130', 13, '调查报告提及兰西河段的跟踪监测。此处标记城区。'],
  ],
  [sources.zhenjiang]: [
    ['镇江城市原点', [119.43795, 32.21833], 'https://mapcarta.com/N12830386473', 13, '用于定位镇江城区与长江的相对位置。'],
    ['润扬长江大桥南桥', [119.362796, 32.20861], 'https://upc.pbs.bridgemeister.com/list.php?crossing=Yangtze+River&type=crossing', 13, '长江镇江段的桥梁参照。'],
  ],
  [sources.jialing]: [
    ['广元市区', [105.83, 32.45], 'https://ungegn.un.org/dashboard/cities/details?id=2048', 12, '用于定位嘉陵江进入四川后的城市河段。'],
    ['朝天城区', [105.8801, 32.6524], 'https://mapcarta.com/25631494', 12, '用于观察广元北部嘉陵江河谷与城区的相对位置。'],
    ['略阳站', [106.14191, 33.33284], 'https://mapcarta.com/N2324653292', 13, '略阳城区的地理参照，可与报告中的东渡河支流关系对照。'],
  ],
  [sources.wutongqiao]: [
    ['五通桥城区', [103.8157, 29.40976], 'https://mapcarta.com/W934548851', 14, '以区政府所在位置作为城区地理参照。'],
    ['竹根市场', [103.81323, 29.40623], 'https://mapcarta.com/W1363073713', 14, '用于讨论城区受体的公共地标。'],
  ],
  [sources.tianjin]: [
    ['天津港瑞海公司原危险品仓库', [117.736567, 39.039717], sources.tianjin, 15, '位置取自调查报告第一节公布的吉运二道95号坐标，用于对照报告的地理方位图。'],
    ['东疆港区', [117.77386, 39.03335], 'https://mapcarta.com/W476319380', 13, '港区的地理参照，用于阅读报告中对事故中心区和近海环境的分项评估。'],
  ],
};

function publicCaseMapPoints(sourceUrl, stage) {
  const sites = regions[sourceUrl];
  if (!sites) return [];
  const showSecondSite = ['find', 'control', 'emergency'].includes(stage?.key);
  return (showSecondSite ? sites : sites.slice(0, 1)).map(([name, coordinate, source, maxZoom, note]) => ({
    key: name, name, coordinate, maxZoom, source, note, evidenceSource: sourceUrl,
    kind: '地理参照',
    locationNote: '此标记用于地图定位。现场泄漏点、历史采样点和撤离路线须依据各自的现场记录核实。',
    actions: [], photos: [],
  }));
}

const hasPublicCaseSites = sourceUrl => Object.hasOwn(regions, sourceUrl);

module.exports = { sources, publicCaseMapPoints, hasPublicCaseSites };
