//事故区域信息
import { fetchFiles } from '@api/index';
import IconButton from '@material-ui/core/IconButton';
import CloseIcon from '@material-ui/icons/Close';
import { Table } from 'antd';
import * as maptalks from 'maptalks';
import React, { useEffect, useState } from 'react';
import style from './accidentArea.module.css';
import EventTitle from './EventTitle.jsx';
import getConfig from 'next/config';
import dataList from './dataList.json';
const { publicRuntimeConfig } = getConfig();

const Item = (props) => {
  return (
    <div
      style={{
        width: 182,
        height: 38,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 4,
        margin: '10px 0px 10px 45px',
        backgroundImage: props.heightLight
          ? 'url(' + `${publicRuntimeConfig.basePath}/icon/background0.png` + ')'
          : 'url(' + `${publicRuntimeConfig.basePath}/icon/background1.png` + ')',
        backgroundSize: `100% 100%`,
        backgroundRepeat: 'no-repeat'
      }}
    >
      <div style={{ color: '#fff' }}>{props.name}</div>
    </div>
  );
};

const AccidentArea = (props) => {
  let event = props.data;
  let itemList = [
    {
      name: '企业基础信息',
      type: 'tables',
      keyWork: ''
    },
    {
      name: '环境功能区',
      type: 'other',
      keyWork: 'functional'
    },
    {
      name: '环境风险物质',
      type: 'table',
      keyWork: 'chemicalplaces/plan'
    },
    {
      name: '周边环境风险受体',
      type: 'table',
      keyWork: 'sensitives'
    },
    {
      name: '环境风险防范措施',
      type: 'other',
      keyWork: 'preventionMeasures'
    },
    {
      name: '环境风险单元',
      type: 'table',
      keyWork: 'place/reserves'
    },
    {
      name: '历史事故分析',
      type: 'table',
      keyWork: 'accidents'
    },
    {
      name: '应急处置卡片',
      type: 'other',
      keyWork: 'emergencyDisposal'
    }
  ];
  const [isopen, setisopen] = useState('');
  const [imglist, setimglist] = useState('');
  const [selectType, setSelectType] = useState(event?.type == 1 ? 'area' : 'company');
  const [selected, setSelected] = useState('');
  const [company, setcompany] = useState([]);
  const [tableColumns, settableColumns] = useState([]);
  const [tableData, settableData] = useState([]);
  const [pdfUrl, setpdfUrl] = useState();
  useEffect(() => {
    setCompanydata();

    return () => {
      let map = window.cjMap;
      let layers = map.getLayers();
      for (let i = 0; i < layers.length; i++) {
        const layer = layers[i];
        if (layer._id === 'AccidentArea') {
          let markers = layer.userData;
          markers.map((m) => m.remove());
          map.removeLayer(layer);
        }
      }
      map.removeLayer('AccidentArea');
    };
  }, props);

  useEffect(() => {
    const cleanup = () => {
      window.cjMap.getLayer('main').userData[0].remove();
      window.cjMap.getLayer('main').clear();
    };

    return () => {
      cleanup();
    };
  }, []);

  async function setCompanydata() {
    let ddd = dataList.filter((d) => {
      return d.properties.name == event?.emergencyCompanyName;
    })[0];
    setcompany(ddd);
    let map = window.cjMap;
    let layer = window.cjMap.getLayer('main');
    layer.userData = [];
    let spoint = drawPoint(
      'company',
      [119.30807143, 26.029079],
      ddd.properties,
      `${publicRuntimeConfig.basePath}/icon/company_-1.png`
    );
    layer.addGeometry(spoint);
    var circle = new maptalks.Circle([119.30807143, 26.029079], 300, {
      symbol: {
        lineColor: '#ff0000',
        lineWidth: 2,
        polygonFill: '#1bbc9b',
        polygonOpacity: 0.0
      }
    });
    layer.addGeometry(circle);
    event?.emergencyFacList.map((d, i) => {
      let mark = new maptalks.ui.UIMarker([119.30807143, 26.029079], {
        name: 'noxiousStation',
        draggable: false,
        single: false,
        dx: 60,
        dy: i * 40 - 40,
        content: `<div>
          <span style="
          display: flex;
          font-size:16px;
          color:#fff;
          display:flex;
          justify-content: center;
          align-items: center;
          background: rgba(0, 128, 255, 0.9);
          height: 30px;
          width:50px;
          display: flex;
          border-radius: 6px;
          margin: '20px 10px';"> ${'氯乙烯'}</span>
         </div>`
      }).addTo(map);
      layer.userData.push(mark);
    });
  }

  function drawPoint(name, coord, properties, icon) {
    let mark = new maptalks.Marker(coord, {
      name: 'marker',
      userData: properties.properties,
      symbol: {
        // 站点名称
        textFaceName: 'sans-serif',
        textName: '安达XX工业气体有限公司',
        textFill: '#fff',
        textHorizontalAlignment: 'center',
        textVerticalAlignment: 'top',
        textDy: icon ? -23 : 0,
        textHaloFill: '#000',
        textHaloRadius: 1.1,
        markerFile: icon,
        markerWidth: 20,
        markerHeight: 25
      },
      zIndex: 10
    })
      .on('mouseenter', function (e) {
        e.target.updateSymbol({
          textFill: '#aecff4'
        });
      })
      .on('mouseout', function (e) {
        e.target.updateSymbol({
          textFill: '#fff'
        });
      })
      .on('click', function (e) {
        setisopen('tables');
      });
    return mark;
  }

  async function click(data) {
    if (data.type == 'gis') {
      companydata();
      setisopen('gis');
    } else if (data.type == 'other') {
      let url = '';
      if (data.keyWork == 'functional') {
        url = 'funcArea.png';
      } else if (data.keyWork == 'preventionMeasures') {
        url = 'funcDispose.png';
      }
      setimglist(url);
      setisopen('other');
    } else if (data.type == 'tables') {
      setisopen('tables');
    } else if (data.type == 'table') {
      if (data.keyWork !== 'place/reserves') {
        let list1 = [
          {
            title: '所属企业',
            dataIndex: ['company', 'name'],
            key: 'companyName',
            type: 'uuid',
            pk: 'companyId'
          },
          {
            title: '风险物质种类',
            dataIndex: ['companyChemical', 'name'],
            key: 'companyChemicalName',
            pk: 'companyChemicalId'
          },
          {
            title: '关联环境风险单元',
            dataIndex: ['companyPlace', 'name'],
            key: 'companyPlaceName',
            type: 'uuid',
            pk: 'companyPlaceId'
          },
          {
            title: '工艺流程',
            dataIndex: ['companyProductionProcess', 'name'],
            key: 'companyProductionProcessName'
          },
          {
            title: '最大存储量',
            dataIndex: 'maxReserves',
            key: 'maxReserves'
          },
          {
            title: '临界值',
            dataIndex: 'criticalValue',
            key: 'criticalValue'
          },
          {
            title: '单位',
            dataIndex: 'unit',
            key: 'unit'
          },
          {
            title: '风险物质Q值',
            dataIndex: 'q',
            key: 'q'
          },
          {
            title: '风险级别',
            dataIndex: 'riskLevel',
            key: 'riskLevel'
          },
          {
            title: '楼层',
            dataIndex: 'floor',
            key: 'floor'
          },
          {
            title: '离地高度m',
            dataIndex: 'terrainClearance',
            key: 'terrainClearance'
          },
          {
            title: '主设备名称',
            dataIndex: 'mainDevice',
            key: 'mainDevice',
            pk: 'mainDevice'
          },
          {
            title: '排放类型',
            dataIndex: 'dischargeType',
            key: 'dischargeType'
          }
        ];
        settableColumns(list1);
        let list2 = [
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11149,
            companyPlaceId: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11149,
              name: '聚乙烯'
            },
            companyPlace: {
              id: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
              name: '高性能橡胶制品加工车间（乙类）'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11149,
            companyPlaceId: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11149,
              name: '聚乙烯'
            },
            companyPlace: {
              id: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
              name: '仓库'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11150,
            companyPlaceId: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11150,
              name: '液氯'
            },
            companyPlace: {
              id: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
              name: '高性能橡胶制品加工车间（乙类）'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11150,
            companyPlaceId: 'c3a97c28-3fdd-4294-8008-bae8abc2eda2',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11150,
              name: '液氯'
            },
            companyPlace: {
              id: 'c3a97c28-3fdd-4294-8008-bae8abc2eda2',
              name: '液氯库房'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11151,
            companyPlaceId: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11151,
              name: '二氧化硅'
            },
            companyPlace: {
              id: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
              name: '高性能橡胶制品加工车间（乙类）'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11151,
            companyPlaceId: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11151,
              name: '二氧化硅'
            },
            companyPlace: {
              id: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
              name: '仓库'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11152,
            companyPlaceId: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11152,
              name: '聚乙烯吡咯烷酮'
            },
            companyPlace: {
              id: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
              name: '高性能橡胶制品加工车间（乙类）'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11152,
            companyPlaceId: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11152,
              name: '聚乙烯吡咯烷酮'
            },
            companyPlace: {
              id: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
              name: '仓库'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11153,
            companyPlaceId: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11153,
              name: '硬脂酸钙'
            },
            companyPlace: {
              id: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
              name: '高性能橡胶制品加工车间（乙类）'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11153,
            companyPlaceId: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11153,
              name: '硬脂酸钙'
            },
            companyPlace: {
              id: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
              name: '仓库'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11154,
            companyPlaceId: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11154,
              name: '碳酸钙'
            },
            companyPlace: {
              id: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
              name: '高性能橡胶制品加工车间（乙类）'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11154,
            companyPlaceId: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11154,
              name: '碳酸钙'
            },
            companyPlace: {
              id: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
              name: '仓库'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11155,
            companyPlaceId: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11155,
              name: '硫代硫酸钠'
            },
            companyPlace: {
              id: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
              name: '高性能橡胶制品加工车间（乙类）'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11155,
            companyPlaceId: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11155,
              name: '硫代硫酸钠'
            },
            companyPlace: {
              id: '3bc499fe-cb49-40c7-aef7-30c9bd66d915',
              name: '仓库'
            },
            companyProductionProcess: null
          },
          {
            companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
            companyChemicalId: 11156,
            companyPlaceId: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
            companyProductionProcessId: null,
            maxReserves: null,
            criticalValue: null,
            unit: 't',
            q: null,
            riskLevel: null,
            floor: null,
            terrainClearance: null,
            mainDevice: '',
            dischargeType: null,
            company: {
              id: '60624549-e8ca-46b3-994b-d71afcaff511',
              name: '潍坊硕邑化学有限公司'
            },
            companyChemical: {
              id: 11156,
              name: '氢氧化钠'
            },
            companyPlace: {
              id: '08fa6387-ed2d-4cdb-b8b5-ad99d575c7dd',
              name: '高性能橡胶制品加工车间（乙类）'
            },
            companyProductionProcess: null
          }
        ];
        list2.forEach((obj) => {
          obj.company.name = '安达XX工业气体有限公司';
        });
        settableData(list2);
      } else {
        let Columns = [
          {
            title: '环境风险单元名称',
            align: 'center',
            key: 'name',
            width: 50,
            render: (text, record) => {
              return <span className={style.labelName}>{record.companyPlace.name}</span>;
            }
          },
          {
            title: '风险单元类别',
            align: 'center',
            key: 'type',
            width: 50,
            render: (text, record) => {
              return (
                <span className={style.labelName}>
                  {record.companyPlace.type == 1 ? '生成区域' : '储存区域'}
                </span>
              );
            }
          },
          {
            title: '设计能力/储量',
            align: 'center',
            key: 'capacityReserve',
            dataIndex: 'capacityReserve',
            width: 50
          },
          {
            title: '主要涉及的化学品',
            align: 'center',
            key: 'chemical',
            dataIndex: 'chemical',
            width: 50
          },
          {
            title: '描述(用途、危险特性、曾发生事故等)',
            align: 'center',
            key: 'index',
            dataIndex: 'index',
            width: 50
          }
        ];
        settableData([]);
        settableColumns(Columns);
      }
      setisopen('table');
    }
  }
  return (
    <div
      style={{
        width: 500,
        height: 720,
        backgroundColor: 'rgba(23, 36, 46, 0.7)',
        borderRadius: 5
      }}
    >
      <EventTitle name={`${'安达XX工业气体有限公司'}-${event?.name}`} />
      {selectType == 'company' && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center'
          }}
        >
          <div className={style.node}>
            {itemList.map((d) => {
              return (
                <div
                  onClick={() => {
                    setSelected(d.name);
                    click(d);
                  }}
                  onMouseOver={(e) => {
                    e.target.style.cursor = 'pointer';
                  }}
                >
                  <Item name={d.name} heightLight={selected == d.name} />
                </div>
              );
            })}
          </div>
        </div>
      )}
      {selectType == 'area' && (
        <div
          style={{
            marginTop: 20,
            display: 'flex',
            flexDirection: 'column',
            lineHeight: '40px',
            color: '#fff',
            fontSize: 16
          }}
        >
          <div className={style.tableItem}>
            <span className={style.labelName}>事件点位：</span>
            <div className={style.border}> &nbsp;安达XX工业气体有限公司</div>
          </div>
          <div className={style.tableItem}>
            <span>道路信息：</span>
            <div className={style.border}>&nbsp; {event?.emergencyRoadInformation}</div>
          </div>
          <div className={style.tableItem}>
            <span>事发区域：</span>
            <div className={style.border}>&nbsp; {event?.type == 2 ? '企业' : '区域'}</div>
          </div>
          <div className={style.tableItem}>
            <span>企业名称：</span>
            <div className={style.border}>&nbsp; 安达XX工业气体有限公司</div>
          </div>
          <div className={style.tableItem}>
            <span>企业联系人：</span>
            <div className={style.border}>&nbsp; {event?.emergencyContact}</div>
          </div>
          <div className={style.tableItem}>
            <span>分区：</span>
            <div className={style.border}> &nbsp;{event?.emergencyPartition}</div>
          </div>
          <div className={style.tableItem}>
            <span>装置区/车间：</span>
            <div className={style.border}> &nbsp;{event?.emergencyPlace}</div>
          </div>
          <div className={style.tableItem}>
            <span>工艺单元-设备：</span>
            <div className={style.border}>&nbsp; {}</div>
          </div>
          <div className={style.tableItem}>
            <span>事故物质：</span>
            <div className={style.border}>
              &nbsp;
              {event?.emergencyFacList
                .map((d) => {
                  return `${d.facName}`;
                })
                .join('、')}
            </div>
          </div>
        </div>
      )}
      {isopen == 'other' && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 550,
            width: 'auto',
            height: 720,
            background: 'rgba(23, 36, 46, 0.7)',
            borderRadius: 6
          }}
        >
          <IconButton
            onClick={(e) => {
              setisopen(false);
            }}
            style={{ position: 'absolute', right: 1, top: 0 }}
          >
            <CloseIcon fontSize="small" style={{ color: 'rgb(252,87,87)' }} />
          </IconButton>

          <div style={{ margin: 24 }}>
            <span className={style.titleStyle}>{selected}</span>
          </div>
          <div className={style.img} style={{ display: 'flex', justifyContent: 'center' }}>
            <div
              style={{
                width: '860px',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center'
              }}
            >
              {imglist ? (
                <div>
                  <img
                    style={{
                      width: '90%',
                      height: '90%',
                      margin: '10px 20px'
                    }}
                    src={`${publicRuntimeConfig.basePath}/icon/${imglist}`}
                  ></img>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
      {isopen == 'table' && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 550,
            width: 900,
            height: 720,
            background: 'rgba(23, 36, 46, 0.7)',
            borderRadius: 6
          }}
        >
          <IconButton
            onClick={(e) => {
              setisopen(false);
            }}
            style={{ position: 'absolute', right: 1, top: 0 }}
          >
            <CloseIcon fontSize="small" style={{ color: 'rgb(252,87,87)' }} />
          </IconButton>

          <div style={{ margin: 24 }}>
            <span className={style.titleStyle}>{selected}</span>
          </div>
          <div className={style.img} style={{ display: 'flex', justifyContent: 'center' }}>
            <div className={style.tableStyle} style={{ width: '860px' }}>
              <Table
                columns={tableColumns}
                size="small"
                pagination={false}
                dataSource={tableData}
                rowKey={(d, i) => {
                  return i;
                }}
              />
            </div>
          </div>
        </div>
      )}
      {isopen == 'tables' && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 550,
            width: 900,
            height: 720,
            background: 'rgba(23, 36, 46, 0.7)',
            borderRadius: 6,
            display: 'flex',
            flexDirection: 'column',
            lineHeight: '40px',
            color: '#fff',
            fontSize: 16
          }}
        >
          <IconButton
            onClick={(e) => {
              setisopen(false);
            }}
            style={{ position: 'absolute', right: 1, top: 0 }}
          >
            <CloseIcon fontSize="small" style={{ color: 'rgb(252,87,87)' }} />
          </IconButton>
          <div style={{ margin: 24 }}>
            <span className={style.titleStyle}>企业基础信息</span>
          </div>
          <div className={style.tableItem}>
            <span className={style.labelName}>事件点位：</span>
            <div className={style.border}> &nbsp;安达XX工业气体有限公司</div>
          </div>
          <div className={style.tableItem}>
            <span className={style.labelName}>道路信息：</span>
            <div className={style.border}>&nbsp; {event?.emergencyRoadInformation}</div>
          </div>
          <div className={style.tableItem}>
            <span className={style.labelName}>事发区域：</span>
            <div className={style.border}>&nbsp; {event?.type == 2 ? '企业' : '区域'}</div>
          </div>
          <div className={style.tableItem}>
            <span className={style.labelName}>企业名称：</span>
            <div className={style.border}>&nbsp; 安达XX工业气体有限公司</div>
          </div>
          <div className={style.tableItem}>
            <span className={style.labelName}>企业联系人：</span>
            <div className={style.border}>&nbsp; {event?.emergencyContact}</div>
          </div>
          <div className={style.tableItem}>
            <span className={style.labelName}>装置区/车间：</span>
            <div className={style.border}> &nbsp;{event?.emergencyPlace}</div>
          </div>
          <div className={style.tableItem}>
            <span className={style.labelName}>工艺单元-设备：</span>
            <div className={style.border}>&nbsp; {}</div>
          </div>
          <div className={style.tableItem}>
            <span className={style.labelName}>事故物质：</span>
            <div className={style.border}>
              &nbsp;
              {event?.emergencyFacList
                .map((d) => {
                  return `${d.facName}`;
                })
                .join('、')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccidentArea;
