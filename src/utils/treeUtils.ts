export function treeMap(nodes, cb?: (item: any) => any, parent?) {
  let flatTree = [];
  const closure = [];
  const tree = [];
  if (nodes)
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      let newNode = { ...node };

      const {
        flatTree: list,
        closure: childClosure,
        tree: children
      } = treeMap(node.children, cb, newNode);

      newNode.parent = parent;

      newNode.children = children;

      if (cb) {
        newNode = cb(newNode);
      }

      flatTree = flatTree.concat(newNode, list);
      tree.push(newNode);

      if (list.length > 0) {
        closure.push(
          ...list.map(({ id }) => ({ idAncestor: node.id, idDescendant: id })),
          ...childClosure
        );
      }
    }

  return { flatTree, closure, tree };
}

export function treeEach(nodes, cb) {
  if (nodes)
    for (let i = 0; i < nodes.length; i++) {
      if (cb) {
        cb(nodes[i]);
      }
      treeEach(nodes[i].children, cb);
    }
}

export function listToTree(list: any[], cb?: (item: any) => any) {
  const listmap = {};
  const root = [];

  list.forEach((item) => {
    listmap[item.id] = { ...item };
  });
  list.forEach((item) => {
    if (item.parentId) {
      if (cb) {
        listmap[item.parentId]?.children?.push({
          ...cb(listmap[item.id]),
          children: listmap[item.id].children
        });
      } else {
        if (!listmap[item.parentId]?.hasOwnProperty('children')) {
          listmap[item.parentId]['children'] = [];
        }
        listmap[item.parentId]?.children.push(listmap[item.id]);
      }
    } else {
      root.push(listmap[item.id]);
    }
  });
  return root;
}

export function copyTreeList(list: any[], rootId = 0, cb?: (item: any) => any) {
  const listmap = {};
  const newList = [];
  // const root = null;

  list.forEach((item) => {
    listmap[item.id] = { ...item, newId: ++rootId };
  });

  list.forEach((item) => {
    const self = listmap[item.id];
    const parent = listmap[item.parentId];
    self.id = self.newId;

    if (parent) {
      self.parentId = parent.newId;
      self.parent = { ...parent, children: undefined };
    }

    const o = { ...self };

    delete o.newId;

    newList.push(cb ? cb(o) : o);
  });

  return newList;
}

export function addUpdateKey(list: any[], key: any = '0') {
  list.forEach((item, i) => {
    item.key = `${key}-${i}`;
    if (item.children) {
      addUpdateKey(item.children, item.key);
    }
  });
  return list;
}

export function listToTree2(list: any[], cb?: (node: any) => any) {
  const listmap = {};
  const root = [];
  const cloneList = [];

  list.forEach((item) => {
    if (item.id) {
      listmap[item.id] = { ...item, size: 0, key: undefined };
      cloneList.push(listmap[item.id]);
    }
  });

  let len = 0;

  const setNodeKey = (node) => {
    if (node.key === undefined) {
      const parent = listmap[node.parentId || node?.parent?.id];
      if (parent) {
        const parentKey = setNodeKey(parent);
        node.key = parentKey + '-' + parent.size;
        parent.size = parent.size + 1;
        parent.hasChild = true;
      } else {
        node.key = String(len++);
        node.hasChild = true;
      }
    }

    return node.key;
  };

  cloneList.forEach((node, i) => {
    setNodeKey(listmap[node.id]);

    const item = listmap[node.id];

    const parentId = item.parentId || item?.parent?.id;
    const parent = listmap[parentId];

    // if (cb) {
    //   listmap[item.id] = {
    //     ...cb(item),
    //     id: item.id,
    //     parentId: parentId,
    //     size: listmap[item.id].size,
    //     hasChild: listmap[item.id].hasChild,
    //   };
    //   if (item.children) {
    //     listmap[item.id].children = item.children;
    //   }
    // }

    if (parent) {
      if (!parent.children) {
        parent.children = [];
      }

      listmap[parentId].children.push(listmap[item.id]);
    } else if (item.id) {
      // console.log(item);
      if (!item.parentId) {
        root.push(listmap[item.id]);
      }
    }
  });

  if (cb) {
    cloneList.forEach((item) => {
      delete listmap[item.id].hasChild;
      delete listmap[item.id].size;
      Object.assign(listmap[item.id], cb(item));
      // console.log('asdasd', cb(item));
      if (item.children) {
        listmap[item.id].children = item.children;
      }
    });
  }

  return root;
}

