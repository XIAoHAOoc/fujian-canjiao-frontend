// 导入kml 请用异步import()
import React, { useState } from 'react';
import { MenuHeaderGradient } from './MenuHeader';
import { Spin, Button, Tree, Input, Select, Checkbox, Modal, TreeSelect, message } from 'antd';
import { PageHeader } from '@ant-design/pro-layout';
import styles from './KMLMenu.module.css';
import kml2json from './kml2json';
import * as maptalks from 'maptalks';
import {
  fetchSaveGeometries,
  fetchBindGeoKind,
  fetchFeatureKinds,
  fetchParkList,
  submitPlaceKinds,
  fetchCompanys,
  fetchUpdateCollectionTitle,
  fetchDeleteKmlData
} from '@api/geo';
import * as _ from 'lodash';
import { v4 as uuidv4 } from 'uuid';
import axios from '@axios';
import getConfig from 'next/config';
const { publicRuntimeConfig } = getConfig();
import IconButton from '@material-ui/core/IconButton';
import CloseIcon from '@material-ui/icons/Close';

export function treeMap(nodes, cb) {
  let tree = [];

  for (let i = 0; i < nodes.length; i++) {
    let node = nodes[i];
    if (node.children) {
      let children = treeMap(node.children, cb);
      tree.push(cb({ ...node, children }));
    }
  }

  return tree;
}

const Modalx = (props) => {
  const [visible, setVisible] = useState(false);
  const [type, setType] = useState(false);
  const [visible1, setVisible1] = useState(false);
  const [kmlData, setkmlData] = useState(null);

  function onChange(value) {
    setType(value);
  }

  function onBlur() {
    console.log('blur');
  }

  function onFocus() {
    console.log('focus');
  }

  function onSearch(val) {
    console.log('search:', val);
  }
  function openGeoJson() {
    let el = document.createElement('input');
    el.type = 'file';
    el.accept = '.geojson';
    el.addEventListener('input', geoToJson.bind(this));
    el.click();
  }

  async function geoToJson(e) {
    let insertData = await new Promise((res, rej) => {
      let files = e.target.files;
      let reader = new FileReader();
      reader.readAsText(files[0], 'utf-8');
      reader.onload = () => {
        res(eachJson(JSON.parse(reader.result)));
      };
    });
    let { selectedKeys, treeData } = props.mainState;
    const loop = (data, key, callback, parent) => {
      for (let i = 0; i < data.length; i++) {
        if (data[i].key === key) {
          return callback(data[i], i, data, parent);
        }
        if (data[i].children) {
          loop(data[i].children, key, callback, data[i]);
        }
      }
    };
    //浅拷贝数组对象
    let data = [...treeData];
    loop(data, selectedKeys[0], (item) => {
      let originalIndex = 0;
      if (item.children.length > 0) {
        originalIndex = item.children.length;
      }
      insertData.forEach((dataOne, index) => {
        dataOne.parent = item;
        dataOne.parentId = item.id;
        dataOne.collectionId = item.collectionId;

        dataOne.key = selectedKeys[0] + '-' + (parseInt(originalIndex) + parseInt(index));
      });
      item.children = item.children || [];
      item.children.push(...insertData);
      // item.type = 'Folder';
    });
    await props.updateTreeData(data);
    // await this.importData();
  }

  //将原GeoJson整理整合成新数据
  function eachJson(originalData) {
    let geojsons = originalData.features;
    let result = [];
    for (let geojson of geojsons) {
      let data = {
        id: uuidv4(),
        name: geojson.properties.name,
        title: geojson.properties.name,
        key: '',
        collectionId: '',
        type: geojson.geometry.type,
        geoJSON: geojson,
        children: [],
        parent: [],
        parentId: null
      };
      result.push(data);
    }
    return result;
  }

  async function kmlToJson(e) {
    let { files } = e.target;

    if (files && files[0]) {
      let kmlData = await kml2json(files[0]);
      setkmlData(kmlData);
      props.newTreeData(kmlData);
    }
  }

  function openKML() {
    let el = document.createElement('input');
    el.type = 'file';
    el.accept = '.kml,.kmz';
    el.addEventListener('input', kmlToJson.bind(this));
    el.click();
  }

  return (
    <>
      <Button
        type="primary"
        onClick={() => {
          props.addModal();
        }}
        style={{ marginRight: '10px' }}
      >
        添加标注
      </Button>
      <Button onClick={openKML.bind(this)} style={{ marginRight: '10px' }}>
        导入Kml
      </Button>
      <Button type="primary" onClick={() => setVisible(true)} style={{ marginRight: '10px' }}>
        绑定类型
      </Button>
      <Button type="primary" danger onClick={() => setVisible1(true)}>
        删除
      </Button>
      <Modal
        title="删除"
        okText="确定"
        cancelText="取消"
        visible={visible1}
        wrapClassName={styles['bindType']}
        onOk={() => {
          props?.delete();
          setVisible1(false);
        }}
        onCancel={() => setVisible1(false)}
      >
        是否删除选中内容
      </Modal>
      <Modal
        title="绑定类型"
        centered
        wrapClassName={styles['bindType']}
        visible={visible}
        onOk={() => {
          props?.bindType(type);
          setVisible(false);
        }}
        onCancel={() => setVisible(false)}
        width={500}
      >
        <Select
          showSearch
          style={{ width: 200 }}
          placeholder="请选择一个类别"
          optionFilterProp="children"
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
          onSearch={onSearch}
          filterOption={(input, option) =>
            option.children.toLowerCase().indexOf(input.toLowerCase()) >= 0
          }
        >
          {props?.kinds?.map((item) => {
            return <Select.Option value={item.key}>{item.name}</Select.Option>;
          })}
        </Select>
      </Modal>
    </>
  );
};

