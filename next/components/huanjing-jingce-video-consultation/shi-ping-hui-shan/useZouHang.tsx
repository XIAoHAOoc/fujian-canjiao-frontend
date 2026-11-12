import { useContext, useEffect, useRef } from 'react';
import { GlobalContext } from '@context/global';
import * as maptalks from 'maptalks';
import ReactDOMServer from 'react-dom/server';

import { first, isEmpty, last } from 'lodash';
import { Descriptions } from 'antd';

const removeLayer = ({ layerName, map }: any) => {
  map?.removeLayer(layerName);
};

const layerClear = ({ layerName, map }: any) => {
  !isEmpty(map) && map?.getLayer(layerName)?.clear();
};
const useCreateLayer = ({ layerName, map }: any) => {
  const layerRef = useRef(null);

  useEffect(() => {
    if (isEmpty(map)) return;
    layerRef.current = new maptalks.VectorLayer(layerName).addTo(map);
    return () => {
      removeLayer({ layerName, map });
    };
  }, [map]);
  return [layerRef.current];
};

// 起始点位
// export const useQsMark = (data: any) => {
//   const { state } = useContext(GlobalContext);
//   const { map } = state;

//   const layerName = 'qsmarklayer';

//   const [layer] = useCreateLayer({ layerName, map });
//   const filterData = (data: any) => {
//     return data?.filter((item) => item.isStart || item.isEnd);
//   };
//   const createMark = (data: any[]) => {
//     const marklist = filterData(data);

//     const marks = marklist?.map(
//       ({ coordinate, isStart }) =>
//         new maptalks.Marker([coordinate?.longitude, coordinate?.latitude], {
//           symbol: {
//             markerType: 'pin',
//             markerFill: isStart ? '#01b26d' : '#f5222d',
//             textName: isStart ? '起点' : '终点',
//             textFill: '#fff',
//             textHorizontalAlignment: 'center',
//             textVerticalAlignment: 'bottom',
//             markerFillOpacity: 1,
//             markerLineColor: '#ffffff',
//             markerLineWidth: 3,
//             markerLineOpacity: 1,
//             markerLineDasharray: [],
//             markerWidth: 40,
//             markerHeight: 40,
//             markerDx: 0,
//             markerDy: 0,
//             markerOpacity: 1
//           }
//         })
//     );
//     if (!isEmpty(marks)) {
//       layer?.addGeometry(marks);
//     }
//   };

//   useEffect(() => {
//     createMark(data);
//     return () => {
//       layerClear({ layerName, map });
//     };
//   }, [data, layer, map]);
// };
export const useQsMark = (data: any) => {
  const { state } = useContext(GlobalContext);
  const { map } = state;

  const layerName = 'qsmarklayer';

  const [layer] = useCreateLayer({ layerName, map });

  const createMark = (data: any[]) => {
    const marklist = [first(data), last(data)];
    const marks = marklist?.map(
      ({ lon, lat }, i, arr) =>
        new maptalks.Marker([lon, lat], {
          symbol: {
            markerType: 'pin',
            markerFill: i === 0 ? '#01b26d' : '#f5222d',
            textName: i === 0 ? '起点' : '终点',
            textFill: '#fff',
            textHorizontalAlignment: 'center',
            textVerticalAlignment: 'bottom',
            markerFillOpacity: 1,
            markerLineColor: '#ffffff',
            markerLineWidth: 3,
            markerLineOpacity: 1,
            markerLineDasharray: [],
            markerWidth: 40,
            markerHeight: 40,
            markerDx: 0,
            markerDy: 0,
            markerOpacity: 1
          }
        })
    );
    if (!isEmpty(marks)) {
      layer?.addGeometry(marks);
    }
  };

  useEffect(() => {
    if (isEmpty(data)) return layerClear({ layerName, map });
    createMark(data);
    return () => {
      layerClear({ layerName, map });
    };
  }, [data, layer, map]);
};

// 枚举值
const enumPointShape = (index: number, total: number) => {
  switch (index) {
    case 0:
    case total - 1:
      return 'pin';

    default:
      return 'ellipse';
  }
};

