// 图层管理
import React, { useState } from 'react';
import { Button, Empty, List, Modal } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';
import styles from './LayersMangement.module.css';
import { fetchRawLayers, fetchGeoCollections, fetchDeleteCollections } from '@api/geo';
import kml2json from './kml2json';
import KMLMenu from './KMLMenu';
import { v4 as uuidv4 } from 'uuid';
import { PageHeader } from '@ant-design/pro-layout';
import { CaretLeftOutlined, CaretRightOutlined } from '@ant-design/icons';

export function treeMap(nodes, cb, parent) {
  let flatTree = [];
  let closure = [];
  let tree = [];
  if (nodes) {
    for (let i = 0; i < nodes.length; i++) {
      let node = nodes[i];

      let newNode = cb({ ...node });

      let {
        flatTree: list,
        closure: childClosure,
        tree: children
      } = treeMap(newNode.children, cb, newNode);
      newNode.children = children;
      newNode.parent = parent;
      flatTree.push(newNode, ...list);
      tree.push(newNode);

      if (list.length > 0) {
        closure.push(
          ...list.map(({ id }) => ({ idAncestor: newNode.id, idDescendant: id })),
          ...childClosure
        );
      }
    }
  }

  return { flatTree, closure, tree };
}

class LayersMangement extends React.Component {
  state = {
    openAddLayerMenu: false,
    kmlData: null,
    collectionId: null,
    collection: null,
    projects: null,
    list: [],
    showMenu: false
  };

  componentDidMount() {
    this.getGeoCollections();
  }

  getGeoCollections() {
    fetchGeoCollections().then((colls) => {
      colls.data.forEach((item, index) => {
        if (index === 1) {
          this.handleEditKML(item.id, item);
        }
      });
      this.setState({ projects: colls.data });
    });
  }

  async kmlToJson(e) {
    let { files } = e.target;
    if (files && files[0]) {
      let kmlData = await kml2json(files[0]);
      await this.setState({ kmlData: { ...kmlData, ifSave: 1 } });
    }
  }

  openKML() {
    let el = document.createElement('input');
    el.type = 'file';
    el.accept = '.kml,.kmz';
    el.addEventListener('input', this.kmlToJson.bind(this));
    el.click();
  }

  handleBack() {
    if (!this.state.kmlData) {
      this.props.close();
    }
    this.setState({ kmlData: null });
  }

  handleNewKML() {
    let name = '未命名项目';
    this.setState({
      kmlData: {
        tree: [
          {
            id: uuidv4(),
            parentId: null,
            name: '主节点',
            key: '0-0',
            collectionId: uuidv4(),
            type: 'Folder',
            geoJSON: null,
            children: [],
            title: '主节点',
            parent: []
          }
        ],
        flatTree: [
          {
            id: uuidv4(),
            parentId: null,
            name: '主节点',
            key: '0-0',
            collectionId: uuidv4(),
            type: 'Folder',
            geoJSON: null,
            children: [],
            title: '主节点',
            parent: []
          }
        ],
        collectionName: name,
        ifSave: 0
      }
    });
  }

  handleEditKML(collectionId = this.state.collectionId, collection = this.state.collection) {
    fetchRawLayers(collectionId).then((sads) => {
      let maptree = treeMap(sads.data, (item) => ({ ...item, title: item.name }));
      this.setState({
        kmlData: {
          tree: maptree.tree,
          flatTree: maptree.flatTree,
          fileName: collection.fileName,
          collectionName: collection.name,
          collection,
          ifSave: 0
        }
      });
    });
    this.setState({ collectionId, collection });
  }

  handleDeleteKML(collectionId) {
    Modal.confirm({
      onOk: () => {
        fetchDeleteCollections(collectionId).then((result) => {
          if (result.code == 200) {
            fetchGeoCollections().then((colls) => {
              this.setState({ projects: colls.data });
            });
          } else {
            console.log(result);
          }
        });
      },
      maskClosable: true,
      title: '删除集合',
      content: '是否删除该集合',
      okText: '确定',
      cancelText: '取消'
    });
  }

  renderPage() {
    let { kmlData, projects, list, collectionId, collection } = this.state;
    if (kmlData) {
      return (
        <KMLMenu
          kmlData={kmlData}
          onBack={this.handleBack.bind(this)}
          reFresh={this.handleEditKML.bind(this)}
          onSave={this.getGeoCollections.bind(this)}
        />
      );
    } else if (projects) {
      return (
        <div className={styles['page']} style={{ display: 'none' }}>
          <PageHeader
            className="site-page-header"
            title="地理数据"
            subTitle=""
            key={1}
            extra={[
              <Button onClick={this.openKML.bind(this)}>打开KML/KMZ</Button>,
              <Button type="primary" onClick={this.handleNewKML.bind(this)}>
                创建项目
              </Button>
              // <DropdownMenu key="more" />,
            ]}
          ></PageHeader>
          <List
            style={{ padding: '0 20px' }}
            itemLayout="horizontal"
            dataSource={projects}
            renderItem={(item, index) => (
              <List.Item
                key={index}
                actions={[
                  <a
                    onClick={() => {
                      this.handleEditKML(item.id, item);
                    }}
                  >
                    修改
                  </a>,
                  <a
                    style={{ color: '#f36c6c' }}
                    onClick={() => {
                      this.handleDeleteKML(item.id, item);
                    }}
                  >
                    删除
                  </a>
                ]}
              >
                <List.Item.Meta
                  avatar={
                    <GlobalOutlined style={{ fontSize: '30px', color: 'rgb(103, 63, 236)' }} />
                  }
                  title={<span>{item.name}</span>}
                />
              </List.Item>
            )}
          />
        </div>
      );
    } else {
      return (
        <div className={styles['page']} style={{ display: 'none' }}>
          <PageHeader
            key={2}
            className="site-page-header"
            title="地理数据"
            subTitle=""
          ></PageHeader>
          <div className={styles['empty']}>
            <Empty description={<span>创建新项目</span>}>
              <Button type="primary" onClick={this.openKML.bind(this)} style={{ marginRight: 10 }}>
                打开KML/KMZ
              </Button>
            </Empty>
          </div>
        </div>
      );
    }
  }

  render() {
    let { kmlData, showMenu } = this.state;
    return (
      <div
        className={styles['container']}
        style={{
          ...this.props.style
        }}
      >
        <div
          className={`${styles[showMenu ? 'control-btn' : 'control-btn-close']}`}
          onClick={() => this.setState({ showMenu: !showMenu })}
        >
          {showMenu ? (
            <CaretLeftOutlined style={{ color: '#1accff' }} />
          ) : (
            <CaretRightOutlined style={{ color: '#1accff' }} />
          )}
        </div>
        {showMenu ? this.renderPage() : null}
      </div>
    );
  }
}

export default LayersMangement;
