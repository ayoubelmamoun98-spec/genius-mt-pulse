/* GENIUS MT PULSE v11 : données partagées via Apps Script */
(()=>{
const API=window.GP_API;
const $=id=>document.getElementById(id);
const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const MONTHS=["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const STATUS_LABEL={service:"En service",atelier:"En atelier",stock:"En stock"};
const GROUPS=[
["Identification",[["TAG","tag"],["Désignation","name"],["Fabricant","maker"],["Type","type"],["N° de série","serial"],["Année","year"]]],
["Électrique",[["Puissance","power"],["Tension","volt"],["Courant stator","curr"],["Courant rotor","rotorCurr"],["cos φ","cosphi"],["Classe d'isolation","iso"]]],
["Mécanique et démarrage",[["Vitesse","speed"],["Encombrement","dim"],["Indice IP","ip"],["Démarreur","starter"],["Porte-balais","holders"],["Balais par bague","brushesPerRing"]]]];
const EMPTY={id:"none",tag:"—",name:"Aucun moteur",power:"—",volt:"—",curr:"—",speed:"—",dim:"—",starter:"—",brushesPerRing:5,holders:0,status:"service"};
const MFIELDS={mTag:"tag",mName:"name",mPower:"power",mVolt:"volt",mCurr:"curr",mSpeed:"speed",mDim:"dim",mStarter:"starter"};
let gpToken=localStorage.getItem("gp_token")||null, pendingUser=null, adminUsers=[], adminLog=[], editingId=null;
const isAdm=()=>!!(session&&session.isAdmin);

async function call(action,data={}){
  const r=await (await fetch(API,{method:"POST",body:JSON.stringify({action,token:gpToken,...data})})).json();
  if(!r.ok){if(r.error==="SESSION")out();throw r.error;}
  if(r.users){adminUsers=r.users;adminLog=r.log||[];renderUsers();}
  return r;
}
function out(){
  gpToken=null;session=null;localStorage.removeItem("gp_token");localStorage.removeItem(K_SES);
  $("appScreen").style.display="none";$("loginScreen").style.display="grid";
}
function showApp(){
  $("loginScreen").style.display="none";$("appScreen").style.display="grid";
  sessionName.textContent=session.name;sessionTitle.textContent=session.title||"";sessionEmail.textContent=session.email;
  applyRole();
}
async function startSession(u){session=u;localStorage.setItem(K_SES,JSON.stringify(u));showApp();await loadAll();}
async function loadAll(){
  const r=await call("getAll");
  motors=r.motors;
  reports=r.events.filter(e=>e.type==="Rapport").map(e=>({...e.data,_eid:e.id,motorId:e.motorId}));
  if(!motors.some(m=>m.id===activeMotorId))activeMotorId=motors[0]?.id||"none";
  localStorage.setItem(K_ACTIVE,activeMotorId);
  if(isAdm())await call("ping");
  renderAll();
}
function renderAll(){applyRole();renderMotorHeader();buildForms();renderDashboard();renderUsers();}
function applyRole(){
  const a=isAdm();
  $("btnAddMotor").style.display=a?"grid":"none";
  document.querySelectorAll(".nav button").forEach(b=>{if((b.getAttribute("onclick")||"").includes("'admin'"))b.style.display=a?"":"none";});
  document.querySelectorAll(".adm").forEach(e=>e.style.display=a?"":"none");
  if(!a&&$("panel-admin").classList.contains("active"))showPanel("dash",document.querySelector(".nav button"));
  sideAdminFlag.textContent="Admin : "+(a?"Oui":"Non");
}

/* ---------- connexion ---------- */
window.login=async()=>{
  try{
    gpToken=null;
    const r=await call("login",{email:$("loginEmail").value,pass:$("loginPass").value});
    gpToken=r.token;localStorage.setItem("gp_token",gpToken);$("loginPass").value="";
    if(r.must){pendingUser=r.user;$("forcePassModal").classList.add("open");}
    else await startSession(r.user);
  }catch(e){alert(e);}
};
window.applyForcePass=async()=>{
  if(fp1.value.length<6||fp1.value!==fp2.value)return alert("Saisir deux mots de passe identiques (min 6 caractères).");
  try{await call("pass",{pass:fp1.value});fp1.value=fp2.value="";forcePassModal.classList.remove("open");await startSession(pendingUser);}catch(e){alert(e);}
};
window.sendForgotAuto=async()=>{
  try{await call("forgot",{email:fgEmail.value});forgotStatus.textContent="Demande enregistrée. Contactez votre administrateur.";}catch(e){alert(e);}
};
window.logout=()=>{call("logout").catch(()=>{});out();};
window.savePrefs=async()=>{
  const p=chgPass.value;
  if(!p)return alert("Enregistré.");
  try{await call("pass",{pass:p});chgPass.value="";alert("Mot de passe changé.");}catch(e){alert(e);}
};
window.syncSheets=()=>alert("Les données sont enregistrées automatiquement sur le serveur.");
window.pullSheets=()=>loadAll().then(()=>alert("Données actualisées.")).catch(e=>alert(e));
window.importJSON=()=>alert("Import désactivé : les données sont sur le serveur.");
window.sendReportAuto=()=>{
  const m=currentMotor(),last=reports.find(r=>r.motorId===m.id);
  location.href=`mailto:${encodeURIComponent(prefs.mailTo||"")}?subject=${encodeURIComponent("Rapport MT — "+m.tag)}&body=${encodeURIComponent(last?JSON.stringify(last,null,2):"Aucun rapport.")}`;
};

/* ---------- comptes ---------- */
function renderUsers(){
  const a=isAdm();
  if($("adminUsersCard"))$("adminUsersCard").style.display=a?"block":"none";
  if($("journalCard"))$("journalCard").style.display=a?"block":"none";
  if(!a)return;
  usersRows.innerHTML=adminUsers.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.title)}</td><td>${u.isAdmin?"Oui":"Non"}</td><td><b style="color:${u.online?"#16a34a":"#64748b"}">● ${u.online?"En ligne":"Hors ligne"}</b>${u.forgot?' <b style="color:#dc2626">· Mot de passe oublié</b>':""}</td><td>${u.email!==session.email?`<button class="btn" onclick="resetPassUI('${esc(u.email)}')">Mot de passe</button> <button class="btn" onclick="roleUI('${esc(u.email)}')">Admin</button> <button class="btn" onclick="removeUI('${esc(u.email)}')">Supprimer</button>`:"Vous"}</td></tr>`).join("");
  journalBox.innerHTML=adminLog.map(([t,w,x])=>`<p>${new Date(t).toLocaleString("fr-FR")} · <b>${esc(w)}</b> · ${esc(x)}</p>`).join("");
}
window.addAccount=async()=>{
  const title=newUTitle.value==="Autre"?newUCustomTitle.value:newUTitle.value;
  try{
    await call("create",{name:newUName.value,email:newUEmail.value,title,admin:newUAdmin.value==="Oui",pass:newUPass.value});
    newUName.value=newUEmail.value=newUPass.value=newUCustomTitle.value="";
    alert("Compte créé. Il devra changer son mot de passe à la première connexion.");renderUsers();
  }catch(e){alert(e);}
};
window.resetPassUI=async e=>{const p=prompt("Nouveau mot de passe provisoire pour "+e);if(!p)return;try{await call("reset",{email:e,pass:p});alert("Transmettez ce mot de passe à la personne.");}catch(x){alert(x);}};
window.roleUI=async e=>{try{await call("role",{email:e});}catch(x){alert(x);}};
window.removeUI=async e=>{if(!confirm("Supprimer "+e+" ?"))return;try{await call("remove",{email:e});}catch(x){alert(x);}};

/* ---------- moteurs ---------- */
window.currentMotor=()=>motors.find(m=>m.id===activeMotorId)||motors[0]||EMPTY;
function fillMotorForm(m){
  Object.entries(MFIELDS).forEach(([id,k])=>$(id).value=(m&&m[k]&&m[k]!=="—")?m[k]:"");
  $("mBrushesPerRing").value=m?.brushesPerRing||5;
  $("mHolders").value=m?.holders||15;
}
window.openMotorModal=()=>{if(!isAdm())return;editingId=null;fillMotorForm(null);motorModal.querySelector("h2").textContent="Ajouter un moteur MT (5.5 kV)";motorModal.classList.add("open");};
window.editMotorUI=()=>{if(!isAdm())return;const m=currentMotor();editingId=m.id;fillMotorForm(m);motorModal.querySelector("h2").textContent="Modifier le moteur";motorModal.classList.add("open");};
window.createMotor=async()=>{
  if(!isAdm())return;
  const tag=mTag.value.trim(),name=mName.value.trim();
  if(!tag||!name)return alert("Renseigner TAG et désignation.");
  const base=editingId?(motors.find(x=>x.id===editingId)||{}):{};
  const bpr=Math.min(20,Math.max(1,parseInt(mBrushesPerRing.value||5,10)));
  const v=id=>$(id).value.trim()||"—";
  const m={...base,id:editingId||"",tag,name,power:v("mPower"),volt:v("mVolt"),curr:v("mCurr"),speed:v("mSpeed"),dim:v("mDim"),starter:v("mStarter"),brushesPerRing:bpr,holders:Math.max(1,parseInt(mHolders.value||bpr*3,10))};
  try{
    const r=await call("saveMotor",{motor:m});
    motors=r.motors;
    if(!editingId)activeMotorId=motors[motors.length-1].id;
    editingId=null;motorModal.classList.remove("open");renderAll();
  }catch(e){alert(e);}
};
window.removeMotorUI=async()=>{
  if(!isAdm())return;
  const m=currentMotor();
  if(!confirm("Supprimer le moteur "+m.tag+" et tous ses rapports ?"))return;
  try{await call("deleteMotor",{id:m.id});activeMotorId="";await loadAll();}catch(e){alert(e);}
};
window.renderMotorHeader=()=>{
  const m=currentMotor(),a=isAdm();
  motorSelect.innerHTML=motors.map(x=>`<option value="${esc(x.id)}" ${x.id===m.id?"selected":""}>${esc(x.tag)} — ${esc(x.name)}</option>`).join("");
  treeMotorLabel.textContent=`${m.tag} • ${m.name}`;
  motorTitle.textContent=`${m.tag} — ${m.name}`;
  motorMeta.textContent=`${m.power} • ${m.volt} • ${m.curr} • ${m.starter} • ${STATUS_LABEL[m.status]||"En service"}`;
  motorSpecBox.className="sheet";
  motorSpecBox.innerHTML=GROUPS.map(([t,f])=>`<section><h3>${t}</h3><dl>${f.map(([l,k])=>`<div><dt>${l}</dt><dd>${esc(m[k])}</dd></div>`).join("")}</dl></section>`).join("");
  const h=motorSpecBox.parentElement.querySelector("h2");
  let btns=h.querySelector(".mbtns");
  if(!btns){
    h.insertAdjacentHTML("beforeend",`<span class="mbtns" style="margin-left:auto;display:flex;gap:6px"><button class="btn" onclick="editMotorUI()">Modifier</button><button class="btn danger" onclick="removeMotorUI()">Supprimer</button></span>`);
    btns=h.querySelector(".mbtns");
  }
  btns.style.display=a?"flex":"none";
};

/* ---------- tableau de bord ---------- */
function fillFilters(){
  const y=yearFilter.value||"ALL", mo=monthFilter.value||"ALL";
  const yrs=new Set();
  for(let i=2010;i<=2041;i++)yrs.add(String(i));
  reports.forEach(r=>yrs.add(String(r.date).slice(0,4)));
  yearFilter.innerHTML=`<option value="ALL">Toutes années</option>`+[...yrs].sort((a,b)=>b-a).map(v=>`<option value="${v}">${v}</option>`).join("");
  monthFilter.innerHTML=`<option value="ALL">Tous les mois</option>`+MONTHS.map((n,i)=>`<option value="${String(i+1).padStart(2,"0")}">${n}</option>`).join("");
  yearFilter.value=y;monthFilter.value=mo;
}
window.renderDashboard=()=>{
  fillFilters();
  const m=currentMotor(),y=yearFilter.value,mo=monthFilter.value;
  const list=reports.filter(r=>r.motorId===m.id&&(y==="ALL"||String(r.date).slice(0,4)===y)&&(mo==="ALL"||String(r.date).slice(5,7)===mo)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  renderAlerts(list);
  kCount.textContent=list.length;
  const bpr=m.brushesPerRing||5,totalB=bpr*3;
  const counts=Array(totalB).fill(0);
  list.forEach(r=>r.brushes.forEach((b,i)=>{if(b.changed&&i<totalB)counts[i]++;}));
  kChanged.textContent=counts.reduce((a,b)=>a+b,0);
  kNextMaint.textContent=list.find(r=>r.nextMaint)?.nextMaint||"—";
  kRes.textContent=list.find(r=>r.starter?.res)?.starter?.res||"—";
  const row=r=>`<tr><td>${esc(String(r.date).slice(0,4))}</td><td>${esc(r.date)}</td><td>${esc(r.motorTag)}</td><td>${esc(r.author)}</td><td>${esc(r.kind||"—")}</td><td>${esc(r.nextMaint||"—")}</td><td>${r.brushes.filter(b=>b.changed).map(b=>"B"+b.id).join(", ")||"—"}</td><td>${(isAdm()||r.email===session.email)?`<button class="btn" onclick="deleteReportUI(${r.id})">Supprimer</button>`:"—"}</td></tr>`;
  recentRows.innerHTML=list.slice(0,10).map(row).join("")||`<tr><td colspan="8">Aucun enregistrement</td></tr>`;
  archiveRows.innerHTML=list.map(row).join("")||`<tr><td colspan="8">Aucune archive</td></tr>`;
  drawChart("chBrushes","bar",{labels:Array.from({length:totalB},(_,i)=>"B"+(i+1)),datasets:[{label:"Changements",data:counts,backgroundColor:"#0072bc"}]});
  let ok=0,nok=0;
  list.forEach(r=>[r.isoStator,r.isoRotor,...Object.values(r.visual||{})].forEach(v=>v==="OK"?ok++:nok++));
  drawChart("chOk","doughnut",{labels:["OK","Non OK"],datasets:[{data:[ok,nok],backgroundColor:["#16a34a","#dc2626"]}]});
  const pts=[...list].reverse().filter(r=>r.starter?.res&&!isNaN(parseFloat(r.starter.res)));
  drawChart("chRes","line",{labels:pts.map(r=>r.date),datasets:[{label:"Résistance",data:pts.map(r=>parseFloat(r.starter.res)),borderColor:"#0099a8"}]});
};

/* ---------- rapports ---------- */
window.saveReport=async()=>{
  const m=currentMotor(),bpr=m.brushesPerRing||5,totalB=bpr*3;
  const date=$("fDate").value||new Date().toISOString().slice(0,10);
  const rings=[1,2,3].map(r=>({ring:r,ok:$("ring_ok_"+r).value,pbOk:$("pb_ok_"+r).value,pbChg:$("pb_chg_"+r).value}));
  const brushes=Array.from({length:totalB},(_,i)=>{const n=i+1;return{id:n,changed:$("b_chg_"+n).value==="Oui",note:$("b_note_"+n).value.trim()};});
  const visual=Object.fromEntries(VIS_ITEMS.map(([k])=>[k,$("v_"+k).value]));
  const starter=Object.fromEntries(ST_ITEMS.map(([k])=>[k,$("s_"+k).value]));
  const rep={id:Date.now(),motorId:m.id,motorTag:m.tag,motorName:m.name,year:date.slice(0,4),date,kind:$("fKind").value,dur:($("fDur")||{}).value||"",nextMaint:$("fNextMaint").value||"",author:session.name,title:session.title,email:session.email,state:$("fState").value,isoStator:$("isoStator").value,isoStatorVal:$("isoStatorVal").value.trim(),isoRotor:$("isoRotor").value,isoRotorVal:$("isoRotorVal").value.trim(),rings,brushes,visual,starter,notes:$("fNotes").value.trim()};
  try{
    const r=await call("addEvent",{event:{motorId:m.id,date,type:"Rapport",kind:rep.kind,report:rep}});
    rep._eid=r.event.id;reports.unshift(rep);renderDashboard();alert("Rapport enregistré.");
  }catch(e){alert(e);}
};
window.deleteReportUI=async id=>{
  const r=reports.find(x=>x.id===id);if(!r)return;
  if(!confirm("Supprimer ce rapport ?"))return;
  try{await call("deleteEvent",{id:r._eid});reports=reports.filter(x=>x.id!==id);renderDashboard();}catch(e){alert(e);}
};
window.exportCSV=()=>{
  const m=currentMotor();
  const cell=v=>{let s=String(v??"");if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const H=["Date","Type","Intervenant","État","Isolement stator","Isolement rotor","Balais changés","Prochain entretien","Notes"];
  const rows=[H,...reports.filter(r=>r.motorId===m.id).map(r=>[r.date,r.kind,r.author,r.state,r.isoStator,r.isoRotor,r.brushes.filter(b=>b.changed).map(b=>"B"+b.id).join(" "),r.nextMaint,r.notes])];
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(cell).join(",")).join("\n")],{type:"text/csv"}));
  a.download="rapports-"+m.tag+".csv";a.click();
};

