import { OrganizationGraph } from '@ant-design/charts';
import { LoadingOutlined } from '@ant-design/icons';
import StyleLayoutCard from '@components/common/style-layout-card';
import mockData from '@tools/mockData';
import {
  getDutyListApi,
  getGroupListApi,
  getOrginGroupApi,
  getOrginGrouppostApi,
  saveOrginGroupApi
} from '@api/hjyjxybhsc';
import {
  Avatar,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Spin,
  message,
  Typography,
  Row,
  Col,
  Tooltip
} from 'antd';
import { isEmpty, last } from 'lodash';
import { nanoid } from 'nanoid';
import { useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import style from './index.module.scss';
import { GlobalContext } from '@context/global';
import { getUserListApi } from '@api/auth';
import Image from 'next/image';
import getConfig from 'next/config';
import { useIntercept } from '@hooks/useIntercept';
// import { useIntercept } from '../hook';

// 在源对象中根据ID匹配目标对象
const findObjectById = (obj: any, id: number | string) => {
  if (obj && obj.id === id) {
    return obj;
  }
  if (Array.isArray(obj.children)) {
    for (const child of obj.children) {
      const result = findObjectById(child, id);
      if (result) return result;
    }
  }
  return null;
};

type ComputedGroupListParams = {
  source: any[]; // 数据源
  includesSourceName?: string[] | null; // 需要的数据源匹配项
  excludesSourceName?: string[] | null; // 排除的数据源匹配项
  sourceFiltersKeyName?: string; // 排除数据源所依赖的键名
  checkedSource: any[]; // 已选的项
  filterKey: string | null; // 排除已选的项需要的键名
};
// 筛掉已选的组
const computedGroupList = ({
  source,
  includesSourceName = null,
  excludesSourceName = null,
  sourceFiltersKeyName,
  checkedSource,
  filterKey
}: ComputedGroupListParams) => {
  let firstFilter: any[] = [];
  if (!isEmpty(includesSourceName)) {
    firstFilter = source?.filter((item: any) =>
      includesSourceName?.includes(item[sourceFiltersKeyName])
    );
  } else if (!isEmpty(excludesSourceName)) {
    firstFilter = source?.filter(
      (item: any) => !excludesSourceName?.includes(item[sourceFiltersKeyName])
    );
  } else {
    firstFilter = source;
  }

  return firstFilter?.filter(
    (item: any) => !checkedSource?.includes(filterKey ? item[filterKey] : item)
  );
};

const FjcjJsfpAndZztx = (props) => {
  const { state } = useContext(GlobalContext);
  const { publicRuntimeConfig } = getConfig();
  const { id: userId, isTeacher } = state?.userInfo;
  const save = () => {
    const group1 = findObjectById(controlData, '1-2-1'); // 应急救援组
    const group2 = findObjectById(controlData, '1-2'); // 现场应急指挥部

    let courseGroup = group1?.children?.map(({ value }) => ({
      groupId: value?.groupId || null,
      userIds:
        value?.users?.map(({ id, userName }) => ({
          id,
          name: userName
        })) || [],
      dutyIds: value?.reonsibility?.map(({ id }) => id) || []
    }));

    if (group2?.children?.length > 1) {
      courseGroup = courseGroup?.concat([
        {
          groupId: (last(group2?.children) as any)?.value?.groupId || null,
          userIds:
            (last(group2?.children) as any)?.value?.users?.map(({ id, userName }) => ({
              id,
              name: userName
            })) || [],
          dutyIds: (last(group2?.children) as any)?.value?.reonsibility?.map(({ id }) => id) || []
        }
      ]);
    }

    const data = {
      userId: userId,
      courseId: params?.courseId,
      courseGroupOpInsert: courseGroup || null
    };
    saveOrginGroupApi(data).then((res) => {
      message.success('设置成功！');
    });
  };
  const back = () => {
    navigate(-1);
  };
  // 源数据
  const [sourcedata, setSourceData] = useState<any>({
    id: '0-1',
    value: {
      name: '应急指挥部'
    },
    children: [
      {
        id: '1-1',
        value: {
          name: '应急办公室'
        }
      },
      {
        id: '1-2',
        value: {
          // reonsibility
          name: '现场应急指挥部',
          type: 1, // 只新增组别
          special: true, // 普通组
          canAdd: true
        },
        children: [
          {
            id: '1-2-1',
            value: {
              name: '应急救援组',
              type: 1,
              special: false, // 普通组
              canAdd: true
            }
          }
        ]
      }
    ]
  });
  const [controlData, setControlData] = useState<any>({});

  // #region 进入拦截
  // const { id } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState<string>('企业级闭环教学');
  const [showOrganization, setShowOrganization] = useState<boolean>(false);
  // const canNext = useIntercept();
  const { status: canNext, params }: any = useIntercept(
    ['courseId', 'eventId'],
    '错误！请先选择课程！即将跳转至课程选择~',
    '/hjyjxyscjx/yjxybhgl/kcqjsz'
  );

  useEffect(() => {
    if (!canNext) return;

    setControlData(JSON.parse(JSON.stringify(sourcedata)));

    // 架构图信息
    getOrginGrouppostApi({
      courseId: params?.courseId,
      userId,
      userIdentity: isTeacher ? 'teacher' : 'student',
      eventId: params?.eventId
    }).then(({ data }) => {
      const unspecialList = data?.org?.commonGroup?.map(
        ({ groupId, groupName, special, dutyList, userList }: any) => ({
          id: `1-2-1-${groupId}`,
          value: {
            groupId,
            type: 3,
            name: groupName,
            canAdd: true,
            special,
            reonsibility:
              dutyList?.map(({ id, dutyContent }) => ({
                id,
                label: dutyContent,
                groupId
              })) || [],

            users:
              userList?.map(({ id, name }) => ({
                id,
                userName: name,
                groupId
              })) || []
          }
        })
      ); // 普通组
      const specialList = data?.org?.expertGroup?.map(
        ({ groupId, groupName, special, dutyList, userList }: any) => ({
          id: `1-2-${groupId}`,
          value: {
            groupId,
            type: 3,
            name: groupName,
            canAdd: true,
            special,
            reonsibility:
              dutyList?.map(({ id, dutyContent }) => ({
                id,
                label: dutyContent
              })) || [],
            users:
              userList?.map(({ id, name }) => ({
                id,
                userName: name,
                groupId
              })) || []
          }
        })
      ); // 特殊组

      // 已选中的用户

      const users = [...(unspecialList || []), ...(specialList || [])]
        ?.map(({ value }) => value?.users)
        ?.flat()
        ?.filter((item) => item);

      const reonsibility = [...(unspecialList || []), ...(specialList || [])]
        ?.map(({ value }) => value?.reonsibility)
        ?.flat()
        ?.filter((item) => item);

      sethasGroupUserList(users);
      setHasReonsibilityList(reonsibility);
      setControlData((pre: any) => {
        const n = { ...pre };
        const target = findObjectById(n, '1-2-1'); // 应急救援组 普通组
        const target2 = findObjectById(n, '1-2'); // 现场应急指挥部 特殊组
        target.children = unspecialList || [];
        target2.children = [...(target2.children || []), ...(specialList || [])];
        if (target2?.children?.length > 1) {
          target2.value.canAdd = false;
        }
        return n;
      });
    });

    // 组列表
    getGroupListApi().then(({ data }: any) => {
      setGroupList(
        data?.map(({ id, groupName }: any) => ({
          id,
          name: groupName
        })) || []
      );
    });

    // 职责列表
    getDutyListApi().then(({ data }: any) => {
      const res = [
        ...(data?.expert?.map(({ id, dutyName, dutyContent, dutyType, dutyLevel }: any) => ({
          id,
          label: dutyContent,
          dutyName,
          dutyType,
          dutyLevel
        })) || []),
        ...(data?.common?.map(({ id, dutyName, dutyContent, dutyType, dutyLevel }: any) => ({
          id,
          label: dutyContent,
          dutyName,
          dutyType,
          dutyLevel
        })) || [])
      ];
      setReonsibilityList(res);
    });

    // 学生列表
    getUserListApi({
      'roles[]': 'student',
      regexp: false
    }).then(({ data }) => {
      setUserList(
        data?.list?.map(({ id, username, realname }) => ({
          id,
          userName: realname || username,
          isChecked: false
        }))
      );
    });

    setTimeout(() => {
      setShowOrganization(true);
    }, 1500);
  }, [canNext]);
  // #endregion

  // 重置
  const resetData = () => {
    setControlData(sourcedata);
    setUserList((pre) => {
      const n = [...pre];
      n?.forEach((item: any) => {
        item.isChecked = false;
        item.groupId = null;
      });
      return n;
    });
  };

  const resData = useMemo(() => {
    return { ...sourcedata, ...controlData };
  }, [sourcedata, controlData]);

  //  #region 新增对象，为组选择学员，但选择组有累加学员的缺陷
  const [userModalData, setUserModalData] = useState<any>({
    open: false,
    title: ''
  });

  const [userList, setUserList] = useState([]);
  const [hasGroupUserList, sethasGroupUserList] = useState([]);
  useEffect(() => {
    setUserList((pre: any) => {
      const n = [...pre];
      hasGroupUserList?.forEach(({ id, groupId }) => {
        const target = n.find((user: any) => id === user?.id);
        if (target) {
          target.groupId = groupId;
          target.isChecked = true;
        }
      });
      return n;
    });  
  }, [hasGroupUserList]);
  const targetUserList = useMemo(() => {
    return userList?.map((item) => {
      let disabled: boolean;
      if (!item?.groupId) {
        disabled = false;
      } else {
        disabled = item?.groupId === userModalData?.groupId ? false : true;
      }

      return {
        ...item,
        disabled
      };
    });
  }, [userModalData, userList]);

  const checkUser = (data: any) => {
    if (data?.disabled) return;

    setUserList((pre) => {
      const a = [...pre];
      const target = a?.find((item) => item.id === data?.id);
      target.groupId = !target.isChecked ? userModalData?.groupId : null;
      target.isChecked = !target.isChecked;
      return a;
    });
  };

  //为组选择学员
  const saveCheckUser = () => {
    setControlData((pre) => {
      const n = { ...pre };
      const target = findObjectById(n, userModalData?.nodeId);  

      target.value.users = userList?.filter((user) => user?.isChecked  && user?.groupId == userModalData?.groupId);      
      //测试用，学员分组。
      // target.value.users?.forEach((user: any) => {     
      //   alert(user.groupId+"-----"+user.userName);
      // });
      return n;
    });

    setUserModalData({
      open: false
    });
  };
  const openUserModal = (model: any) => {
    setUserModalData({
      open: true,
      title: model?.value?.name,
      groupId: model?.value?.groupId,
      nodeId: model?.id,
      users: model?.value?.users || []
    });
  };

  // #endregion

  // #region 新增分组
  const [grounpForm] = Form.useForm();

  const saveGroup = (val: any) => {
    setControlData((pre) => {
      const n = { ...pre };
      const target = findObjectById(n, groupModal?.nodeId);

      const targetGroup = groupList?.find((item) => item?.id === val?.group);

      target.children = [
        ...(target.children || []),
        {
          id: `${target?.id}-${target.children?.length + 1}`,
          value: {
            groupId: targetGroup?.id,
            type: 3,
            name: targetGroup?.name,
            special: target?.value?.special,
            canAdd: true
          }
        }
      ];
      if (target.id === '1-2') {
        target.value.canAdd = false;
      }
      return n;
    });
    closeGroupModal();
  };

  // 组
  const [groupList, setGroupList] = useState([]);

  const [groupModal, setGroupModal] = useState<any>({
    open: false,
    title: '选择组别'
  });

  const targetGroupList = useMemo(() => {
    return computedGroupList({
      source: groupList,
      includesSourceName: groupModal?.special ? ['专家组'] : [],
      excludesSourceName: !groupModal?.special ? ['专家组'] : [],
      sourceFiltersKeyName: 'name',
      checkedSource: groupModal?.groupId,
      filterKey: 'id'
    });
  }, [groupModal, groupList]);
  const addGroup = (model: any) => {
    setGroupModal((pre: any) => {
      return {
        ...pre,
        open: true,
        courseId: params?.courseId, // 课程Id
        nodeId: model?.id, // 节点id
        special: model?.value?.special, // 1/true 特殊组 0/false 普通组
        groupId: model?.children
          ?.map((item: any) => item?.value?.groupId)
          ?.filter((item: any) => item) // 已选组别ID
      };
    });
    grounpForm?.setFieldsValue({
      nodeId: model?.id
    });
  };
  const closeGroupModal = () => {
    setGroupModal((pre) => ({ ...pre, open: false }));
    grounpForm?.resetFields();
  };
  // #endregion

  // #region 新增职责
  const [reonsibilityForm] = Form.useForm();
  const [reonsibilityList, setReonsibilityList] = useState([]);
  const [hasReonsibilityList, setHasReonsibilityList] = useState([]);
  useEffect(() => {
    setReonsibilityList((pre: any) => {
      const n = [...pre];
      hasReonsibilityList?.forEach(({ id, groupId }) => {
        const target = n.find((reon: any) => id === reon?.id);
        if (!target) return;
        target.groupId = groupId;
      });

      return n;
    });
  }, [hasReonsibilityList]);
  const [reonsibilityModal, setReonsibilityModal] = useState<any>({
    open: false,
    title: '选择职责',
    id: ''
  });

  const targetResonsibilityList = useMemo(() => {
    return computedGroupList({
      source: reonsibilityList,
      sourceFiltersKeyName: 'label',
      includesSourceName: reonsibilityModal?.special ? ['指导现场应急处置工作'] : [],
      excludesSourceName: !reonsibilityModal?.special ? ['指导现场应急处置工作'] : [],
      checkedSource: [],
      filterKey: 'id'
    })?.map((item) => {
      let disabled: boolean;
      if (!item?.groupId) {
        disabled = false;
      } else {
        disabled = item?.groupId === reonsibilityModal?.groupId ? false : true;
      }

      return {
        ...item,
        disabled
      };
    });
  }, [reonsibilityModal, reonsibilityList]);

  const addResponsibility = (model?: any) => {
    setReonsibilityModal((pre: any) => {
      return {
        ...pre,
        open: true,
        courseId: params?.courseId, // 课程Id
        nodeId: model?.id, // 节点id
        special: model?.value?.special, // 1/true 特殊组 0/false 普通组
        groupId: model?.value?.groupId,
        reonsibility: model?.value?.reonsibility || []
      };
    });
    reonsibilityForm?.setFieldsValue({
      nodeId: model?.id,
      reonsibility: model?.value?.reonsibility?.map((reon: any) => reon?.id)
    });
  };
  const closeReonsibilityModal = () => {
    setReonsibilityModal((pre) => ({ ...pre, open: false }));
  };
  const saveReonsibility = (val: any) => {
    const { reonsibility } = val;

    setControlData((pre: any) => {
      const n = { ...pre };
      const target = findObjectById(n, val?.nodeId);
      const targetGroup = reonsibility?.map((reon: string) => {
        return reonsibilityList?.find((item) => item?.id === reon);
      });
      target.value.reonsibility = targetGroup;
      return n;
    });

    reonsibilityForm?.resetFields();
    closeReonsibilityModal();
  };

  const reonOnSelect = (val: number | string) => {
    setReonsibilityList((pre: any) => {
      const n = [...pre];
      n.find((reon: any) => reon?.id === val).groupId = reonsibilityModal?.groupId;
      return n;
    });
  };
  const reonOnDeselect = (val) => {
    setReonsibilityList((pre: any) => {
      const n = [...pre];
      n.find((reon: any) => reon?.id === val).groupId = null;
      return n;
    });
  };
  // #endregion

  // #region 显示职责
  const [showreonsibilityModal, setShowReonsibilityModal] = useState<any>({
    open: false,
    title: '选择职责',
    id: ''
  });

  // #endregion

  const next = () => {
    // 架构图信息
    getOrginGrouppostApi({
      courseId: params?.courseId,
      userId,
      userIdentity: isTeacher ? 'teacher' : 'student'
    }).then(({ data }) => {
      const canNext = data?.org?.commonGroup?.some(
        ({ groupName, dutyList, userList }: any) =>
          !isEmpty(groupName) && !isEmpty(dutyList) && !isEmpty(userList)
      );
      if (!canNext)
        return message.error(
          '应急救援组下至少配置一个拥有对象和职责的组别！如果已经添加请点击确定，保存成功后再进行下一步！'
        );
      navigate(
        `/hjyjxyscjx/yjxybhgl/yjxycxbh/${isTeacher ? 'teacher' : 'student'}?courseId=${
          params?.courseId
        }&eventId=${params?.eventId}`
      );
    });
  };
  return (
    <div className={`layout-style-container antd-stylize relative`}>
      <StyleLayoutCard
        footer={null}
        title="应急组织架构图"
        showClose={false}
        className={`${style['index']} h-full`}
        bodyClassName={`flex flex-col `}
      >
        {showOrganization ? (
          <>
            <OrganizationGraph
              animate={false}
              nodeCfg={{
                style: {
                  fill: 'transparent',
                  stroke: '#7ABECC',
                  radius: 5
                },
                label: {
                  style: (node, group, type) => {
                    const styles = {
                      title: {
                        fill: '#fff'
                      },
                      name: {
                        fill: '#fff'
                      }
                    };
                    return styles[type];
                  }
                }
              }}
              style={{
                backgroundColor: 'transparent'
              }}
              className={`flex-1`}
              data={resData}
              menuCfg={{
                offsetX: -10,
                className: 'theme-bg',
                offsetY: -100,
                customContent: (evt) => {
                  const { model } = evt?.item?._cfg;
                  const { type, name, canAdd, special } = model?.value as any;

                  if (!canAdd) return null;
                  return (
                    <Space.Compact direction="vertical" size="small">
                      {type === 1 && <Button onClick={() => addGroup(model)}>新增组别</Button>}

                      {type === 3 && (
                        <Button onClick={() => addResponsibility(model)}>编辑职责</Button>
                      )}
                      {type === 3 && <Button onClick={() => openUserModal(model)}>编辑对象</Button>}
                    </Space.Compact>
                  );
                }
              }}
              behaviors={['drag-canvas', 'zoom-canvas', 'drag-node']}
              edgeCfg={{
                endArrow: null
              }}
              onReady={(graph) => {
                graph.on('node:dblclick', (evt) => {
                  const { model } = evt?.item?._cfg;
                  const { name, reonsibility } = model?.value as any;

                  setShowReonsibilityModal({
                    title: name,
                    open: true,
                    reonsibility
                  });
                });
              }}
            />

            <Row justify="center" className="mt-2">
              <Col>
                <Space>
                  <Button className="w-full" type="primary" onClick={() => save()}>
                    保存
                  </Button>
                  <Button className="w-full" type="primary" danger onClick={() => resetData()}>
                    重置
                  </Button>
                  <Button className="w-full" onClick={back}>
                    返回
                  </Button>
                  <Button type="primary" onClick={() => next()}>
                    下一步
                  </Button>
                </Space>
              </Col>
            </Row>
          </>
        ) : (
          <div className={`h-full justify-center items-center  flex`}>
            <Spin indicator={<LoadingOutlined style={{ fontSize: 72 }} spin />}></Spin>
          </div>
        )}
      </StyleLayoutCard>

      {/* 新增组别 */}
      <StyleLayoutCard
        className={`${style['groupModal']}`}
        open={groupModal?.open}
        title={groupModal?.title}
        onOk={grounpForm?.submit}
        onCancel={closeGroupModal}
      >
        <Form name="grounp" form={grounpForm} onFinish={saveGroup} preserve={false}>
          <Form.Item label="nodeId" hidden name="nodeId">
            <Input></Input>
          </Form.Item>
          <Form.Item
            label="组别"
            name="group"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Select
              fieldNames={{
                label: 'name',
                value: 'id'
              }}
              style={{
                width: 300
              }}
              options={targetGroupList}
            ></Select>
          </Form.Item>
        </Form>
      </StyleLayoutCard>

      {/* 职责选择 */}
      <StyleLayoutCard
        className={`${style['reonsibiltyModal']}`}
        open={reonsibilityModal?.open}
        title={reonsibilityModal?.title}
        onOk={reonsibilityForm?.submit}
        onCancel={closeReonsibilityModal}
      >
        <Form
          name="responsibility"
          form={reonsibilityForm}
          onFinish={saveReonsibility}
          preserve={false}
        >
          <Form.Item label="nodeId" hidden name="nodeId">
            <Input></Input>
          </Form.Item>
          <Form.Item
            label="职责"
            name="reonsibility"
            rules={[
              {
                required: true
              }
            ]}
          >
            <Select
              mode="multiple"
              style={{
                width: 400
              }}
              fieldNames={{
                value: 'id'
              }}
              onSelect={reonOnSelect}
              onDeselect={reonOnDeselect}
              options={targetResonsibilityList}
            ></Select>
          </Form.Item>
        </Form>
      </StyleLayoutCard>

      {/* 用户选择 */}
      <StyleLayoutCard
        className={`${style['usersModal']}`}
        title={userModalData?.title}
        open={userModalData?.open}
        onOk={saveCheckUser}
        onCancel={() =>
          setUserModalData({
            open: false
          })
        }
      >
        <Row gutter={[10, 10]}>
          {targetUserList?.map((item) => {
            return (
              <Col key={item?.id} span={6}>
                <div
                  className={`flex justify-center items-center cursor-point  cursor-pointer w-[88px] h-[44px] ${
                    style['user-item']
                  } 
                ${item?.disabled ? style['user-item-disabled'] : ''}
                ${item?.isChecked ? style['user-item-active'] : ''}`}
                  onClick={() => checkUser(item)}
                >
                  <Tooltip title={item?.disabled ? '已被其他组选中' : '可选择'}>
                    {item?.userName}
                  </Tooltip>
                </div>
              </Col>
            );
          })}
        </Row>
      </StyleLayoutCard>

      {/* 职责显示 */}
      <StyleLayoutCard
        className={`${style['sreonsibiltyModal']}`}
        title={showreonsibilityModal?.title + '-职责'}
        open={showreonsibilityModal?.open}
        onOk={() =>
          setShowReonsibilityModal({
            open: false
          })
        }
        onCancel={() =>
          setShowReonsibilityModal({
            open: false
          })
        }
      >
        <Row gutter={[10, 10]}>
          {showreonsibilityModal?.reonsibility?.map(({ id, label }: any) => {
            return (
              <Col className={`flex items-center`} key={id} span={6}>
                <Image
                  src={`${publicRuntimeConfig.basePath}/角色分配与组织体系/icon／其他／标题点2@2x.png`}
                  alt=""
                  width={24}
                  height={24}
                ></Image>
                <p className="whitespace-nowrap">{label}</p>
              </Col>
            );
          })}
        </Row>
      </StyleLayoutCard>
    </div>
  );
};
export default FjcjJsfpAndZztx;