const AddKml = (props) => {
  const [jsonData, setJsonData] = useState([]);
  const [insertKey, setInsertKey] = useState('');
  const [visible, setVisible] = useState(false);
  const columns = [
    {
      title: '名称',
      align: 'center',
      key: 'name',
      render: (text, record) => {
        return <span>{record.name}</span>;
      }
    },
    {
      title: '类型',
      align: 'center',
      key: 'type',
      render: (text, record) => {
        let type = '';
        switch (record.type) {
          case 'Polygon':
            type = '多边形';
            break;
          case 'Folder':
            type = '文件夹';
            break;
          case 'Point':
            type = '点';
            break;
          case 'LineString':
            type = '线';
            break;
          default:
            break;
        }
        return <span>{type}</span>;
      }
    },
    {
      title: '操作',
      align: 'center'
    }
  ];
  const onSelectChange = (keys) => {
    setInsertKey(keys);
  };

  const onCheck = (checkedKeys, e) => {
    let { checkedNodes } = e;
    setJsonData(reCode(checkedNodes));
  };

  function reCode(list) {
    list.map((item) => {
      return { ...item, parent: null, children: null, key: null };
    });
    return list;
  }
  const updateTreeData = () => {
    let { treeData } = props;
    let data = insertTreeDataByKey(treeData, insertKey, jsonData);
    props.updateTreeData(data);
  };
  //插入数据
  function insertTreeDataByKey(list, key, children) {
    return list.map((node) => {
      if (node.key === key) {
        let initChildren = node.children;
        let lastKey;
        if (initChildren?.length > 0) {
          lastKey = initChildren[initChildren.length - 1].key;
          let data = [];

          children.map((d, i) => {
            let c = Number(lastKey[lastKey.length - 1]) + i + 1;
            let cc = d;
            cc.key = `1-${d.key}`;
            data.push(cc);
          });
          return { ...node, children: [...node.children, ...data] };
        } else {
          lastKey = `${key}-${0}`;
          let data = [];
          children.map((d, i) => {
            let c = Number(lastKey[lastKey.length - 1]) + i;
            let cc = d;
            cc.key = `1-${d.key}`;
            data.push(cc);
          });
          return { ...node, children: [...data] };
        }
      }
      if (node.children) {
        return { ...node, children: insertTreeDataByKey(node.children, key, children) };
      }
      return node;
    });
  }

  return (
    <>
      <MenuHeaderGradient close={props.close} icon="close">
        插入kml数据
      </MenuHeaderGradient>
      <div style={{ padding: 5 }}>
        <div>
          选中插入的节点:
          <TreeSelect treeData={props.treeData} onChange={onSelectChange} style={{ width: 350 }} />
        </div>
        <div>
          选择插入的内容：
          <div style={{ maxHeight: 350, overflowY: 'auto' }}>
            {' '}
            <Tree
              treeData={props.newTreeData.tree}
              motion={false}
              blockNode
              checkable
              draggable
              checkStrictly
              // defaultExpandAll
              // onSelect={onSelect}
              onCheck={onCheck}
            />
          </div>
        </div>
        <Button
          type="primary"
          style={{ color: '#2f2626', color: '#fff', position: 'absolute', bottom: 5, right: 5 }}
          onClick={(e) => {
            setVisible(true);
          }}
        >
          插入
        </Button>
        <Modal
          title="插入节点"
          okText="确定"
          cancelText="取消"
          visible={visible}
          onOk={() => {
            updateTreeData();
            setVisible(false);
          }}
          onCancel={() => setVisible(false)}
        >
          是否插入选中内容到指定结点
        </Modal>
      </div>
      {/* <Table
      columns={columns }
      dataSource={jsonData}

    /> */}
    </>
  );
};

const markList = [
  {
    id: 'company',
    name: '一企一档',
    icon: '/point.png'
  },
  {
    id: 'otherEnterprise',
    name: '其它企业',
    icon: '/company.png'
  },
  {
    id: 'accident',
    name: '事故地点',
    icon: '/accident.png'
  },
  {
    id: 'pollution',
    name: '污染源',
    icon: '/pollution.png'
  },
  {
    id: 'riskUnit',
    name: '风险源',
    icon: '/risk.png'
  },
  {
    id: 'measure',
    name: '应急措施',
    icon: '/cuoshi.png'
  },
  {
    id: 'sensitive',
    name: '敏感点',
    icon: '/sensitive.png'
  },
  {
    id: 'agency',
    name: '应急机构',
    icon: '/jigou.png'
  },
  {
    id: 'pool',
    name: '应急池',
    icon: '/pool.png'
  }
];

let sourcePoint = null;
let distanceTool = null;
let vectorLayers = [];
class KmlMenu extends React.Component {
  state = {
    file: null,
    loading: false,
    status: '',
    jsonfile: '',
    jsonfileName: '',
    resultGeojson: null,
    kmlDataSourceLoaded: false,
    kmlDataSource: null,
    kmlDataSourceShow: true,
    autoExpandParent: true,
    selectedKeys: [],
    selectedNodes: [],
    checkedKeys: [],
    checkedNodes: [],
    expandedKeys: ['0-0', '0-0-0'],
    treeData: [],
    treeKey: 1,
    flatTree: [],
    filterTextMode: 'include',
    parkId: '',
    parkList: [],
    createMode: 2,
    filterText: null,
    filterTypes: ['Point', 'Polygon', 'LineString'],
    collectionName: null,
    fileName: null,
    collection: null,
    spinning: false,
    nodeTypes: [
      { value: 'Folder', label: '目录' },
      { value: 'Point', label: '标注' },
      { value: 'Polygon', label: '多边形' },
      { value: 'LineString', label: '路径' }
    ],
    kinds: [],
    geoVisible: false,
    deleteList: [],
    newTreeData: [],
    addFolderWindow: false,
    FolderName: null,
    folderKey: null,
    folderType: null,
    lon: null,
    lat: null,
    markType: 'Point',
    coordinates: [],
    bangType: '',
    bangName: '',
    columnList: [],
    defaultValues: {
      name: '',
      lon: '',
      lat: ''
    },
    formValues: {},
    companyList: [],
    customStatus: true
  };

