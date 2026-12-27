(()=>{
const $=id=>document.getElementById(id);
const K_TRASH="gmp_trash_v12";
let trash=JSON.parse(localStorage.getItem(K_TRASH)||"[]"), editId=null;
const admin=()=>!!(session&&users.some(u=>u.email===session.email&&u.isAdmin));
const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const persist=()=>{localStorage.setItem(K_MOTORS,JSON.stringify(motors));localStorage.setItem(K_TRASH,JSON.stringify(trash));localStorage.setItem(K_ACTIVE,activeMotorId);};

document.head.insertAdjacentHTML("beforeend",`<style>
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
  const m=currentMotor();
  if(!confirm("Mettre "+m.tag+" à la corbeille ?"))return;
  trash.push(m);motors=motors.filter(x=>x.id!==m.id);activeMotorId=motors[0]?.id||"none";refresh();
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

/* Design v3 */
(()=>{
const q=s=>document.querySelector(s), qa=s=>document.querySelectorAll(s);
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
document.head.insertAdjacentHTML("beforeend",`<style>
:root{--bg:#f3f6fa;--navy:#0b2341;--blue:#0067b1;--line:#d5dee9;--radius:12px}
.ic{width:20px;height:20px;flex-shrink:0;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.brand{display:flex;align-items:center;justify-content:center;gap:10px;color:var(--navy);font-weight:800;white-space:nowrap}
.brand .ic{width:38px;height:38px;color:var(--blue)}
.login-title{font-size:21px;letter-spacing:0}
.side-head{flex-direction:column}.side-logo{width:100%}.side-title{letter-spacing:0;font-size:15px}.side-title .ic{width:28px;height:28px}.side-sub{text-align:center}
.nav button{display:flex;align-items:center;gap:10px;padding:11px 12px}
.nav button.active{background:var(--blue)}
.header{border-top:4px solid var(--blue)}
.card h2{justify-content:flex-start;gap:10px}.card h2>.ic{color:var(--blue)}.card h2 .adm{margin-left:auto}
.kpi{border-left:0;border-top:3px solid var(--blue)}
.kpi>.ic{float:right;width:30px;height:30px;color:var(--blue)}
.kpi strong{font-size:26px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px}
.btn.ok{background:var(--navy);border-color:var(--navy)}
th{color:var(--navy)}
.bague-box{border-top:3px solid var(--navy)}
@media(max-width:980px){
main{padding:14px}
.nav{display:grid;grid-template-columns:repeat(3,1fr)}
.nav button{flex-direction:column;gap:4px;white-space:normal;text-align:center;font-size:11.5px;padding:10px 4px;border:1px solid var(--line)}
.kpis{grid-template-columns:1fr 1fr}
}
</style>`);
const brand=ic(S.motor)+"GENIUS MT PULSE";
q(".login-title").innerHTML=q(".side-title").innerHTML=`<span class="brand">${brand}</span>`;
const nav=[["motor","Tableau de bord"],["brush","Bagues et balais"],["res","Démarreur"],["chart","Statistiques"],["arch","Historique"],["user","Comptes"]];
qa(".nav button").forEach((b,i)=>b.innerHTML=ic(S[nav[i][0]])+nav[i][1]);
["arch","brush","cal","ohm"].forEach((k,i)=>qa(".kpi")[i].insertAdjacentHTML("afterbegin",ic(S[k])));
qa(".card h2").forEach(h=>{
  const t=h.textContent;
  const k=/Plaque/.test(t)?"motor":/Corbeille/.test(t)?"bin":/bague|balais/i.test(t)?"brush":/visuel/i.test(t)?"eye":/Observ/.test(t)?"pen":/Isolement|isolement/.test(t)?"ohm":/Démarreur|Résistance/.test(t)?"res":/compte|Param/i.test(t)?"user":/Trace|Archive/.test(t)?"arch":/Conform|Clés/.test(t)?"chart":"bolt";
  if(/Corbeille/.test(t))h.textContent="Corbeille";
  h.insertAdjacentHTML("afterbegin",ic(S[k]));
});
q('[onclick="trashMotor()"]').innerHTML=ic(S.bin)+"Supprimer";
q('[onclick="editMotor()"]').innerHTML=ic(S.pen)+"Modifier";
})();
/* Design v4 : mise en page */
(()=>{
const q=s=>document.querySelector(s), qa=s=>document.querySelectorAll(s);
document.head.insertAdjacentHTML("beforeend",`<style>
aside{background:#fff;color:var(--ink)}
.side-head{flex-direction:column;gap:8px}
.side-logo{width:100%;height:44px;display:flex;justify-content:center;align-items:center;overflow:hidden}
.side-logo img{height:40px;max-height:40px;width:auto;max-width:160px;object-fit:contain}
.side-sub{color:var(--muted)}
#treeMotorLabel{display:none}
.sheet{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:4px 32px}
.sheet h3{margin:8px 0 2px;font-size:13px;color:var(--blue)}
.sheet dl{margin:0}
.sheet dl div{display:flex;justify-content:space-between;gap:16px;padding:9px 0;border-bottom:1px solid #e8eef5;font-size:13.5px}
.sheet dt{color:var(--muted)}.sheet dd{margin:0;font-weight:700;color:var(--navy);text-align:right}
@media screen and (max-width:700px){
aside{padding:14px;gap:10px;height:auto}
aside>div:last-child{margin-top:0!important}
.header .toolbar{display:grid;grid-template-columns:1fr 1fr;width:100%;gap:8px}
.header .toolbar>*{width:100%!important;min-width:0}
.header .toolbar #yearFilter{grid-column:1/-1}
.header .toolbar label input{flex:1;min-width:0;width:100%!important}
.panel table thead{display:none}
.panel table,.panel tbody,.panel tr,.panel td{display:block;width:100%}
.panel tr{border:1px solid var(--line);border-left:3px solid var(--blue);border-radius:8px;padding:6px 12px;margin-bottom:10px}
.panel td{display:flex;justify-content:space-between;gap:12px;border:0;padding:5px 0;text-align:right;overflow-wrap:anywhere}
.panel td::before{content:attr(data-label);color:var(--muted);text-align:left}
}
</style>`);

const labels=()=>qa(".panel table").forEach(t=>{
  const h=[...t.querySelectorAll("th")].map(x=>x.textContent);
  t.querySelectorAll("tbody tr").forEach(r=>[...r.cells].forEach((c,i)=>{if(c.colSpan===1)c.dataset.label=h[i];}));
});
const oldDash=renderDashboard; renderDashboard=()=>{oldDash();labels();};
const oldUsers=renderUsers; renderUsers=()=>{oldUsers();labels();};

const GROUPS=[
["Identification",[["TAG","tag"],["Désignation","name"],["Fabricant","maker"],["Type","type"],["N° de série","serial"],["Année","year"]]],
["Électrique",[["Puissance","power"],["Tension","volt"],["Courant stator","curr"],["Courant rotor","rotorCurr"],["cos φ","cosphi"],["Classe d'isolation","iso"]]],
["Mécanique et démarrage",[["Vitesse","speed"],["Encombrement","dim"],["Indice IP","ip"],["Démarreur","starter"],["Porte-balais","holders"],["Balais par bague","brushesPerRing"]]]];
const esc=v=>String(v||"—").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const oldHead=renderMotorHeader;
renderMotorHeader=()=>{
  oldHead();
  const m=currentMotor(), box=q("#motorSpecBox");
  box.className="sheet";
  box.innerHTML=GROUPS.map(([t,f])=>`<section><h3>${t}</h3><dl>${f.map(([l,k])=>`<div><dt>${l}</dt><dd>${esc(m[k])}</dd></div>`).join("")}</dl></section>`).join("");
};
if(session){renderMotorHeader();renderDashboard();renderUsers();}
})();
/* v5 : rapport complet, Oui/Non, MTBF/MTTR, QR */
(()=>{
const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const fr=v=>({"OK":"Oui","Non OK":"Non","NM":"Non mesuré"}[v]||v||"—");
document.head.insertAdjacentHTML("beforeend",`<style>
.login-wrap{background:linear-gradient(#0b2341b8,#0b2341b8),url(cimenterie.jpg) center/cover}
.login-logo{min-height:130px}.login-logo img{max-height:130px;max-width:100%}
.side-logo{height:78px}.side-logo img{height:72px;max-height:72px;max-width:240px}
@media print{body.printing-report .shell{display:none!important}.rep{break-inside:avoid;margin-bottom:16px}.rep td{padding:3px 8px;font-size:11px}}
</style>`);

ST_ITEMS[0]=["niveau","Niveau électrolyte bon ?",["OK","Non OK"]];
ST_ITEMS[1][2]=["Froide","Moyenne","Chaude"];
ST_ITEMS.push(["conc","Concentration carbonate de sodium (%)",null]);
const ouiNon=()=>qa("#visualGrid option,#starterGrid option,#isoStator option,#isoRotor option").forEach(o=>{if(o.value==="OK"||o.value==="Non OK"){o.value=o.value;o.textContent=fr(o.value);}});
["#isoStator","#isoRotor"].forEach(s=>q(s).insertAdjacentHTML("afterbegin",`<option value="NM" selected>Non mesuré</option>`));
q("#panel-rapport .grid-2").insertAdjacentHTML("afterbegin",`<label>Type d'intervention<select id="fKind"><option>Arrêt programmé</option><option>Panne</option></select></label><label>Durée de l'arrêt (heures)<input id="fDur" type="number" min="0" step="0.5" inputmode="decimal"></label>`);
const oldBuild=buildForms;
buildForms=()=>{oldBuild();ouiNon();const c=q("#s_conc");c.type="number";c.step="0.1";c.placeholder="%";};

const oldSave=saveReport;
saveReport=()=>{
  const n=reports.length, kind=q("#fKind").value, dur=q("#fDur").value;
  oldSave();
  if(reports.length>n){Object.assign(reports[0],{kind,dur});localStorage.setItem(K_REPS,JSON.stringify(reports));renderDashboard();}
};

q(".kpis").insertAdjacentHTML("beforeend",[["kMtbf","MTBF (jours entre pannes)"],["kMttr","MTTR (heures par panne)"],["kProg","Durée moyenne d'un arrêt programmé (h)"]].map(([i,l])=>`<div class="kpi"><span>${l}</span><strong id="${i}">—</strong></div>`).join(""));
const avg=a=>a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1):"—";
const oldDash=renderDashboard;
renderDashboard=()=>{
  oldDash();
  const y=q("#yearFilter").value;
  const list=reports.filter(r=>r.motorId===currentMotor().id&&(y==="ALL"||r.year===y));
  const dates=list.filter(r=>r.kind==="Panne").map(r=>Date.parse(r.date)).sort((a,b)=>a-b);
  q("#kMtbf").textContent=dates.length>1?((dates.at(-1)-dates[0])/864e5/(dates.length-1)).toFixed(1):"—";
  const durs=k=>list.filter(r=>r.kind===k&&r.dur).map(r=>+r.dur);
  q("#kMttr").textContent=avg(durs("Panne"));
  q("#kProg").textContent=avg(durs("Arrêt programmé"));
  const all=list.flatMap(r=>[r.isoStator,r.isoRotor,...Object.values(r.visual)]);
  const ch=charts.chOk;
  if(ch){ch.data.labels=["Oui","Non"];ch.data.datasets[0].data=["OK","Non OK"].map(v=>all.filter(x=>x===v).length);ch.update();}
};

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

exportMotorPDF=()=>{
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

document.head.appendChild(Object.assign(document.createElement("script"),{src:"https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"}));
document.body.insertAdjacentHTML("beforeend",`<div id="qrModal" class="modal-backdrop"><div class="modal" style="max-width:320px;text-align:center"><h3 id="qrName"></h3><div id="qrBox" style="display:flex;justify-content:center;padding:12px"></div><p style="font-size:12px">Appui long sur le code pour l'enregistrer et l'imprimer.</p><button class="btn" onclick="qrModal.classList.remove('open')">Fermer</button></div></div>`);
q("#motorSpecBox").parentElement.querySelector("h2").insertAdjacentHTML("beforeend",`<button class="btn no-print" id="btnQr">QR code</button>`);
q("#btnQr").onclick=()=>{
  if(!window.QRCode)return alert("QR indisponible : vérifiez la connexion.");
  const m=currentMotor();q("#qrBox").innerHTML="";q("#qrName").textContent=m.tag;
  new QRCode(q("#qrBox"),{text:location.origin+location.pathname+"?tag="+encodeURIComponent(m.tag),width:220,height:220});
  q("#qrModal").classList.add("open");
};
const found=motors.find(m=>m.tag===new URLSearchParams(location.search).get("tag"));
if(found){activeMotorId=found.id;localStorage.setItem(K_ACTIVE,found.id);}
if(session){renderMotorHeader();buildForms();renderDashboard();}
})();
/* v6 : GENIUS PULSE, accueil, liste vide, synthèse PDF */
(()=>{
const q=s=>document.querySelector(s);
const esc=v=>String(v||"—").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
document.title="GENIUS PULSE";
document.querySelectorAll(".brand").forEach(e=>e.lastChild.textContent="GENIUS PULSE");
document.head.insertAdjacentHTML("beforeend",`<style>
.login-wrap{background:linear-gradient(160deg,#0b2341,#0067b1);padding:16px}
.login-box{overflow:hidden}
.hero{display:block;width:calc(100% + 56px);margin:-32px -28px 20px;aspect-ratio:16/9;object-fit:cover}
.login-logo{min-height:110px}.login-logo img{max-height:110px;width:80%;max-width:300px}
.side-logo{height:104px}.side-logo img{height:96px;max-height:96px;max-width:100%}
</style>`);
q(".login-box").insertAdjacentHTML("afterbegin",`<img class="hero" src="cimenterie.jpg" alt="" onerror="this.remove()">`);

const EMPTY={id:"none",tag:"—",name:"Aucun moteur",power:"—",volt:"—",curr:"—",starter:"—",brushesPerRing:5,holders:0};
const oldCur=currentMotor;
currentMotor=()=>oldCur()||EMPTY;
const guard=fn=>(...a)=>motors.length?fn(...a):alert("Aucun moteur : ajoutez-en un avec le bouton +.");
saveReport=guard(saveReport);
editMotor=guard(editMotor);
trashMotor=guard(trashMotor);

const oldCreate=createMotor;
createMotor=()=>{
  const n=motors.length;
  oldCreate();
  if(motors.length>n){Object.assign(motors.at(-1),{createdBy:session.name,createdAt:new Date().toLocaleString("fr-FR")});localStorage.setItem(K_MOTORS,JSON.stringify(motors));}
};

const oldPdf=exportMotorPDF;
exportMotorPDF=()=>{
  oldPdf();
  const h=q("#pdfSheet h2"); if(!h||!motors.length)return;
  const m=currentMotor(), a=q("#pdfFrom").value, b=q("#pdfTo").value;
  const list=reports.filter(r=>r.motorId===m.id&&(!a||r.date>=a)&&(!b||r.date<=b));
  if(!list.length)return;
  const rows=[["Période",(a||"début")+" → "+(b||"aujourd'hui")],["Interventions",list.length],["Pannes",list.filter(r=>r.kind==="Panne").length],["Heures d'arrêt",list.reduce((s,r)=>s+(+r.dur||0),0)],["Balais changés",list.reduce((s,r)=>s+r.brushes.filter(x=>x.changed).length,0)],["Puissance",m.power],["Tension",m.volt],["Courant",m.curr],["Moteur ajouté par",m.createdBy?m.createdBy+" le "+m.createdAt:"—"]];
  h.insertAdjacentHTML("afterend",`<table class="rep"><tbody>${rows.map(([l,v])=>`<tr><td>${l}</td><td><b>${esc(String(v))}</b></td></tr>`).join("")}</tbody></table><h3>Détail des interventions</h3>`);
};
if(session){renderMotorHeader();buildForms();renderDashboard();}
})();
/* v7 : habillage et synoptique */
(()=>{
const q=s=>document.querySelector(s);
const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
document.head.insertAdjacentHTML("beforeend",`<style>
.login-box{border:0;border-radius:18px;box-shadow:0 24px 60px #0004}
.tag{margin:-12px 0 20px;text-align:center;color:var(--muted);font-size:13px}
.login-box input{min-height:46px}.login-box .btn.primary{min-height:48px;font-size:15px;background:linear-gradient(90deg,#0b2341,#0067b1);border:0}
.header{background:linear-gradient(120deg,#0b2341,#0067b1);border:0;color:#fff}
.header h1,.header p,.header label{color:#fff}
.header .btn{background:#fff;color:#0b2341;border-color:#fff}
.header input,.header select{color:#0b2341;background:#fff}
.card,.kpi{box-shadow:0 6px 18px #0b234112}
.syno svg{display:block;width:100%;max-width:640px;margin:auto;font-family:inherit}
.syno text{font-size:11px;fill:#0b2341}.syno .big{font-size:22px;font-weight:800}.syno .s{fill:#64748b;font-size:10px}
.syno .w{fill:none;stroke:#0b2341;stroke-width:2.5}
.syno small{display:block;color:var(--muted);margin-top:8px}
@media print{.header{color:#000}}
</style>`);
q(".login-title").insertAdjacentHTML("afterend",`<p class="tag">Suivi des moteurs moyenne tension</p>`);
q("#alertsBox").insertAdjacentHTML("afterend",`<div class="card syno"><h2>Synoptique du moteur</h2><div id="syno"></div><small>Schéma de principe : les couleurs viennent du dernier rapport, pas d'une mesure en direct.</small></div>`);

const color=v=>v==="OK"?"#16a34a":v==="Non OK"?"#dc2626":"#94a3b8";
const word=v=>v==="OK"?"Oui":v==="Non OK"?"Non":"Non mesuré";
function draw(){
  const m=currentMotor(), r=reports.filter(x=>x.motorId===m.id).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id)[0];
  const n=r?r.brushes.filter(b=>b.changed).length:null;
  q("#syno").innerHTML=`<svg viewBox="0 0 360 290" role="img" aria-label="Synoptique ${esc(m.tag)}">
  <path d="M20 26H200" stroke="#d97706" stroke-width="6"/><text x="20" y="16">Jeu de barres ${esc(String(m.volt).split("/")[0])}</text>
  <path class="w" d="M100 26V52M100 76V104"/><rect class="w" x="88" y="52" width="24" height="24" rx="3"/><path class="w" d="M93 71l14-14"/>
  <text class="s" x="120" y="68">Cellule</text>
  <circle cx="100" cy="150" r="46" fill="#eef6fc" stroke="${color(r?.isoStator)}" stroke-width="6"/>
  <circle cx="100" cy="150" r="30" fill="#fff" stroke="${color(r?.isoRotor)}" stroke-width="4"/>
  <text class="big" x="100" y="154" text-anchor="middle">M</text><text x="100" y="170" text-anchor="middle">3~</text>
  <path class="w" d="M141 132H250M146 150H250M141 168H250"/>
  ${[132,150,168].map((y,i)=>`<circle cx="${175+i*14}" cy="${y}" r="6" fill="#fff" stroke="#0067b1" stroke-width="3"/>`).join("")}
  <text class="s" x="189" y="118" text-anchor="middle">Bagues et balais</text>
  <rect class="w" x="250" y="116" width="90" height="68" rx="6"/><path class="w" d="M262 150h10l6-14 10 28 10-28 10 28 6-14h14" style="stroke:#0067b1"/>
  <text x="295" y="200" text-anchor="middle">${esc(String(m.starter).split(" ")[0])}</text>
  <text class="s" x="295" y="214" text-anchor="middle">Résistance : ${esc(r?.starter?.res||"—")}</text>
  <text x="20" y="226" font-weight="700">${esc(m.tag)}</text>
  <text class="s" x="20" y="241">${esc(m.power)} · ${esc(m.curr)}</text>
  <circle cx="26" cy="258" r="5" fill="${color(r?.isoStator)}"/><text x="36" y="262">Isolement stator : ${word(r?.isoStator)}</text>
  <circle cx="26" cy="276" r="5" fill="${color(r?.isoRotor)}"/><text x="36" y="280">Isolement rotor : ${word(r?.isoRotor)}</text>
  <text x="210" y="262">Balais changés : ${n??"—"}</text><text x="210" y="280">Contrôle : ${esc(r?.date||"—")}</text></svg>`;
}
const old=renderDashboard;
renderDashboard=()=>{old();draw();};
if(session)renderDashboard();
})();
/* v8 : Bouskoura, grand logo, profil, fond gris doux */
(()=>{
const q=s=>document.querySelector(s);
document.head.insertAdjacentHTML("beforeend",`<style>
:root{--bg:#e4e9ef;--surface:#f7f9fb;--surface-2:#fdfdfe;--line:#cfd8e3}
aside,.card,.kpi,.modal{background:#f7f9fb}
.login-box{background:#fff}
.login-logo{min-height:0;margin:4px 0 18px}
.login-logo img{width:auto;max-width:100%;height:auto;max-height:100px}
.side-logo{height:auto;background:#fff;border-radius:12px;padding:14px}
.side-logo img{width:100%;max-width:280px;height:auto;max-height:90px}
.tag{font-weight:700;color:#0b2341;font-size:14px}
.site{width:100%;aspect-ratio:21/9;object-fit:cover;border-radius:12px;flex-shrink:0}
.side-head .tag{margin:0}
#profile{margin:0!important;padding:0 0 14px!important;border:1px solid var(--line)!important;border-radius:14px;background:#fff;text-align:center;overflow:hidden;flex-shrink:0}
#profile:before{content:"";display:block;height:56px;background:linear-gradient(120deg,#0b2341,#0067b1)}
#avatar{width:72px;height:72px;margin:-36px auto 8px;border-radius:50%;border:4px solid #fff;background:#dbe7f3;color:#0b2341;display:grid;place-items:center;font-size:24px;font-weight:800}
#profile #sessionName{font-size:17px}#profile #sessionTitle{font-size:13px}
#profile .btn{width:auto!important;margin-top:4px;padding:8px 24px;border-radius:99px}
@media(max-width:980px){aside{height:auto!important;position:static}}
</style>`);
q(".tag").textContent="Usine Holcim Bouskoura";
q(".side-head").insertAdjacentHTML("beforeend",`<p class="tag">Usine Holcim Bouskoura</p>`);

const profile=q("#sessionName").parentElement;
profile.id="profile";
profile.insertAdjacentHTML("afterbegin",`<div id="avatar"></div>`);
q(".side-head").after(profile);
const site=Object.assign(new Image(),{className:"site",alt:"Usine Holcim Bouskoura",src:"vue-aerienne.jpg"});
site.onerror=()=>{if(site.src.includes("vue-aerienne"))site.src="cimenterie.jpg";else site.remove();};
profile.before(site);
const initials=()=>{if(session)q("#avatar").textContent=session.name.split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase();};
const oldBoot=bootApp;
bootApp=()=>{oldBoot();initials();};
initials();

/* retire la marge blanche autour du logo */
function trim(i){
  if(i>=LOGO_CANDIDATES.length)return;
  const img=new Image();
  img.onerror=()=>trim(i+1);
  img.onload=()=>{
    const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement("canvas");c.width=w;c.height=h;
    const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0);
    const d=x.getImageData(0,0,w,h).data;let l=w,t=h,r=0,b=0;
    for(let p=0;p<d.length;p+=4)if(d[p]+d[p+1]+d[p+2]<720){const px=p/4%w,py=Math.floor(p/4/w);l=Math.min(l,px);r=Math.max(r,px);t=Math.min(t,py);b=Math.max(b,py);}
    if(r<=l||b<=t)return;
    const o=document.createElement("canvas");o.width=r-l+1;o.height=b-t+1;
    o.getContext("2d").drawImage(c,l,t,o.width,o.height,0,0,o.width,o.height);
    const url=o.toDataURL("image/png");
    makeLogoHtml=()=>`<img src="${url}" alt="Holcim" style="width:100%;object-fit:contain">`;
    renderLogos();
  };
  img.src=LOGO_CANDIDATES[i];
}
trim(0);
})();
document.head.insertAdjacentHTML("beforeend","<style>#pdfSheet img{width:220px!important;max-width:220px}</style>");
/* v9 : premier compte vide, exemples neutres, photo d'équipe */
(()=>{
const q=s=>document.querySelector(s);
document.head.insertAdjacentHTML("beforeend",`<style>.login-wrap{background:linear-gradient(160deg,#0b2341c4,#0067b1a6),url(equipe.jpg) center/cover}</style>`);
[["#loginEmail","ex: prenom.nom@holcim.com"],["#newUName","ex: Prénom Nom"],["#newUEmail","ex: prenom.nom@holcim.com"],["#mailTo","ex: prenom.nom@holcim.com"],["#fgEmail","ex: prenom.nom@holcim.com"]].forEach(([s,p])=>q(s).placeholder=p);
["#newUEmail","#loginEmail"].forEach(s=>q(s).addEventListener("input",e=>{const v=e.target.value.replace(/\s/g,"");if(v!==e.target.value)e.target.value=v;}));
initSeed=async()=>{};
})();
/* v10 : comptes partagés via Apps Script */
(()=>{
const API=window.GP_API; if(!API)return;
const q=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
let token=localStorage.getItem("gp_token"), pending=null, list=[], journal=[];
async function api(action,data={}){
  const r=await (await fetch(API,{method:"POST",body:JSON.stringify({action,token,...data})})).json();
  if(!r.ok){if(r.error==="SESSION")out();throw r.error;}
  if(r.users){list=r.users;journal=r.log;renderUsers();}
  return r;
}
const run=(a,d,msg)=>api(a,d).then(()=>msg&&alert(msg)).catch(e=>alert(e));
function out(){token=null;localStorage.removeItem("gp_token");localStorage.removeItem(K_SES);session=null;q("#appScreen").style.display="none";q("#loginScreen").style.display="grid";}
function enter(user){
  session=user;users=[user];
  localStorage.setItem(K_USERS,JSON.stringify(users));localStorage.setItem(K_SES,JSON.stringify(user));localStorage.setItem("gp_token",token);
  bootApp();api("ping").catch(()=>{});
}
login=async()=>{
  try{
    token=null;
    const r=await api("login",{email:q("#loginEmail").value,pass:q("#loginPass").value});
    token=r.token;q("#loginPass").value="";
    if(r.must){pending=r.user;q("#forcePassModal").classList.add("open");}else enter(r.user);
  }catch(e){alert(e);}
};
const two=(a,b)=>{if(q(a).value.length>=6&&q(a).value===q(b).value)return true;alert("Saisir deux fois le même mot de passe (6 caractères minimum).");return false;};
applyForcePass=async()=>{
  if(!two("#fp1","#fp2"))return;
  try{await api("pass",{pass:q("#fp1").value});q("#forcePassModal").classList.remove("open");q("#fp1").value=q("#fp2").value="";enter(pending);}catch(e){alert(e);}
};
q("#chgPass").parentElement.insertAdjacentHTML("afterend",`<label>Confirmer le nouveau mot de passe<input id="chgPass2" type="password"></label>`);
savePrefs=async()=>{
  prefs.mailTo=q("#mailTo").value.trim();prefs.sheetsUrl=q("#sheetsUrl").value.trim();localStorage.setItem(K_PREFS,JSON.stringify(prefs));
  if(!q("#chgPass").value)return alert("Enregistré.");
  if(!two("#chgPass","#chgPass2"))return;
  await run("pass",{pass:q("#chgPass").value},"Mot de passe changé.");q("#chgPass").value=q("#chgPass2").value="";
};
sendForgotAuto=()=>run("forgot",{email:q("#fgEmail").value},"Demande enregistrée. Contactez votre administrateur.");
addAccount=()=>run("create",{name:q("#newUName").value,email:q("#newUEmail").value,title:q("#newUTitle").value==="Autre"?q("#newUCustomTitle").value:q("#newUTitle").value,admin:q("#newUAdmin").value==="Oui",pass:q("#newUPass").value},"Compte créé.");
removeAccount=email=>confirm("Supprimer "+email+" ?")&&run("remove",{email});
toggleUserAdmin=email=>run("role",{email});
window.resetPass=email=>{const pass=prompt("Nouveau mot de passe provisoire pour "+email);if(pass)run("reset",{email,pass},"Transmettez ce mot de passe à la personne.");};
q("#adminUsersCard").insertAdjacentHTML("afterend",`<div class="card" id="journal"><h2>Notifications et activité</h2><div id="journalBox"></div></div>`);
renderUsers=()=>{
  const a=!!session?.isAdmin;
  q("#adminUsersCard").style.display=q("#journal").style.display=a?"block":"none";
  q("#usersRows").innerHTML=list.map(u=>`<tr><td data-label="Nom">${esc(u.name)}</td><td data-label="Email">${esc(u.email)}</td><td data-label="Titre">${esc(u.title)}</td><td data-label="État"><b style="color:${u.online?"#16a34a":"#64748b"}">● ${u.online?"En ligne":"Hors ligne"}</b>${u.forgot?' <b style="color:#dc2626">· Mot de passe oublié</b>':""}</td><td data-label="Action">${u.email!==session?.email?`<button class="btn" onclick="resetPass('${esc(u.email)}')">Nouveau mot de passe</button> <button class="btn" onclick="toggleUserAdmin('${esc(u.email)}')">Admin</button> <button class="btn" onclick="removeAccount('${esc(u.email)}')">Supprimer</button>`:"Vous"}</td></tr>`).join("");
  q("#journalBox").innerHTML=journal.map(([t,w,x])=>`<p>${new Date(t).toLocaleString("fr-FR")} · <b>${esc(w)}</b> · ${esc(x)}</p>`).join("");
};
q("#usersRows").closest("table").querySelectorAll("th")[3].textContent="État";
const oldSave=saveReport;saveReport=()=>{const n=reports.length;oldSave();if(reports.length>n)api("log",{what:"Rapport "+reports[0].motorTag}).catch(()=>{});};
const oldMotor=createMotor;createMotor=()=>{oldMotor();api("log",{what:"Moteur enregistré "+currentMotor().tag}).catch(()=>{});};
const oldOut=logout;logout=async()=>{await api("logout").catch(()=>{});localStorage.removeItem("gp_token");oldOut();};
setInterval(()=>token&&session&&api("ping").catch(()=>{}),60000);
if(token&&session){renderUsers();api("ping").catch(()=>{});}else out();
})();
