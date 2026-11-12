import React, { useState, useEffect } from 'react';
import style from './index.module.css';
import SearchMoudle from '../../common/Form';
import TableMoudle from '../../common/table';
import { getEnvironmentalLawDropDown } from '@api/index';
import OnlyofficeViewer from '../../common/onlyoffice/OnlyofficeViewer';
import { nanoid } from 'nanoid';
import { message, Modal } from 'antd';
import getConfig from 'next/config';

const FjcjLawsRegulationsDatabase = (props) => {
  const [searchParams, setSearchParams] = useState({
    name: undefined,
    environment: undefined,
    publishingUnit: undefined
  });
  const [record, setRecord] = useState<any>({});
  const [showViewer, setshowViewer] = useState<boolean>(false);
  const { publicRuntimeConfig } = getConfig();


  // 表单控制选项
  const [formControlOptions, setFormControlOptions] = useState({
    formOptions: {
      layout: 'inline',
      wrapperCol: {
        span: 16,
        offset: 1
      },
      onFinish: (value) => {
        search(value);
      },
      onReset: () => {
        setSearchParams((prev) => {
          return { ...prev, ...searchParams };
        });
      }
    },
    formList: [
      {
        label: '名称：',
        type: 'input',
        name: 'name',
        attrs: {
          allowClear: true,
          placeholder: '请填写名称'
        },
        span: 5
      },
      {
        label: '环境对象：',
        type: 'select',
        name: 'environment',
        attrs: {
          allowClear: true,
          placeholder: '全部',
          showSearch: true,
          optionFilterProp: 'children',
          filterOption: (input, option) =>
            (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
        },
        span: 5,
        optionList: []
      },
      {
        label: '发布单位：',
        type: 'select',
        name: 'publishingUnit',
        attrs: {
          allowClear: true,
          placeholder: '全部',
          showSearch: true,
          optionFilterProp: 'children',
          filterOption: (input, option) =>
            (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
        },
        span: 5,
        optionList: []
      }
    ]
  });

  useEffect(() => {
    getDropDownList();
    console.log('sdsdsds', props);
  }, []);

  //查询条件查询数据
  const search = (value) => {
    setSearchParams((prev) => {
      return { ...prev, ...value, regexp: true };
    });
  };

  const getDropDownList = async () => {
    let res = await getEnvironmentalLawDropDown();
    setFormControlOptions((pre) => {
      let newData = { ...pre };
      newData.formList[1].optionList = res.data.environment.map((item) => {
        return { id: item.label, text: item.value };
      });
      newData.formList[2].optionList = res.data.publishing.map((item) => {
        return { id: item.label, text: item.value };
      });
      return newData;
    });
  };

  return (
    <div className={style['container']}>
      <div className={style['search']}>
        <SearchMoudle options={formControlOptions} />
      </div>
      <div className={style['table']}>
        <div className={style['table-title']}>环境法律法规标准库</div>
        <TableMoudle
          {...props}
          importable={true}
          exportable={true}
          query={searchParams}
          columnsMap={{
            ...props.columnsMap,
            operation: {
              type: 'link',
              items: [
                {
                  type: 'link',
                  text: '查看',
                  onClick: (item) => {
                    if (item?.record?.uploadFileUrl) {
                      setRecord(item.record);
                      setshowViewer(true);
                    } else {
                      message.warning('还没有相关文件，请先编辑上传！');
                    }
                  }
                },
                {
                  type: 'text',
                  text: '下载',
                  onClick: (item) => {
                    const link = document.createElement('a');
                    if (item?.record?.uploadFileUrl) {
                      link.href =
                        props.route.appProperties.fileBaseUrl +
                        item?.record?.uploadFileUrl +
                        `?token=${window.localStorage.getItem(window.btoa('token'))}`;
                      link.download =
                        item.record.name +
                        `.${item?.record?.uploadFileUrl?.slice(
                          item?.record.uploadFileUrl.lastIndexOf('.') + 1
                        )}`;
                      link.click();
                    } else {
                      message.warning('还没有相关文件，请先编辑上传！');
                    }
                  }
                }
              ]
            }
          }}
        />
      </div>
      <Modal
        width={1200}
        title="查看文件"
        open={showViewer}
        footer={null}
        onCancel={() => {
          setshowViewer(false);
        }}
      >
        <div className="h-[700px]">
          <OnlyofficeViewer
            documentServerUrl={publicRuntimeConfig.onlyofficeUrl}
            config={{
              document: {
                url:
                  props.route.appProperties.fileBaseUrl +
                  record?.uploadFileUrl +
                  `?token=${window.localStorage.getItem(window.btoa('token'))}`,
                key: nanoid(),
                fileType: record?.uploadFileUrl?.slice(record.uploadFileUrl.lastIndexOf('.') + 1),
                title: record?.name
              }
            }}
          />
        </div>
      </Modal>
    </div>
  );
};

export default FjcjLawsRegulationsDatabase;
