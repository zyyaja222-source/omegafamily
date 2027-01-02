const { db, current, json, body } = require('./_supabase');
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  try {
    if(req.method==='GET'){
      const [settingsRows, profileRows, staffRows]=await Promise.all([
        db('site_settings?id=eq.1&select=gen1_open,gen2_open,updated_at'),
        db('management_profiles?select=id,role,display_name,tiktok_username,photo_path,is_visible,sort_order&order=sort_order.asc'),
        db('staff_accounts?is_active=eq.true&select=id,role,profile_id')
      ]);
      const settings = Array.isArray(settingsRows) ? settingsRows : [];
      const profiles = Array.isArray(profileRows) ? profileRows : [];
      const activeStaff = Array.isArray(staffRows) ? staffRows : [];
      const linkedCoOwnerIds = new Set(activeStaff.filter(a=>a.role==='co_owner'&&a.profile_id).map(a=>String(a.profile_id)));
      const base=(process.env.SUPABASE_URL||'')+'/storage/v1/object/public/omega-profiles/';
      if(!settings[0]) return json(res,500,{message:'Baris site_settings id=1 tidak ada.'});
      return json(res,200,{version:'fix-6',settings:settings[0],profiles:profiles.filter(p=>p && p.is_visible && (p.role!=='co_owner' || linkedCoOwnerIds.has(String(p.id)))).map(p=>({...p,photo:p.photo_path?base+p.photo_path:''}))});
    }
    if(req.method==='PATCH'){
      const actor=await current(req);
      if(!actor || !['owner','founder','co_owner'].includes(actor.role)) return json(res,403,{message:'Tidak memiliki izin.'});
      const b=body(req), patch={};
      if(typeof b.gen1_open==='boolean') patch.gen1_open=b.gen1_open;
      if(typeof b.gen2_open==='boolean') patch.gen2_open=b.gen2_open;
      if(!Object.keys(patch).length) return json(res,400,{message:'Tidak ada pengaturan valid.'});
      patch.updated_by=actor.id;
      patch.updated_at=new Date().toISOString();
      // Require PostgREST to return the row actually changed. An empty result
      // must never be reported as a successful save.
      const rows=await db('site_settings?id=eq.1&select=id,gen1_open,gen2_open,updated_at,updated_by',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(patch)});
      if(!Array.isArray(rows) || rows.length!==1) {
        return json(res,409,{message:'Pengaturan belum tersimpan: baris site_settings dengan id=1 tidak ditemukan. Periksa data awal tabel Supabase.'});
      }
      const saved=rows[0];
      for (const key of ['gen1_open','gen2_open']) {
        if (Object.prototype.hasOwnProperty.call(patch,key) && saved[key] !== patch[key]) {
          return json(res,500,{message:`Pengaturan ${key} tidak cocok setelah disimpan. Coba lagi.`});
        }
      }
      // Read-after-write verification protects against false-positive UI state.
      const verify=await db('site_settings?id=eq.1&select=gen1_open,gen2_open,updated_at');
      if(!verify?.[0] || (Object.prototype.hasOwnProperty.call(patch,'gen1_open') && verify[0].gen1_open!==patch.gen1_open) || (Object.prototype.hasOwnProperty.call(patch,'gen2_open') && verify[0].gen2_open!==patch.gen2_open)) {
        return json(res,500,{message:'Supabase belum mengonfirmasi perubahan pengaturan. Muat ulang dan periksa database.'});
      }
      return json(res,200,{settings:verify[0],saved:true});
    }
    return json(res,405,{message:'Method not allowed'});
  } catch(e){console.error('omega site-data:',e);return json(res,500,{message:'Gagal memuat atau menyimpan data situs.'});}
};
