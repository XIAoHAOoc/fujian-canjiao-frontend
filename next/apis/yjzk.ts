// 应急开展
import jaxios from '@jaxios';
import axios from '@axios';

const queryString = async (params) => {
  let queryString = '';
  const query = { ...params };
  if (query) {
    queryString = Object.entries(query)
      .filter(([k, v]) => v)
      .map(([k, v]) => {
        if (v instanceof Array) {
          return v
            .map((a) => {
              return k + '[]=' + a;
            })
            .join('&');
        } else {
          return k + '=' + v;
        }
      })
      .join('&');
  }
  if (queryString) {
    return '?' + queryString;
  } else {
    return queryString;
  }
};

// 应急开展-监控物质表
export async function getMonitoringSubstances(options) {
  const res = await axios.get(`/scjx-monitoring-substances/list${await queryString(options)}`);
  return res;
}

// 应急开展-监测物质-气味表
export async function getMonitoringSubstancesSmell(options) {
  const res = await axios.get(
    `/scjx-monitoring-substances-smell/list${await queryString(options)}`
  );
  return res;
}

// 应急开展-监测物质-颜色表
export async function getMonitoringSubstancesColour(options) {
  const res = await axios.get(
    `/scjx-monitoring-substances-colour/list${await queryString(options)}`
  );
  return res;
}

// 应急开展-监测方法采样所需容器
export async function getMonitoringSubstancesSampling(options) {
  const res = await axios.get(
    `/scjx-monitoring-substances-sampling/list${await queryString(options)}`
  );
  return res;
}

// 应急开展-监控物质监测方法
export async function getMonitoringSubstancesWay(options) {
  const res = await axios.get(`/scjx-monitoring-substances-way/list${await queryString(options)}`);
  return res;
}

// 应急开展-污染物
export async function getChemical(options) {
  const res = await axios.get(`/chemical/list${await queryString(options)}`);
  return res;
}
