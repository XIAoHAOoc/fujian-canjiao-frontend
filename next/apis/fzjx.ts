// 仿真教学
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

// 获取情景
export async function getEtevent(options) {
  const res = await axios.get(`/event${await queryString(options)}`);
  return res;
}

// 根据情景模拟名称获取情景幕布数据
export async function getSceneByEventName(options) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/scene/getSceneByEventName${await queryString(options)}`
  );
  return res;
}

// 查询情景下幕布
export async function getEventNameDTO(options) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/emulation/getEventNameDTO${await queryString(options)}`
  );
  return res;
}

// 查询情景下幕布下动作
export async function getEventDTOByEventId(options) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/emulation/getEventDTOByEventId${await queryString(options)}`
  );
  return res;
}

// 查询情景下幕布下动作数据
export async function getEmulationBoByEmulationTextQuery(options) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/emulation/getEmulationBoByEmulationTextQuery${await queryString(
      options
    )}`
  );
  return res;
}

// 教学信息卡管理
export async function getTitleAndValueByIdAndLinkAndAction(options) {
  const res = await jaxios.get(
    `/fuJianCanJiao/d-admin/teaching-information-card/getTitleAndValueByIdAndLinkAndAction${await queryString(
      options
    )}`
  );
  return res;
}