  async componentDidMount() {
    let { tree, flatTree, fileName, collectionName, collection, ifSave } = this.props.kmlData;
    let kinds = await fetchFeatureKinds();
    // let park = await fetchParkList();
    await this.setState({
      treeData: tree,
      flatTree,
      fileName: fileName ? fileName : null,
      collectionName: collectionName ? collectionName : fileName,
      collection: collection ? collection : null,
      kinds: kinds.data,
      // parkList: park.data,
      parkId: '123'
    });
    if (ifSave == 1) {
      setTimeout(async () => {
        await this.importData(tree);
      }, 500);
    }
    this.getCompanyList();
  }
  async UNSAFE_componentWillReceiveProps(nextProps) {
    let { tree, flatTree, fileName, collectionName, collection, ifSave } = nextProps.kmlData;

    await this.setState({
      treeData: tree,
      flatTree,
      fileName: fileName ? fileName : null,
      collectionName: collectionName ? collectionName : fileName,
      collection: collection ? collection : null
    });
  }
  componentWillUnmount() {
    window.layer.clear();
    let map = window.cjMap;
    if (vectorLayers.length > 0) {
      for (let i = 0; i < vectorLayers.length; i++) {
        const layer = vectorLayers[i];
        map.removeLayer(layer);
      }
      vectorLayers = [];
    }
  }
  // 保存数据时延时调取接口
  updateCollectionTitle = _.throttle(
    function () {
      fetchUpdateCollectionTitle({
        name: this.state.collectionName,
        collectionId: this.state.collection?.id
      });
    },
    5000,
    { leading: false, trailing: true }
  );

  async kmlToJson(e) {
    let { files } = e.target;

    if (files && files[0]) {
      window.layer.clear();
      this.setState({ treeData: [], checkedKeys: [] });

      let { tree, flatTree, fileName } = await kml2json(files[0]);
      this.setState({ treeData: tree, flatTree, fileName });
    }
  }

  openKML() {
    let el = document.createElement('input');
    el.type = 'file';
    el.accept = '.kml,.kmz';
    // el.multiple = true;
    el.addEventListener('input', this.kmlToJson.bind(this));
    el.click();
  }

  onExpand = (expandedKeys) => {
    this.setState({
      expandedKeys,
      autoExpandParent: false
    });
  };

  onSelect = (selectedKeys, e) => {
    let { selectedNodes } = e;
    this.setState({
      selectedKeys,
      selectedNodes,
      geoVisible: true
    });
  };

  async getCompanyList() {
    const res = await fetchCompanys();
    const data = res?.data?.list;
    if (data.length > 0) {
      this.setState({ companyList: data });
    }
  }

  update = async (data) => {
    this.setState({
      treeData: data
    });
    await this.importData(data);
  };

  onCheck = (checkedKeys, e) => {
    let { checkedNodes } = e;
    this.setState({
      checkedKeys,
      checkedNodes
    });
    this.showGeometries(e);
  };
  f;
  onRightClick = (event, node) => {
    this.setState({
      addFolderWindow: true,
      folderKey: event.node.key,
      folderType: event.node.type,
      FolderName: null
    });
  };

  onDrop = async (info) => {
    const dropKey = info.node.props.eventKey;
    const dragKey = info.dragNode.props.eventKey;
    const dropPos = info.node.props.pos.split('-');
    const dropPosition = info.dropPosition - Number(dropPos[dropPos.length - 1]);

    const loop = (data, key, callback, parent) => {
      for (let i = 0; i < data.length; i++) {
        if (data[i].key === key) {
          return callback(data[i], i, data, parent);
        }
        if (data[i].children) {
          loop(data[i].children, key, callback, data[i]);
        }
      }
    };
    const data = [...this.state.treeData];
    let dragObj;
    loop(data, dragKey, (item, index, arr, parent) => {
      arr.splice(index, 1);
      dragObj = item;
    });

    if (!info.dropToGap) {
      loop(data, dropKey, (item, index, arr, parent) => {
        item.children = item.children || [];
        item.children.push(dragObj);
        item.type = 'Folder';
      });
    } else if (
      (info.node.props.children || []).length > 0 && // Has children
      info.node.props.expanded && // Is expanded
      dropPosition === 1 // On the bottom gap
    ) {
      loop(data, dropKey, (item) => {
        item.children = item.children || [];
        item.children.unshift(dragObj);
      });
    } else {
      let ar;
      let i;
      loop(data, dropKey, (item, index, arr) => {
        ar = arr;
        i = index;
      });
      if (dropPosition === -1) {
        ar.splice(i, 0, dragObj);
      } else {
        ar.splice(i + 1, 0, dragObj);
      }
    }

    await this.setState({
      treeData: data
    });

    await this.importData();
  };

