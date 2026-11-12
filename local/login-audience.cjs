// A target portal restricts login; it never supplies an account's identity.
function loginAudienceAllowed(role,audience){
 if(audience===undefined)return ['teacher','student','admin'].includes(role);
 if(audience==='student')return role==='student';
 if(audience==='teacher')return role==='teacher'||role==='admin';
 return false;
}
module.exports={loginAudienceAllowed};
