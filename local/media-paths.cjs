const pattern=/^\/local-media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const actionImageFields=['effectImage','actionImageA','actionImageB','actionImageC','actionImageD'];

function projectImagePath(value){
 if(typeof value!=='string'||value.length>600||!/^\/(jiao-xue|icon|marker)\//.test(value))return false;
 try{
  const decoded=decodeURIComponent(value);
  return !decoded.includes('..')&&!/[?#\\%\x00-\x1f\x7f]/.test(decoded);
 }catch{return false;}
}

module.exports={pattern,actionImageFields,projectImagePath};
