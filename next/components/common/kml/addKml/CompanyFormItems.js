// 添加标注菜单
import React, { createRef } from 'react';
import {
  Form,
  Input,
  Button,
} from 'antd';
import style from './CommonForm.module.css';
import * as maptalks from 'maptalks';
var sourcePoint = null;
var vectorLayers = [];
const validateMessages = {
  required: '${label}是必填的!',
  types: {
    email: '${label} is not validate email!',
    number: '${label} is not a validate number!'
  },
  number: {
    range: '${label} must be between ${min} and ${max}'
  }
};

class CompanyFormItems extends React.Component {
  constructor(props) {
    super(props);
    this.form = createRef();
    this.state = {
      lon: null,
      lat: null,
    };
  }

  componentWillUnmount() {
    let map = window.cjMap;
    if (vectorLayers.length > 0) {
      for (let i = 0; i < vectorLayers.length; i++) {
        const layer = vectorLayers[i];
        map.removeLayer(layer);
      }
      vectorLayers = [];
    }
  }

  setCenterPos() {
    let map = window.cjMap;
    if (sourcePoint) {
      map.removeLayer(sourcePoint);
    }

    map.setCursor('crosshair');
    map.once('click', (param) => {
      let lon = Number(param.coordinate.x.toFixed(6));
      let lat = Number(param.coordinate.y.toFixed(6));
      var point = new maptalks.Marker(
        [lon, lat],
        {
          visible: true,
          editable: true,
          cursor: 'pointer',
          shadowBlur: 0,
          draggable: false,
          dragShadow: false,
          drawOnAxis: null,
        }
      );
      sourcePoint = new maptalks.VectorLayer('sourcePoint', point).addTo(map);
      vectorLayers.push(sourcePoint);
      map.resetCursor();
      this.setState({
        lon,
        lat
      });
      this.form.current.setFieldsValue({ lon: lon, lat: lat });
    });
  }

  getCompanyItemsVal(value) {
    console.log(value);
  }

  render() {
    return (
      <>
        <Form layout={'vertical'} ref={this.form} name="nest-messages" validateMessages={validateMessages}>
          <div className={style['form-content']}>
            <div className={style['form-item2']} key='button'>
              <Form.Item name='loc' label='定位' rules={[{ required: false }]}>
                <Button style={{ width: '100px', marginLeft: '5px' }} type='primary' size='small' onClick={() => { this.setCenterPos(); }} block>
                  拾取坐标
                </Button>
              </Form.Item>
            </div>
            <div className={style['form-item']} key='lon'>
              <Form.Item name='lon' label='经度' rules={[{ required: true }]}>
                <Input value={this.state.lon ?? ''} />
              </Form.Item>
            </div>
            <div className={style['form-item']} key='lat'>
              <Form.Item name='lat' label='纬度' rules={[{ required: true }]}>
                <Input value={this.state.lat ?? ''} />
              </Form.Item>
            </div>
          </div>
        </Form>
      </>
    );
  }
}

export default CompanyFormItems;
