export const protectionEquipment=['头盔','防护镜','防护服','防护靴','防护手套'];

// Keep saved manual instructions. Selecting a name never creates safety advice.
export function appendProtection(rows:any[],names:string[],maxRows=100){
 const existing=new Set(rows.map(row=>row.name?.trim()).filter(Boolean));
 const additions=[...new Set(names.map(name=>name.trim()).filter(Boolean))].filter(name=>!existing.has(name));
 if(!additions.length)throw new Error('请选择尚未加入清单的装备');
 if(additions.some(name=>name.length>1000))throw new Error('装备名称不能超过1000字');
 if(rows.length+additions.length>maxRows)throw new Error(`防护清单最多${maxRows}行`);
 return [...rows,...additions.map(name=>({name,usage:'',person:''}))];
}
