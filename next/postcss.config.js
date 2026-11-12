module.exports = {
  plugins: {
    'postcss-preset-env': {
      autoprefixer: {
        flexbox: 'no-2009'
      },
      stage: 3,
      features: {
        'nesting-rules': true,
        'custom-properties': false
      }
    },
    'postcss-px-to-viewport': {
      viewportWidth: 1920,
      unitPrecision: 5,
      viewportUnit: 'vw',
      selectorBlackList: [],
      minPixelValue: 1,
      mediaQuery: false,
      exclude:[/node_modules/, /(local-(teaching|operations)|teaching-portal|subsystem-portal|manual-workspace)\.module\.css$/]
    },
    'postcss-import': {},
    'tailwindcss/nesting': {},
    tailwindcss: {},
    autoprefixer: { overrideBrowserslist: ['ie>=11', '>1% in CN'] }
  }
};