// 用name来作id
export function listToTree4(list: any[], cb?: (node: any) => any) {
  const listmap = {};
  const root = [];
  const cloneList = [];

  list.forEach((item) => {
    if (item.name) {
      listmap[item.name] = { ...item, size: 0, key: undefined };
      cloneList.push(listmap[item.name]);
    }
  });

  let len = 0;

  const setNodeKey = (node) => {
    if (node.key === undefined) {
      const parentNode = listmap[node.parentName || node?.parent?.name];
      if (parentNode) {
        const parentKey = setNodeKey(parentNode);
        node.key = parentKey + '-' + parentNode.size;
        parentNode.size = parentNode.size + 1;
        parentNode.hasChild = true;
      } else {
        node.key = String(len++);
        node.hasChild = true;
      }
    }

    return node.key;
  };

  cloneList.forEach((node, i) => {
    setNodeKey(listmap[node.name]);

    const item = listmap[node.name];

    const parentName = item.parentName || item?.parent?.name;
    const parentNode = listmap[parentName];

    if (parentNode) {
      if (!parentNode.children) {
        parentNode.children = [];
      }

      listmap[parentName].children.push(listmap[item.name]);
    } else if (item.name) {
      if (!item.parentName) {
        root.push(listmap[item.name]);
      }
    }
  });

  if (cb) {
    cloneList.forEach((item) => {
      delete listmap[item.name].hasChild;
      delete listmap[item.name].size;
      Object.assign(listmap[item.name], cb(item));

      if (item.children) {
        listmap[item.name].children = item.children;
      }
    });
  }

  return root;
}

// 这个用于复制节点后要关联‘上下’级，保证route_closure表有加入上下级关系，不然findDescendantsTree或findTress会找不出子节点内容
export function copyTreeList2(list: any[], rootId = 0, parentId, cb?: Function) {
  const listmap = {};
  const newList = [];
  const root = [];
  // console.log('---list----', list);

  list.forEach((item) => {
    if (item.id + '' !== parentId + '') {
      listmap[item.id] = { ...item, newId: ++rootId };
    } else {
      // 父级信息不用更换
      listmap[item.id] = { ...item, newId: item.id };
    }
  });

  // 如果是同一个节点复制粘贴到同一个节点上
  if (list.length === 1 && list[0].id + '' === parentId + '') {
    const newId = ++rootId;
    listmap[newId] = { ...list[0], newId, id: newId };
    list.push(listmap[newId]);
  }

  list.forEach((item) => {
    const self = listmap[item.id];
    // 如果找不到父级，说明是从不同的父级一个节点复制到另一个节点，需要更换父级信息
    const parent = listmap[item.parentId] ? listmap[item.parentId] : listmap[parentId + ''];
    self.id = self.newId;

    if (parent) {
      self.parentId = parent.newId;
      self.parent = { ...parent, children: undefined };
    }
    const o = { ...self };
    delete o.newId;
    newList.push(cb ? cb(o) : o);
  });

  // 防止改变上级（父级）节点数据，删除信息，后续要保存
  newList.forEach((item) => {
    if (item.id + '' !== parentId + '') {
      root.push(item);
    }
  });

  return root;
}

