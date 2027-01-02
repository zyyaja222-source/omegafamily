const crypto=require('crypto');
const {db,sha,pinHash,verifyPin,current,setCookie,clearCookie,json,body}=require('./_supabase');
const tries=new Map(), now=()=>new Date().toISOString(), q=encodeURIComponent;
const post=(t,row)=>db(t,{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(row)});
const patch=(t,row)=>db(t,{method:'PATCH',body:JSON.stringify(row)});
const revoke=id=>patch(`staff_sessions?account_id=eq.${id}&revoked_at=is.null`,{revoked_at:now()});
const byLogin=async id=>(await db(`staff_accounts?login_id=eq.${q(id)}&select=*`))[0];
const uuid=s=>/^[\w-]{1,64}$/.test(s);
module.exports=async(req,res)=>{try{
  if(req.method==='GET')return json(res,200,{version:'fix-4'});
  if(req.method!=='POST')return json(res,405,{message:'Method not allowed'});
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return json(res,403,{message:'Origin ditolak.'});
  const b=body(req);
  if(b.action==='login'){
    const id=String(b.id||'').trim(),k=(req.headers['x-forwarded-for']||'')+id,t=tries.get(k);
    if(t&&t.n>=5&&Date.now()-t.at<9e5)return json(res,429,{message:'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'});
    let a=await byLogin(id);
    const {OMEGA_OWNER_ID:oid,OMEGA_OWNER_PIN:opin}=process.env;
    if(!a&&oid&&id===oid&&String(b.pin)===opin&&!(await db('staff_accounts?role=eq.owner&select=id')).length){
      const p=(await db('management_profiles?role=eq.owner&select=id'))[0]||(await post('management_profiles',{role:'owner',display_name:'Rianz',is_visible:true,sort_order:2}))[0];
      a=(await post('staff_accounts',{login_id:id,pin_hash:pinHash(opin),role:'owner',profile_id:p.id,is_active:true}))[0];
    }
    if(!a||!a.is_active||!verifyPin(b.pin,a.pin_hash)){tries.set(k,{n:t&&Date.now()-t.at<9e5?t.n+1:1,at:Date.now()});return json(res,401,{message:'ID atau PIN salah.'})}
    tries.delete(k);const token=crypto.randomBytes(32).toString('base64url');
    await post('staff_sessions',{account_id:a.id,token_hash:sha(token),expires_at:new Date(Date.now()+288e5).toISOString()});
    setCookie(res,token);return json(res,200,{ok:true});
  }
  const me=await current(req);
  if(b.action==='logout'){if(me)await patch(`staff_sessions?id=eq.${me.sessionId}`,{revoked_at:now()});clearCookie(res);return json(res,200,{ok:true})}
  if(!me)return json(res,401,{message:'Login diperlukan.'});
  const owner=me.role==='owner',manager=owner||['founder','co_owner'].includes(me.role);
  const deny=()=>json(res,403,{message:'Tidak memiliki izin.'});
  if(b.action==='me'){
    const [staffRows, profileRows] = await Promise.all([
      manager ? db('staff_accounts?is_active=eq.true&select=id,login_id,role,profile_id') : Promise.resolve([]),
      db('management_profiles?select=id,role,display_name,tiktok_username,photo_path,is_visible,sort_order&order=sort_order.asc')
    ]);
    // Keep the API contract stable even if a database query returns an empty/null body.
    const staff = Array.isArray(staffRows) ? staffRows : [];
    const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, '') + '/storage/v1/object/public/omega-profiles/';
    const profiles = (Array.isArray(profileRows) ? profileRows : []).map(p => ({ ...p, photo: p.photo_path ? base + p.photo_path : '' }));
    return json(res,200,{role:me.role,login:me.login_id,profileId:me.profile_id,staff,profiles});
  }
  if(b.action==='pin'){
    if(!owner)return deny();
    const a=await byLogin(me.login_id);
    if(!verifyPin(b.currentPin,a.pin_hash))return json(res,400,{message:'PIN saat ini salah.'});
    if(String(b.newPin||'').length<6)return json(res,400,{message:'PIN minimal 6 karakter.'});
    await patch(`staff_accounts?id=eq.${me.id}`,{pin_hash:pinHash(b.newPin)});await revoke(me.id);clearCookie(res);return json(res,200,{ok:true});
  }
  if(b.action==='add'){
    const role=owner&&['founder','co_owner'].includes(b.role)?b.role:'admin',id=String(b.id||'').trim(),name=String(b.name||'').trim().slice(0,60);
    if(!manager)return deny();
    if(!/^[\w.-]{3,30}$/.test(id)||String(b.pin||'').length<6||!name)return json(res,400,{message:'Isi nama, ID (3-30 karakter), dan PIN minimal 6 karakter.'});
    if(await byLogin(id))return json(res,409,{message:'ID sudah dipakai.'});
    if(role!=='admin'&&(await db(`staff_accounts?role=eq.${role}&is_active=eq.true&select=id`)).length)return json(res,409,{message:'Role ini sudah terisi.'});
    const old=role!=='admin'&&(await db(`management_profiles?role=eq.${role}&select=id`))[0];
    const p=old||(await post('management_profiles',{role,display_name:name,is_visible:true,sort_order:{founder:1,co_owner:3,admin:10}[role]}))[0];
    if(old)await patch(`management_profiles?id=eq.${p.id}`,{display_name:name,is_visible:true});
    await post('staff_accounts',{login_id:id,pin_hash:pinHash(b.pin),role,profile_id:p.id,is_active:true});
    return json(res,200,{ok:true});
  }
  if(b.action==='remove'){
    if(!manager||!uuid(b.accountId))return deny();
    const a=(await db(`staff_accounts?id=eq.${b.accountId}&select=*`))[0];
    if(!a||a.role==='owner'||(!owner&&a.role!=='admin'))return deny();
    // Permanent removal: revoke/delete sessions, remove the uploaded photo,
    // then delete the staff account and its management profile.
    const profile=a.profile_id?(await db(`management_profiles?id=eq.${q(a.profile_id)}&select=id,photo_path`))[0]:null;
    await db(`staff_sessions?account_id=eq.${q(a.id)}`,{method:'DELETE'});
    if(profile?.photo_path){
      const key=process.env.SUPABASE_SECRET_KEY,base=String(process.env.SUPABASE_URL||'').replace(/\/$/,'');
      const r=await fetch(`${base}/storage/v1/object/omega-profiles/${profile.photo_path.split('/').map(encodeURIComponent).join('/')}`,{method:'DELETE',headers:{apikey:key,Authorization:`Bearer ${key}`}});
      if(!r.ok&&r.status!==404)throw Error('Tidak dapat menghapus foto profil dari penyimpanan.');
    }
    await db(`staff_accounts?id=eq.${q(a.id)}`,{method:'DELETE'});
    if(profile){
      const linked=await db(`staff_accounts?profile_id=eq.${q(profile.id)}&select=id`);
      if(!linked?.length)await db(`management_profiles?id=eq.${q(profile.id)}`,{method:'DELETE'});
    }
    return json(res,200,{ok:true,deleted:true});
  }
  if(b.action==='remove_profile'){
    if(!owner||!uuid(b.profileId))return deny();
    const p=(await db(`management_profiles?id=eq.${q(b.profileId)}&select=id,role,photo_path`))[0];
    if(!p||p.role!=='co_owner')return json(res,404,{message:'Profil Co-Owner tidak ditemukan.'});
    const linked=await db(`staff_accounts?profile_id=eq.${q(p.id)}&select=id`);
    // This route is exposed only for an orphaned Co-Owner profile in Owner Panel.
    // Remove any leftover active/inactive linked account and its sessions too.
    for(const a of (Array.isArray(linked)?linked:[])){
      await db(`staff_sessions?account_id=eq.${q(a.id)}`,{method:'DELETE'});
      await db(`staff_accounts?id=eq.${q(a.id)}`,{method:'DELETE'});
    }
    if(p.photo_path){
      const key=process.env.SUPABASE_SECRET_KEY,base=String(process.env.SUPABASE_URL||'').replace(/\/$/,'');
      const r=await fetch(`${base}/storage/v1/object/omega-profiles/${p.photo_path.split('/').map(encodeURIComponent).join('/')}`,{method:'DELETE',headers:{apikey:key,Authorization:`Bearer ${key}`}});
      if(!r.ok&&r.status!==404)throw Error('Tidak dapat menghapus foto profil dari penyimpanan.');
    }
    await db(`management_profiles?id=eq.${q(p.id)}`,{method:'DELETE'});
    return json(res,200,{ok:true,deleted:true});
  }
  if(b.action==='profile'){
    const pid=String(b.profileId||''),own=pid===String(me.profile_id);
    if(!uuid(pid)||!(owner||own))return deny();
    const u={};
    if(b.name)u.display_name=String(b.name).trim().slice(0,60);
    if(typeof b.tiktok==='string')u.tiktok_username=b.tiktok.replace(/^@+/,'').replace(/[^\w.]/g,'').slice(0,50);
    if(typeof b.visible==='boolean'&&manager)u.is_visible=b.visible;
    if(b.photo){
      const img=Buffer.from(String(b.photo),'base64');
      if(img.length>1e6||img[0]!==255||img[1]!==216)return json(res,400,{message:'Foto harus JPEG di bawah 1 MB.'});
      const path=`${pid}-${Date.now()}.jpg`,key=process.env.SUPABASE_SECRET_KEY;
      const r=await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/omega-profiles/${path}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'image/jpeg'},body:img});
      if(!r.ok)throw Error('upload '+r.status);u.photo_path=path;
    }
    await patch(`management_profiles?id=eq.${pid}`,u);return json(res,200,{ok:true});
  }
  return json(res,400,{message:'Aksi tidak dikenal.'});
}catch(e){console.error(e);return json(res,500,{message:'Server gagal memproses permintaan.'})}};