/* ---------- mise en place ---------- */
function setupDom(){
  const tb=document.querySelector(".header .toolbar");
  tb.insertAdjacentHTML("afterbegin",`<select id="yearFilter" style="width:auto"></select><select id="monthFilter" style="width:auto"></select>`);
  tb.insertAdjacentHTML("beforeend",`<button class="btn" onclick="exportCSV()">CSV</button>`);
  $("yearFilter").onchange=()=>renderDashboard();
  $("monthFilter").onchange=()=>renderDashboard();
  document.querySelector("#panel-rapport .grid-2").insertAdjacentHTML("afterbegin",`<label>Type d'intervention <select id="fKind"><option>Contrôle périodique</option><option>Arrêt programmé</option><option>Panne</option></select></label>`);
  const H="<tr><th>Année</th><th>Date</th><th>Moteur</th><th>Intervenant</th><th>Type</th><th>Prochain entretien</th><th>Balais changés</th><th>Action</th></tr>";
  $("recentRows").closest("table").querySelector("thead").innerHTML=H;
  $("archiveRows").closest("table").querySelector("thead").innerHTML=H;
  $("usersRows").closest("table").querySelector("thead").innerHTML="<tr><th>Nom</th><th>Email</th><th>Titre</th><th>Admin</th><th>État</th><th>Action</th></tr>";
  $("adminUsersCard").insertAdjacentHTML("afterend",`<div class="card adm" id="journalCard"><h2>Notifications et activité</h2><div id="journalBox"></div></div>`);
  $("sheetsUrl")?.closest("label")?.remove();
  document.querySelector('[onchange="importJSON(event)"]')?.closest("label")?.remove();
  document.querySelectorAll('button[onclick="syncSheets()"],button[onclick="pullSheets()"]').forEach(b=>b.remove());
  document.head.insertAdjacentHTML("beforeend",`<style>
.header{background:linear-gradient(120deg,#0b2341,#0067b1);color:#fff;border:0}
.header h1,.header p{color:#fff}
.header .btn{background:#fff;color:#0b2341;border-color:#fff}
.header select,.header input{color:#0b2341;background:#fff}
.btn.danger{background:#dc2626;border-color:#dc2626;color:#fff}
.sheet{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:4px 28px}
.sheet h3{margin:8px 0 2px;font-size:13px;color:#0067b1}
.sheet dl{margin:0}
.sheet dl div{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #e3e9f1;font-size:13px}
.sheet dt{color:#64748b}.sheet dd{margin:0;font-weight:700;color:#0b2341;text-align:right}
</style>`);
}
setupDom();