  showGeometries({ checkedNodes, node, checked }) {
    if (node && checked === false) {
      if (checked === false) {
        window.layer.forEach((a) => {
          let id = a.getId();
          if (id?.indexOf(node.key) >= 0) {
            a.hide();
          }
        });
      }
    } else {
      window.layer.clear();
    }

    let geometry;

    checkedNodes.forEach((element, i) => {
      if (element.geoJSON) {
        let geo = window.layer.getGeometryById(element.key);
        if (!geo) {
          geometry = maptalks.GeoJSON.toGeometry(
            {
              ...element.geoJSON,
              id: element.key
            },
            (geometry) => {
              if (element.geoJSON.geometry.type === 'Point') {
                geometry.config({
                  zIndex: 100,
                  symbol: {
                    textFaceName: 'sans-serif',
                    textName: element.name,
                    textFill: '#fff',
                    textSize: 14,
                    textHaloFill: '#000',
                    textHaloRadius: 1.1,
                    textDy: -23,
                    textHorizontalAlignment: 'center',
                    textVerticalAlignment: 'top',
                    markerWidth: 20,
                    markerHeight: 25,
                    markerFile: `${publicRuntimeConfig.baseUrl}/marker/dest1.png`
                  }
                });
              } else if (element.geoJSON.geometry.type === 'Polygon') {
                geometry.config({
                  zIndex: 99,
                  symbol: {
                    lineColor: '#C2554E',
                    lineWidth: 2,
                    lineDasharray: [6, 3],
                    polygonOpacity: 0.2
                  }
                });
              } else if (element.geoJSON.geometry.type === 'LineString') {
                geometry.config({
                  zIndex: 100,
                  symbol: {
                    lineColor: 'RGB(245,166,35,0.5)',
                    lineWidth: 2,
                    lineJoin: 'round',
                    lineCap: 'round',
                    lineDasharray: null,
                    lineOpacity: 1
                  }
                });
              }
            }
          ).addTo(window.layer);
        } else {
          geo.show();
        }
      }
    });

    // 移动到添加的位置
    if (geometry) {
      let coordinates = geometry.getCoordinates();

      if (geometry.type === 'Polygon' || geometry.type === 'LineString') {
        coordinates = geometry.getFirstCoordinate();
      }

      if (coordinates) {
        window.cjMap.animateTo(
          {
            center: Object.values(coordinates)
            // zoom: 15,
          },
          {
            duration: 1000
          }
        );
      }
    }
  }

  selectGeometries(isFilterAll) {
    let { flatTree, checkedKeys, filterText, filterTypes, filterTextMode } = this.state;

    let newCheckedKeys = new Set();
    let checkedNodes = new Set();
    flatTree.forEach((item, i) => {
      if (!isFilterAll && checkedKeys.length > 0 && checkedKeys.indexOf(item.key) < 0) {
        return;
      }

      if (filterText) {
        let include = filterText
          .split('+')
          ?.reduce((a, b) => a || item.name.indexOf(b) >= 0, false);
        item.include = include;

        if (filterTextMode === 'include') {
          if (!include) {
            return;
          }
          if (item?.parent?.include) {
            checkedNodes.delete(item.parent);
            newCheckedKeys.delete(item.parent.key);
          }
        }
        if (filterTextMode === 'exclude') {
          if (include || item?.parent?.include) {
            return;
          }
          if (!item?.parent?.include) {
            checkedNodes.delete(item?.parent);
            newCheckedKeys.delete(item?.parent?.key);
          }
        }
      }

      if (filterTypes.length > 0) {
        if (filterTypes.indexOf(item.type) < 0) {
          return;
        }
        if (item?.parent?.type === 'Folder') {
          newCheckedKeys.delete(item?.parent?.key);
        }
      }

      newCheckedKeys.add(item.key);
      // if (item.type === 'Folder') {
      //   checkedNodes.push(...item.children);
      // } else {
      checkedNodes.add(item);
      // }
    });
    checkedNodes = Array.from(checkedNodes).reduce(
      (a, b) => (b?.children?.length > 0 ? [...a, ...b.children] : [...a, b]),
      []
    );

    this.showGeometries({ checkedNodes });
    this.setState({
      checkedKeys: Array.from(newCheckedKeys),
      checkedNodes
    });
  }
  handleParkChange(value) {
    this.setState({
      parkId: value
    });
  }
  async handleTitleUpdate(e) {
    await this.setState({
      collectionName: e.target.value
    });
    if (this.state.collection?.id) {
      await this.updateCollectionTitle();
    }
  }

  handleFilterTextModeChange(value) {
    this.setState({
      filterTextMode: value
    });
  }

  handleFilterTextChange(e) {
    this.setState({
      filterText: e.target.value
    });
  }

  handlefilterTypesChange(e) {
    this.setState({
      filterTypes: e
    });
  }

  handleClearCheckedKeys() {
    this.setState({
      checkedKeys: []
    });
  }

  handleAddGeo() {
    if (this.state.selectedNodes.length > 0) {
      let selectNode = this.state.selectedNodes[0];
    }
  }

  handleSaveOneGeo() {}

  handleUpdateGeoVisible(flag) {
    this.setState({
      geoVisible: flag
    });
  }

  async handleUpdateTreeData(treeData) {
    await this.setState({ treeData: treeData });
  }

  async handleNewTreeData(treeData) {
    await this.setState({ newTreeData: treeData });
  }

  async importData(data) {
    await this.setState({ spinning: true });
    let aaa = treeMap(
      data || this.state.treeData,
      ({ id, name, children, depth, parentId, type, key, geoJSON }) => ({
        id,
        name,
        children,
        depth,
        parentId,
        type,
        key,
        geoJSON
      })
    );

    let result = await fetchSaveGeometries({
      name: this.state.collectionName,
      fileName: this.state.fileName,
      parkId: this.state.parkId,
      data: aaa,
      createMode: this.state.collection ? this.state.collection.createMode : this.state.createMode,
      collectionId: this.state.collection?.id
    });

    if (result.code == 200) {
      this.handleBindType(this.state.bangType);
    }

    setTimeout(async () => {
      this.props.reFresh();
      await this.setState({
        spinning: false
      });
    }, 1000);
  }

