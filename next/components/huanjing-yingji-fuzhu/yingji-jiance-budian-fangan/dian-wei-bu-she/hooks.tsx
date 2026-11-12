import { GlobalContext } from '@context/global';
import { useContext, useEffect, useRef, useState } from 'react';
import * as maptalks from 'maptalks';
import { nanoid } from 'nanoid';
import { ceil, isEmpty, isFunction } from 'lodash';

export type pointOptions = {
  x: string | number;
  y: string | number;
  pointInfo: any;
  metaData?: any;
  [key: string]: any;
};
interface useUpdatePointListOptions {
  geoSymbol?: object | any;
  drawtoolOptions?: any;
  onAddPoint?: (a: pointOptions) => pointOptions;
  onChange?: (a: pointOptions[]) => any;
}

// 更新点数据列表  绘制工具
export const useUpdatePointList = (
  {
    geoSymbol,
    onAddPoint,
    onChange,
    drawtoolOptions = { mode: 'Point' }
  }: useUpdatePointListOptions,
  watch?: any[]
) => {
  const { state } = useContext(GlobalContext);
  const drawToolRef = useRef<any>();
  useEffect(() => {
    if (!state?.map) return;
    const drawTool = new maptalks.DrawTool(drawtoolOptions)?.addTo(state?.map)?.disable();

    drawToolRef.current = drawTool;

    drawTool.on('drawend', function (param: any) {
      const { x, y } = param.coordinate;

      const id = nanoid();
      setPointList((pre: any) => {
        const npoint = (onAddPoint && onAddPoint({ id, x, y, pointInfo: param, geoSymbol })) || {
          id,
          x,
          y,
          pointInfo: param,
          geoSymbol
        };
        return [...pre, npoint];
      });
    });
    return () => {
      state?.map?.removeControl(drawTool);
      drawToolRef.current = null;
    };
  }, [state?.map, ...(watch || [])]);

  const [btnActive, setBtnActive] = useState<boolean>(false);
  const [pointList, setPointList] = useState<pointOptions[]>([]);

  useEffect(() => {
    if (!btnActive) {
      drawToolRef?.current?.disable();
    } else {
      drawToolRef?.current?.setSymbol(geoSymbol)?.enable();
    }
  }, [btnActive, drawToolRef]);
  useEffect(() => {
    setBtnActive(false);
    onChange && onChange(pointList);
  }, [pointList]);

  return {
    btnActive,
    setBtnActive,
    pointList,
    setPointList,
    drawToolRef
  };
};

interface useUpdatePointListOptions {
  geoSymbol?: object | any;
  drawtoolOptions?: any;
  onAddPoint?: (a: pointOptions) => pointOptions;
  onChange?: (a: pointOptions[]) => any;
}

