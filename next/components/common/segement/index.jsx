import { Segmented } from 'antd';
import _ from 'lodash';
import { useEffect, useState } from 'react';
import style from './index.module.css';

/* 
@params list = [
    {
        id,
        name: '',
        options: [
            {
                id,
                label,
                value,
                icon,
                disabled,
                className
            }
        ]
    }
]

@params onChange = (current) => {

}

*/
const Segement = props => {
  const [current, setCurrent] = useState({});

  const onChange = (val, target) => {
    setCurrent(pre => {
      let a = { ...pre };
      a[target?.name] = val;
      return a;
    });
  };
  useEffect(() => {
    if (_.isEmpty(current)) return;

    props?.onChange(current);
  }, [current]);

  const renderSegement = () => {
    return props?.list?.map((item, i) => {
      return (
        <div key={item?.id || i} className="segment-item hb_scroll_x">
          <Segmented options={item?.options} {...item?.attrs} onChange={val => onChange(val, item)}></Segmented>
        </div>
      );
    });
  };
  return <div className={`${style['index']} ${props?.className}`}>{renderSegement()}</div>;
};

export default Segement;