// 修复数据复制数据，id保留，去除最高父级，不保存父级
export function copyTreeList3(list: any[], cb?: Function, rootId = 0, parentId?) {
  const listmap = {};
  let newList = [];

  list.forEach((item) => {
    if (item.id) {
      listmap[item.id] = { ...item };
    }
  });

  list.forEach((item) => {
    const self = listmap[item.id];
    const parent = listmap[item.parentId];

    if (parent) {
      self.parent = { ...parent, children: undefined };
    }

    const o = { ...self };

    newList.push(cb ? cb(o) : o);
  });

  // 如果有传入parentId，防止改变上级（父级）节点数据，删除信息，后续要保存
  if (parentId) {
    const root = [];
    newList.forEach((item) => {
      if (item.id + '' !== parentId + '') {
        root.push(item);
      }
    });
    newList = root;
  }

  return newList;
}

// 修复数据复制数据，id保留
export function repairDataTree(list: any[], cb?: Function, rootId = 0) {
  const listmap = {};
  const newList = [];

  list.forEach((item) => {
    if (item.id) {
      listmap[item.id] = { ...item };
    }
  });

  list.forEach((item) => {
    const self = listmap[item.id];
    const parent = listmap[item.parentId];

    if (parent) {
      self.parent = { ...parent, children: undefined };
    }

    const o = { ...self };

    newList.push(cb ? cb(o) : o);
  });

  return newList;
}

// 改变数据结构，加入children，判断是否去除数据里的id
export function listToTree3(list: any[], idNull?, cb?: Function) {
  const listmap = {};
  const root = [];

  list.forEach((item) => {
    listmap[item.id] = { ...item };
  });
  list.forEach((item) => {
    if (item.parentId) {
      if (cb) {
        listmap[item.parentId]?.children.push({
          ...cb(listmap[item.id]),
          children: listmap[item.id].children
        });
      } else {
        if (!listmap[item.parentId]?.hasOwnProperty('children')) {
          if (listmap[item.parentId]) {
            listmap[item.parentId]['children'] = [];
          } else {
            root.push(listmap[item.id]);
          }
        }
        listmap[item.parentId]?.children.push(listmap[item.id]);
      }
    } else {
      root.push(listmap[item.id]);
    }
  });
  // 去除数据里的id,projectId,parentId，children里的id和params里的id
  if (idNull && idNull !== 'false') {
    root.forEach((item) => {
      function getChildren(node) {
        if (node.children) {
          node.children.forEach((v) => {
            delete v.id;
            v.projectId = null;
            v.parentId = null;
            getChildren(v);
          });
        }
        if (node.params) {
          node.params.forEach((p) => {
            delete p.id;
            delete p.routeId;
          });
        }
      }
      delete item.id;
      item.projectId = null;
      item.parentId = null;
      getChildren(item);
    });
  }
  return root;
}

// 把children打散，扁平化
export function childrenTreeMap(nodes: any[], maxid?) {
  const flatTree = [];

  if (nodes) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[0];
      const newNode = { ...node };
      let newId: any;

      const a = function getChildren(newNode, parentId) {
        if (newNode.children) {
          newNode.children.forEach((v) => {
            if (!v.id) {
              newId = ++maxid;
              // 有些数据无id就是新增的数据,要给他赋值id，并绑定上父级id
              v.id = newId;
              v.parentId = parentId;
            }
            v.projectId = newNode.projectId;
            flatTree.push(v);
            if (v.children) getChildren(v, v.id);
          });
        }
      };
      // 添加第一个节点,第一个节点是要有id的，不然子节点会找不到父级
      flatTree.push(newNode);
      a(newNode, newNode.id);
    }
    flatTree.forEach((v) => delete v.children);
  }
  return { flatTree };
}

export const array2tree = (dataset) => {
  const hashTable = Object.create(null);
  dataset.forEach((aData) => {
    hashTable[aData.id] = { ...aData };
  });
  const dataTree = [];
  dataset.forEach((aData) => {
    const parent = hashTable[aData.parentId];

    if (parent && !parent.children) {
      parent.children = [];
    }
    if (parent) parent.children.push(hashTable[aData.id]);
    else dataTree.push(hashTable[aData.id]);
  });

  // console.log(hashTable);
  return dataTree;
};
