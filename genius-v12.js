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
  const rep={id:Date.now(),motorId:m.id,motorTag:m.tag,motorName:m.name,year:date.slice(0,4),date,kind:$("fKind").value,nextMaint:$("fNextMaint").value||"",author:session.name,title:session.title,email:session.email,state:$("fState").value,isoStator:$("isoStator").value,isoStatorVal:$("isoStatorVal").value.trim(),isoRotor:$("isoRotor").value,isoRotorVal:$("isoRotorVal").value.trim(),rings,brushes,visual,starter,notes:$("fNotes").value.trim()};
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

/* v12 : habillage restauré (couleurs, profil, en-tête, logo) */
(()=>{
const q=s=>document.querySelector(s);
document.head.insertAdjacentHTML("beforeend",`<style>
:root{--bg:#e4e9ef;--navy:#0b2341;--blue:#0067b1;--line:#cfd8e3;--muted:#64748b}
body{background:var(--bg)}
.login-wrap{background:linear-gradient(160deg,#0b2341,#0067b1);min-height:100vh}
.login-box{border:0;border-radius:18px;box-shadow:0 24px 60px #0004;background:#fff}
.login-logo img{max-height:90px;width:auto;max-width:100%}
.side-logo{background:#fff;border-radius:12px;padding:12px;height:auto}
.side-logo img{max-height:70px;width:100%;max-width:240px;object-fit:contain}
aside{background:#f7f9fb}
#profile{border:1px solid var(--line);border-radius:14px;background:#fff;text-align:center;overflow:hidden;margin-top:8px}
#profile:before{content:"";display:block;height:52px;background:linear-gradient(120deg,#0b2341,#0067b1)}
#avatar{width:68px;height:68px;margin:-34px auto 6px;border-radius:50%;border:4px solid #fff;background:#dbe7f3;color:var(--navy);display:grid;place-items:center;font-size:22px;font-weight:800}
.header{background:linear-gradient(120deg,#0b2341,#0067b1);border:0;color:#fff}
.header h1,.header p{color:#fff}
.header .btn{background:#fff;color:var(--navy);border-color:#fff}
.header select,.header input{color:var(--navy);background:#fff}
.card,.kpi{background:#f7f9fb;box-shadow:0 6px 18px #0b234112}
.kpi{border-left:0;border-top:3px solid var(--blue)}
.kpi strong{font-size:26px}
.nav button.active{background:var(--blue)}
@media(max-width:980px){aside{height:auto!important;position:static}}
</style>`);
const profile=q("#sessionName")?.parentElement;
if(profile&&!profile.id){profile.id="profile";profile.insertAdjacentHTML("afterbegin",`<div id="avatar"></div>`);}
const initials=()=>{const n=session?.name||"";if(n&&q("#avatar"))q("#avatar").textContent=n.split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase();};
initials();
if(q("#sessionName"))new MutationObserver(initials).observe(q("#sessionName"),{childList:true,characterData:true,subtree:true});
})();
