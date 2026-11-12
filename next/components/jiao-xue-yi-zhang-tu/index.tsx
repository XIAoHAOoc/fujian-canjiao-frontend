import React, { useEffect, useState, useRef, Fragment } from 'react';
import style from './index.module.css';
import { Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import LayersMangement from '../common/kml/LayersMangement.jsx';
import ShowCoordinates from '../common/kml/ShowCoordinates.jsx';

const FjcjJiaoXueAPicture = (props) => {
  const Textbox = (props) => {
    let { width = 230, hightlight = false } = props;
    let points = `20 0 ${width} 0 ${width - 20} 40 0 40 20 0`;
    let ddd = props.color || '#005A99';
    let color = hightlight ? '#0096ff' : ddd;

    return (
      <svg viewBox={`0 0 ${width} 40`} height={40}>
        <defs>
          <filter id="a" x="-3.5" y="-20" width="107" height="140" name="filter-2">
            <feGaussianBlur result="shadowBlurInner1" stdDeviation="8" in="SourceAlpha" />
            <feOffset result="shadowOffsetInner1" in="shadowBlurInner1" />
            <feComposite
              result="shadowInnerInner1"
              operator="arithmetic"
              k2="-1"
              k3="1"
              in="shadowOffsetInner1"
              in2="SourceAlpha"
            />
            <feColorMatrix
              values="0 0 0 0 0 0 0 0 0 0.59 0 0 0 0 1 0 0 0 1 0"
              in="shadowInnerInner1"
            />
          </filter>
        </defs>
        <polygon
          points={points}
          style={{ fill: color, fillOpacity: 0.30000001192092896, fillRule: 'evenodd' }}
        />
        {hightlight && (
          <g style={{ filter: 'url(#a)' }}>
            <polygon points={points} style={{ fillRule: 'evenodd' }} />
          </g>
        )}
        <path d={`M${points}z`} style={{ fill: 'none', stroke: color }} />
        <text
          x="50%"
          y="50%"
          style={{ dominantBaseline: 'middle', textAnchor: 'middle', fill: '#fff' }}
        >
          {props.text}
        </text>
      </svg>
    );
  };

  const [selected, setSelected] = useState(1);
  const navigate = useNavigate();
  const menusItems = [
    { id: 1, name: '福江区' },
    { id: 2, name: '近海区' }
  ];

  const tabMenusItems = [
    { id: 1, name: '环境应急辅助' },
    { id: 2, name: '视频会商' },
    { id: 3, name: '模拟扩散' }
  ];

  const choiceModules = (e, type) => {
    setSelected(type);
    let location = [];
    if (type == 1) {
      location = [119.30845466, 26.02760201];
    } else {
      location = [117.606824, 23.850376];
    }
    window.cjMap.animateTo({ center: location, zoom: 14 }, { duration: 5000 });
  };

  const choiceSkip = (id) => {
    if (id == 1) {
      navigate('/hjyjfz/yjzydd');
    } else if (id == 2) {
      //navigate('/hjyjjcsphs/yjhs');
      navigate('/hjyjjcsphs/sssj');
    } else {
      navigate('/hjyjxyscjx/wrwksty');
    }
  };

  return (
    <div className={style['container']}>
      <div className={style['left-import']}>
        <LayersMangement width={450} />
      </div>
      <div className={style['middle-btn']}>
        {tabMenusItems.map((item) => (
          <div
            className={style['btn-style']}
            key={item.id}
            onClick={() => {
              choiceSkip(item.id);
            }}
          >
            {item.name}
          </div>
        ))}
      </div>
      <div className={style['right-tip']}>
        <div className={style['right-button']}>
          {menusItems.map((item) => (
            <div
              key={item.id}
              onClick={(e) => {
                choiceModules(e, item.id);
              }}
              className={style['dataLayers']}
            >
              <Textbox width={180} text={`${item.name}`} hightlight={selected === item.id} />
            </div>
          ))}
        </div>
        <div className={style['right-marker']}>
          <ShowCoordinates data={{ eventMenu: { open: true } }} />
        </div>
      </div>
    </div>
  );
};

export default FjcjJiaoXueAPicture;
