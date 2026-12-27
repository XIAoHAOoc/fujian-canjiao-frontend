import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Input, Modal, Progress, Tag, Typography, message } from 'antd';
import { AimOutlined, CheckCircleOutlined, CompassOutlined, FireOutlined, LockOutlined } from '@ant-design/icons';
import s from '../../styles/student-challenges.module.css';

type Challenge = { id: string; title: string; detail: string; points: number; icon: React.ReactNode };

const challengePool: Challenge[] = [
  { id: 'timeline', title: '找出事故转折点', detail: '回到案例演示，找出最早需要上报的异常环节。', points: 20, icon: <AimOutlined /> },
  { id: 'map', title: '标记一个关键点位', detail: '在环境应急一张图中添加一个你认为必须复核的点位。', points: 30, icon: <CompassOutlined /> },
  { id: 'reason', title: '写下判断依据', detail: '用一句话说明你为什么选择这个点位或处置动作。', points: 25, icon: <FireOutlined /> }
];

function todayKey() {
  const now = new Date();
  return `student-challenge-${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export default function StudentChallenges({ user, onChange }: { user: any; onChange: (module: string, query?: Record<string, string>) => void }) {
  const [done, setDone] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [savedReason, setSavedReason] = useState('');
  const storageKey = useMemo(() => `${todayKey()}-${user.id}`, [user.id]);
  const reasonStorageKey = `${storageKey}-reason`;

  useEffect(() => {
    try {
      const value = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(value)) setDone(value.filter((id): id is string => typeof id === 'string'));
      const saved = window.localStorage.getItem(reasonStorageKey);
      if (saved) setSavedReason(saved);
    } catch { /* ignore malformed local progress */ }
    setHydrated(true);
  }, [storageKey, reasonStorageKey]);

  const completedPoints = challengePool.filter(item => done.includes(item.id)).reduce((sum, item) => sum + item.points, 0);
  const completed = done.length === challengePool.length;

  const finish = (challenge: Challenge) => {
    if (done.includes(challenge.id)) return;
    const next = [...done, challenge.id];
    setDone(next);
    window.localStorage.setItem(storageKey, JSON.stringify(next));
    message.success(`挑战完成，获得 ${challenge.points} 点学习能量`);
  };

  if (!hydrated) return null;

  return <section className={s.page} aria-labelledby="student-challenges-title">
    <div className={s.hero}>
      <div>
        <Typography.Title id="student-challenges-title" level={2}>今日现场侦察挑战</Typography.Title>
        <Typography.Paragraph>把案例阅读、地图判断和依据表达串成一个小任务。完成后会保留今日徽章，只记录在当前账号的本机。</Typography.Paragraph>
      </div>
      <div className={s.score} aria-label={`今日学习能量 ${completedPoints} 点`}><strong>{completedPoints}</strong><span>学习能量</span></div>
    </div>
    <Alert type={completed ? 'success' : 'info'} showIcon message={completed ? '今日挑战已完成，现场判断力 +1' : `完成任意任务，逐步收集今日徽章（${done.length}/${challengePool.length}）`} />
    <Progress percent={Math.round((done.length / challengePool.length) * 100)} showInfo={false} strokeColor="#16b7a6" />
    <div className={s.grid}>
      {challengePool.map(challenge => {
        const isDone = done.includes(challenge.id);
        return <Card key={challenge.id} className={isDone ? s.completed : ''} title={<span className={s.cardTitle}>{challenge.icon}{challenge.title}</span>} extra={isDone ? <Tag color="success" icon={<CheckCircleOutlined />}>已完成</Tag> : <Tag icon={<LockOutlined />}>{challenge.points} 能量</Tag>}>
          <p>{challenge.detail}</p>
          <Button type={isDone ? 'default' : 'primary'} block disabled={isDone} onClick={() => {
            if (challenge.id === 'timeline') onChange('cases', { caseView: 'resume' });
            if (challenge.id === 'map') onChange('map');
            if (challenge.id === 'reason') setReasonOpen(true);
            else finish(challenge);
          }}>{isDone ? '已收集徽章' : challenge.id === 'timeline' ? '去案例演示' : challenge.id === 'map' ? '去地图标注' : '填写判断依据'}</Button>
          {challenge.id === 'reason' && savedReason && <Typography.Paragraph type="secondary" className={s.reason}>“{savedReason}”</Typography.Paragraph>}
        </Card>;
      })}
    </div>
    {completed && <div className={s.badge}><Typography.Text strong>🏅 今日现场判断徽章</Typography.Text><Typography.Text type="secondary">明天会刷新三项新的挑战目标。</Typography.Text></div>}
    <Modal title="提交判断依据" open={reasonOpen} okText="提交并收集徽章" cancelText="稍后再写" onCancel={() => setReasonOpen(false)} onOk={() => {
      const value = reason.trim();
      if (value.length < 8) { message.warning('请至少写 8 个字，说明你的判断依据'); return; }
      window.localStorage.setItem(reasonStorageKey, value);
      setSavedReason(value);
      setReasonOpen(false);
      finish(challengePool[2]);
    }}>
      <Typography.Paragraph type="secondary">例如：该点位位于下风向且靠近居民区，需要优先复核。</Typography.Paragraph>
      <Input.TextArea value={reason} onChange={event => setReason(event.target.value)} rows={4} maxLength={160} showCount placeholder="写下你的判断依据" />
    </Modal>
  </section>;
}
