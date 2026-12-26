import { sections, resolveSubsystem, legacySubsystem } from './subsystems';

export type Audience = 'teacher' | 'student';
export const legacyTokenKey = 'fjcj.local.token';
export const audienceForRole = (role:string):Audience => role === 'student' ? 'student' : 'teacher';
export const tokenKeyFor = (audience:Audience) => `fjcj.local.${audience}.token`;
const modules = new Set(['portal','subsystem',...sections.flatMap(s=>s.items.map(i=>i[0]))]);
const groupExists = (id:string) => sections.some(s=>s.id===id);
export function parseRoleRoute(pathname:string,query:Record<string,any>) {
 const audience:Audience|undefined = pathname.startsWith('/teacher') ? 'teacher' : pathname.startsWith('/student') ? 'student' : undefined;
 if(!audience) {
  const requested=typeof query.module==='string'?query.module:'portal';
  const id=typeof query.subsystem==='string'?query.subsystem:undefined;
  const legacy=legacySubsystem(id);
  const module=requested==='event-flow'?'portal':requested==='templates'?'lessons':requested==='subsystem'&&legacy?legacy.landing:requested;
  return {audience,module,subsystem:resolveSubsystem(module,id)?.id,login:false,error:!modules.has(module)||id&&!legacy&&!groupExists(id)?'页面或子系统不存在':undefined};
 }
 const parts = Array.isArray(query.path) ? query.path : typeof query.path==='string' ? [query.path] : [];
 if(!parts.length)return {audience,module:'portal',subsystem:undefined,login:false,error:undefined};
 if(parts.length===1&&parts[0]==='login')return {audience,module:'portal',subsystem:undefined,login:true,error:undefined};
 if(parts.length===3&&parts[0]==='systems'&&parts[1]==='system'&&parts[2]==='templates')return {audience,module:'lessons',subsystem:'simulation',login:false,error:undefined};
 const id=parts[1],module=parts[2]||'subsystem';
 if(parts.length===3&&parts[0]==='systems'&&id==='system'&&module==='event-flow')return {audience,module:'portal',subsystem:undefined,login:false,error:undefined,moved:true};
 const legacy=legacySubsystem(id);
 if(parts[0]==='systems'&&parts.length>=2&&parts.length<=3&&legacy){
  if(module==='subsystem'||legacy.items.includes(module))return {audience,module:module==='subsystem'?legacy.landing:module,subsystem:legacy.id,login:false,error:undefined,moved:true};
  return {audience,module,subsystem:legacy.id,login:false,error:'功能不属于此子系统'};
 }
 let error:string|undefined;
 if(parts[0]!=='systems'||parts.length<2||parts.length>3||!groupExists(id))error='子系统页面不存在';
 else if(!modules.has(module)||module==='portal'||module!=='subsystem'&&!sections.find(s=>s.id===id)?.items.some(i=>i[0]===module))error='功能不属于此子系统';
 return {audience,module,subsystem:id,login:false,error};
}

export function roleHref(audience:Audience,query:Record<string,any>={}) {
 const requested=typeof query.module==='string'?query.module:'portal';
 const id=typeof query.subsystem==='string'?query.subsystem:undefined;
 const module=requested==='subsystem'?(legacySubsystem(id)?.landing||requested):requested;
 const group=resolveSubsystem(module,id);
 let pathname=`/${audience}`;
 if(module!=='portal'&&group)pathname+=`/systems/${group.id}${module==='subsystem'?'':`/${module}`}`;
 const params=new URLSearchParams();
 for(const [key,value]of Object.entries(query)) {
  if(['path','module','subsystem','next'].includes(key)||typeof value!=='string'||!value||value.length>4000)continue;
  const normalized=key==='returnSubsystem'?(legacySubsystem(value)?.id||value):value;
  if(key==='returnModule'&&!modules.has(normalized)||key==='returnSubsystem'&&!groupExists(normalized))continue;
  params.set(key,normalized);
 }
 return pathname+(params.toString()?`?${params}`:'');
}

export function safeReturnTo(audience:Audience,value:any):string {
 if(typeof value!=='string'||!value.startsWith(`/${audience}`)||/[\\\r\n]/.test(value))return `/${audience}`;
 const [path,search='']=value.split('?');
 const parts=path.split('/').filter(Boolean);
 if(parts[0]!==audience||parts.includes('.')||parts.includes('..')||/%/i.test(path))return `/${audience}`;
 const query=Object.fromEntries(new URLSearchParams(search));
 const parsed=parseRoleRoute(`/${audience}/[[...path]]`,{...query,path:parts.slice(1)});
 if(parsed.error||parsed.login)return `/${audience}`;
 return roleHref(audience,{...query,module:parsed.module,subsystem:parsed.subsystem});
}

export function switchAudienceReturn(target:Audience,context:Record<string,any>):string {
 if(typeof context.next==='string') {
  const source:Audience|undefined=context.next.startsWith('/teacher/')||context.next==='/teacher'?'teacher':context.next.startsWith('/student/')||context.next==='/student'?'student':undefined;
  if(!source)return `/${target}`;
  const safe=safeReturnTo(source,context.next);
  return safeReturnTo(target,`/${target}`+safe.slice(source.length+1));
 }
 return roleHref(target,context);
}

export type LabReturnSection = 'case'|'monitoring'|'resource'|'reading';
export const labReturnMessage = 'fjcj:return-to-student-lab';
export function isLabReturnSection(value:unknown):value is LabReturnSection {
 return value==='case'||value==='monitoring'||value==='resource'||value==='reading';
}
