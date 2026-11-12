import React, { useState } from 'react';
import { Input, Checkbox, Space, DatePicker } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { Button } from '@components/common/controls';

const Checkboxs = ({ checkboxList, setCheckboxList }) => {
  // 选择
  const onCheckbox = (e) => {
    const key: number = e.target.value;
    setCheckboxList((pre: any) => {
      const newData = [...pre];
      if (!newData[key].checked) {
        newData[key].input = '';
        newData[key].time = '';
      }
      newData[key].checked = !newData[key].checked;
      return newData;
    });
  };

  // 修改负责人
  const onInput = (e, key: number) => {
    setCheckboxList((pre: any) => {
      const newData = [...pre];
      newData[key].input = e.target.value;
      return newData;
    });
  };

  // 修改时间
  const onTime = (value, key: number) => {
    setCheckboxList((pre: any) => {
      const newData = [...pre];
      newData[key].time = value;
      return newData;
    });
  };

  // 添加更多项
  const [showAdd, seShowAdd] = useState<boolean>(false);
  const [addName, seAddName] = useState<string>();
  const onShowAdd = () => {
    seShowAdd(true);
  };
  const onChangeAdd = (e) => {
    seAddName(e.target.value);
  };
  const onAdd = () => {
    setCheckboxList((pre: any) => {
      const newData = [...pre];
      newData.push({ key: newData.length, name: addName, checked: false, input: '', time: '' });
      return newData;
    });
    seAddName('');
    seShowAdd(false);
  };

  return (
    <Space direction="vertical">
      {checkboxList?.map((item, i) => {
        return (
          <Checkbox key={item.key} onChange={onCheckbox} checked={item?.checked} value={item.key}>
            <div>
              {item?.name}
              {item?.checked ? (
                <div style={{ marginTop: 10 }}>
                  责任人：
                  <Input
                    onChange={(e) => {
                      onInput(e, item.key);
                    }}
                    value={item.input}
                    style={{ width: 300, marginRight: 16 }}
                  />
                  时间：
                  <DatePicker
                    showTime
                    value={item.time}
                    onChange={(value) => {
                      onTime(value, item.key);
                    }}
                    style={{ width: 300, marginRight: 16 }}
                  />
                </div>
              ) : null}
            </div>
          </Checkbox>
        );
      })}
      {showAdd ? (
        <div style={{ display: 'flex', marginTop: 10 }}>
          <Input onChange={onChangeAdd} style={{ width: 300, marginRight: 16 }} />
          <Button stylize={true} onClick={onAdd}>
            确定
          </Button>
        </div>
      ) : (
        <Button style={{ marginTop: 10 }} stylize={true} onClick={onShowAdd}>
          <PlusOutlined />
          添加
        </Button>
      )}
    </Space>
  );
};

export default Checkboxs;
