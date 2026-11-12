/* 
  @params options Object 
  选项参考 https://gitcode.gitcode.host/docs-cn/video.js-docs-cn/docs/guides/options.html



  
*/

import { memo, useEffect, useRef, useState } from 'react';
import videojs from 'video.js';
import 'videojs-flvjs-es6';
import 'video.js/dist/video-js.css';
import videoZhCN from 'video.js/dist/lang/zh-CN.json';
import _ from 'lodash';
import style from './index.module.css';

const CjVideo = memo((props: any) => {
  const videoRef = useRef(null);
  const playerRef = useRef(null);

  const [baseOptions, setBaseOptions] = useState({
    autoplay: true,
    controls: true,
    loop: true,
    muted: true,
    preload: 'auto',
    width: '100%',
    height: '100%',
    responsive: true,
    fluid: true,
    language: 'zh-CN',
    languages: {
      'zh-CN': videoZhCN
    },
    techOrder: ['html5', 'Flvjs'],
    flvjs: {
      mediaDataSource: {
        isLive: true,
        cors: true,
        withCredentials: false
      }
    },

    liveui: true,
    playbackRates: [0.5, 1, 1.5, 2],
    notSupportedMessage: '此视频暂无法播放，请稍后再试'
  });

  useEffect(() => {
    if (!playerRef.current) {
      const videoElement = videoRef.current;

      if (!videoElement) return;
      const options = {
        ...baseOptions,
        ...props?.options
      };

      const player = (playerRef.current = videojs(videoElement, options, () => {
        baseOptions?.autoplay && player?.play();
      }));
    } else {
      const player = playerRef.current;
    }
  }, [props?.options, videoRef]);

  useEffect(() => {
    const player = playerRef.current;

    return () => {
      if (player) {
        player.dispose();
        playerRef.current = null;
      }
    };
  }, [playerRef]);

  return (
    <div className={`${style['hb-video-wrap']}`}>
      <video-js ref={videoRef} className={`${style['video']}`}></video-js>
    </div>
  );
});

export default CjVideo;
