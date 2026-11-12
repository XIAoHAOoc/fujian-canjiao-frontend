import { Col, Row } from 'antd';
import { DownOutlined, UpOutlined } from '@ant-design/icons';
import React, { useState } from 'react';
import style from './select.module.css';

const _ = require('lodash');
const Select = (props) => {
  const [isShow, setIsShow] = useState(false);
  const [select, setSelect] = useState();
  let initStyle = {
    width: 320,
    height: 34,
    borderStyle: 'solid',
    border: '1px solid rgba(23, 126, 229, 0.6)',
    borderRadius: 2,
    background: 'rgba(23, 126, 229, 0.6)'
  };

  let style1 = _.merge(initStyle, props.style);
  return (
    <div>
      <div
        onClick={() => {
          setIsShow(!isShow);
        }}
        style={style1}
      >
        <div
          style={{
            width: style1.width,
            height: style1.height,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <span style={{ color: '#fff', marginLeft: 10 }}>{select || '请选择'}</span>
          <div style={{ marginRight: 10 }}>
            {isShow ? (
              <UpOutlined style={{ fontSize: '12px', color: '#fff' }} />
            ) : (
              <DownOutlined style={{ fontSize: '12px', color: '#fff' }} />
            )}
          </div>
        </div>
      </div>
      {isShow && (
        <div
          className={style.select}
          style={{
            background: props.menuColor || 'rgb(83,89,130)',
            width: style1.width,
            maxHeight: 100,
            outlineStyle: 'solid',
            outlineColor: 'rgba(4,169,255,1)',
            outlineWidth: '1px',
            position: 'absolute',
            zIndex: 11111,
            overflow: 'auto'
          }}
        >
          {props?.nameList?.length > 0 ? (
            <Row>
              {props.nameList?.map((opt, i) => {
                return (
                  <Col
                    onClick={(e) => {
                      if (props?.handleMenuClick) {
                        props?.handleMenuClick(e, opt, i);
                      }
                      setSelect(opt);
                      setIsShow(false);
                    }}
                    onMouseOver={(e) => {
                      e.target.style.backgroundColor = 'rgba(4,169,255,.4)';
                      e.target.style.cursor = 'pointer';
                    }}
                    onMouseOut={(e) => {
                      e.target.style.backgroundColor = 'rgba(21,98,153,.0)';
                    }}
                    key={i}
                    style={{
                      height: style1.height,
                      width: style1.width,
                      textAlign: 'left',
                      color: '#fff',
                      backgroundColor: 'null',
                      display: 'flex',
                      alignItems: 'center',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                    title={opt}
                    span={24}
                  >
                    &nbsp;&nbsp;&nbsp;{opt}
                  </Col>
                );
              })}
            </Row>
          ) : (
            <div
              style={{
                height: 100,
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <div style={{ height: style1.height }}>暂无资料</div>{' '}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
export default Select;
