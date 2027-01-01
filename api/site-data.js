const { db, current, json, body } = require('./_supabase');
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  try {
    if(req.method==='GET'){
      const [settings,profiles]=await Promise.all([
        db('site_settings?id=eq.1&select=gen1_open,gen2_open,updated_at'),
        db('management_profiles?select=id,role,display_name,tiktok_username,photo_path,is_visible,sort_order&order=sort_order.asc')
      ]);
      return json(res,200,{settings:settings[0]||{gen1_open:false,gen2_open:true},profiles});
    }
    if(req.method==='PATCH'){
      const actor=await current(req);
      if(!actor || !['owner','founder','co_owner'].includes(actor.role)) return json(res,403,{message:'Tidak memiliki izin.'});
      const b=body(req), patch={};
      if(typeof b.gen1_open==='boolean') patch.gen1_open=b.gen1_open;
      if(typeof b.gen2_open==='boolean') patch.gen2_open=b.gen2_open;
      if(!Object.keys(patch).length) return json(res,400,{message:'Tidak ada pengaturan valid.'});
      patch.updated_by=actor.id;
      const rows=await db('site_settings?id=eq.1',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(patch)});
      return json(res,200,{settings:rows[0]||patch});
    }
    return json(res,405,{message:'Method not allowed'});
  } catch(e){console.error('omega site-data:',e);return json(res,500,{message:'Gagal memuat atau menyimpan data situs.'});}
};