  async handleBindType(type) {
    let { checkedNodes } = this.state;
    let geoList = checkedNodes
      .filter(({ geoJSON }) => geoJSON)
      .map((item) => {
        return { ...item, parent: null, children: null };
      });
    await fetchBindGeoKind(geoList, type);
    await this.setState({ bangType: '' });
  }
  //删除数据
  async handleDelete() {
    await this.setState({ spinning: true });
    let { checkedNodes, treeData } = this.state;
    let geoList = checkedNodes.map((item) => {
      return { ...item, parent: null, children: null };
    });
    await fetchDeleteKmlData(geoList);

    setTimeout(async () => {
      this.props.reFresh();
      await this.setState({
        spinning: false
      });
    }, 1000);
  }

  onSelectChangeFolder = (keys, label, { triggerNode }) => {
    this.setState({
      folderKey: keys,
      folderNode: triggerNode.props.type,
      folderType: triggerNode.props.type
    });
  };

  insertTreeDataByKey(list, key, children) {
    return list.map((node) => {
      if (node.key === key) {
        let initChildren = node.children;
        let lastKey = initChildren[initChildren.length - 1].key;
        children.map((d, i) => {
          let c = Number(lastKey[lastKey.length - 1]) + i + 1;
          d.key = `${lastKey.substr(0, lastKey.length - 1)}${c}`;
          d.parentId = initChildren[0].parentId;
          d.collectionId = initChildren[0].collectionId;
          return d;
        });
        this.setState({ checkedNodes: children });
        return { ...node, children: [...initChildren, ...children] };
      }
      if (node.children) {
        return { ...node, children: this.insertTreeDataByKey(node.children, key, children) };
      }
      return node;
    });
  }

  //随机生成length位随机字符串
  generateRandomString = (length) => {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    let randomString = '';

    for (let i = 0; i < length; i++) {
      const randomIndex = Math.floor(Math.random() * characters.length);
      randomString += characters.charAt(randomIndex);
    }

    return randomString;
  };

  addFolder = async () => {
    let {
      treeData,
      folderKey,
      FolderName,
      folderType,
      lon,
      lat,
      markType,
      coordinates,
      bangType,
      bangName,
      checkedNodes,
      formValues,
      customStatus
    } = this.state;
    const coordinatesaa = JSON.parse(`[${coordinates}]`);
    const transformedCoordinates = coordinatesaa.map(([lon, lat]) => [Number(lon), Number(lat)]);
    if (markType == 'Polygon') {
      transformedCoordinates.push(transformedCoordinates[0]);
    }

    let newData = [
      {
        type: markType,
        name: FolderName,
        title: FolderName,
        children: [],
        parentId: null,
        id: uuidv4(),
        geoJSON: {
          geometry: {
            type: markType,
            coordinates:
              markType == 'Point'
                ? [lon, lat]
                : markType == 'Polygon'
                ? [transformedCoordinates]
                : transformedCoordinates
          },
          type: 'Feature',
          properties: {
            name: FolderName
          }
        }
      }
    ];

    let typeAdd = {
      key: bangType,
      name: bangName
    };

    if (folderType != 'Folder') {
      message.warning('节点必须为文件夹');
      return;
    }

    let location = { name: FolderName, lat: lat, lon: lon };
    let newList = { ...location, ...formValues };
    let url = '';

    if (bangType == 'pollution') {
      url = 'yjzy-pollution';
    } else if (bangType == 'company') {
      url = 'yjzy-company';
    } else if (bangType == 'riskUnit') {
      url = 'yjzy-risk';
    } else if (bangType == 'sensitive') {
      url = 'yjzy-sensitive-point';
    }

    if (!customStatus) {
      let result = await submitPlaceKinds(typeAdd);
    } 

    if (url) {
      this.handleSubmitPoint(url, newList);
    }
    let data = this.insertTreeDataByKey(treeData, folderKey, newData);
    this.importData(data);
    this.setState({
      treeData: data,
      folderKey: null,
      FolderName: null,
      addFolderWindow: false,
      columnList: [],
      formValues: {},
      FolderName: '',
      lat: '',
      lon: ''
    });

    window.cjMap.removeLayer(sourcePoint);
  };

  customOrEisting = () => {
    this.setState({
      customStatus: !this.state.customStatus
    });
  };

  addMark() {
    this.setState({
      addFolderWindow: true,
      FolderName: null
    });
  }

  //坐标点
  setCenterPos() {
    let map = window.cjMap;
    if (sourcePoint) {
      map.removeLayer(sourcePoint);
    }

    let markIcon = '';
    markList.forEach((item) => {
      if (this.state.bangType == item.id) {
        markIcon = item.icon;
      }
    });

    map.setCursor('crosshair');
    map.once('click', (param) => {
      let lon = Number(param.coordinate.x.toFixed(6));
      let lat = Number(param.coordinate.y.toFixed(6));
      var point = new maptalks.Marker([lon, lat], {
        visible: true,
        editable: true,
        cursor: 'pointer',
        shadowBlur: 0,
        draggable: false,
        dragShadow: false,
        drawOnAxis: null,
        symbol: markIcon
          ? {
              markerWidth: 24,
              markerHeight: 24,
              markerFile: `${publicRuntimeConfig.baseUrl}/marker/${markIcon}`
            }
          : ''
      });
      sourcePoint = new maptalks.VectorLayer('sourcePoint', point).addTo(map);
      vectorLayers.push(sourcePoint);
      map.resetCursor();
      this.setState({
        lon,
        lat
      });
    });
  }