// 测距工具
export const useUpdateMeasureList = (
  {
    geoSymbol,
    onAddPoint,
    onChange,
    drawtoolOptions = {
      symbol: {
        lineColor: 'red',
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
    }
  }: useUpdatePointListOptions,
  watch?: any[]
) => {
  const { state } = useContext(GlobalContext);
  const drawToolRef = useRef<any>();
  useEffect(() => {
    if (!state?.map) return;
    const drawTool = new maptalks.DistanceTool(drawtoolOptions)?.addTo(state?.map)?.disable();

    drawToolRef.current = drawTool;

    drawTool.on('drawend', function (param: any) {
      const { x, y } = param.coordinate;
      const id = nanoid();
      setPointList((pre: any) => {
        const npoint = (onAddPoint && onAddPoint({ id, x, y, pointInfo: param, geoSymbol })) || {
          id,
          x,
          y,
          pointInfo: param,
          geoSymbol
        };

        return [...(pre || []), npoint];
      });
    });
    return () => {
      drawToolRef?.current.clear();
      state?.map?.removeControl(drawTool);
      drawToolRef.current = null;
    };
  }, [state?.map, ...(watch || [])]);

  const [btnActive, setBtnActive] = useState<boolean>(false);
  const [pointList, setPointList] = useState<pointOptions[]>([]);

  useEffect(() => {
    if (!btnActive) {
      drawToolRef?.current?.disable();
    } else {
      drawToolRef?.current?.setSymbol(geoSymbol)?.enable();
    }
  }, [btnActive, drawToolRef]);
  useEffect(() => {
    setBtnActive(false);
    onChange && onChange(pointList);
    drawToolRef?.current?.clear();
  }, [pointList]);

  return {
    btnActive,
    setBtnActive,
    pointList,
    setPointList,
    drawToolRef
  };
};

// 创建图层
export const useLayer = (layerId: string) => {
  const { state } = useContext(GlobalContext);
  const { map } = state;
  const layerRef = useRef(null);
  useEffect(() => {
    if (!map) return;
    const layer = map?.getLayer(layerId) || new maptalks.VectorLayer(layerId)?.addTo(map);

    layerRef.current = layer;

    return () => {
      layer?.clear();
      map?.removeLayer(layer);
      layerRef.current = null;
    };
  }, [map]);

  return layerRef.current;
};

export interface UseMarkersOptions {
  data: pointOptions[];
  layerId: string;
  markZIndex?: string | number | ((item: pointOptions, i: number) => number) | any;
  symbol?: any;
  afterCreateMark?: (
    mark: maptalks.Marker | maptalks.Geometry | any,
    item: pointOptions,
    i: number,
    data: pointOptions[],
    layer: maptalks.VectorLayer
  ) => maptalks.Marker;
}

// 渲染 marker
export const useMarkers = ({
  data,
  layerId,
  markZIndex,
  symbol,
  afterCreateMark
}: UseMarkersOptions) => {
  const layer = useLayer(layerId);

  useEffect(() => {
    layer?.clear();
    const marks = data?.map((item: pointOptions, i: number) => {
      const { id, x, y, metaData } = item;
      const mark = new maptalks.Marker([x, y], {
        id: id || nanoid(),
        zIndex: (isFunction(markZIndex) && markZIndex(item, i)) || markZIndex | 0,
        symbol: {
          markerType: 'pin',
          markerFill: '#f5222d',
          markerFillOpacity: 1,
          markerLineColor: '#ffffff',
          markerLineWidth: 3,
          markerLineOpacity: 1,
          markerLineDasharray: [],
          markerWidth: 40,
          markerHeight: 40,
          markerDx: 0,
          markerDy: 0,
          markerOpacity: 1,
          ...symbol,
          ...item?.symbol
        },
        metaData
      });

      const resmarks = (afterCreateMark && afterCreateMark(mark, item, i, data, layer)) || mark;

      return resmarks;
    });

    layer?.addGeometry(marks);
  }, [data, layer]);
};

export interface UseCircleOptions {
  data: pointOptions[];
  layerId: string;
  zIndex?: string | number | ((item: pointOptions, i: number) => number) | any;
  symbol?: any;
  afterCreate?: (
    geometry: maptalks.Circle | maptalks.Geometry | any,
    item: pointOptions,
    i: number,
    data: pointOptions[],
    layer: maptalks.VectorLayer
  ) => maptalks.Circle;
}
// 渲染圆
export const useCircle = ({ data, layerId, zIndex, symbol, afterCreate }: UseCircleOptions) => {
  const layer = useLayer(layerId);

  useEffect(() => {
    layer?.clear();
    const marks = data?.map((item: pointOptions, i: number) => {
      const { id, x, y, radius, metaData } = item;
      const mark = new maptalks.Circle([x, y], radius, {
        id: id || nanoid(),
        zIndex: (isFunction(zIndex) && zIndex(item, i)) || zIndex | 0,
        symbol: {
          lineColor: '#34495e',
          lineWidth: 2,
          polygonFill: '#1bbc9b',
          polygonOpacity: 0.4,
          ...symbol,
          ...item?.symbol
        },
        metaData
      });

      const resmarks = (afterCreate && afterCreate(mark, item, i, data, layer)) || mark;

      return resmarks;
    });

    layer?.addGeometry(marks);
  }, [data, layer]);
};

// 渲染测距线
export const useMeasure = ({ data, layerId, zIndex, symbol, afterCreate }: UseCircleOptions) => {
  const layer = useLayer(layerId);
  const { state } = useContext(GlobalContext);
  useEffect(() => {
    layer?.clear();
    const resLine = data?.map((item: pointOptions, i: number) => {
      const { id, x, y, metaData, lineDots } = item;

      const coordinates = lineDots?.map(({ lon, lat }) => [lon, lat]);

      const line = new maptalks.LineString(coordinates, {
        id: id || nanoid(),

        zIndex: (isFunction(zIndex) && zIndex(item, i)) || zIndex | 0,

        symbol: {
          lineColor: 'red',
          lineWidth: 2,
          markerType: 'ellipse',
          markerWidth: 10,
          markerHeight: 10,
          markerLineColor: '#ffffff',
          markerLineWidth: 2,
          // textName: '123',
          textSize: 20,
          textFill: '#fff',
          textDy: -20,
          textPlacement: 'point',
          markerFill: '#000',
          markerPlacement: 'vertex',
          ...symbol,
          ...item?.symbol
        },

        arrowStyle: null,
        arrowPlacement: 'vertex-last',
        visible: true,
        editable: true,
        cursor: 'pointer',
        shadowBlur: 0,
        shadowColor: 'black',
        draggable: false,
        dragShadow: false,
        drawOnAxis: null,

        metaData
      });
      const R = 6371000;

      function getDistance(coord1, coord2) {
        const lat1 = (coord1.y * Math.PI) / 180;
        const lat2 = (coord2.y * Math.PI) / 180;
        const deltaLat = ((coord2.y - coord1.y) * Math.PI) / 180;
        const deltaLon = ((coord2.x - coord1.x) * Math.PI) / 180;

        const a =
          Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        // 返回的距离单位为米
        return R * c;
      }

      line.getCoordinates().forEach(({ x, y }, index: number, arr: any) => {
        let label: string;
        switch (index) {
          case 0:
            label = '起点';
            break;
          default:
            // 地球半径（单位：米）

            const coordinate1 = new maptalks.Coordinate(arr[index - 1]?.x, arr[index - 1]?.y);
            const coordinate2 = new maptalks.Coordinate(x, y);
            const resdist = getDistance(coordinate1, coordinate2);

            label = `${index === arr?.length - 1 ? '终点  ' : ''}   ${ceil(resdist, 2)} 米 `;
            break;
        }

        const textMarker = new maptalks.Label(label, [x, y], {
          text: `文字内容${index}`,
          translate: [100, 0],
          zIndex: 2,

          textSymbol: {
            textFaceName: 'diamond',
            textFill: '#34495e',
            textHaloFill: '#fff',
            textHaloRadius: 2,
            textSize: 10,
            textWeight: 'bold',
            textVerticalAlignment: 'top',
            textAlign: 'left',
            textDy: -15
          }
        });
        textMarker?.addTo(layer);
      });
      const resLine = (afterCreate && afterCreate(line, item, i, data, layer)) || line;

      return resLine;
    });

    layer?.addGeometry(resLine);
  }, [data, layer]);
};
