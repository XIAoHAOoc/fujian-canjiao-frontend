/* eslint import/no-webpack-loader-syntax: off */
import fastXmlParser from 'fast-xml-parser';
import { polygon, point, lineString } from '@turf/turf';
import { v4 as uuidv4 } from 'uuid';

function placemark2Feature(placemarkxxx) {
  let { Point, Polygon, LineString, MultiGeometry, name } = placemarkxxx;

  let geo;
  if (Point) {
    geo = point(Point.coordinates.split(','), { name });
  } else if (Polygon) {
    let coordinates = Polygon?.outerBoundaryIs?.LinearRing?.coordinates;
    if (coordinates && coordinates.length >= 0) {
      geo = polygon(
        [
          coordinates.split(' ').map(numstr =>
            numstr
              .split(',')
              .map(numstr => Number(numstr))
          ),
        ],
        { name }
      );
    }
  } else if (LineString) {
    let { coordinates } = LineString;
    if (coordinates && coordinates.length > 0) {
      geo = lineString(
        coordinates.split(' ').map(numstr =>
          numstr
            .split(',')
            .map(numstr => Number(numstr))
        ),
        { name }
      );
    }
  } else if (MultiGeometry) {
    let coordinates = [];
    if (MultiGeometry?.Polygon?.length > 1) {
      coordinates = MultiGeometry?.Polygon[0]?.outerBoundaryIs?.LinearRing?.coordinates;
    }
    else {
      coordinates = MultiGeometry?.Polygon?.outerBoundaryIs?.LinearRing?.coordinates;
    }
    if (coordinates && coordinates.length >= 0) {
      geo = polygon(
        [
          coordinates.split(' ').map(numstr =>
            numstr
              .split(',')
              .map(numstr => Number(numstr))
          ),
        ],
        { name }
      );
    } return geo;
  }
  return geo;
}

function eachKMLJson(node, parent, options) {
  let { key, depth } = parent || { key: '0', depth: 0 };

  let tree = [];

  let flatTree = [];

  let children = tree;

  while (node.Folder || node.kml || node.Document || node.Placemark) {
    let parentNode = parent || node.parent;
    if (node.kml) {
      node = node.kml;
      continue;
    } else if (node.Document) {
      node = node.Document;
    } else if (node.Folder) {
      node = node.Folder;
    } else if (node.Placemark) {
      node = node.Placemark;
    }

    let aaa = node;

    // eslint-disable-next-line no-loop-func
    let nodes = [].concat(node).map((item, i) => {
      let { Folder, Placemark } = item;
      let lc = { name: item.name, title: item.name, children: [], parent: parentNode, parentId: parentNode?.id, id: uuidv4() };
      let childTree = [];
      let childflatTree = [];

      if (Object.is(aaa, item)) {
        lc.key = key = key + '-0';
        lc.depth = depth++;
        lc.type = 'Folder';
        // 并到同级目录Folder去
        if (Placemark) {
          node.Folder = [].concat(node.Folder || [], Placemark);
        }
        node.parent = lc;
      } else {
        lc.key = `${key}-${i}`;
        lc.type = 'Folder';
        lc.depth = depth + 1;

        if (Folder || Placemark) {
          let childjson = eachKMLJson({ Folder: [].concat(Folder || [], Placemark || []) }, lc);
          childTree = childjson.tree;
          childflatTree = childjson.flatTree;
        }
      }

      // geojson相关
      if (!Folder || !Placemark) {
        let geoJSON = placemark2Feature(item);
        if (geoJSON) {
          lc.type = geoJSON.geometry.type;
          lc.geoJSON = geoJSON;
        }
      }

      if (childTree.length > 0) {
        lc.children.push(...childTree);
      }
      flatTree = [...flatTree, lc, ...childflatTree];

      return lc;
    });

    children.push(...nodes);

    if (nodes.length === 1 && children[0]?.children) {
      children = children[0].children;
    }
  }

  return { tree, flatTree };
}

function tojson(str, options) {
  let data = fastXmlParser.parse
    (str, {
      attributeNamePrefix: '@_',
      attrNodeName: 'attr', //default is 'false'
      textNodeName: '#text',
      ignoreAttributes: false,
      ignoreNameSpace: false,
      allowBooleanAttributes: false,
      parseNodeValue: false,
      parseAttributeValue: true,
      trimValues: true,
      cdataTagName: '__cdata', //default is 'false'
      cdataPositionChar: '\\c',
      localeRange: '', //To support non english character in tag/attribute values.
      parseTrueNumberOnly: false,
    });
  let { tree, flatTree } = eachKMLJson(data, null, options);
  return { tree, flatTree, fileName: options.fileName };
}

const kml2json = file => {
  let data = new Promise((res, rej) => {
    let reader = new FileReader();
    reader.addEventListener('load', () => res(tojson(reader.result, { fileName: file.name })));
    reader.readAsText(file, 'utf-8');
  });
  return data;
};

const kmz2json = async file => {
  if (!window.JSZip) {
    let rawModule = await import('raw-loader!jszip/dist/jszip.min.js');
    eval.call(null, rawModule.default);
  }

  return new Promise((res, rej) => {
    let reader = new FileReader();
    reader.addEventListener('load', () =>
      new window.JSZip()
        .loadAsync(reader.result)
        .then(zip => zip.file('doc.kml').async('string'))
        .then(str => tojson(str, { fileName: file.name }))
        .then(res)
        .catch(rej)
    );
    reader.readAsArrayBuffer(file);
  });
};
export default file => {
  if (file.type === 'application/vnd.google-earth.kmz' || file.name.indexOf('.kmz') >= 0) {
    return kmz2json(file);
  } else if (file.type === 'application/vnd.google-earth.kml+xml' || file.name.indexOf('.kml') >= 0) {
    return kml2json(file);
  } else {
    alert('非KMZ或KML文件！请上传正确的文件！');
    throw new Error('非KMZ或KML文件！');
  }
};
