function hasPollutantRoles(definition) {
  return !!definition.steps.find(step => step.id === 'projects')?.fields
    .find(field => field.key === 'projects')?.columns.some(column => column.key === 'role');
}

// The form retains all pollutant sources. Business points measure a project once per medium.
function planProjects(definition, rows) {
  if (!hasPollutantRoles(definition)) return rows;
  const groups = new Map();
  for (const { medium, project, unit, role, pollutant } of rows) {
    if (!medium || !project) continue;
    const key = JSON.stringify([medium, project]);
    if (!groups.has(key)) groups.set(key, { medium, project, units: [], sources: [] });
    const group = groups.get(key);
    if (unit && !group.units.includes(unit)) group.units.push(unit);
    if (pollutant && !group.sources.some(source => source.role === role && source.pollutant === pollutant)) {
      group.sources.push({ role, pollutant });
    }
  }
  return [...groups.values()].map(group => ({ ...group, unit: group.units[0] }));
}

const monitoringPhases = ['初期', '中期', '后期'];
const coreMonitoringMedia = ['大气', '地表水'];
const frequencyPresets = [
  { value: 60, label: '1 小时 / 次' }, { value: 120, label: '2 小时 / 次' }, { value: 1440, label: '1 天 / 次' }
];

function planSchedule(data) {
  const settings = data.frequency;
  const points = data.points?.points || [];
  if (!Array.isArray(settings?.stages)) return { points, frequencies: settings?.frequencies || [], phase: settings?.phase };
  const decisions = settings.stages.find(stage => stage.phase === settings.phase)?.frequencies || [];
  const excludedMedia = new Set(decisions.filter(row => row.decision === '不监测').map(row => row.medium));
  return {
    phase: settings.phase,
    points: points.filter(point => !excludedMedia.has(point.medium)),
    frequencies: decisions.filter(row => row.decision === '监测')
  };
}

function planSummary(definition, data) {
  const { points, frequencies, phase } = planSchedule(data);
  const projects = planProjects(definition, data.projects?.projects || []);
  const methods = data.methods?.methods || [];
  const issues = [];
  const issue = (step, message) => issues.push({ step, message });
  if (!phase) issue('frequency', '请选择本方案采用的事故阶段');
  if (!points.length) issue('points', '请添加本阶段需要监测的点位');
  const rows = [];
  points.forEach((point, i) => {
    const pointProjects = projects.filter(project => project.medium === point.medium);
    const frequency = frequencies.find(row => row.medium === point.medium);
    if (!pointProjects.length) issue('projects', `${point.name || '未命名点位'}缺少监测项目`);
    if (!frequency?.minutes) issue('frequency', `${point.name || '未命名点位'}缺少监测频次`);
    pointProjects.forEach((project, j) => {
      const method = methods.find(row => row.project === project.project);
      if (!method?.method || !method?.reference) issue('methods', `${project.project}缺少监测方法或依据`);
      if (project.units?.length > 1) issue('projects', `${point.medium}的${project.project}存在单位冲突`);
      if (!project.unit) issue('projects', `${project.project}缺少单位`);
      rows.push({
        key: `${i}-${j}`, point: point.name, medium: point.medium, lon: point.lon, lat: point.lat,
        project: project.project, unit: project.units?.length > 1 ? '单位冲突' : project.unit,
        source: project.sources?.map(source => `${source.role || '待分类'}：${source.pollutant}`).join('；') || project.pollutant,
        method: method?.method, reference: method?.reference, minutes: frequency?.minutes, basis: frequency?.basis
      });
    });
  });
  return { phase, rows, issues: issues.filter((item, i) => issues.findIndex(other => other.message === item.message && other.step === item.step) === i) };
}

module.exports = { hasPollutantRoles, planProjects, monitoringPhases, coreMonitoringMedia, frequencyPresets, planSchedule, planSummary };