/* ---------- démarrage ---------- */
setInterval(()=>{if(gpToken&&session)call("ping").catch(()=>{});},60000);
if(gpToken&&session){
  showApp();
  loadAll().catch(e=>{if(e!=="SESSION")alert(e);});
}else out();
})();

/* ===== GENIUS PLUS v14 : habillage complet v10 + données partagées (Apps Script) ===== */
(()=>{
const NAME="GENIUS PLUS";
const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const fr=v=>({"OK":"Oui","Non OK":"Non","NM":"Non mesuré"}[v]||v||"—");
const ic=d=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const S={
motor:"M12 4a8 8 0 100 16 8 8 0 000-16zM8 15V9l4 4 4-4v6M12 1v3M2 19l3-2M22 19l-3-2",
brush:"M12 11a6 6 0 100 12 6 6 0 000-12zM9 2h6v7H9zM12 2V0M12 9v2",
res:"M2 12h4l2-5 3 10 3-10 3 10 2-5h3",
chart:"M3 3v18h18M7 17v-5M12 17V7M17 17v-8",
arch:"M3 4h18v4H3zM5 8v12h14V8M9 12h6",
user:"M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-8 16-8 16 0",
bolt:"M13 2L4 14h7l-1 8 9-12h-7z",
cal:"M4 5h16v16H4zM4 10h16M8 2v5M16 2v5",
ohm:"M4 20h5v-3a7 7 0 1110 0v3h-5",
eye:"M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z",
pen:"M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3",
bin:"M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"};
const brand=`<span class="brand">${ic(S.motor)}${NAME}</span>`;
document.title=NAME;

document.head.insertAdjacentHTML("beforeend",`<style>
:root{--bg:#f3f6fa;--navy:#0b2341;--blue:#0067b1;--line:#d5dee9;--radius:12px;--muted:#64748b}
body{background:var(--bg)}
.ic{width:20px;height:20px;flex-shrink:0;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.brand{display:flex;align-items:center;justify-content:center;gap:10px;color:var(--navy);font-weight:800;white-space:nowrap}
.brand .ic{width:38px;height:38px;color:var(--blue)}
.login-wrap{background:linear-gradient(160deg,#0b2341,#0067b1);min-height:100vh;padding:16px}
.login-box{border:0;border-radius:18px;box-shadow:0 24px 60px #0004;background:#fff;overflow:hidden}
.login-title{font-size:21px;letter-spacing:0}
.tag{margin:-12px 0 20px;text-align:center;color:var(--muted);font-size:13px}
.hero{display:block;width:calc(100% + 56px);margin:-32px -28px 20px;aspect-ratio:16/9;object-fit:cover}
.login-logo img{max-height:110px;width:80%;max-width:300px}
.login-box input{min-height:46px}
.login-box .btn.primary{min-height:48px;font-size:15px;background:linear-gradient(90deg,#0b2341,#0067b1);border:0}
.side-head{flex-direction:column}
.side-logo{width:100%;height:auto;background:#fff;border-radius:12px;padding:14px}
.side-logo img{width:100%;max-width:280px;height:auto;max-height:90px;object-fit:contain}
.side-title{letter-spacing:0;font-size:15px}.side-title .ic{width:28px;height:28px}
.side-sub{text-align:center}
aside{background:#f7f9fb}
.site{width:100%;aspect-ratio:21/9;object-fit:cover;border-radius:12px;flex-shrink:0}
#profile{margin:0!important;padding:0 0 14px!important;border:1px solid var(--line)!important;border-radius:14px;background:#fff;text-align:center;overflow:hidden;flex-shrink:0}
#profile:before{content:"";display:block;height:56px;background:linear-gradient(120deg,#0b2341,#0067b1)}
#avatar{width:72px;height:72px;margin:-36px auto 8px;border-radius:50%;border:4px solid #fff;background:#dbe7f3;color:var(--navy);display:grid;place-items:center;font-size:24px;font-weight:800}
#profile #sessionName{font-size:17px}#profile #sessionTitle{font-size:13px}
#profile .btn{width:auto!important;margin-top:4px;padding:8px 24px;border-radius:99px}
.side-head .tag{margin:0}
.nav button{display:flex;align-items:center;gap:10px;padding:11px 12px}
.nav button.active{background:var(--blue);color:#fff}
.header{background:linear-gradient(120deg,#0b2341,#0067b1);border:0;color:#fff}
.header h1,.header p,.header label{color:#fff}
.header .btn{background:#fff;color:var(--navy);border-color:#fff}
.header input,.header select{color:var(--navy);background:#fff}
.card h2{display:flex;align-items:center;gap:10px;justify-content:flex-start}
.card h2>.ic{color:var(--blue)}
.card,.kpi{box-shadow:0 6px 18px #0b234112}
.kpi{border-left:0;border-top:3px solid var(--blue)}
.kpi>.ic{float:right;width:30px;height:30px;color:var(--blue)}
.kpi strong{font-size:26px}
.btn.danger{background:#dc2626;border-color:#dc2626;color:#fff}
.sheet{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:4px 32px}
.sheet h3{margin:8px 0 2px;font-size:13px;color:var(--blue)}
.sheet dl{margin:0}
.sheet dl div{display:flex;justify-content:space-between;gap:16px;padding:9px 0;border-bottom:1px solid #e8eef5;font-size:13.5px}
.sheet dt{color:var(--muted)}.sheet dd{margin:0;font-weight:700;color:var(--navy);text-align:right}
.syno svg{display:block;width:100%;max-width:640px;margin:auto}
.syno text{font-size:11px;fill:#0b2341}.syno .big{font-size:22px;font-weight:800}.syno .s{fill:#64748b;font-size:10px}
.syno .w{fill:none;stroke:#0b2341;stroke-width:2.5}
.syno small{display:block;color:var(--muted);margin-top:8px}
.rep{width:100%;border-collapse:collapse;margin-bottom:14px}.rep td{border-bottom:1px solid #e3e9f1;padding:5px 8px;font-size:12px}
@media(max-width:980px){aside{height:auto!important;position:static}main{padding:14px}.nav{display:grid;grid-template-columns:repeat(3,1fr)}.nav button{flex-direction:column;gap:4px;white-space:normal;text-align:center;font-size:11.5px;padding:10px 4px;border:1px solid var(--line)}.kpis{grid-template-columns:1fr 1fr}}
@media screen and (max-width:700px){
.header .toolbar{display:grid;grid-template-columns:1fr 1fr;width:100%;gap:8px}
.header .toolbar>*{width:100%!important;min-width:0}
.panel table thead{display:none}
.panel table,.panel tbody,.panel tr,.panel td{display:block;width:100%}
.panel tr{border:1px solid var(--line);border-left:3px solid var(--blue);border-radius:8px;padding:6px 12px;margin-bottom:10px}
.panel td{display:flex;justify-content:space-between;gap:12px;border:0;padding:5px 0;text-align:right;overflow-wrap:anywhere}
.panel td::before{content:attr(data-label);color:var(--muted);text-align:left}
}
@media print{body.printing-report .shell{display:none!important}.rep{break-inside:avoid}}
</style>`);

/* en-têtes, nom, icônes */
q(".login-title").innerHTML=brand;
q(".side-title").innerHTML=brand;
q(".login-title").insertAdjacentHTML("afterend",`<p class="tag">Suivi des moteurs moyenne tension</p>`);
if(q(".login-box")&&!q(".hero"))q(".login-box").insertAdjacentHTML("afterbegin",`<img class="hero" src="cimenterie.jpg" alt="Usine Holcim Bouskoura" onerror="this.src='vue-aerienne.jpg';this.onerror=()=>this.remove()">`);
const nav=[["motor","Tableau de bord"],["brush","Contrôle, Bagues & Balais"],["res","Démarreur AK3-EP"],["chart","Statistiques & Clés"],["arch","Historique & Archives"],["user","Comptes & Export"]];
qa(".nav button").forEach((b,i)=>{if(nav[i])b.innerHTML=ic(S[nav[i][0]])+nav[i][1];});
qa(".kpi").forEach((k,i)=>k.insertAdjacentHTML("afterbegin",ic([S.arch,S.brush,S.cal,S.res][i]||S.bolt)));
const KEY=[["Fiche","motor"],["Plaque","motor"],["Traçabilité","arch"],["Historique","arch"],["Archive","arch"],["Contrôle","bolt"],["Bagues","brush"],["balais","brush"],["visuel","eye"],["Observ","pen"],["Isolement","ohm"],["Démarreur","res"],["Résistance","res"],["Clés","chart"],["Statistiques","chart"],["Conformité","chart"],["compte","user"],["Gestion","user"],["Paramètres","user"],["Notifications","user"]];
qa(".card h2").forEach(h=>{const t=h.textContent;const k=(KEY.find(([w])=>t.includes(w))||["","bolt"])[1];h.insertAdjacentHTML("afterbegin",ic(S[k]));});

/* profil, photo de l'usine, pied de la barre latérale */
const sideHead=q(".side-head");
if(sideHead){
  sideHead.insertAdjacentHTML("beforeend",`<p class="tag">Usine Holcim Bouskoura</p>`);
  const profile=q("#sessionName")?.parentElement;
  if(profile){
    profile.id="profile";
    profile.insertAdjacentHTML("afterbegin",`<div id="avatar"></div>`);
    sideHead.after(profile);
    const site=Object.assign(new Image(),{className:"site",alt:"Usine Holcim Bouskoura",src:"vue-aerienne.jpg"});
    site.onerror=()=>{if(site.src.includes("vue-aerienne"))site.src="cimenterie.jpg";else site.remove();};
    profile.before(site);
    const initials=()=>{const n=session?.name||"";if(n&&q("#avatar"))q("#avatar").textContent=n.split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase();};
    initials();
    if(q("#sessionName"))new MutationObserver(initials).observe(q("#sessionName"),{childList:true,characterData:true,subtree:true});
  }
}

/* logo sans marge blanche */
function trimLogo(i){
  if(i>=LOGO_CANDIDATES.length)return;
  const img=new Image();
  img.onerror=()=>trimLogo(i+1);
  img.onload=()=>{
    const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement("canvas");c.width=w;c.height=h;
    const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0);
    const d=x.getImageData(0,0,w,h).data;let l=w,t=h,r=0,b=0;
    for(let p=0;p<d.length;p+=4)if(d[p]+d[p+1]+d[p+2]<720){const px=p/4%w,py=Math.floor(p/4/w);l=Math.min(l,px);r=Math.max(r,px);t=Math.min(t,py);b=Math.max(b,py);}
    if(r<=l||b<=t)return;
    const o=document.createElement("canvas");o.width=r-l+1;o.height=b-t+1;
    o.getContext("2d").drawImage(c,l,t,o.width,o.height,0,0,o.width,o.height);
    makeLogoHtml=()=>`<img src="${o.toDataURL("image/png")}" alt="Holcim" style="width:100%;object-fit:contain">`;
    renderLogos();
  };
  img.src=LOGO_CANDIDATES[i];
}
trimLogo(0);

/* synoptique du moteur */
if(q("#alertsBox")&&!q("#syno"))q("#alertsBox").insertAdjacentHTML("afterend",`<div class="card syno"><h2>${ic(S.motor)}Synoptique du moteur</h2><div id="syno"></div><small>Schéma de principe : les couleurs viennent du dernier rapport, pas d'une mesure en direct.</small></div>`);
const colr=v=>v==="OK"?"#16a34a":v==="Non OK"?"#dc2626":"#94a3b8";
const word=v=>v==="OK"?"Oui":v==="Non OK"?"Non":"Non mesuré";
const drawSyno=()=>{
  if(!q("#syno"))return;
  const m=currentMotor(), r=reports.filter(x=>x.motorId===m.id).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  const n=r?r.brushes.filter(b=>b.changed).length:null;
  q("#syno").innerHTML=`<svg viewBox="0 0 360 290" role="img" aria-label="Synoptique ${esc(m.tag)}">
  <path d="M20 26H200" stroke="#d97706" stroke-width="6"/><text x="20" y="16">Jeu de barres ${esc(String(m.volt).split("/")[0])}</text>
  <path class="w" d="M100 26V52M100 76V104"/><rect class="w" x="88" y="52" width="24" height="24" rx="3"/><path class="w" d="M93 71l14-14"/>
  <text class="s" x="120" y="68">Cellule</text>
  <circle cx="100" cy="150" r="46" fill="#eef6fc" stroke="${colr(r?.isoStator)}" stroke-width="6"/>
  <circle cx="100" cy="150" r="30" fill="#fff" stroke="${colr(r?.isoRotor)}" stroke-width="4"/>
  <text class="big" x="100" y="154" text-anchor="middle">M</text><text x="100" y="170" text-anchor="middle">3~</text>
  <path class="w" d="M141 132H250M146 150H250M141 168H250"/>
  ${[132,150,168].map((y,i)=>`<circle cx="${175+i*14}" cy="${y}" r="6" fill="#fff" stroke="#0067b1" stroke-width="3"/>`).join("")}
  <text class="s" x="189" y="118" text-anchor="middle">Bagues et balais</text>
  <rect class="w" x="250" y="116" width="90" height="68" rx="6"/><path class="w" d="M262 150h10l6-14 10 28 10-28 10 28 6-14h14" style="stroke:#0067b1"/>
  <text x="295" y="200" text-anchor="middle">${esc(String(m.starter).split(" ")[0])}</text>
  <text class="s" x="295" y="214" text-anchor="middle">Résistance : ${esc(r?.starter?.res||"—")}</text>
  <text x="20" y="226" font-weight="700">${esc(m.tag)}</text>
  <text class="s" x="20" y="241">${esc(m.power)} · ${esc(m.curr)}</text>
  <circle cx="26" cy="258" r="5" fill="${colr(r?.isoStator)}"/><text x="36" y="262">Isolement stator : ${word(r?.isoStator)}</text>
  <circle cx="26" cy="276" r="5" fill="${colr(r?.isoRotor)}"/><text x="36" y="280">Isolement rotor : ${word(r?.isoRotor)}</text>
  <text x="210" y="262">Balais changés : ${n??"—"}</text><text x="210" y="280">Contrôle : ${esc(r?.date||"—")}</text></svg>`;
};

/* champ durée d'arrêt dans le rapport */
const fk=q("#fKind");
if(fk&&!q("#fDur"))fk.closest("label").insertAdjacentHTML("afterend",`<label>Durée de l'arrêt (heures)<input id="fDur" type="number" min="0" step="0.5" inputmode="decimal"></label>`);

/* indicateurs MTBF / MTTR / arrêt programmé */
if(q(".kpis")&&!q("#kMtbf"))q(".kpis").insertAdjacentHTML("beforeend",[["kMtbf","MTBF (jours entre pannes)"],["kMttr","MTTR (heures par panne)"],["kProg","Durée moyenne d'un arrêt programmé (h)"]].map(([i,l])=>`<div class="kpi"><span>${l}</span><strong id="${i}">—</strong></div>`).join(""));
const avg=a=>a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1):"—";
const kpis=()=>{
  if(!q("#kMtbf"))return;
  const y=yearFilter.value, mo=monthFilter.value, id=currentMotor().id;
  const list=reports.filter(r=>r.motorId===id&&(y==="ALL"||String(r.date).slice(0,4)===y)&&(mo==="ALL"||String(r.date).slice(5,7)===mo));
  const dates=list.filter(r=>r.kind==="Panne").map(r=>Date.parse(r.date)).sort((a,b)=>a-b);
  q("#kMtbf").textContent=dates.length>1?((dates.at(-1)-dates[0])/864e5/(dates.length-1)).toFixed(1):"—";
  const durs=k=>list.filter(r=>r.kind===k&&r.dur).map(r=>+r.dur);
  q("#kMttr").textContent=avg(durs("Panne"));
  q("#kProg").textContent=avg(durs("Arrêt programmé"));
};

