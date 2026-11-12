const reference = require('./isolation-reference.json');
const substances = new Map(reference.substances.map(item => [item.name, item]));

function lookupIsolation(name, leakageType, timeType, windSpeed = reference.windSpeed) {
  if (![1, 2].includes(leakageType) || ![1, 2].includes(timeType)) return null;
  if (!Number.isFinite(windSpeed)) return null;
  const substance = substances.get(name);
  const scenarios = windSpeed === reference.windSpeed ? substance?.scenarios : substance?.windVariants?.[windSpeed];
  const values = scenarios?.[`${leakageType}:${timeType}`];
  return values ? { isolation: values[0], protection: values[1] } : null;
}

function isolationWindSpeeds(name) {
  const substance = substances.get(name);
  if (!substance) return [];
  return [reference.windSpeed, ...Object.keys(substance.windVariants ?? {}).map(Number)].sort((a, b) => a - b);
}

module.exports = { reference, lookupIsolation, isolationWindSpeeds };