const enumColorByValue = (data: any) => {
  const lv = data?.some(({ lv }) => lv === true);
  switch (lv) {
    case true:
      return {
        type: 'radial',
        colorStops: [
          [0.0, 'rgba(216,115,149,0)'],
          [0.5, 'rgba(216,115,149,1)'],
          [1.0, 'rgba(216,115,149,1)']
        ]
      };
    default:
      return {
        type: 'radial',
        colorStops: [
          [0.0, '#fff'],
          [0.5, '#fff27e'],
          [1, '#f87e4b']
        ]
      };
  }
};
const enumMarkColor = (index: number, total: number, items: any) => {
  switch (index) {
    case 0:
      return '#01b26d';
    case total - 1:
      return '#f5222d';
    default:
      return '#dcdcaa';
    // enumColorByValue(items);
  }
};
const enumTextName = (index: number, total: number) => {
  switch (index) {
    case 0:
      return '起点';
    case total - 1:
      return '终点';
    default:
      return '';
  }
};
// 点位
export const usePointPosition = (data: any) => {
  const { state } = useContext(GlobalContext);
  const { map } = state;

  const layerName = 'pointPositionlayer';

  const [layer] = useCreateLayer({ layerName, map });

  const createMark = (data: any) => {
    const marks = data?.map(({ lon, lat, items, monitoringTime }, i: number, arr: any[]) => {
      // const content = ReactDOMServer.renderToStaticMarkup(
      //   <Descriptions title={monitoringTime} size="small" column={4} className="w-[50rem]">
      //     <Descriptions.Item
      //       label="经度"
      //       contentStyle={{
      //         whiteSpace: 'nowrap'
      //       }}
      //     >
      //       {lon}
      //     </Descriptions.Item>
      //     <Descriptions.Item
      //       label="纬度"
      //       contentStyle={{
      //         whiteSpace: 'nowrap'
      //       }}
      //     >
      //       {lat}
      //     </Descriptions.Item>
      //     {items?.map(({ cnName, id, units, value }) => (
      //       <Descriptions.Item
      //         key={id}
      //         label={cnName}
      //         contentStyle={{
      //           whiteSpace: 'nowrap'
      //         }}
      //       >
      //         {value + units}
      //       </Descriptions.Item>
      //     ))}
      //   </Descriptions>
      // );
      return new maptalks.Marker([lon, lat], {
        symbol: {
          markerType: enumPointShape(i, arr.length),
          markerFill: enumMarkColor(i, arr.length, items),
          textName: enumTextName(i, arr.length),
          textFill: '#fff',
          textHorizontalAlignment: 'center',
          textVerticalAlignment: 'bottom',
          markerFillOpacity: 1,
          markerLineColor: '#ffffff',
          markerLineWidth: 3,
          markerLineOpacity: 1,
          markerLineDasharray: [],
          markerWidth: 40,
          markerHeight: 40,
          markerDx: 0,
          markerDy: 0,
          markerOpacity: 1
        }
      });
      // ?.setInfoWindow({
      //   content
      // });
    });

    if (!isEmpty(marks)) {
      layer?.addGeometry(marks);
    }
  };

  useEffect(() => {
    if (isEmpty(data)) return layerClear({ layerName, map });
    createMark(data);
    return () => {
      layerClear({ layerName, map });
    };
  }, [data, layer, map]);
};

// 走航路线
// export const useTrackLine = (data: any) => {
//   const { state } = useContext(GlobalContext);
//   const { map } = state;
//   const layerName = 'trackline';

//   const [layer] = useCreateLayer({ layerName, map });

//   const createLine = (data: any[]) => {
//     if (isEmpty(data)) return;
//     const lineCoordinate = data?.map(({ coordinate }) => [
//       coordinate?.longitude,
//       coordinate?.latitude
//     ]);

//     layer?.addGeometry(
//       new maptalks.LineString(lineCoordinate, {
//         symbol: {
//           lineColor: 'rgba(0, 222, 255,0.6)',
//           lineWidth: 6,
//           linePattern: [3, 3],
//           lineJoin: 'round', //miter, round, bevel
//           lineCap: 'round' //butt, round, square
//         }
//       })
//     );
//   };

//   useEffect(() => {
//     createLine(data);
//     return () => {
//       layerClear({ layerName, map });
//     };
//   }, [data, layer, map]);
// };

export const useTrackLine = (data: any) => {
  const { state } = useContext(GlobalContext);
  const { map } = state;
  const layerName = 'trackline';

  const [layer] = useCreateLayer({ layerName, map });

  const createLine = (data: any[]) => {
    if (isEmpty(data)) return;
    const lineCoordinate = data?.map(({ lon, lat }) => [lon, lat]);

    layer?.addGeometry(
      new maptalks.LineString(lineCoordinate, {
        symbol: {
          lineColor: 'rgba(0, 222, 255,0.6)',
          lineWidth: 6,
          linePattern: [3, 3],
          lineJoin: 'round', //miter, round, bevel
          lineCap: 'round' //butt, round, square
        }
      })
    );
  };

  useEffect(() => {
    createLine(data);
    return () => {
      layerClear({ layerName, map });
    };
  }, [data, layer, map]);
};

// 移动到开始点位
// export const useAniamteToStartPoint = (data: any) => {
//   const { state } = useContext(GlobalContext);
//   const { map } = state;

//   useEffect(() => {
//     if (isEmpty(data)) return;
//     requestAnimationFrame(() => {
//       map?.animateTo(
//         {
//           center: [data?.[0]?.coordinate?.longitude, data?.[0]?.coordinate?.latitude]
//         },
//         {
//           duration: 3000
//         }
//       );
//     });
//   }, [data]);
// };
export const useAniamteToStartPoint = (data: any, watchOptions = []) => {
  const { state } = useContext(GlobalContext);
  const { map } = state;

  useEffect(() => {
    if (isEmpty(data)) return;
    requestAnimationFrame(() => {
      map?.animateTo(
        {
          center: [(first(data) as any)?.lon, (last(data) as any)?.lat]
        },
        {
          duration: 3000
        }
      );
    });
  }, [...watchOptions]);
};
