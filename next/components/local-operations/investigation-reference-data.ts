export function appendInvestigationEvidence(current:string|undefined,excerpt:string){
 const original=current||'';
 if(original.includes(excerpt))return {value:original,changed:false};
 const value=[original,excerpt].filter(Boolean).join('\n\n');
 if(value.length>12000)throw new Error('资料摘录追加后超过12000字，请先整理记录或将原资料另存为附件');
 return {value,changed:true};
}
export const unknownPollutant=status=>['污染源已知、污染物未知','污染源未知、污染物未知'].includes(status);
export const surveyGuidance=status=>({
 '污染物已知、污染源已知':'核对污染物资料及现场确认依据，再按固定源或流动源逐项记录调查情况。',
 '污染物已知、污染源未知':'先选择人工排查或技术溯源，记录技术方法与研判依据，再核实污染源类别。',
 '污染源已知、污染物未知':'先记录固定源或流动源信息；颜色、气味仅作为已有调查资料中的线索，结合采样鉴定核实。',
 '污染源未知、污染物未知':'分别形成污染源研判和可能污染物线索，说明仍需采样鉴定或补充核查的事项。'
}[status]||'先选择污染调查情况。');
