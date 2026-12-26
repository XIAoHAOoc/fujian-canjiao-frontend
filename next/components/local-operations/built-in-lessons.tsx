import { Button, Card, Collapse, Space } from 'antd';
import lessons from '../../../local/lessons.json';
import { sections, visibleItems } from './subsystems';
import s from '../../styles/original-workflows.module.css';

export default function BuiltInLessons({ user, onChange }: any) {
  const tools = new Map(sections.flatMap(section =>
    visibleItems(section, user.role, user.access).map(([key, label]) => [key, label] as const)
  ));

  return <section className={s.panel}>
    <h1 className={s.title}>内置课程</h1>
    <p>按教学主题查看学习目标和练习步骤。阅读案例和操作工具可直接在相应页面完成。</p>
    <Collapse items={lessons.map(lesson => ({
      key: lesson.id,
      label: lesson.title,
      children: <Card size="small" bordered={false}>
        <h2>学习目标</h2>
        <p>{lesson.goal}</p>
        <h2>练习步骤</h2>
        <ol>{lesson.steps.map(step => <li key={step.title}>
          <Space wrap>
            <span>{step.title}</span>
            {tools.has(step.module) && <Button type="link" onClick={() => onChange(step.module)}>{tools.get(step.module)}</Button>}
          </Space>
        </li>)}</ol>
        <h2>完成后自查</h2>
        <ul>{lesson.checks.map(check => <li key={check}>{check}</li>)}</ul>
      </Card>
    }))}/>
  </section>;
}
