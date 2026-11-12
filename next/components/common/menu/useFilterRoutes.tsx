const filterRoutes = (routes: any) => {
  return routes
    ?.filter(
      ({ properties }) => !(properties && 'hidden' in properties && properties?.hidden === true)
    )
    ?.map((route: any) => ({
      ...route,
      children: route?.properties?.noShowChildren === true ? null : filterRoutes(route?.children)
    }));
};
const useFilterRoutes = (routes: any) => {
  return filterRoutes(routes);
};

export default useFilterRoutes;
