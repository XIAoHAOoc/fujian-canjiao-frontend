const stages = [
  { id: 'initial', title: '事故初期' },
  { id: 'middle', title: '事故中期' },
  { id: 'late', title: '事故后期' },
];
const noModel = '不使用';
const modelFields = { air: 'airModel', water: 'waterModel' };
const selectedModels = (data, phase) => data[phase + '-selection'] || {};

function phaseFields(step, data) {
  if (!step.phase) return step.fields;
  const models = selectedModels(data, step.phase);
  return step.fields.filter(field => {
    if (!field.modelMedium) return true;
    const model = models[modelFields[field.modelMedium]];
    return model && model !== noModel && (!field.modelChoice || field.modelChoice === model);
  });
}

function previousPhaseValues(step, data, completed) {
  if (!['selection', 'parameters', 'results'].includes(step.part)) return null;
  const previous = stages[stages.findIndex(stage => stage.id === step.phase) - 1];
  if (!previous) return null;
  const sourceId = previous.id + '-' + step.part;
  if (!completed.includes(sourceId) || !data[sourceId]) return null;
  const source = data[sourceId];
  if (step.part === 'selection') return { title: previous.title, values: { ...source } };
  const before = selectedModels(data, previous.id);
  const current = selectedModels(data, step.phase);
  const allMatch = Object.values(modelFields).every(key => before[key] === current[key]);
  const entries = phaseFields(step, data).filter(field => {
    if (!Object.hasOwn(source, field.key)) return false;
    return field.modelMedium ? before[modelFields[field.modelMedium]] === current[modelFields[field.modelMedium]] : allMatch;
  }).map(field => [field.key, source[field.key]]);
  return entries.length ? { title: previous.title, values: Object.fromEntries(entries) } : null;
}

const previewFileLimit = 2 * 1024 * 1024;

async function previewMonitoringWorkbook(buffer) {
  const fail = message => { throw Object.assign(new Error(message), { status: 400 }); };
  if (buffer.length > previewFileLimit) fail('监测 Excel 文件不能超过 2 MB');
  let zip;
  try { zip = await require('jszip').loadAsync(buffer); }
  catch { fail('监测文件不是有效的 Excel 工作簿'); }
  const entries = Object.values(zip.files).filter(file => !file.dir);
  if (!zip.file('xl/workbook.xml') || !zip.file('[Content_Types].xml')) fail('监测文件不是有效的 .xlsx 工作簿');
  if (entries.length > 150 || entries.reduce((sum, entry) => sum + (entry._data?.uncompressedSize ?? Infinity), 0) > 12 * 1024 * 1024) {
    fail('工作簿展开内容过大，请拆分后再上传');
  }
  const workbook = new (require('exceljs').Workbook)();
  try { await workbook.xlsx.load(buffer); }
  catch { fail('无法读取监测工作簿，请检查 Excel 格式'); }
  if (!workbook.worksheets.length) fail('监测工作簿没有可读取的工作表');
  return {
    sheetCount: workbook.worksheets.length,
    sheets: workbook.worksheets.slice(0, 6).map(sheet => ({
      name: sheet.name,
      rowCount: sheet.actualRowCount,
      rows: sheet.getRows(1, Math.min(sheet.rowCount, 25))?.map(row => ({
        number: row.number,
        cells: Array.from({ length: Math.min(sheet.columnCount, 12) }, (_, i) => {
          const cell = row.getCell(i + 1);
          return (cell.formula ? `=${cell.formula}` : cell.text).slice(0, 250);
        }),
      })) || [],
    })),
  };
}

module.exports = { stages, noModel, modelFields, phaseFields, previousPhaseValues, previewFileLimit, previewMonitoringWorkbook };