/* tableau de bord : indicateurs, synoptique, tableaux mobiles */
const labels=()=>qa(".panel table").forEach(t=>{
  const h=[...t.querySelectorAll("th")].map(x=>x.textContent);
  t.querySelectorAll("tbody tr").forEach(r=>[...r.cells].forEach((c,i)=>{if(c.colSpan===1)c.dataset.label=h[i];}));
});
const oldDash=renderDashboard;
renderDashboard=()=>{oldDash();kpis();drawSyno();labels();};

/* rapport complet (PDF) et CSV, à partir du rapport enregistré */
const when=t=>new Date(t).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"});
const fields=r=>[
  ["Enregistré le",when(r.id)],["Date du contrôle",r.date],["Intervenant",r.author],["Fonction",r.title],["Email",r.email],
  ["TAG",r.motorTag],["Moteur",r.motorName],["Type d'intervention",r.kind],["Durée arrêt (h)",r.dur],["État général",r.state],
  ["Isolement stator",fr(r.isoStator)],["Valeur stator",r.isoStatorVal],["Isolement rotor",fr(r.isoRotor)],["Valeur rotor",r.isoRotorVal],
  ...[0,1,2].map(i=>{const g=r.rings?.[i]||{};return ["Bague "+(i+1),`État : ${g.ok||"—"}, porte-balais OK : ${g.pbOk||"—"}, porte-balais changé : ${g.pbChg||"—"}`];}),
  ["Balais changés",r.brushes.filter(b=>b.changed).map(b=>"B"+b.id).join(" ")||"Aucun"],
  ["Observations balais",r.brushes.filter(b=>b.note).map(b=>"B"+b.id+" : "+b.note).join(" ; ")],
  ...VIS_ITEMS.map(([k,l])=>[l,fr(r.visual?.[k])]),
  ...ST_ITEMS.map(([k,l])=>[l,fr(r.starter?.[k])]),
  ["Prochain entretien",r.nextMaint],["Notes",r.notes]];
