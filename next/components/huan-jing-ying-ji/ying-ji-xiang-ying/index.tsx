import { Col, Row, Space, Button } from 'antd';
import { useNavigate, Outlet, NavLink, useLocation, useParams } from 'react-router-dom';
import style from './index.module.scss';
const FjcjYjxycxbh = (props) => {
  return (
    <div className={`layout-style-container antd-stylize flex flex-col`}>
      <Row justify="end" className={`mb-2 pointer-events-auto`}>
        <Col>
          <Space>
            {props?.routes?.map((item) => {
              return (
                <NavLink
                  key={item?.levels}
                  to={item?.path}
                  className={({ isActive }) => {
                    return `${style.navlink} ${isActive ? style?.active : null} `;
                  }}
                >
                  {item?.title}
                </NavLink>
              );
            })}
          </Space>
        </Col>
      </Row>
      <div className={`w-full h-full overflow-hidden  `}>
        <Outlet />
      </div>
    </div>
  );
};
export default FjcjYjxycxbh;
