//智能应急预案
import IconButton from '@material-ui/core/IconButton';
import CloseIcon from '@material-ui/icons/Close';
import { message } from 'antd';
import React, { useEffect, useState } from 'react';
import EventTitle from './EventTitle.jsx';
import style from './emergencyPlan.module.css';
import Select from './select.jsx';
import getConfig from 'next/config';
import dataListNew from './dataList.json';
const { publicRuntimeConfig } = getConfig();

const Item = (props) => {
  return (
    <div
      style={{
        backgroundImage: props.heightLight
          ? 'url(' + `${publicRuntimeConfig.basePath}/icon/background0.png` + ')'
          : 'url(' + `${publicRuntimeConfig.basePath}/icon/background1.png` + ')',
        backgroundSize: `100% 100%`,
        backgroundRepeat: 'no-repeat',
        width: 182,
        height: 38,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 4,
        marginLeft: '40px',
        marginTop: 24
      }}
    >
      <div style={{ color: '#fff' }}>{props.name}</div>
    </div>
  );
};

const EmergencyPlan = (props) => {
  let event = props.data;
  const [isopen, setisopen] = useState(false);
  const [selected, setSelected] = useState('');
  const [company, setcompany] = useState([]);
  const [companyList, setcompanyList] = useState([]);
  const [dataList, setdataList] = useState([]);
  const [imglist, setimglist] = useState([]);
  const [page, setpage] = useState(0);
  const [planList, setplanList] = useState([]);
  const [plan, setplan] = useState([]);
  const [allplan, setallplan] = useState([]);
  const [pdfUrl, setpdfUrl] = useState(`${publicRuntimeConfig.basePath}/icon/1.png`);
  const [fliename, setfliename] = useState();

  useEffect(() => {
    init();
  }, props);

  async function init() {
    setcompanyList(dataListNew);

    let dataddd = dataListNew.filter((d) => {
      return d.properties.name == props.data.emergencyCompanyName;
    })[0];
    let data = [
      {
        id: '586deb1d-2e4b-4c12-9c21-f06695b02cd7',
        type: 1,
        overview: '潍坊硕邑化学环境突发事件应急预案-2018',
        recordStatus: true,
        time: '2018-09-25',
        leader: '孙振宇',
        contactInformation: '13601353920',
        companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
        riskLevel: '重大',
        companyPlanType: {
          id: 1,
          name: '综合预案'
        },
        company: {
          id: '60624549-e8ca-46b3-994b-d71afcaff511',
          name: '潍坊硕邑化学有限公司'
        }
      }
    ];
    if (data?.length > 0) {
      setallplan(data);
      let listnew = [];
      data?.map((d) => {
        listnew.push(d.overview);
      });
      setplanList(listnew);
      chooseLv('', '', 0, data);
    }
    setcompany(dataddd);
    setcompanyList([dataddd]);
  }

  async function chooseLv(e, list, index, init1 = 0) {
    setplan(init1 != 0 ? init1[index] : allplan[index]);
    setfliename('');
    let data = [
      {
        id: '3181cd82-7a12-40e3-bf6a-f61a949ba58a',
        theme: '组织体系和职责',
        keywords: '',
        type: 1,
        companyPlanId: '586deb1d-2e4b-4c12-9c21-f06695b02cd7',
        files: [
          {
            id: '501b8501-c3ab-4f06-b969-5dc6a463e8d0',
            name: '1 组织体系和职责.pdf',
            mimetype: null,
            size: null,
            kind: 2,
            type: 1,
            url: null,
            path: 'static/other/1 组织体系和职责-20210828174657.pdf',
            depth: 0,
            relationId: '3181cd82-7a12-40e3-bf6a-f61a949ba58a',
            utime: '2021-08-28T09:52:46.626Z',
            birthtime: null,
            mtime: null,
            renameable: null,
            editable: null,
            uploadable: null,
            deleteable: null
          }
        ]
      }
    ];
    setdataList(data);
    setimglist([data[0]?.files[0]]);
    if (data[0]?.files) {
      setisopen(true);
    } else {
      message.error('暂无数据');
    }
    setpage(0);
    if (data[0]?.files[0]?.path.split('.')[1]) {
      setfliename(data[0].files[0].name);
    }
    setSelected('组织体系与职责');
    setfliename(data[0]?.files[index].name);
  }

  //选择公司
  async function chooseCompany(e, list, index) {
    setcompany(companyList[index]);
    let data = [
      {
        id: '586deb1d-2e4b-4c12-9c21-f06695b02cd7',
        type: 1,
        overview: '潍坊硕邑化学环境突发事件应急预案-2018',
        recordStatus: true,
        time: '2018-09-25',
        leader: '孙振宇',
        contactInformation: '13601353920',
        companyId: '60624549-e8ca-46b3-994b-d71afcaff511',
        riskLevel: '重大',
        companyPlanType: {
          id: 1,
          name: '综合预案'
        },
        company: {
          id: '60624549-e8ca-46b3-994b-d71afcaff511',
          name: '潍坊硕邑化学有限公司'
        }
      }
    ];
    if (data?.length > 0) {
      setallplan(data);
      let listnew = [];
      data?.map((d) => {
        listnew.push(d.overview);
      });
      setplanList(listnew);
      chooseLv(e, list, 0);
    }
  }
  //加载内容
  async function chooseModel(type) {
    setpdfUrl(`${publicRuntimeConfig.basePath}/icon/${type}.png`);
  }

  function chooseimg(index) {
    if (dataList[0]?.files[index]) {
      setimglist([dataList[0].files[index]]);
      if (dataList[0].files[index]?.path.split('.')[1]) {
        setfliename(dataList[0].files[index].name);
      }
    }
  }

  function addpage() {
    let t = page;
    let newpage = t + 1;
    if (newpage > dataList[0].files.length - 1) {
      message.error('已经是最后一个文件');
    } else {
      chooseimg(newpage);
      setpage(newpage);
    }
  }

  function reducepage() {
    let t = page;
    let newpage = t - 1;
    if (newpage < 0) {
      message.error('已经是第一个文件');
    } else {
      chooseimg(newpage);
      setpage(newpage);
    }
  }
  return (
    <div
      style={{
        width: 500,
        height: 720,
        background: 'rgba(23, 36, 46, 0.7)',
        borderRadius: 6
      }}
      className={style.content}
    >
      <EventTitle name={`${'安达XX工业气体有限公司'}-${event?.name}`} />

      <div style={{ display: 'flex', alignItems: 'center' }}>
        <span className={style.title}>事故企业：</span>
        <Select
          style={{
            width: 370,
            height: 34,
            border: '1px solid #fff',
            background: 'rgba(5, 24, 51, 0)'
          }}
          nameList={companyList?.map((d) => {
            return <span>{'安达XX工业气体有限公司'}</span>;
          })}
          handleMenuClick={chooseCompany}
          value={'安达XX工业气体有限公司'}
          initSelect={props.data.emergencyCompanyName}
        />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', marginTop: 5 }}>
        <span className={style.title}>应急预案：</span>
        <Select
          style={{
            width: 370,
            height: 34,
            border: '1px solid  #fff',
            background: 'rgba(5, 24, 51, 0)'
          }}
          initSelect={planList[0]}
          nameList={planList?.map((d) => {
            return <span>{'安达XX工业气体环境突发事件应急预案-2018'}</span>;
          })}
          handleMenuClick={chooseLv}
        />
      </div>

      <div
        style={{
          width: 460,
          height: 1,
          border: '1px solid rgba(143, 177, 204, 0.3)',
          marginTop: 20,
          marginLeft: 20
        }}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap' }}>
        <div
          onClick={() => {
            setSelected('组织体系与职责');
            chooseModel(1);
          }}
          onMouseOver={(e) => {
            e.target.style.cursor = 'pointer';
          }}
        >
          <Item name={'组织体系与职责'} heightLight={selected == '组织体系与职责'} />
        </div>
        <div
          onClick={() => {
            setSelected('预防与预警机制');
            chooseModel(2);
          }}
          onMouseOver={(e) => {
            e.target.style.cursor = 'pointer';
          }}
        >
          <Item name={'预防与预警机制'} heightLight={selected == '预防与预警机制'} />
        </div>
        <div
          onClick={() => {
            setSelected('应急响应机制');
            chooseModel(3);
          }}
          onMouseOver={(e) => {
            e.target.style.cursor = 'pointer';
          }}
        >
          <Item name={'应急响应机制'} heightLight={selected == '应急响应机制'} />
        </div>
        <div
          onClick={() => {
            setSelected('信息报送机制');
            chooseModel(4);
          }}
          onMouseOver={(e) => {
            e.target.style.cursor = 'pointer';
          }}
        >
          <Item name={'信息报送机制'} heightLight={selected == '信息报送机制'} />
        </div>
        <div
          onClick={() => {
            setSelected('应急处置措施');
            chooseModel(5);
          }}
          onMouseOver={(e) => {
            e.target.style.cursor = 'pointer';
          }}
        >
          <Item name={'应急处置措施'} heightLight={selected == '应急处置措施'} />
        </div>
        <div
          onClick={() => {
            setSelected('应急监测');
            chooseModel(6);
          }}
          onMouseOver={(e) => {
            e.target.style.cursor = 'pointer';
          }}
        >
          <Item name={'应急监测'} heightLight={selected == '应急监测'} />
        </div>
        <div
          onClick={() => {
            setSelected('应急终止');
            chooseModel(7);
          }}
          onMouseOver={(e) => {
            e.target.style.cursor = 'pointer';
          }}
        >
          <Item name={'应急终止'} heightLight={selected == '应急终止'} />
        </div>
        <div
          onClick={() => {
            setSelected('善后措施');
            chooseModel(8);
          }}
          onMouseOver={(e) => {
            e.target.style.cursor = 'pointer';
          }}
        >
          <Item name={'善后措施'} heightLight={selected == '善后措施'} />
        </div>
        <div
          onClick={() => {
            setSelected('保障措施');
            chooseModel(9);
          }}
          onMouseOver={(e) => {
            e.target.style.cursor = 'pointer';
          }}
        >
          <Item name={'保障措施'} heightLight={selected == '保障措施'} />
        </div>
      </div>
      {isopen && (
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
          <div style={{ margin: 24 }}>
            <span className={style.titleStyle}>{selected}</span>
          </div>
          <IconButton
            onClick={(e) => {
              setisopen(false);
            }}
            style={{ position: 'absolute', right: 1, top: 0 }}
          >
            <CloseIcon fontSize="small" style={{ color: 'rgb(252,87,87)' }} />
          </IconButton>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}></div>
          <div
            className={style.img}
            style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}
          >
            <div style={{ width: '860px', height: 620 }}>
              <img
                style={{
                  width: '90%',
                  height: '90%',
                  margin: '10px 20px'
                }}
                src={pdfUrl}
              ></img>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmergencyPlan;