const selected=()=>{const a=q("#pdfFrom").value,b=q("#pdfTo").value,id=currentMotor().id;return reports.filter(r=>r.motorId===id&&(!a||r.date>=a)&&(!b||r.date<=b));};
const exported=()=>"Extrait par "+session.name+" le "+when(Date.now());
window.exportMotorPDF=()=>{
  const list=selected(), m=currentMotor();
  if(!list.length)return alert("Aucun rapport enregistré sur cette période.");
  q("#pdfSheet").innerHTML=`${makeLogoHtml()}<h2>Rapport complet — ${esc(m.tag)} ${esc(m.name)}</h2><p>${esc(exported())}</p>`+
    list.map(r=>`<table class="rep"><tbody>${fields(r).map(([l,v])=>`<tr><td>${esc(l)}</td><td><b>${esc(v||"—")}</b></td></tr>`).join("")}</tbody></table>`).join("");
  document.body.classList.add("printing-report");
  setTimeout(()=>window.print(),500);
};
window.exportCSV=()=>{
  const list=selected();
  if(!list.length)return alert("Aucun rapport enregistré sur cette période.");
  const cell=v=>{let s=String(v??"");if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const rows=[fields(list[0]).map(f=>f[0]).concat("Extraction"),...list.map(r=>fields(r).map(f=>f[1]).concat(exported()))];
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(cell).join(",")).join("\n")],{type:"text/csv"}));
  a.download="rapports-"+currentMotor().tag+".csv";a.click();
};

