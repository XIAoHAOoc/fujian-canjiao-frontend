export function setRightDrawer({open, markType, data}) {
    return {
      type: 'rightDrawer',
      open,
      markType,
      data
    };
  }
  