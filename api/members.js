const { db, current, json, body } = require('./_supabase');
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  try{
    if(req.method==='POST'){
      const b=body(req), username=String(b.username||'').replace(/^@/,'').trim().toLowerCase();
      if(!username) return json(res,400,{message:'Username wajib diisi.'});
      const generation=Number(b.generation);
      const row={tiktok_username:username,nickname:String(b.nickname||''),bio:String(b.bio||''),generation:[1,2].includes(generation)?generation:null,passed_at:new Date().toISOString()};
      const rows=await db('member_records?on_conflict=tiktok_username',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify([row])});
      return json(res,200,{ok:true,member:rows&&rows[0]});
    }
    const actor=await current(req);
    if(!actor) return json(res,401,{message:'Login diperlukan.'});
    if(req.method==='GET'){
      const rows=await db('member_records?select=id,tiktok_username,nickname,bio,generation,passed_at&order=passed_at.desc');
      return json(res,200,{members:rows});
    }
    if(req.method==='DELETE'){
      if(actor.role!=='owner') return json(res,403,{message:'Hanya Owner yang dapat menghapus data member.'});
      const id=String(req.query?.id||''); if(!id) return json(res,400,{message:'ID member wajib diisi.'});
      await db(`member_records?id=eq.${encodeURIComponent(id)}`,{method:'DELETE'});
      return json(res,200,{ok:true});
    }
    return json(res,405,{message:'Method not allowed'});
  }catch(e){console.error('omega members:',e);return json(res,500,{message:'Gagal memproses data member.'});}
};