/* QR code du moteur */
document.head.appendChild(Object.assign(document.createElement("script"),{src:"https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"}));
if(!q("#qrModal"))document.body.insertAdjacentHTML("beforeend",`<div id="qrModal" class="modal-backdrop"><div class="modal" style="max-width:320px;text-align:center"><h3 id="qrName"></h3><div id="qrBox" style="display:flex;justify-content:center;padding:12px"></div><p style="font-size:12px">Appui long sur le code pour l'enregistrer et l'imprimer.</p><button class="btn" onclick="qrModal.classList.remove('open')">Fermer</button></div></div>`);
const spec=q("#motorSpecBox")?.parentElement?.querySelector("h2");
if(spec&&!q("#btnQr"))spec.insertAdjacentHTML("beforeend",`<button class="btn no-print" id="btnQr">QR code</button>`);
if(q("#btnQr"))q("#btnQr").onclick=()=>{
  if(!window.QRCode)return alert("QR indisponible : vérifiez la connexion.");
  const m=currentMotor();q("#qrBox").innerHTML="";q("#qrName").textContent=m.tag;
  new QRCode(q("#qrBox"),{text:location.origin+location.pathname+"?tag="+encodeURIComponent(m.tag),width:220,height:220});
  q("#qrModal").classList.add("open");
};

