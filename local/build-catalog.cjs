// Rebuild the editable catalog from the existing entity definitions, without a database connection.
const fs = require('fs');
const path = require('path');
require('dotenv').config();
const { DataSource } = require('typeorm');
const names = {
  Chemical: ['环境风险物质', '基础资料'], Event: ['污染典型情景', '基础资料'], Emulation: ['事故案例', '基础资料'],
  EmergencyPlan: ['应急预案', '基础资料'], EnvironmentalLaw: ['法律法规标准', '基础资料'], FzjxTeachingInformationCard: ['教学信息卡', '基础资料'],
  YjfzEventType: ['事件类型', '字典配置'], YjfzEventFeatures: ['事件特征', '字典配置'],
  ScjxMonitoringSubstances: ['监测物质', '监测字典'], ScjxMonitoringSubstancesColour: ['颜色特征', '监测字典'],
  ScjxMonitoringSubstancesSampling: ['采样方法', '监测字典'], ScjxMonitoringSubstancesSmell: ['气味特征', '监测字典'], ScjxMonitoringSubstancesWay: ['检测方法', '监测字典'],
  YjzyCompany: ['企业', '应急资源'], YjzyEmergenciesAgencie: ['应急机构', '应急资源'], YjzyEmergenciesFacility: ['应急设施', '应急资源'],
  YjzyEmergenciesTeam: ['应急队伍', '应急资源'], YjzyEmergenciesWarehouse: ['应急仓库', '应急资源'], YjzyEmergencySuppliesEquipment: ['应急物资', '应急资源'],
  YjzyEmergencyVenue: ['应急场所', '应急资源'], YjzyExpert: ['专家信息', '应急资源'], YjzyExpertResources: ['专家资源', '应急资源'],
  YjzyMonitoringEquipment: ['监测设备', '应急资源'], YjzyMoveDevice: ['移动设备', '应急资源'], YjzyPollution: ['污染源', '应急资源'],
  YjzyRisk: ['风险源', '应急资源'], YjzySensitivePoint: ['敏感点', '应急资源']
};
const key = name => name.replace(/([A-Z])/g, (c, _, i) => (i ? '-' : '') + c.toLowerCase());
async function main() {
  const source = new DataSource({ type: 'mariadb', database: 'unused', entities: [path.resolve('dist/src/entities/**/*.js'), path.resolve('dist/src/modules/crud/entities/**/*.js')] });
  await source.buildMetadatas();
  const catalog = source.entityMetadatas.filter(m => names[m.name]).map(m => ({
    key: key(m.name), name: names[m.name][0], group: names[m.name][1], source: m.name,
    fields: m.columns.filter(c => !c.isPrimary && !c.isGenerated && !c.isCreateDate && !c.isUpdateDate && !c.isDeleteDate).map(c => {
      const type = typeof c.type === 'function' ? c.type.name.toLowerCase() : c.type;
      const field = { key: c.propertyName, label: (c.comment || c.propertyName).replace(/[~\r\n]/g, '').trim(),
        type: c.propertyName === 'lon' || c.propertyName === 'lat' ? 'number' : c.type === Boolean || type === 'boolean' || type === 'tinyint' && c.width === 1 ? 'boolean' : /^(int|bigint|smallint|mediumint|tinyint|number)$/.test(type) ? 'integer' : /decimal|float|double|numeric/.test(type) ? 'number' : /date|time/.test(type) ? 'datetime' : /json/.test(type) ? 'json' : 'text',
        required: !c.isNullable && c.default === undefined, maxLength: Number(c.length) || (/text|json/.test(type) ? 10000 : 1000) };
      const relation = m.relations.find(r => names[r.inverseEntityMetadata.name] && r.joinColumns.some(j => j.propertyName === c.propertyName));
      if (relation) { field.type = 'reference'; field.target = key(relation.inverseEntityMetadata.name); }
      return field;
    })
  }));
  fs.writeFileSync(path.join(__dirname, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
  console.log(`Catalog generated: ${catalog.length} types / ${catalog.reduce((n, c) => n + c.fields.length, 0)} source fields`);
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
