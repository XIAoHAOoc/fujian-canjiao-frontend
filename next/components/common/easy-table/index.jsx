// 公共表格

/**
 * @params options : { // 表格配置项 参考antd 配置项 不填则使用默认项
 *
 *
 * }
 *
 */
import { Table, Space, Tag, message, Spin, Empty } from 'antd';

import { Random } from 'mockjs';
import { useEffect, useMemo, useRef, useState, useImperativeHandle } from 'react';
import style from './index.module.css';
import { v4 as uuidv4 } from 'uuid';

import _ from 'lodash';
import dayjs from 'dayjs';
import { nanoid } from 'nanoid';
// 表格规则
const columns = [
  { title: '序号', dataIndex: 'index', key: 'index' },
  { title: '工作类型', dataIndex: 'type', key: 'id' },
  { title: '工作名称', dataIndex: 'name', key: 'id' },
  { title: '截止日期', dataIndex: 'asDate', key: 'id' },
  {
    title: '状态',
    dataIndex: 'state',
    key: 'state',
    render: (_, record) => {
      let text = '';
      let color = '';
      switch (record?.state?.toString()) {
        case '0':
          text = '尚未查看';
          color = '#3090F0';
          break;
        case '1':
          text = '待办理';
          color = '#23B3A9';
          break;
        case '2':
          text = '已办理';
          color = '#7D8080';
          break;
        case '3':
          text = '已逾期';
          color = '#FF9419';
          break;
        case '4':
          text = '严重逾期';
          color = '#E64C2E';
          break;
        default:
          text = '未知状态';
          color = '#f50';
          break;
      }
      return (
        <Tag color={color} key={record.id}>
          {text}
        </Tag>
      );
    }
  },
  {
    title: '操作',
    key: 'action',
    render: (_, record) => {
      return (
        <Space size="middle" key={record.id}>
          <a className="deal-btn" onClick={() => dealEvent(record.id)}>
            处理
          </a>
          <a className="backto-btn" onClick={() => dealEvent(record.id)}>
            退回
          </a>
        </Space>
      );
    }
  }
];
const dealEvent = (id) => {
  message.info(`正在操作${id}`);
};
const CjNewTable = (props) => {
  const ref = useRef();
  const [y, setY] = useState();

  const [tableOptions, setTableOptions] = useState({
    // onRow: (record, i) => {
    //   return {
    //     style: {
    //       backgroundColor: i % 2 === 0 ? '#FAFFFF' : '#E9F7F6',
    //     },
    //   };
    // },
    scroll: {
      x: 'max-content'
    },
    rowKey: (record) => record.id || uuidv4(),
    className: 'hb-new-table',
    columns: columns,
    rowClassName: 'hb-table-list-item',
    dataSource: createRandomData(100, (id) => {
      return {
        id,
        index: (id + 1).toString().padStart(2, '0'),
        type: '公文处理',
        name: 'XXXXXXXXXX工作办理',
        asDate: '2022-10-03',
        state: Random.pick([0, 1, 2, 3, 4])
      };
    }).data,
    pagination: {
      showQuickJumper: true,
      showSizeChanger: true,
      defaultPageSize: 10,
      pageSizeOptions: [5, 10, 15, 20, 50, 100],
      showTotal: (total) => {
        return (
          <div>
            <span>共</span>
            <span>{total}</span>
            <span>条</span>
          </div>
        );
      }
    }
  });
  const mergeProperty = () => {
    let prevOptions = { ...tableOptions };
    let assignOptions = Object.assign(prevOptions, props?.options);
    assignOptions?.dataSource?.forEach((item, i) => (item.tableIndex = i - 0 + 1));
    let targetColumns = assignOptions?.columns?.find((item) => item.title === '序号');
    if (targetColumns) {
      targetColumns.dataIndex = 'tableIndex';
      targetColumns.render = null;
    }

    return assignOptions;
  };

  useEffect(() => {
    if (props.options?.scroll?.y === 'auto') {
      const callback = () => {
        setY(ref.current.clientHeight - 80 < 0 ? 80 : ref.current.clientHeight - 80);
      };
      const observer = new MutationObserver(callback);

      window.addEventListener('resize', callback);

      observer?.observe(ref.current, { attribute: true, attributeOldValue: true });

      setY(ref.current.clientHeight - 80 < 0 ? 80 : ref.current.clientHeight - 80);
      return () => {
        observer.disconnect();
        window.removeEventListener('resize', callback);
      };
    } else {
      setY(props?.options?.scroll?.y || null);
    }
  }, []);

  const options = useMemo(() => {
    return mergeProperty();
  }, [props.options]);
  return (
    <div ref={ref} className={style.container}>
      <Table
        size="small"
        bordered={false}
        {...options}
        scroll={{ ...options.scroll, y }}
        className={`${props?.className}`}
      />
    </div>
  );
};

export default CjNewTable;
