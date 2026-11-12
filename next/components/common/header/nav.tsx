import { NavLink } from 'react-router-dom';
import style from './nav.module.scss';
const Nav = ({ routes }) => {
  return (
    <ul className={`${style['nav']}`}>
      {routes?.map(({ path, title, levels }) => {
        return (
          <li key={levels}>
            <NavLink
              to={path}
              className={({ isActive }) => {
                return `${style['nav-item']}  ${isActive ? style['active'] : ''}`;
              }}
            >
              {title}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
};

export default Nav;
