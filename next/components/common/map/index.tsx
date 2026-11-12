import React, { useEffect, useState, useRef, Fragment, useContext } from 'react';
import * as maptalks from 'maptalks';
import style from './index.module.css';
// import Consoles from './consoles';
import { GlobalContext } from '@context/global';
export function useMaptalks(divRef) {
  const maptalksRef = useRef();

  useEffect(() => {
    let map;
    if (divRef.current) {
      const mapOptions = {
        center: [119.30845466, 26.02760201],
        zoom: 16,
        minZoom: 8,
        maxZoom: 18,
        baseLayer: new maptalks.TileLayer('imageMap', {
          crossOrigin: 'Anonymous',
          urlTemplate:
            'https://t1.tianditu.gov.cn/DataServer?T=img_w&x={x}&y={y}&l={z}&tk=33061c75c51ca613f16e360f15134e13',
          subdomains: ['a', 'b', 'c', 'd'],
          visible: true,
          attribution: false
        }),
        attribution: false
      };
      map = new maptalks.Map(divRef.current, mapOptions);

      window.cjMap = map;
      window.layer = new maptalks.VectorLayer('main', {
        enableSimplify: false
      }).addTo(map);

      new maptalks.VectorLayer('main1', {
        enableSimplify: false
      }).addTo(map);

      maptalksRef.current = map;
    }

    return () => map?.remove?.();
  }, [divRef]);

  return maptalksRef;
}

const Map = (props) => {
  const { dispatch } = useContext(GlobalContext);

  const divRef = useRef();
  const maptalksRef = useMaptalks(divRef);

  useEffect(() => {
    const map = maptalksRef.current;
    window.cjMap = map;
    dispatch({
      type: 'saveMap',
      data: map
    });
  }, []);

  return (
    <Fragment>
      <div className={style['shadow-top']}></div>
      <div className={style['shadow-bottom']}></div>
      {/* <Consoles {...props} /> */}
      <div className={style['map']} ref={divRef} />
    </Fragment>
  );
};

export default Map;
