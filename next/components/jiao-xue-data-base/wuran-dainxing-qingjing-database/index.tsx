import React, { useEffect, useState } from 'react';
import style from './index.module.css';
import { Tabs, Modal, Image, message } from 'antd';
import TableMoudle from '../../common/table';

const FjcjTypicalPollutionScenario = (props) => {
  const [initSecondTab, setInitSecondTab] = useState([]);
  const [modal1Open, setModal1Open] = useState(false);
  const [modal2Open, setModal2Open] = useState(false);
  const [eventName, setEventName] = useState('');
  const [newProps, setNewProps] = useState({} as any);
  const [searchEventId, setSearchEventId] = useState(1);
  const [chooseId, setChooseId] = useState(1);
  const [imageUrl, setImageUrl] = useState('');

  useEffect(() => {
    getRouters();
  }, []);
  const getRouters = () => {
    let list = [
      { id: 1, name: '状态描述' },
      { id: 2, name: '情景图片' },
      { id: 3, name: '撤离路线' },
      { id: 4, name: '撤离范围' },
      { id: 5, name: '点位布设' },
      { id: 6, name: '资源调动' },
      { id: 7, name: '应急响应级别内容' }
    ];
    setInitSecondTab(list);
  };

  const tabRouter = (key: any) => {
    getTableListByUrl(key);
  };

  const detailInfo = (data) => {
    setModal1Open(true);
    setSearchEventId(() => {
      return data.eventId;
    });
    setEventName(data.eventName + `(导入时需填写事件id,本条事件id： ${data.eventId})`);
    getTableListByUrl(1);
  };

  const getTableListByUrl = (id: number) => {
    setChooseId(id);
    let newUrl = {
      url: props[`subPath${id}`],
      columnsMap: {
        eventId: { hidden: true },
        emulationId: { hidden: true },
        imageId: { hidden: true },
        locationId: { hidden: true },
        areaId: { hidden: true },
        pointId: { hidden: true },
        resourceId: { hidden: true },
        responseId: { hidden: true }
      },
      fieldsMap: {
        eventId: { hidden: true },
        emulationId: { hidden: true },
        imageId: { hidden: true },
        locationId: { hidden: true },
        areaId: { hidden: true },
        pointId: { hidden: true },
        resourceId: { hidden: true },
        responseId: { hidden: true },
        image: {
          uploadUrl: props.route.appProperties.fileBaseUrl,
          path: '/fzjx/'
        }
      }
    };
    setNewProps(newUrl);
  };

  return (
    <div className={style['container']}>
      <div className={style['table']}>
        <TableMoudle
          {...props}
          saveUrl={
            `${props?.route?.appProperties?.javaApiBaseUrl}/fuJianCanJiao/d-admin/scene/saveOrUpdateScene`
          }
          columnsMap={{
            ...props.columnsMap,
            operation: {
              type: 'button',
              items: [
                {
                  type: 'button',
                  text: '详情信息',
                  onClick: (item) => {
                    detailInfo(item.record);
                  }
                }
              ]
            }
          }}
        />
      </div>
      <Modal
        className={style['modal-table']}
        title={eventName}
        style={{ top: 130 }}
        width={1200}
        footer={null}
        open={modal1Open}
        onOk={() => setModal1Open(false)}
        onCancel={() => setModal1Open(false)}
      >
        <Tabs
          activeKey={String(chooseId)}
          type="card"
          size={'large'}
          onChange={tabRouter}
          style={{ marginBottom: '-20px' }}
          items={initSecondTab.map((item) => {
            const id = String(item.id);
            return {
              label: item.name,
              key: id
            };
          })}
        />
        <TableMoudle
          {...newProps}
          query={{ eventId: searchEventId }}
          defaultValues={{ eventId: searchEventId }}
          columnsMap={{
            ...newProps.columnsMap,
            operation:
              chooseId == 2
                ? {
                    type: 'link',
                    items: [
                      {
                        type: 'link',
                        text: '查看',
                        onClick: (item) => {
                          if (item?.record?.image) {
                            setModal2Open(true);
                            setImageUrl(item.record.image);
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
                          if (item?.record?.image) {
                            const fileUrl =
                              props.route.appProperties.fileBaseUrl +
                              item?.record?.image +
                              `?token=${window.localStorage.getItem(window.btoa('token'))}`;

                            fetch(fileUrl)
                              .then((response) => response.blob())
                              .then((blob) => {
                                // 从响应中创建一个 blob 对象
                                const url = window.URL.createObjectURL(blob);
                                // 设置下载链接的属性
                                link.href = url;
                                let name = item.record.image.replace('/fzjx/', '');
                                link.download = name;
                                // 触发下载
                                link.click();
                                // 下载完成后释放 URL 对象
                                window.URL.revokeObjectURL(url);
                              })
                              .catch((error) => {
                                console.error('下载文件时发生错误:', error);
                              });
                          } else {
                            message.warning('还没有相关文件，请先编辑上传！');
                          }
                        }
                      }
                    ]
                  }
                : null
          }}
        />
        <Modal
          className={style['modal-table']}
          title="图片查看"
          style={{ top: 150 }}
          width={600}
          footer={null}
          open={modal2Open}
          onOk={() => setModal2Open(false)}
          onCancel={() => setModal2Open(false)}
        >
          <Image width={550} src={props.route.appProperties.fileBaseUrl + imageUrl} />
        </Modal>
      </Modal>
    </div>
  );
};

export default FjcjTypicalPollutionScenario;