  //边界/范围
  setCenterRange() {
    let map = window.cjMap;
    this.addPolygon(map, this.props.handleUpdateLayer);
  }

  addPolygon(map) {
    message.success(
      {
        content: '请在地图上单击标出企业范围，双击结束。',
        className: 'custom-class',
        style: {
          marginTop: '10vh'
        }
      },
      6
    );

    let polygon = new maptalks.AreaTool({
      once: true,
      symbol: {
        lineColor: '#ffcc33',
        lineWidth: 2,
        polygonFill: '#fff',
        polygonOpacity: 0.3
      },
      vertexSymbol: {
        markerType: 'ellipse',
        markerFill: '#34495e',
        markerLineColor: '#1bbc9b',
        markerLineWidth: 3,
        markerWidth: 10,
        markerHeight: 10
      },
      labelOptions: {
        textSymbol: {
          textFaceName: 'monospace',
          textFill: '#fff',
          textLineSpacing: 1,
          textHorizontalAlignment: 'right',
          textDx: 15
        },
        boxStyle: {
          padding: [6, 2],
          symbol: {
            markerType: 'square',
            markerFill: '#000',
            markerFillOpacity: 0.9,
            markerLineColor: '#b4b3b3'
          }
        }
      },
      clearButtonSymbol: [
        {
          markerType: 'square',
          markerFill: '#000',
          markerLineColor: '#b4b3b3',
          markerLineWidth: 2,
          markerWidth: 15,
          markerHeight: 15,
          markerDx: 22
        },
        {
          markerType: 'x',
          markerWidth: 10,
          markerHeight: 10,
          markerLineColor: '#fff',
          markerDx: 22
        }
      ],
      language: 'zh-CN'
    }).addTo(map);

    polygon.on('drawend', () => {
      let ppp = polygon.getCurrentGeometry();
      let getCoordinates = ppp._coordinates;
      let newCoordinates = [];
      let stringg = '';
      for (let i = 0; i < getCoordinates.length; i++) {
        const coord = getCoordinates[i];
        newCoordinates.push([coord.x, coord.y]);
        if (i >= getCoordinates.length - 1) {
          stringg += '[' + [coord.x, coord.y] + ']';
        } else {
          stringg += '[' + [coord.x, coord.y] + '],';
        }
      }
      this.setState({
        coordinates: stringg
      });
    });

    return polygon;
  }

  addPontLine() {
    let map = window.cjMap;
    if (distanceTool) {
      distanceTool.disable(); // 停止绘制工具
      distanceTool.clear(); //清除
    }
    distanceTool = new maptalks.DistanceTool({
      symbol: {
        lineColor: '#ffcc33',
        lineWidth: 2
      },
      vertexSymbol: {
        markerType: 'ellipse',
        markerFill: '#1bbc9b',
        markerLineColor: '#000',
        markerLineWidth: 3,
        markerWidth: 10,
        markerHeight: 10
      },
      labelOptions: {
        textSymbol: {
          textFaceName: 'monospace',
          textFill: '#fff',
          textLineSpacing: 1,
          textHorizontalAlignment: 'right',
          textDx: 15,
          markerLineColor: '#b4b3b3',
          markerFill: '#000'
        },
        boxStyle: {
          padding: [6, 2],
          symbol: {
            markerType: 'square',
            markerFill: '#000',
            markerFillOpacity: 0.9,
            markerLineColor: '#b4b3b3'
          }
        }
      },
      clearButtonSymbol: [
        {
          markerType: 'square',
          markerFill: '#000',
          markerLineColor: '#b4b3b3',
          markerLineWidth: 2,
          markerWidth: 15,
          markerHeight: 15,
          markerDx: 20
        },
        {
          markerType: 'x',
          markerWidth: 10,
          markerHeight: 10,
          markerLineColor: '#fff',
          markerDx: 20
        }
      ],
      language: 'zh-CN'
    }).addTo(map);
    distanceTool.on('drawend', () => {
      let ppp = distanceTool.getCurrentGeometry();
      let getCoordinates = ppp._coordinates;
      let newCoordinates = [];
      let stringg = '';
      for (let i = 0; i < getCoordinates.length; i++) {
        const coord = getCoordinates[i];
        newCoordinates.push([coord.x, coord.y]);
        if (i >= getCoordinates.length - 1) {
          stringg += '[' + [coord.x, coord.y] + ']';
        } else {
          stringg += '[' + [coord.x, coord.y] + '],';
        }
      }
      this.setState({
        coordinates: stringg
      });
      distanceTool.disable();
    });
    return distanceTool;
  }

  async bangTypeChange(value) {
    let url = '';
    if (value == 'pollution') {
      url = 'yjzy-pollution';
    } else if (value == 'company') {
      url = 'yjzy-company';
    } else if (value == 'riskUnit') {
      url = 'yjzy-risk';
    } else if (value == 'sensitive') {
      url = 'yjzy-sensitive-point';
    }

    if (url) {
      let lists = await axios.get(`/${url}/fields`);
      this.setState({
        columnList: lists?.data?.length > 0 ? lists?.data : [],
        bangType: value,
        formValues: {}
      });
    } else {
      this.setState({ columnList: [], bangType: value, formValues: {} });
    }
  }

  async handleSubmitPoint(pathUrl, newData) {
    let res = await axios.post(`/${pathUrl}`, newData);
    if (res.statusCode == 201 || res.statusCode == 200 || res.message == '成功') {
      message.success('操作成功！');
    } else {
      message.error('操作失败！');
    }
  }

