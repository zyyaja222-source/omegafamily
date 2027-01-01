const { db, sha, pinHash, verifyPin, current, setCookie, clearCookie, json, body } = require('./_supabase');
const OWNER_ROLE = 'owner';
async function bootstrapOwner() {
  const id = String(process.env.OMEGA_OWNER_ID || '').trim();
  const pin = String(process.env.OMEGA_OWNER_PIN || '');
  if (!id || !pin) throw new Error('OMEGA_OWNER_ID dan OMEGA_OWNER_PIN harus diatur di Vercel.');
  const found = await db(`staff_accounts?login_id=ilike.${encodeURIComponent(id)}&select=id,role,is_active&limit=1`);
  if (found.length) {
    if (found[0].role !== OWNER_ROLE) throw new Error('ID Owner sudah digunakan akun non-Owner.');
    return found[0];
  }
  const profiles = await db('management_profiles?role=eq.owner&select=id&limit=1');
  const profile = profiles[0] || (await db('management_profiles', { method:'POST', headers:{ Prefer:'return=representation' }, body:JSON.stringify([{ role:'owner', display_name:id, is_visible:true, sort_order:1 }]) }))[0];
  return (await db('staff_accounts', { method:'POST', headers:{ Prefer:'return=representation' }, body:JSON.stringify([{ login_id:id, pin_hash:pinHash(pin), role:'owner', profile_id:profile.id, is_active:true }]) }))[0];
}
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  try {
    const b=body(req);
    if (req.method !== 'POST') return json(res,405,{message:'Method not allowed'});
    if (b.action === 'login') {
      await bootstrapOwner();
      const id=String(b.id||'').trim();
      const rows=await db(`staff_accounts?login_id=ilike.${encodeURIComponent(id)}&select=id,login_id,pin_hash,role,profile_id,is_active&limit=1`);
      const account=rows[0];
      if (!account || !account.is_active || !verifyPin(b.pin,account.pin_hash)) return json(res,401,{message:'ID atau PIN salah.'});
      const token=require('crypto').randomBytes(32).toString('base64url');
      const expires=new Date(Date.now()+8*60*60*1000).toISOString();
      await db('staff_sessions',{method:'POST',body:JSON.stringify([{account_id:account.id,token_hash:sha(token),expires_at:expires}])});
      setCookie(res,token);
      return json(res,200,{ok:true,name:account.login_id,role:account.role});
    }
    if (b.action === 'logout') {
      const token=(req.headers.cookie||'').match(/(?:^|;\s*)omega_session=([^;]+)/);
      if(token) await db(`staff_sessions?token_hash=eq.${encodeURIComponent(sha(decodeURIComponent(token[1])))}&revoked_at=is.null`,{method:'PATCH',body:JSON.stringify({revoked_at:new Date().toISOString()})});
      clearCookie(res); return json(res,200,{ok:true});
    }
    if (b.action === 'me') {
      const account=await current(req);
      if(!account) return json(res,401,{ok:false});
      return json(res,200,{ok:true,id:account.login_id,role:account.role});
    }
    if (b.action === 'change-pin') {
      const account=await current(req);
      if(!account || account.role!=='owner') return json(res,403,{message:'Hanya Owner yang dapat mengganti PIN.'});
      if(String(b.newPin||'').length<6) return json(res,400,{message:'PIN baru minimal 6 karakter.'});
      const rows=await db(`staff_accounts?id=eq.${account.id}&select=pin_hash`);
      if(!rows[0] || !verifyPin(b.currentPin,rows[0].pin_hash)) return json(res,401,{message:'PIN saat ini salah.'});
      await db(`staff_accounts?id=eq.${account.id}`,{method:'PATCH',body:JSON.stringify({pin_hash:pinHash(b.newPin)})});
      await db(`staff_sessions?account_id=eq.${account.id}&revoked_at=is.null`,{method:'PATCH',body:JSON.stringify({revoked_at:new Date().toISOString()})});
      clearCookie(res); return json(res,200,{ok:true,message:'PIN berhasil diganti. Silakan login kembali.'});
    }
    return json(res,400,{message:'Aksi tidak dikenal.'});
  } catch(e) { console.error('omega panel:',e); return json(res,500,{message:'Server gagal memproses permintaan. Periksa konfigurasi Supabase.'}); }
};
