import { sections, resolveSubsystem } from './subsystems';
import { classroomBasePath } from './classroom-config';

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
  const module=requested;
  const id=typeof query.subsystem==='string'?query.subsystem:undefined;
  return {audience,module,subsystem:resolveSubsystem(module,id)?.id,login:false,error:!modules.has(module)||id&&!groupExists(id)?'页面或子系统不存在':undefined};
 }
 const parts = Array.isArray(query.path) ? query.path : typeof query.path==='string' ? [query.path] : [];
 if(!parts.length)return {audience,module:'portal',subsystem:undefined,login:false,error:undefined};
 if(parts.length===1&&parts[0]==='login')return {audience,module:'portal',subsystem:undefined,login:true,error:undefined};
 const id=parts[1],module=parts[2]||'subsystem';
 let error:string|undefined;
 if(parts[0]!=='systems'||parts.length<2||parts.length>3||!groupExists(id))error='子系统页面不存在';
 else if(!modules.has(module)||module==='portal'||module!=='subsystem'&&!sections.find(s=>s.id===id)?.items.some(i=>i[0]===module))error='功能不属于此子系统';
 return {audience,module,subsystem:id,login:false,error};
}

export function roleHref(audience:Audience,query:Record<string,any>={}) {
 const module=typeof query.module==='string'?query.module:'portal';
 const group=resolveSubsystem(module,typeof query.subsystem==='string'?query.subsystem:undefined);
 let pathname=`/${audience}`;
 if(module!=='portal'&&group)pathname+=`/systems/${group.id}${module==='subsystem'?'':`/${module}`}`;
 const params=new URLSearchParams();
 for(const [key,value]of Object.entries(query)) {
  if(['path','module','subsystem','next'].includes(key)||typeof value!=='string'||!value||value.length>4000)continue;
  if(key==='returnModule'&&!modules.has(value)||key==='returnSubsystem'&&!groupExists(value))continue;
  params.set(key,value);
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

export function returnToStudentLab({event,experiment}:{event:string,experiment:string},navigate:()=>void,section?:LabReturnSection) {
 const opener = window.opener as Window|null;
 if (opener && !opener.closed && event && experiment) {
  try {
   const original = new URL(opener.location.href);
   const path = classroomBasePath + roleHref('student',{module:'student-diffusion'});
   if (original.origin===window.location.origin && original.pathname===path &&
       original.searchParams.get('event')===event && original.searchParams.get('experiment')===experiment) {
    if (section) opener.postMessage({type:labReturnMessage,event,experiment,section},original.origin);
    opener.focus();
    window.close();
    // Browsers can deny a scripted close, for example after manual navigation.
    window.setTimeout(()=>{if (!window.closed) navigate();},200);
    return;
   }
  } catch {
   // Opening the reference separately or navigating its opener may leave no accessible lab tab.
  }
 }
 navigate();
}