/* placeholders */
[["#loginEmail","ex: prenom.nom@holcim.com"],["#newUName","ex: Prénom Nom"],["#newUEmail","ex: prenom.nom@holcim.com"],["#fgEmail","ex: prenom.nom@holcim.com"]].forEach(([s,p])=>{if(q(s))q(s).placeholder=p;});

/* premier rendu avec le nouveau habillage */
if(session&&typeof renderDashboard==="function"){renderMotorHeader();renderDashboard();}
})();

/* v14 : fond gris, photos de l'équipe, sélecteur moteur masqué */
(()=>{
const q=s=>document.querySelector(s);
document.head.insertAdjacentHTML("beforeend",`<style>
.login-wrap{background:linear-gradient(rgba(55,58,64,.80),rgba(80,84,92,.85)),url(equipe-usine.jpg) center/cover no-repeat,#4b4f57 !important}
.login-box .hero{display:none}
</style>`);
const site=q(".site");
if(site){site.src="equipe-electricite.jpg";site.onerror=()=>{site.onerror=null;site.src="vue-aerienne.jpg";};}
const sel=q("#motorSelect");
if(sel){sel.style.display="none";const lb=sel.closest("label");if(lb)lb.style.display="none";}
})();

/* ===== v15 : emails libres, type de rotor, bouton + visible, sélecteur masqué ===== */
(()=>{
const q=s=>document.querySelector(s);
const realFetch=window.fetch;

/* 1. champs e-mail : n'importe quelle adresse, sans "holcim" */
["#loginEmail","#newUEmail","#fgEmail","#mailTo"].forEach(s=>{if(q(s))q(s).placeholder="ex: nom@exemple.com";});

/* 2. étiquette du moteur et sélecteur masqués, bouton + gardé pour l'admin */
const sel=q("#motorSelect"), tl=q("#treeMotorLabel");
if(tl)tl.style.display="none";
const btn=q("#btnAddMotor"), lb=sel?sel.closest("label"):null;
if(btn&&lb&&lb.contains(btn))lb.after(btn);
if(lb)lb.style.display="none";
if(sel)sel.style.display="none";

/* 3. type de rotor : Rotor bobiné / Cage d'écureuil */
const grid=q("#motorModal .grid-2");
if(grid&&!q("#mType"))grid.insertAdjacentHTML("beforeend",`<label>Type de rotor<select id="mType"><option>Rotor bobiné</option><option>Cage d'écureuil</option></select></label>`);
const openO=window.openMotorModal, editO=window.editMotorUI;
window.openMotorModal=(...a)=>{openO&&openO(...a);if(q("#mType"))q("#mType").value="Rotor bobiné";};
window.editMotorUI=(...a)=>{editO&&editO(...a);if(q("#mType"))q("#mType").value=(currentMotor().type&&currentMotor().type.includes("Cage"))?"Cage d'écureuil":"Rotor bobiné";};
window.fetch=(url,opts)=>{
  try{
    if(opts&&typeof opts.body==="string"&&opts.body.includes('"action":"saveMotor"')&&q("#mType")){
      const b=JSON.parse(opts.body);
      if(b.motor)b.motor.type=q("#mType").value;
      opts={...opts,body:JSON.stringify(b)};
    }
  }catch(e){}
  return realFetch(url,opts);
};

/* 4. si le moteur est à cage : pas de bagues/balais ni de démarreur */
const navO=window.renderMotorHeader;
window.renderMotorHeader=(...a)=>{
  navO&&navO(...a);
  const cage=(currentMotor().type||"").includes("Cage");
  const nb=[...document.querySelectorAll(".nav button")];
  [1,2].forEach(i=>{if(nb[i])nb[i].style.display=cage?"none":"";});
  if(cage&&nb[1]&&nb[1].classList.contains("active"))nb[0]?.click();
};
})();

