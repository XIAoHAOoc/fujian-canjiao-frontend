import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Input, Popconfirm, Space, Tag, Typography, Tabs } from 'antd';
import EquipmentVideo from './equipment-video';
import { attempt, f, Grid, Loaded, useLoad } from './common';
import s from '../../styles/local-operations.module.css';
function VideoTile({ stream, name, muted = false }: any) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) { ref.current.srcObject = stream; ref.current.play().catch(() => {}); } }, [stream]);
  return <div className={s.videoTile}><video ref={ref} autoPlay playsInline muted={muted} /><p>{name}</p></div>;
}
function PersonMeeting({ api, user, eventId, revision, refresh, act }: any) {
  const rooms = useLoad(api, '/ops/rooms', revision), [code, setCode] = useState(''), [session, setSession] = useState<any>(null), [stream, setStream] = useState<MediaStream>(null), [peers, setPeers] = useState<any[]>([]), [error, setError] = useState(''), [busy, setBusy] = useState(false), [mic, setMic] = useState(true), [camera, setCamera] = useState(true);
  const cleanup = useRef<() => void>(() => {});
  const join = async () => {
    setBusy(true); setError(''); let media: MediaStream;
    try { if (!navigator.mediaDevices?.getUserMedia) throw new Error('当前环境无法使用摄像头，请用 localhost 或 HTTPS 访问。'); media = await navigator.mediaDevices.getUserMedia({ audio: true, video: { width: 640, height: 360 } }); const joined = await api('/ops/rooms/join', { method: 'POST', body: { code } }); setStream(media); setSession(joined); setMic(true); setCamera(true); refresh(); } catch (e: any) { media?.getTracks().forEach(t => t.stop()); setError(e.message || '无法访问摄像头或麦克风'); } finally { setBusy(false); }
  };
  useEffect(() => {
    if (!session || !stream) return;
    let live = true, timer: any, cursor = 0;
    const connections = new Map<string, { pc: RTCPeerConnection; stream?: MediaStream; name: string; candidates: RTCIceCandidateInit[] }>();
    const publish = () => { if (live) setPeers([...connections.entries()].map(([id, p]) => ({ id, name: p.name, stream: p.stream, state: p.pc.connectionState }))); };
    const send = (targetId, payload) => api(`/ops/participants/${session.participantId}/signals`, { method: 'POST', body: { targetId, payload } });
    const get = (id, name = '远端终端') => {
      if (connections.has(id)) return connections.get(id);
      const pc = new RTCPeerConnection({ iceServers: [] }), peer = { pc, name, candidates: [] as RTCIceCandidateInit[], stream: undefined as MediaStream | undefined }; connections.set(id, peer);
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      pc.onicecandidate = ev => { if (ev.candidate && live) send(id, { type: 'candidate', candidate: ev.candidate.toJSON() }).catch(e => { if (live) setError(e.message); }); };
      pc.ontrack = ev => { peer.stream = ev.streams[0] || new MediaStream([ev.track]); publish(); };
      pc.onconnectionstatechange = publish; publish(); return peer;
    };
    const poll = async () => {
      try {
        const result = await api(`/ops/participants/${session.participantId}/poll?after=${cursor}`); if (!live) return;
        const present = new Set(result.participants.map(p => p.id));
        for (const [id, peer] of connections) if (!present.has(id)) { peer.pc.close(); connections.delete(id); }
        for (const p of result.participants) if (p.id !== session.participantId && !connections.has(p.id)) { const peer = get(p.id, p.name); if (session.participantId < p.id) { const offer = await peer.pc.createOffer(); await peer.pc.setLocalDescription(offer); await send(p.id, { type: 'offer', sdp: offer.sdp }); } }
        for (const signal of result.signals) {
          if (!present.has(signal.senderId)) { cursor = signal.id; continue; }
          const peer = get(signal.senderId, result.participants.find(p => p.id === signal.senderId)?.name), payload = signal.payload;
          if (payload.type === 'candidate') { if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(payload.candidate); else peer.candidates.push(payload.candidate); }
          else { await peer.pc.setRemoteDescription({ type: payload.type, sdp: payload.sdp }); for (const candidate of peer.candidates.splice(0)) await peer.pc.addIceCandidate(candidate); if (payload.type === 'offer') { const answer = await peer.pc.createAnswer(); await peer.pc.setLocalDescription(answer); await send(signal.senderId, { type: 'answer', sdp: answer.sdp }); } }
          cursor = signal.id;
        }
        publish(); if (live) timer = setTimeout(poll, 1200);
      } catch (e: any) { if (live) { setError(e.message); if ([401, 403, 409].includes(e.status)) { cleanup.current(); setSession(null); setStream(null); setPeers([]); } else timer = setTimeout(poll, 4000); } }
    };
    cleanup.current = () => { if (!live) return; live = false; clearTimeout(timer); connections.forEach(p => p.pc.close()); connections.clear(); stream.getTracks().forEach(t => t.stop()); api(`/ops/participants/${session.participantId}/leave`, { method: 'POST' }).catch(() => {}); };
    poll(); return () => cleanup.current();
  }, [api, session, stream]);
  const leave = () => { cleanup.current(); setSession(null); setStream(null); setPeers([]); };
  return <div className={s.stack}><div className={s.bar}><Typography.Title level={3}>视频会商</Typography.Title>{user.role !== 'student' && <Button onClick={() => act('创建会商室', [f('name', '会商名称')], v => api('/ops/rooms', { method: 'POST', body: { ...v, ...(eventId ? { eventId } : {}) } }))}>创建会商室</Button>}</div><Alert showIcon type="info" message="WebRTC 终端间音视频，最多同时 6 个终端。点击加入后由浏览器请求摄像头和麦克风权限；媒体直接在终端之间传输。当前使用本地网络连接，跨网络部署需要配置 HTTPS 和 STUN/TURN。" />{error && <Alert showIcon type="error" message={error} closable onClose={() => setError('')} />}
    {session ? <Card title={session.name} extra={<Space><Button onClick={() => { stream.getAudioTracks().forEach(t => { t.enabled = !mic; }); setMic(!mic); }}>{mic ? '静音' : '开启麦克风'}</Button><Button onClick={() => { stream.getVideoTracks().forEach(t => { t.enabled = !camera; }); setCamera(!camera); }}>{camera ? '关闭画面' : '开启画面'}</Button><Button danger onClick={leave}>离开会商</Button></Space>}><div className={s.videoGrid}><VideoTile stream={stream} name={`${user.displayName}（自己）`} muted />{peers.map(p => <div key={p.id}><VideoTile stream={p.stream} name={`${p.name} · ${p.state}`} /></div>)}</div>{!peers.length && <p>已加入，等待其他终端使用邀请码进入。</p>}</Card> : <Card><Space wrap><Input aria-label="会商邀请码" placeholder="输入会商邀请码" value={code} onChange={e => setCode(e.target.value)} style={{ width: 260 }} /><Button type="primary" loading={busy} disabled={!code.trim()} onClick={join}>开启音视频并加入</Button></Space></Card>}
    <Card title="我主持或参加的会商"><Loaded state={rooms}>{list => <Grid data={list} columns={[{ title: '名称', dataIndex: 'name' }, { title: '邀请码（主持人可见）', render: (_, r) => r.joinCode ? <Typography.Text copyable>{r.joinCode}</Typography.Text> : '由主持人提供' }, { title: '操作', render: (_, r) => <Space>{r.joinCode && <Button type="link" onClick={() => setCode(r.joinCode)}>填入邀请码</Button>}{r.canManage && <Popconfirm title="结束会商，所有终端将无法继续交换信令？" onConfirm={() => attempt(async () => { await api(`/ops/rooms/${r.id}/close`, { method: 'POST' }); if (session?.roomId === r.id) leave(); refresh(); })}><Button type="link" danger>结束会商</Button></Popconfirm>}</Space> }]} />}</Loaded></Card>
  </div>;
}

export default function VideoMeeting(props:any){
 return <Tabs destroyInactiveTabPane items={[
  {key:'equipment',label:'设备录像与监测',children:<EquipmentVideo {...props}/>},
  {key:'meeting',label:'师生音视频会商',children:<PersonMeeting {...props}/>}
 ]}/>;
}
