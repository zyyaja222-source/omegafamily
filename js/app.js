(()=>{const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`),logo='assets/omega-logo.webp';
const modal=$('#ownerModal'),body=$('#panelBody'),loginHTML=body.innerHTML;
let site={settings:{},profiles:[]};
async function api(url,data,method){const r=await fetch(url,data||method?{method:method||'POST',headers:{'Content-Type':'application/json'},body:data&&JSON.stringify(data)}:undefined),d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(d.message||'Gagal memuat.'),{status:r.status});return d}
const card=p=>`<article class="card staff ${p.role==='owner'?'owner':''}"><img src="${esc(p.photo||logo)}" alt=""><div class="role">${esc(p.role.replace('_','-'))}</div><h3>${esc(p.display_name)}</h3>${p.tiktok_username?`<a class="tt-link" target="_blank" rel="noopener" href="https://www.tiktok.com/@${esc(p.tiktok_username)}">Cek Akun TikTok</a>`:''}</article>`;
async function load(){try{site=await api('/api/site-data');const profiles=Array.isArray(site?.profiles)?site.profiles:[];const get=r=>profiles.filter(p=>p&&p.role===r).map(card).join('');$('#staffPrimary').innerHTML=get('founder')+get('owner')+get('co_owner');$('#staffList').innerHTML=get('admin')||'<div class="muted">Belum ada Admin.</div>'}catch(e){$('#staffList').innerHTML='<div class="muted">Gagal memuat pengurus. Mencoba lagi otomatis.</div>'}}
window.omegaAccess=async()=>{const s=(await api('/api/site-data')).settings;return{gen1:s.gen1_open,gen2:s.gen2_open}};
load();setInterval(()=>{if(!document.hidden)load()},15000);
const ROLE={owner:'Owner',founder:'Founder',co_owner:'Co-Owner',admin:'Admin'};
let addOpen=false;
async function panel(){try{
const me=await api('/api/panel',{action:'me'});
if(!me||!me.role)throw Error('Respons login panel tidak lengkap. Periksa endpoint /api/panel.');
const profiles=(Array.isArray(me.profiles)?me.profiles:[]).filter(Boolean),staff=(Array.isArray(me.staff)?me.staff:[]).filter(Boolean);
const warn=[],safe=async(label,url,key)=>{try{const d=await api(url);if(!d[key])throw Error('respons tidak lengkap');return d}catch(e){warn.push(`${label} gagal dimuat: ${e.message}`);return null}};
const m=await safe('Data member','/api/members','members'),sd=await safe('Pengaturan','/api/site-data','settings');
if(sd)site=sd;
const members=(Array.isArray(m?.members)?m.members:[]).filter(Boolean),s=sd?.settings;
const owner=me.role==='owner',mgr=me.role!=='admin',canEdit=p=>owner||p.id===me.profileId;
const mine=profiles.find(p=>p.id===me.profileId)||{display_name:me.login,role:me.role};
const accOf=p=>staff.find(a=>a.profile_id===p.id);
const newCount=members.filter(x=>Date.now()-new Date(x.passed_at).getTime()<7*864e5).length;
const others=mgr?staff.filter(a=>a.role!=='owner'):profiles.filter(p=>p.role!=='owner'&&p.is_visible);
const adminCount=mgr?staff.filter(a=>a.role==='admin').length:profiles.filter(p=>p.role==='admin'&&p.is_visible).length;
const avatar=p=>`<img src="${esc(p.photo||logo)}" alt="Foto ${esc(p.display_name)}">`;
const fields=p=>`<div class="panel-fields"><label>Nama<input name="name" value="${esc(p.display_name)}" maxlength="60"></label><label>Username TikTok<input name="tiktok" value="${esc(p.tiktok_username)}" placeholder="username"></label><label class="file-label">Foto profil · upload<input type="file" name="photo" accept="image/*"></label></div>`;
const visible=p=>mgr?`<div class="toggle-row"><span class="small">Tampilkan di halaman utama</span><button type="button" class="toggle-btn ${p.is_visible?'on':'off'}" data-vis="${esc(p.id)}" data-now="${p.is_visible?1:0}">${p.is_visible?'DITAMPILKAN':'DISEMBUNYIKAN'}</button></div>`:'';
const saveBtn='<button class="btn save-btn" type="submit">Simpan profil</button>';
const rmBtn=a=>a&&a.role!=='owner'&&(owner||(mgr&&a.role==='admin'))?`<button type="button" class="text-danger" data-rm="${esc(a.id)}">Hapus akun</button>`:'';
const orphanProfileDelete=p=>owner&&p?.role==='co_owner'&&!accOf(p)?`<button type="button" class="text-danger" data-rmp="${esc(p.id)}">Hapus Co-Owner</button>`:'';

const identity=role=>{
  const list=profiles.filter(p=>p.role===role),p=list.find(accOf)||list.find(x=>x.id===me.profileId)||list[0];
  if(!p)return `<div class="setting-card"><h4>${ROLE[role]}</h4><div class="empty-state">Belum ada akun ${ROLE[role]}.${owner?' Buat lewat “Tambah Admin”, lalu pilih role ini.':''}</div></div>`;
  const a=accOf(p),head=`<div class="card-head"><div class="person-avatar">${avatar(p)}</div><div class="person-title"><b>${esc(p.display_name)}</b><small>${ROLE[role]}${a?' · ID '+esc(a.login_id):''}</small></div>${rmBtn(a)}${orphanProfileDelete(p)}</div>`;
  return canEdit(p)?`<form class="setting-card" data-p="${esc(p.id)}"><h4>${ROLE[role]}</h4>${head}${fields(p)}${visible(p)}${saveBtn}</form>`:`<div class="setting-card"><h4>${ROLE[role]}</h4>${head}</div>`};

const ownerP=profiles.find(p=>p.role==='owner');
const ownerCard=ownerP&&canEdit(ownerP)?`<form class="setting-card owner-card" data-p="${esc(ownerP.id)}"><h4>Profil ${esc(ownerP.display_name)} · Owner</h4>${fields(ownerP)}${visible(ownerP)}${saveBtn}</form>`:'';

const adminCard=(p,a)=>{const head=`<div class="person-top"><div class="person-avatar">${avatar(p)}</div><div class="person-title"><b>${esc(p.display_name)}</b><small>${a?'Admin · ID '+esc(a.login_id):'Admin'}</small></div>${rmBtn(a)}${orphanProfileDelete(p)}</div>`;
  return canEdit(p)?`<form class="admin-card" data-p="${esc(p.id)}">${head}${fields(p)}${visible(p)}${saveBtn}</form>`:`<div class="admin-card">${head}</div>`};
const adminAcc=mgr?staff.filter(a=>a.role==='admin'):[];
const adminCards=mgr?adminAcc.map(a=>{const p=profiles.find(x=>x.id===a.profile_id);return p?adminCard(p,a):`<div class="admin-card"><div class="person-top"><div class="person-title"><b>${esc(a.login_id)}</b><small>Admin tanpa profil</small></div>${rmBtn(a)}</div></div>`}).join('')
  :profiles.filter(p=>p.role==='admin'&&p.id===me.profileId).map(p=>adminCard(p)).join('');

body.innerHTML=`${warn.map(w=>`<p class="pin-note" role="alert">${esc(w)}</p>`).join('')}
<div class="profile-banner"><div class="profile-main"><div class="profile-avatar">${avatar(mine)}${me.profileId?'<label class="avatar-upload" title="Upload foto profil">📷<input id="myPhoto" type="file" accept="image/*" aria-label="Upload foto profil"></label>':''}</div><div class="profile-copy"><div class="kicker">${owner?'OWNER':'STAFF'} PROFILE</div><h2>${esc(mine.display_name)}</h2><span class="profile-role">${esc(ROLE[me.role]||me.role)}</span></div></div><div class="new-member-count"><b>${m?newCount:'–'}</b><span>Member baru<br>7 hari terakhir</span></div></div>
<div class="dashboard-stats"><div class="dash-stat"><span>Total Pengurus</span><b>${others.length}</b></div><div class="dash-stat"><span>Total Member Masuk</span><b>${m?members.length:'–'}</b></div><div class="dash-stat"><span>Akun Admin</span><b>${adminCount}</b></div></div>
<section class="panel-section"><div class="panel-section-head"><div><div class="kicker">IDENTITAS UTAMA</div><h3>Founder, Owner &amp; Co-Owner</h3><p class="small">Founder di kiri, Owner di tengah, dan Co-Owner di kanan pada halaman utama.</p></div></div><div class="settings-grid">${identity('founder')}${identity('co_owner')}</div>${ownerCard}</section>
${mgr&&s?`<section class="panel-section"><div class="panel-section-head"><div><div class="kicker">PENGATURAN GENERASI</div><h3>Akses Grup Gen</h3><p class="small">Atur akses Gen 1 dan Gen 2 secara terpisah.</p></div></div><div class="setting-card">${[1,2].map(g=>{const on=s[`gen${g}_open`];return `<div class="toggle-row"><div><b>GEN ${g}</b><div class="small">${on?'Grup terbuka untuk anggota lolos seleksi':'Grup sedang dikunci'}</div></div><button type="button" class="toggle-btn ${on?'on':'off'}" data-gen="${g}">${on?'TERBUKA':'TERKUNCI'}</button></div>`}).join('')}</div></section>`:''}
<section class="panel-section"><div class="panel-section-head"><div><div class="kicker">MANAJEMEN AKSES</div><h3>Admin Management</h3><p class="small">Akun Admin otomatis terdaftar sebagai Pengurus di halaman utama.</p></div>${mgr?`<button type="button" class="btn primary" id="toggleAdd" aria-expanded="${addOpen}">+ Tambah Admin</button>`:''}</div>
${mgr?`<form class="setting-card add-card" id="add" autocomplete="off" ${addOpen?'':'hidden'}><h4>Tambah akun</h4><div class="panel-fields"><label>Nama<input name="name" placeholder="Nama" required></label><label>ID login<input name="id" placeholder="3-30 karakter" autocomplete="off" required></label><label>PIN<input name="pin" type="text" inputmode="numeric" placeholder="Minimal 6 karakter" minlength="6" autocomplete="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" style="-webkit-text-security:disc" required></label>${owner?'<label>Role<select name="role"><option value="admin">Admin</option><option value="founder">Founder</option><option value="co_owner">Co-Owner</option></select></label>':''}</div><button class="btn primary save-btn" type="submit">Tambah akun</button></form>`:''}
<div class="panel-list">${adminCards||'<div class="empty-state">Belum ada akun Admin.</div>'}</div>
</section>
<section class="panel-section"><div class="panel-section-head"><div><div class="kicker">DATABASE SELEKSI</div><h3>Data Member Masuk</h3><p class="small">Riwayat akun yang berhasil lolos seleksi.</p></div><span class="owner-tag">${members.length} DATA</span></div>
<input class="field" id="find" placeholder="Cari username, nickname, atau gen 2" aria-label="Cari member">
<div class="member-list">${members.map(x=>`<article class="member-row" data-m><div class="member-avatar">${esc([...String(x.nickname||x.tiktok_username||'?')][0].toUpperCase())}</div><div class="member-info"><b>${esc(x.nickname||'Tanpa nickname')}</b><span>@${esc(x.tiktok_username)} · gen ${esc(x.generation??'-')}</span><small>${esc(x.bio)}</small><small>${new Date(x.passed_at).toLocaleString('id-ID')}</small></div><span class="member-status">LOLOS</span>${owner?`<button type="button" class="text-danger" data-del="${esc(x.id)}">Hapus</button>`:''}</article>`).join('')||'<div class="empty-state">Belum ada anggota yang tercatat lolos seleksi.</div>'}</div></section>
${owner?`<section class="panel-section"><div class="kicker">KEAMANAN OWNER</div><h3>PIN Owner</h3><form class="setting-card" id="pin" autocomplete="off"><div class="panel-fields"><label>PIN lama<input type="text" name="currentPin" inputmode="numeric" autocomplete="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" style="-webkit-text-security:disc" required></label><label>PIN baru<input type="text" name="newPin" inputmode="numeric" minlength="6" autocomplete="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" style="-webkit-text-security:disc" required></label></div><div class="pin-note">Setelah PIN diganti, semua sesi Owner keluar dan kamu perlu login ulang.</div><button class="btn save-btn" type="submit">Ganti PIN</button></form></section>
<section class="panel-section project-section"><div><div class="kicker">PROJECT</div><h3>Unduh source code</h3><p class="small">Simpan project website OMEGA FAMILY dalam format ZIP.</p></div><a class="btn primary" id="downloadProject" href="/api/download-project">↓ Download Project ZIP</a></section>`:''}
<div class="panel-footer"><span>OMEGA FAMILY · ${owner?'Owner':'Staff'} Control · fix-5</span><button type="button" class="text-danger" id="out">Keluar dari panel</button></div>`;

const run=async fn=>{const y=modal.scrollTop;try{await fn();await panel();modal.scrollTop=y;load()}catch(e){alert(e.message);await panel()}},act=d=>run(()=>api('/api/panel',d));
const photo=async file=>{try{return await shrink(file)}catch{alert('Foto tidak dapat dibaca.');return null}};
body.querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f)),btn=f.querySelector('[type=submit]');btn.disabled=true;
  if(f.dataset.p){const file=d.photo;delete d.photo;if(file?.size){d.photo=await photo(file);if(!d.photo){btn.disabled=false;return}}act({...d,action:'profile',profileId:f.dataset.p})}
  // getAttribute: input bernama "id" menutupi properti f.id
  else{const action=f.getAttribute('id');run(async()=>{await api('/api/panel',{...d,action});if(action==='add')addOpen=false;if(action==='pin')alert('PIN diganti. Silakan login lagi.')})}});
const my=body.querySelector('#myPhoto');if(my)my.onchange=async()=>{if(!my.files[0])return;const data=await photo(my.files[0]);if(data)act({action:'profile',profileId:me.profileId,photo:data})};
body.querySelectorAll('[data-vis]').forEach(b=>b.onclick=()=>{b.disabled=true;act({action:'profile',profileId:b.dataset.vis,visible:b.dataset.now!=='1'})});
body.querySelectorAll('[data-gen]').forEach(b=>b.onclick=()=>run(async()=>{b.disabled=true;const k=`gen${b.dataset.gen}_open`,want=!s[k];await api('/api/site-data',{[k]:want},'PATCH');const now=(await api('/api/site-data')).settings;if(now?.[k]!==want)throw Error('GEN belum tersimpan di database.')}));
body.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>confirm('Hapus permanen akun dan profil pengurus ini? Data tidak dapat dipulihkan.')&&act({action:'remove',accountId:b.dataset.rm}));
body.querySelectorAll('[data-rmp]').forEach(b=>b.onclick=()=>confirm('Hapus permanen profil Co-Owner yang tersisa ini? Data dan foto tidak dapat dipulihkan.')&&act({action:'remove_profile',profileId:b.dataset.rmp}));
body.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>confirm('Hapus data member ini?')&&run(()=>api('/api/members?id='+encodeURIComponent(b.dataset.del),null,'DELETE')));
const t=body.querySelector('#toggleAdd');if(t)t.onclick=()=>{addOpen=!addOpen;body.querySelector('#add').hidden=!addOpen;t.setAttribute('aria-expanded',addOpen)};
body.querySelector('#find').oninput=e=>body.querySelectorAll('[data-m]').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(e.target.value.toLowerCase()));
body.querySelector('#out').onclick=()=>run(()=>api('/api/panel',{action:'logout'}));
}catch(e){if(e.status===401){body.innerHTML=loginHTML;bind()}else body.innerHTML=`<p>${esc(e.message)} Tutup lalu buka lagi panel.</p>`}}
async function shrink(file){const i=await createImageBitmap(file),k=Math.min(1,480/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82).split(',')[1]}
function bind(){$('#ownerLogin').onsubmit=async e=>{e.preventDefault();try{await api('/api/panel',{action:'login',id:$('#ownerId').value.trim(),pin:$('#ownerPin').value});panel()}catch(x){alert(x.message)}}}
const openPanel=()=>{body.innerHTML=loginHTML;bind();if(!modal.open){try{if(typeof modal.showModal==='function')modal.showModal();else modal.setAttribute('open','')}catch(e){modal.setAttribute('open','')}}};window.openOmegaLogin=openPanel;$('#openLogin').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openPanel()});$('#closePanel').addEventListener('click',()=>{if(typeof modal.close==='function'&&modal.open)modal.close();else modal.removeAttribute('open')});localStorage.removeItem('omega-demo-state-v3');localStorage.removeItem('omega-demo-state-v2')})();