/* ===== v16 : symboles des moteurs (cage d'écureuil / rotor bobiné) dans la fiche ===== */
(()=>{
const q=s=>document.querySelector(s);
const CAGE=`<svg viewBox="0 0 120 120" width="140" height="140" role="img" aria-label="Symbole moteur à cage d'écureuil" style="display:block;margin:0 auto;color:currentColor">
<line x1="46" y1="4" x2="46" y2="24" stroke="currentColor" stroke-width="1.5"/>
<line x1="60" y1="4" x2="60" y2="24" stroke="currentColor" stroke-width="1.5"/>
<line x1="74" y1="4" x2="74" y2="24" stroke="currentColor" stroke-width="1.5"/>
<circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" stroke-width="1.5"/>
<text x="60" y="56" text-anchor="middle" font-size="14" fill="currentColor">M</text>
<text x="52" y="74" text-anchor="middle" font-size="11" fill="currentColor">3</text>
<path d="M56 72 q4 -4 8 0 t8 0" fill="none" stroke="currentColor" stroke-width="1"/>
<text x="46" y="18" text-anchor="middle" font-size="8" fill="currentColor">U1</text>
<text x="60" y="18" text-anchor="middle" font-size="8" fill="currentColor">V1</text>
<text x="74" y="18" text-anchor="middle" font-size="8" fill="currentColor">W1</text>
</svg>`;
const WOUND=`<svg viewBox="0 0 120 120" width="140" height="140" role="img" aria-label="Symbole moteur à rotor bobiné" style="display:block;margin:0 auto;color:currentColor">
<line x1="46" y1="2" x2="46" y2="18" stroke="currentColor" stroke-width="1.5"/>
<line x1="60" y1="2" x2="60" y2="18" stroke="currentColor" stroke-width="1.5"/>
<line x1="74" y1="2" x2="74" y2="18" stroke="currentColor" stroke-width="1.5"/>
<line x1="46" y1="102" x2="46" y2="118" stroke="currentColor" stroke-width="1.5"/>
<line x1="60" y1="102" x2="60" y2="118" stroke="currentColor" stroke-width="1.5"/>
<line x1="74" y1="102" x2="74" y2="118" stroke="currentColor" stroke-width="1.5"/>
<circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" stroke-width="1.5"/>
<circle cx="60" cy="60" r="28" fill="none" stroke="currentColor" stroke-width="1"/>
<text x="60" y="56" text-anchor="middle" font-size="14" fill="currentColor">M</text>
<text x="52" y="74" text-anchor="middle" font-size="11" fill="currentColor">3</text>
<path d="M56 72 q4 -4 8 0 t8 0" fill="none" stroke="currentColor" stroke-width="1"/>
<text x="46" y="12" text-anchor="middle" font-size="8" fill="currentColor">U1</text>
<text x="60" y="12" text-anchor="middle" font-size="8" fill="currentColor">V1</text>
<text x="74" y="12" text-anchor="middle" font-size="8" fill="currentColor">W1</text>
<text x="46" y="114" text-anchor="middle" font-size="8" fill="currentColor">U2</text>
<text x="60" y="114" text-anchor="middle" font-size="8" fill="currentColor">V2</text>
<text x="74" y="114" text-anchor="middle" font-size="8" fill="currentColor">W2</text>
</svg>`;
const wrap=()=>{
  const box=q("#motorSpecBox");
  if(!box)return;
  let sym=q("#motorSymbol");
  if(!sym){box.insertAdjacentHTML("beforebegin",`<div id="motorSymbol" style="padding:6px 0 12px"></div>`);sym=q("#motorSymbol");}
  const cage=(currentMotor().type||"").includes("Cage");
  sym.innerHTML=(cage?CAGE:WOUND)+`<p style="text-align:center;font-size:12px;color:var(--muted,#64748b);margin:4px 0 0">${cage?"Moteur à cage d'écureuil : pas de bagues ni balais":"Moteur à rotor bobiné : bagues et balais, démarreur à résistances"}</p>`;
};
const prev=window.renderMotorHeader;
window.renderMotorHeader=(...a)=>{prev&&prev(...a);wrap();};
if(session&&typeof renderMotorHeader==="function")renderMotorHeader();
})();
