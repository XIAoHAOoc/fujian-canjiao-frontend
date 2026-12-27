export type SourceReference={kind:'monitoring'|'calculation';key:string;token:string};
export type SourceRequest={scope:string;sequence:number;target:'monitoring'|'replay';reference:SourceReference};
export type NoteReturnRequest={scope:string;sequence:number;noteId:number};
export type DetailNavigation<Request>={scope:string;request:Request|null;onHandled:(sequence:number,located:boolean)=>void};
export type OpenNoteSource=(noteId:number,reference:SourceReference)=>boolean;
