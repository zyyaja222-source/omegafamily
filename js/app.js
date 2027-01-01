(()=>{const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`),logo='https://i.ibb.co/SwBWmRqx/IMG-20261213-WA0037.jpg';
const modal=$('#ownerModal'),body=$('#panelBody'),loginHTML=body.innerHTML;
let site={settings:{},profiles:[]};
async function api(url,data,method){const r=await fetch(url,data||method?{method:method||'POST',headers:{'Content-Type':'application/json'},body:data&&JSON.stringify(data)}:undefined),d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(d.message||'Gagal memuat.'),{status:r.status});return d}
const card=p=>`<article class="card staff ${p.role==='owner'?'owner':''}"><img src="${esc(p.photo||logo)}" alt=""><div class="role">${esc(p.role.replace('_','-'))}</div><h3>${esc(p.display_name)}</h3>${p.tiktok_username?`<a class="tt-link" target="_blank" rel="noopener" href="https://www.tiktok.com/@${esc(p.tiktok_username)}">Cek Akun TikTok</a>`:''}</article>`;
async function load(){try{site=await api('/api/site-data');const profiles=Array.isArray(site?.profiles)?site.profiles:[];const get=r=>profiles.filter(p=>p&&p.role===r).map(card).join('');$('#staffPrimary').innerHTML=get('founder')+get('owner')+get('co_owner');$('#staffList').innerHTML=get('admin')||'<div class="muted">Belum ada Admin.</div>'}catch(e){$('#staffList').innerHTML='<div class="muted">Gagal memuat pengurus. Mencoba lagi otomatis.</div>'}}
window.omegaAccess=async()=>{const s=(await api('/api/site-data')).settings;return{gen1:s.gen1_open,gen2:s.gen2_open}};
load();setInterval(()=>{if(!document.hidden)load()},15000);
async function panel(){try{
const me=await api('/api/panel',{action:'me'});
// Normalize collection fields before rendering. Older deployments or partial API
const profiles=Array.isArray(me?.profiles)?me.profiles:[];
const staff=Array.isArray(me?.staff)?me.staff:[];
if(!me || !me.role) throw Error('Respons login panel tidak lengkap. Periksa endpoint /api/panel.');
const warn=[],safe=async(label,url,key)=>{try{const d=await api(url);if(!d[key])throw Error('respons tidak lengkap');return d}catch(e){warn.push(`${label} gagal dimuat: ${e.message}`);return null}};
const m=await safe('Data member','/api/members','members'),sd=await safe('Pengaturan','/api/site-data','settings');
const members=Array.isArray(m?.members)?m.members:[];if(sd)site=sd;
const owner=me.role==='owner',mgr=me.role!=='admin',s=sd?.settings;
const editable=profiles.filter(p=>p&& (owner||p.id===me.profileId));
body.innerHTML=`<h2>${esc(me.login)} (${esc(me.role)})</h2>${warn.map(w=>`<p role="alert">${esc(w)}</p>`).join('')}
${editable.map(p=>`<form class="setting-card" data-p="${p.id}"><h4>${esc(p.role)}</h4><input class="field" name="name" value="${esc(p.display_name)}" aria-label="Nama"><input class="field" name="tiktok" value="${esc(p.tiktok_username)}" placeholder="Username TikTok"><input type="file" name="photo" accept="image/*">${mgr?`<label><input type="checkbox" name="visible" ${p.is_visible?'checked':''}> Tampilkan</label>`:''}<button class="btn">Simpan profil</button></form>`).join('')}
${mgr&&s?`<div class="setting-card">${[1,2].map(g=>`<button class="btn" data-gen="${g}">GEN ${g}: ${s[`gen${g}_open`]?'terbuka (ketuk untuk kunci)':'terkunci (ketuk untuk buka)'}</button>`).join(' ')}</div>`:''}
${mgr?`<form class="setting-card" id="add"><h4>Tambah akun</h4><input class="field" name="name" placeholder="Nama" required><input class="field" name="id" placeholder="ID login" required><input class="field" name="pin" type="password" placeholder="PIN (min. 6)" required>${owner?'<select class="field" name="role"><option value="admin">Admin</option><option value="founder">Founder</option><option value="co_owner">Co-Owner</option></select>':''}<button class="btn primary">Tambah akun</button></form>
<div class="setting-card">${staff.filter(a=>a&&a.role!=='owner'&&(owner||a.role==='admin')).map(a=>`<div class="toggle-row"><span>${esc(a.login_id)} (${esc(a.role)})</span><button class="text-danger" data-rm="${a.id}">Hapus</button></div>`).join('')||'Belum ada akun.'}</div>`:''}
<div class="setting-card"><h4>Data member (${members.length})</h4><input class="field" id="find" placeholder="Cari username, nickname, atau gen 2">${members.map(m=>`<div class="toggle-row" data-m><span><b>${esc(m.nickname)}</b><br>@${esc(m.tiktok_username)} · gen ${esc(m.generation??'-')}<br><small>${esc(m.bio)}<br>${new Date(m.passed_at).toLocaleString('id-ID')}</small></span>${owner?`<button class="text-danger" data-del="${m.id}">Hapus</button>`:''}</div>`).join('')||'Belum ada member.'}</div>
${owner?'<form class="setting-card" id="pin"><h4>Ganti PIN</h4><input class="field" type="password" name="currentPin" placeholder="PIN lama" required><input class="field" type="password" name="newPin" placeholder="PIN baru" required><button class="btn">Ganti PIN</button></form>':''}<button class="text-danger" id="out">Keluar</button><p class="small">Versi panel: fix-4</p>`;
const run=async(fn)=>{try{await fn();await panel()}catch(e){alert(e.message)}},act=d=>run(()=>api('/api/panel',d));
body.querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));f.querySelector('button').disabled=true;
if(f.dataset.p){const file=d.photo;delete d.photo;if(mgr)d.visible=f.visible.checked;try{if(file.size)d.photo=await shrink(file)}catch{return alert('Foto tidak dapat dibaca.')}act({...d,action:'profile',profileId:f.dataset.p})}else act({...d,action:f.id})});
body.querySelectorAll('[data-gen]').forEach(b=>b.onclick=()=>run(async()=>{b.disabled=true;const k=`gen${b.dataset.gen}_open`,want=!s[k];await api('/api/site-data',{[k]:want},'PATCH');const now=(await api('/api/site-data')).settings;if(now[k]!==want)throw Error('GEN belum tersimpan di database.');alert(`GEN ${b.dataset.gen} tersimpan di database: ${want?'terbuka':'terkunci'}.`)}));
body.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>confirm('Hapus akun ini?')&&act({action:'remove',accountId:b.dataset.rm}));
body.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>confirm('Hapus data member ini?')&&run(()=>api('/api/members?id='+b.dataset.del,null,'DELETE')));
$('#find').oninput=e=>body.querySelectorAll('[data-m]').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(e.target.value.toLowerCase()));
$('#out').onclick=()=>run(()=>api('/api/panel',{action:'logout'}));
}catch(e){if(e.status===401){body.innerHTML=loginHTML;bind()}else body.innerHTML=`<p>${esc(e.message)} Tutup lalu buka lagi panel.</p>`}}
async function shrink(file){const i=await createImageBitmap(file),k=Math.min(1,480/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82).split(',')[1]}
function bind(){$('#ownerLogin').onsubmit=async e=>{e.preventDefault();try{await api('/api/panel',{action:'login',id:$('#ownerId').value.trim(),pin:$('#ownerPin').value});panel()}catch(x){alert(x.message)}}}
$('#openLogin').onclick=()=>{modal.showModal();body.innerHTML='<p>Memuat…</p>';panel()};$('#closePanel').onclick=()=>modal.close();localStorage.removeItem('omega-demo-state-v3');localStorage.removeItem('omega-demo-state-v2')})();