  handleInputChange(key, value) {
    this.setState((prevState) => ({
      formValues: {
        ...prevState.formValues,
        [key]: value
      }
    }));
  }

  render() {
    let {
      newTreeData,
      checkedKeys,
      treeData,
      expandedKeys,
      nodeTypes,
      filterTypes,
      filterTextMode,
      kinds,
      parkId,
      collectionName,
      addFolderWindow,
      FolderName,
      folderKey,
      markType,
      lon,
      lat,
      coordinates,
      bangType,
      bangName,
      columnList,
      defaultValues,
      companyList,
      customStatus
    } = this.state;
    return (
      <div
        className={styles['container']}
        style={{
          ...this.props.style
        }}
      >
        <PageHeader
          className="site-page-header"
          // onBack={this.props.onBack}
          title="KML"
          subTitle=""
          key={111}
          extra={[
            <Modalx
              bindType={(type) => {
                this.handleBindType(type);
              }}
              delete={(type) => {
                this.handleDelete();
              }}
              updateTreeData={(treeData) => {
                this.handleUpdateTreeData(treeData);
              }}
              newTreeData={(treeData) => {
                this.handleNewTreeData(treeData);
              }}
              addModal={(type) => {
                this.addMark();
              }}
              kinds={kinds}
              mainState={this.state}
            />
            // <Modal title="Modal 1000px width" centered visible={geoVisible} onCancel={() => this.handleUpdateGeoVisible(false)} width={1000}>
            //   <Form style={{ width: 200 }} onFinish={this.handleSaveOneGeo}>
            //     <Form.Item name={['user', 'name']} label="Name" rules={[{ required: true }]}>
            //       <Input />
            //     </Form.Item>
            //   </Form>
            //   <Form.Item>
            //     <Button type="primary" htmlType="submit">
            //       提交
            //     </Button>
            //   </Form.Item>
            // </Modal>,
            // <DropdownMenu key="more" />,
          ]}
        ></PageHeader>

        <div className={styles['page']}>
          <div>
            {/* <Button onClick={this.openKML.bind(this)} style={{ marginBottom: '10px' }}>
              加载KML/KMZ图层
            </Button> */}
            <Input
              style={{ marginBottom: '10px' }}
              value={collectionName}
              onChange={(value) => this.handleTitleUpdate(value)}
            ></Input>
            {/* <Select
              style={{ marginBottom: '10px' }}
              value={parkId}
              onChange={(value) => this.handleParkChange(value)}
            >
              <Select.Option value={'123'}>福建产教</Select.Option>;
            </Select> */}
            <div style={{ marginBottom: '10px' }}>
              <Input.Group compact>
                <Select
                  value={filterTextMode}
                  onChange={(value) => this.handleFilterTextModeChange(value)}
                >
                  <Select.Option value="include">包含</Select.Option>
                  <Select.Option value="exclude">不包含</Select.Option>
                </Select>
                <Input
                  style={{ width: '50%' }}
                  onChange={this.handleFilterTextChange.bind(this)}
                  placeholder="请输入筛选条件"
                />
              </Input.Group>
            </div>

            <Checkbox.Group
              style={{ marginBottom: '10px' }}
              options={nodeTypes}
              value={filterTypes}
              onChange={(value) => this.handlefilterTypesChange(value)}
            />
            <div style={{ marginBottom: '10px', display: 'flex' }}>
              <Button onClick={() => this.selectGeometries()} style={{ marginRight: '10px' }}>
                筛选选中的节点
              </Button>
              <Button onClick={() => this.selectGeometries(true)}>筛选所有节点</Button>
            </div>
          </div>
          <div className={styles['tree-wrap']}>
            {Boolean(treeData.length) && (
              <Spin size="large" tip="Loading..." spinning={this.state.spinning}>
                <Tree
                  treeData={treeData}
                  motion={false}
                  checkable
                  draggable
                  expandedKeys={expandedKeys}
                  onSelect={this.onSelect}
                  onCheck={this.onCheck}
                  checkedKeys={checkedKeys}
                  onExpand={this.onExpand}
                  onDrop={this.onDrop}
                  onRightClick={this.onRightClick}
                  height={'100%'}
                />
              </Spin>
            )}
          </div>
        </div>
        {newTreeData?.tree && (
          <div
            style={{
              position: 'absolute',
              zIndex: 10,
              left: 600,
              top: 100,
              width: 500,
              height: 500,
              borderRadius: 5,
              background: '#fff'
            }}
          >
            <AddKml
              newTreeData={newTreeData}
              treeData={treeData}
              updateTreeData={this.update}
              close={() => {
                this.setState({ newTreeData: null });
              }}
            />
          </div>
        )}
        {addFolderWindow && (
          <div
            style={{
              position: 'absolute',
              zIndex: 10,
              left: '110%',
              width: 500,
              height: 'auto',
              borderRadius: 5,
              background: 'rgba(20, 36, 51, 0.6)',
              border: '1px solid',
              borderImage:
                'linear-gradient(180deg, rgba(27, 217, 255, 1), rgba(51, 153, 255, 0.1)) 1 1',
              color: '#00d4ff'
            }}
          >
            <IconButton
              onClick={() => {
                this.setState({ addFolderWindow: false });
              }}
              style={{ position: 'absolute', right: 1, top: 0 }}
            >
              <CloseIcon fontSize="small" style={{ color: 'rgb(252,87,87)' }} />
            </IconButton>
            <div className={styles['titleStyle']}>新增标注</div>
            <div style={{ padding: '5px', marginTop: 10 }}>
              <div>
                选中插入的节点：
                <TreeSelect
                  treeData={treeData}
                  value={[folderKey]}
                  onChange={this.onSelectChangeFolder}
                  style={{ width: 300 }}
                  treeDefaultExpandedKeys={[folderKey]}
                  fieldNames={{ label: 'title', value: 'key', children: 'children' }}
                />
              </div>
              <div style={{ marginTop: 15, marginLeft: 55 }}>
                点位名：
                <Input
                  style={{ width: 300, height: 32 }}
                  size="small"
                  value={FolderName}
                  placeholder=""
                  onChange={(e) => {
                    this.setState({ FolderName: e.target.value });
                  }}
                />
              </div>
              <div style={{ marginTop: 15, marginLeft: 42, display: 'flex', alignItems: 'center' }}>
                绑定类型：
                <div style={{ display: 'flex' }}>
                  {customStatus ? (
                    <Select
                      showSearch
                      style={{ width: 300 }}
                      placeholder="请选择一个类别"
                      optionFilterProp="children"
                      value={bangType}
                      onChange={(value) => {
                        this.bangTypeChange(value);
                      }}
                      filterOption={(input, option) =>
                        option.children.toLowerCase().indexOf(input.toLowerCase()) >= 0
                      }
                    >
                      {kinds?.map((item) => {
                        return <Select.Option value={item.key}>{item.name}</Select.Option>;
                      })}
                    </Select>
                  ) : (
                    <Input
                      style={{ width: 300, height: 32 }}
                      value={bangName}
                      onChange={(e) => {
                        let key = `kind_${this.generateRandomString(6)}`;
                        this.setState({ bangName: e.target.value, bangType: key });
                      }}
                    />
                  )}
                  <Button
                    style={{
                      color: '#00d4ff',
                      marginLeft: '10px',
                      width: '60px',
                      display: 'flex',
                      justifyContent: 'center'
                    }}
                    onClick={this.customOrEisting}
                  >
                    {customStatus ? '自定义' : '现有'}
                  </Button>
                </div>
              </div>
              <div style={{ marginTop: 15, marginLeft: 42 }}>
                标注类型：
                <Select
                  defaultValue={markType}
                  style={{ width: 300 }}
                  onChange={(value) => {
                    this.setState({ markType: value });
                  }}
                >
                  <Option value="Point">坐标点</Option>
                  <Option value="Polygon">边界/范围</Option>
                  <Option value="LineString">画线</Option>
                </Select>
              </div>
              {markType == 'Point' ? (
                <div>
                  <div style={{ marginTop: 15, marginLeft: 70 }}>
                    定位：
                    <Button
                      style={{ width: '100px' }}
                      type="primary"
                      size="small"
                      onClick={() => {
                        this.setCenterPos();
                      }}
                      block
                    >
                      拾取坐标
                    </Button>
                  </div>
                  <div style={{ marginTop: 15, marginLeft: 70 }}>
                    经度：
                    <Input style={{ width: 300, height: 32 }} value={lon ?? ''} />
                  </div>
                  <div style={{ marginTop: 15, marginLeft: 70 }}>
                    纬度：
                    <Input style={{ width: 300, height: 32 }} value={lat ?? ''} />
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ marginTop: 15, marginLeft: 70 }}>
                    位置：
                    <Button
                      style={{ width: '100px' }}
                      type="primary"
                      size="small"
                      onClick={() => {
                        if (markType == 'Polygon') {
                          this.setCenterRange();
                        } else {
                          this.addPontLine();
                        }
                      }}
                      block
                    >
                      标记边界
                    </Button>
                  </div>
                  <div style={{ marginTop: 15, marginLeft: 42 }}>
                    边界坐标：
                    <Input.TextArea style={{ width: 300 }} autoSize={true} value={coordinates} />
                  </div>
                </div>
              )}

              {markType == 'Point' &&
                columnList.length > 0 &&
                columnList.map((item) => {
                  if (item.key != 'id' && item.key != 'fileUrl') {
                    if (item.type != 'select' && item.type != 'search') {
                      let dKeys = Object.keys(defaultValues);
                      let defaultValue;
                      if (!dKeys.includes(item.key)) {
                        defaultValue = item;
                      }

                      if (defaultValue) {
                        const defaultValues = this.state.formValues[item.key] || '';
                        return (
                          <div className={styles['eventInfo']} key={item.id}>
                            <div className={styles['info']}>
                              <span className={styles['word']}>{item.title || item.label}：</span>
                              <span>
                                <Input
                                  value={defaultValues}
                                  onChange={(e) => this.handleInputChange(item.key, e.target.value)}
                                  style={{ width: 300 }}
                                ></Input>
                              </span>
                            </div>
                          </div>
                        );
                      }
                    } else if (item.type == 'search') {
                      return (
                        <div className={styles['eventInfo']} key={item.id}>
                          <div className={styles['info']}>
                            <span className={styles['word']}>{item.title || item.label}：</span>
                            <span>
                              <Select
                                style={{ width: 300 }}
                                onChange={(value) => this.handleInputChange(item.key, value)}
                              >
                                {companyList?.map((item) => {
                                  return <Select.Option value={item.id}>{item.name}</Select.Option>;
                                })}
                              </Select>
                            </span>
                          </div>
                        </div>
                      );
                    }
                  }
                })}
            </div>
            <div className={styles['btn']}>
              <Button
                type="primary"
                style={{
                  color: '#2f2626',
                  color: '#fff',
                  marginRight: '15px',
                  marginTop: '20px'
                }}
                onClick={this.addFolder}
              >
                插入
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }
}

export default KmlMenu;
