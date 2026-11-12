import React from 'react';
declare module 'videojs-flash';
declare module 'videojs-flvjs';
declare module 'videojs-flvjs-es6';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'video-js': React.DetailedHTMLProps<
        React.VideoHTMLAttributes<HTMLVideoElement>,
        HTMLVideoElement
      >;
    }
  }
}
