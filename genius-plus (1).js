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

/* Design v2 */
(()=>{
const q=s=>document.querySelector(s), qa=s=>document.querySelectorAll(s);
document.head.insertAdjacentHTML("beforeend",`<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:ital,wght@0,600;0,700;1,800&display=swap" rel="stylesheet"><style>
:root{--bg:#eef1f4;--navy:#0a1f38;--blue:#006aa7;--teal:#00a3a6;--line:#d8dee6;--radius:6px}
body{font-family:Barlow,"Segoe UI",Arial,sans-serif;font-size:15px}
.wm{display:block;font-family:"Barlow Condensed",sans-serif;line-height:1;text-align:center}
.wm b{display:block;font-style:italic;font-weight:800;font-size:40px;letter-spacing:.5px;color:var(--navy);white-space:nowrap}
.wm svg{width:100%;max-width:230px;height:22px;fill:none;stroke:var(--teal);stroke-width:2.5;stroke-linejoin:round}
.login-title{letter-spacing:0}
.shell{grid-template-columns:264px 1fr}
aside{background:var(--navy);padding:20px 14px}
.side-head{flex-direction:column;border-color:#ffffff1f}
.side-logo{width:100%;height:56px}
.side-head .wm b{color:#fff;font-size:30px}
.side-title{letter-spacing:0}.side-sub{text-align:center}
aside>div:last-child{border-color:#ffffff1f!important}
aside .btn{background:transparent;color:#fff;border-color:#ffffff40}
#treeMotorLabel{display:none}
.nav{gap:2px}
.nav button{display:flex;align-items:center;gap:10px;padding:11px 12px;border-radius:4px;font-size:15px;font-weight:500}
.nav button svg{width:18px;height:18px;flex-shrink:0;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.nav button.active{background:#ffffff14;color:#fff!important;box-shadow:inset 3px 0 var(--teal)}
main{padding:0 28px 32px}
.header{margin:0 -28px 24px;border:0;border-bottom:1px solid var(--line);border-radius:0;box-shadow:none;padding:18px 28px}
.header h1,.card h2{font-family:"Barlow Condensed",sans-serif;letter-spacing:.2px}
.header h1{font-size:28px;font-weight:700}
.header p{font-size:14px}
.btn{border-radius:4px;font-family:inherit;font-size:14px;padding:9px 14px}
.btn.primary,.btn.accent{background:var(--blue);border-color:var(--blue)}
.btn.ok{background:var(--navy);border-color:var(--navy)}
.kpis{gap:0;background:#fff;border:1px solid var(--line);border-top:3px solid var(--navy);border-radius:var(--radius)}
.kpi{border:0;border-right:1px solid var(--line);border-radius:0;background:transparent;padding:18px 20px}
.kpi:last-child{border-right:0}
.kpi span{font-size:14px}
.kpi strong{font-family:"Barlow Condensed",sans-serif;font-size:36px;font-variant-numeric:tabular-nums}
.card{box-shadow:none;padding:20px}
.card h2{font-size:21px;font-weight:600;border:0;padding:0;margin-bottom:16px}
label{font-size:13.5px;font-weight:500}
input,select,textarea{background:#fff;border-radius:4px;min-height:40px}
th{background:transparent;border-bottom:2px solid var(--navy);color:var(--navy);font-weight:600;white-space:nowrap}
tbody tr:hover{background:#f4f8fb}
.bague-box{background:#fff;border-top:3px solid var(--teal)}
@media(max-width:980px){
main{padding:0 14px 24px}.header{margin:0 -14px 16px;padding:14px}
.kpis{grid-template-columns:1fr 1fr}.kpi{border-bottom:1px solid var(--line)}
}
</style>`);

const wave=`<svg viewBox="0 0 230 22" aria-hidden="true"><path d="M0 11H78l6-6 7 14 9-18 9 20 8-14 6 4H230"/></svg>`;
q(".login-title").innerHTML=`<span class="wm"><b>GENIUS MT PULSE</b>${wave}</span>`;
q(".side-title").innerHTML=`<span class="wm"><b>GENIUS MT PULSE</b>${wave}</span>`;

const icons=["M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z","M9 4h6v3H9zM9 5H5v16h14V5h-4M8 14l3 3 5-6","M13 3L5 14h6l-1 7 8-11h-6z","M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3","M3 5h18v4H3zM5 9v11h14V9M10 13h4","M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-8 14-8 14 0M17 5a3 3 0 010 6M18 14c3 1 4 3 4 7"];
const names=["Tableau de bord","Contrôle des balais","Démarreur AK3-EP","Statistiques","Historique","Comptes et données"];
qa(".nav button").forEach((b,i)=>b.innerHTML=`<svg viewBox="0 0 24 24"><path d="${icons[i]}"/></svg>${names[i]}`);

const rename=(sel,t)=>{const e=q(sel);if(e)e.textContent=t;};
rename("#panel-rapport .card:nth-child(1) h2","Contrôle général et isolement");
rename("#panel-rapport .card:nth-child(2) h2","Bagues, porte-balais et balais");
rename('[onclick="sendReportAuto()"]',"Envoyer le rapport");
rename('[onclick="exportMotorPDF()"]',"Exporter en PDF");
if(window.Chart)Chart.defaults.font.family="Barlow, sans-serif";

const prev=bootApp;
bootApp=()=>{prev();q("#sideAdminFlag").textContent=q("#sideAdminFlag").textContent.includes("Oui")?"Administrateur":"Intervenant";};
if(session)bootApp();
})();
