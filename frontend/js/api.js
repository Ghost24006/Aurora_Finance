let csrf='';
export function setCsrf(value){csrf=value||''}
export async function api(path,{method='GET',body,formData}={}){
  const options={method,credentials:'same-origin',headers:{}};
  if(method!=='GET')options.headers['X-CSRF-Token']=csrf;
  if(formData)options.body=formData;
  else if(body!==undefined){options.headers['Content-Type']='application/json';options.body=JSON.stringify(body)}
  let response;
  try{response=await fetch('/api/v1'+path,options)}catch{throw new Error('Cannot reach the backend server. Check that the app is running.')}
  const data=await response.json().catch(()=>({detail:'Unexpected server response.'}));
  if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:'Please check your input and try again.');
  return data;
}
export async function initCsrf(){const v=await api('/auth/csrf');setCsrf(v.csrf_token)}
