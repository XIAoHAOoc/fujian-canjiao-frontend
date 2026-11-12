import { GlobalContext } from '@context/global';
import { useContext, useEffect, useRef } from 'react';
import * as maptalks from 'maptalks';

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
