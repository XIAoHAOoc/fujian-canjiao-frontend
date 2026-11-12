import { useEffect, useRef } from 'react';
import flvjs from 'flv.js';
import getConfig from 'next/config';
const FlvPlayer = (props: any) => {
  const { publicRuntimeConfig } = getConfig();
  const videoRef = useRef(null);
  let player: any;
  useEffect(() => {
    const videoElement = document.getElementById('videoElement');

    if (videoElement && flvjs.isSupported()) {
      player = flvjs.createPlayer({
        type: 'flv',
        url: props?.url
      });
      player.attachMediaElement(videoElement);
      player.load();
      player.play();
      console.log(player);
    }

    return () => {
      player?.unload();
    };
  }, []);

  return <video className={props?.className} id="videoElement" ref={videoRef} controls />;
};

export default FlvPlayer;
