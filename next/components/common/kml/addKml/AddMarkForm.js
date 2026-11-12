// 添加标注菜单
import React, { createRef } from 'react';
import IconButton from '@material-ui/core/IconButton';
import CloseIcon from '@material-ui/icons/Close';
import { Form, Input, Select, Button } from 'antd';
import style from './CommonForm.module.css';
import * as maptalks from 'maptalks';
import CompanyFormItems from './CompanyFormItems';
import CompanyBorderItems from './CompanyBorderItems';

const { Option } = Select;
const { TextArea } = Input;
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

class AddMarkForm extends React.Component {
  constructor(props) {
    super(props);
    this.form = createRef();
    this.state = {
      formItems: [],
      lon: null,
      lat: null,
      type: 'company'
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

  async componentDidMount() {
    console.log('1111111111', this.props.data);
  }

  render() {
    let pointType = this.state.type;
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          flex: 1,
          width: '420px',
          background: '#fff',
          pointerEvents: 'auto'
        }}
      >
        <Form
          layout={'vertical'}
          ref={this.form}
          name="nest-messages"
          validateMessages={validateMessages}
        >
          <div className={style['form-content']}>
            <div className={style['form-item2']} key="markType2">
              <Form.Item name="标注类型" label="标注类型" rules={[{ required: false }]}>
                <Select
                  defaultValue="company"
                  onChange={(value) => {
                    this.setState({ type: value });
                  }}
                >
                  <Option value="company">坐标点</Option>
                  <Option value="companyBorder">边界/范围
                  </Option>
                </Select>
              </Form.Item>
            </div>
          </div>
        </Form>

        {pointType === 'company' ? <CompanyFormItems /> : null}
        {pointType === 'companyBorder' ? <CompanyBorderItems /> : null}
      </div>
    );
  }
}

export default AddMarkForm;
