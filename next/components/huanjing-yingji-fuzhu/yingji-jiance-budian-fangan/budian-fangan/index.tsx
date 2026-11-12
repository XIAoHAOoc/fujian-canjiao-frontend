import { ReactPropTypes } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import style from './index.module.scss';
const FjcjYinJiJianceBudianFananBdfa = (props: any) => {
  const { routes } = props;
  return (
    <div className={`w-full h-full flex flex-col px-[24px] pt-[8px] relative`}>
      <nav className={`${style['nav']} flex flex-none mb-[21px]`}>
        <ul className={`flex `}>
          {routes?.map(({ levels, path, redirect, title }: any) => {
            return (
              <NavLink
                key={levels}
                className={({ isActive }) => {
                  return ` ${style['nav-item']} ${isActive ? style['nav-item-active'] : ''}`;
                }}
                to={path}
              >
                {title}
              </NavLink>
            );
          })}
        </ul>
      </nav>
      <div className="flex-1 overflow-hidden">
        <Outlet></Outlet>
      </div>
    </div>
  );
};
export default FjcjYinJiJianceBudianFananBdfa;
