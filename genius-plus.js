(()=>{
const $=id=>document.getElementById(id);
const K_TRASH="gmp_trash_v12";
let trash=JSON.parse(localStorage.getItem(K_TRASH)||"[]"), editId=null;
const admin=()=>!!(session&&users.some(u=>u.email===session.email&&u.isAdmin));
const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const persist=()=>{localStorage.setItem(K_MOTORS,JSON.stringify(motors));localStorage.setItem(K_TRASH,JSON.stringify(trash));localStorage.setItem(K_ACTIVE,activeMotorId);};

document.head.insertAdjacentHTML("beforeend",`<style>
aside{background:linear-gradient(180deg,#0b2341,#123a5e);color:#fff;border:0}
aside label,aside .side-title,.nav button,aside .tree-label,aside .side-sub,#sessionTitle,#sessionEmail{color:#dbeafe!important}
.side-logo{background:#fff;border-radius:8px;padding:4px}
.nav button:hover{background:#ffffff1a}.nav button.active{background:#fff;color:#0b2341!important}
.header{border-top:4px solid #0099a8}
.btn:hover{filter:brightness(.95)}.btn.danger{background:#dc2626;border-color:#dc2626;color:#fff}
button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #0099a8;outline-offset:2px}
.plate{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:2px;background:#64748b;border:6px solid #cbd5e1;border-radius:6px;outline:1px solid #64748b}
.plate div{background:#f1f5f9;padding:8px 10px}.plate small{display:block;color:#475569;font-size:11px}.plate b{font-size:14px;color:#0b2341}
</style>`);

document.querySelector(".header .toolbar").insertAdjacentHTML("afterbegin",`<select id="yearFilter" style="width:auto" onchange="renderDashboard()"><option value="ALL">Toutes années</option></select>`);
document.querySelector(".header .toolbar").insertAdjacentHTML("beforeend",`<button class="btn" onclick="exportCSV()">CSV Google Sheets</button>`);

const EXTRA=[["maker","Fabricant"],["type","Type"],["serial","N° de série"],["year","Année"],["rotorCurr","Courant rotor"],["cosphi","cos φ"],["ip","Indice IP"],["iso","Classe d'isolation"]];
const BASE={mTag:"tag",mName:"name",mPower:"power",mVolt:"volt",mCurr:"curr",mSpeed:"speed",mDim:"dim",mStarter:"starter",mBrushesPerRing:"brushesPerRing",mHolders:"holders"};
EXTRA.forEach(([k,l])=>{BASE["x_"+k]=k;document.querySelector("#motorModal .grid-2").insertAdjacentHTML("beforeend",`<label>${l}<input id="x_${k}"></label>`);});

const spec=$("motorSpecBox").parentElement;
spec.querySelector("h2").innerHTML=`Plaque signalétique <span class="adm no-print"><button class="btn" onclick="editMotor()">Modifier</button> <button class="btn danger" onclick="trashMotor()">🗑️ Supprimer</button></span>`;
$("motorSpecBox").className="plate";
spec.insertAdjacentHTML("afterend",`<div class="card adm no-print"><h2>🗑️ Corbeille</h2><div id="trashBox"></div></div>`);

function applyRole(){
  const a=admin();
  document.querySelectorAll(".adm").forEach(e=>e.style.display=a?"":"none");
  $("btnAddMotor").style.display=a?"grid":"none";
  $("sheetsUrl").disabled=$("mailTo").disabled=!a;
  document.querySelector('[onchange="importJSON(event)"]').parentElement.style.display=a?"":"none";
  document.querySelector('[onclick="pullSheets()"]').style.display=a?"":"none";
}

const oldHeader=renderMotorHeader;
renderMotorHeader=function(){
  oldHeader();
  const m=currentMotor();
  const rows=[["TAG","tag"],["Désignation","name"],["Puissance","power"],["Tension","volt"],["Courant stator","curr"],["Vitesse","speed"],["Encombrement","dim"],["Démarreur","starter"]].map(([l,k])=>[k,l]).concat(EXTRA);
  $("motorSpecBox").innerHTML=rows.map(([k,l])=>`<div><small>${l}</small><b>${esc(m[k]||"—")}</b></div>`).join("")+`<div><small>Porte-balais</small><b>${esc(m.holders)} (${esc(m.brushesPerRing)} balais/bague)</b></div>`;
  $("trashBox").innerHTML=trash.map(t=>`<p>${esc(t.tag)} — ${esc(t.name)} <button class="btn" onclick="restoreMotor('${esc(t.id)}')">Restaurer</button> <button class="btn danger" onclick="purgeMotor('${esc(t.id)}')">Supprimer définitivement</button></p>`).join("")||"Corbeille vide";
};

const refresh=()=>{persist();renderMotorHeader();buildForms();renderDashboard();applyRole();};
const fill=m=>Object.entries(BASE).forEach(([i,k])=>$(i).value=m?(m[k]==="—"?"":m[k]??""):(k==="brushesPerRing"?5:k==="holders"?15:""));
openMotorModal=()=>{if(!admin())return;editId=null;fill();$("motorModal").querySelector("h2").textContent="Ajouter un moteur";$("motorModal").classList.add("open");};
window.editMotor=()=>{if(!admin())return;openMotorModal();editId=currentMotor().id;fill(currentMotor());$("motorModal").querySelector("h2").textContent="Modifier le moteur";};
createMotor=()=>{
  if(!admin())return;
  const m={};
  Object.entries(BASE).forEach(([i,k])=>m[k]=$(i).value.replace(/[<>]/g,"").trim()||"—");
  if(m.tag==="—"||m.name==="—")return alert("Renseigner TAG et désignation.");
  m.brushesPerRing=Math.min(20,Math.max(1,parseInt(m.brushesPerRing)||5));
  m.holders=Math.max(1,parseInt(m.holders)||m.brushesPerRing*3);
  if(editId)Object.assign(motors.find(x=>x.id===editId),m);
  else{m.id="m_"+Date.now();motors.push(m);activeMotorId=m.id;}
  closeMotorModal();refresh();
};
window.trashMotor=()=>{
  if(!admin())return;
  if(motors.length<2)return alert("Ajoutez d'abord un autre moteur : il en faut au moins un.");
  const m=currentMotor();
  if(!confirm("Mettre "+m.tag+" à la corbeille ?"))return;
  trash.push(m);motors=motors.filter(x=>x.id!==m.id);activeMotorId=motors[0].id;refresh();
};
window.restoreMotor=id=>{if(!admin())return;const m=trash.find(x=>x.id===id);if(!m)return;motors.push(m);trash=trash.filter(x=>x.id!==id);refresh();};
window.purgeMotor=id=>{
  if(!admin()||!confirm("Supprimer définitivement ce moteur ET ses rapports ?"))return;
  trash=trash.filter(x=>x.id!==id);reports=reports.filter(r=>r.motorId!==id);
  localStorage.setItem(K_REPS,JSON.stringify(reports));refresh();
};
const oldPull=pullSheets, oldImport=importJSON;
pullSheets=()=>admin()&&oldPull();
importJSON=e=>admin()&&oldImport(e);

window.exportCSV=()=>{
  const m=currentMotor();
  const q=v=>{let s=String(v??"");if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const rows=[["Date","TAG","Intervenant","État","Isolement stator","Valeur","Isolement rotor","Valeur","Balais changés","Prochain entretien","Notes"]].concat(reports.filter(r=>r.motorId===m.id).map(r=>[r.date,r.motorTag,r.author,r.state,r.isoStator,r.isoStatorVal,r.isoRotor,r.isoRotorVal,r.brushes.filter(b=>b.changed).map(b=>"B"+b.id).join(" "),r.nextMaint,r.notes]));
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(q).join(",")).join("\n")],{type:"text/csv"}));
  a.download="rapports-"+m.tag+".csv";a.click();
};
const oldBoot=bootApp;
bootApp=()=>{oldBoot();applyRole();};
if(session)bootApp();
})();
