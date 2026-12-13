import {db,doc,onSnapshot,collection,$,esc,applyChrome,initChromeInteractions,imgTag,placeholderArt} from "./common.js";
let articles=[],cats=[];
let active=new URLSearchParams(location.search).get("cat")||"";
initChromeInteractions();
function card(a){
  return `<article class="guide-card"><a class="guide-image" href="article.html?id=${encodeURIComponent(a.id)}">${a.image?imgTag(a.image,a.title,'loading="lazy"'):placeholderArt(a.title,a.category)}</a><div class="guide-body"><p class="eyebrow">${esc(a.category||"Story")}</p><h3>${esc(a.title)}</h3><p>${esc(a.excerpt||"")}</p><a class="read-button" href="article.html?id=${encodeURIComponent(a.id)}">Read story →</a></div></article>`;
}
function render(){
  const visCats=cats.filter(c=>c.active!==false).sort((a,b)=>(a.order??999)-(b.order??999));
  $("catChips").innerHTML=[{name:""},...visCats].map(c=>`<button class="chip ${active===c.name?"active":""}" data-c="${esc(c.name)}">${c.name?esc(c.name):"All stories"}</button>`).join("");
  document.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{active=b.dataset.c;history.replaceState(null,"",active?"articles.html?cat="+encodeURIComponent(active):"articles.html");render()});
  const cur=visCats.find(c=>c.name===active);
  $("listTitle").textContent=active||"All stories";
  $("listDesc").textContent=cur?.description||"Net worth breakdowns, success stories, lifestyle and the history behind the fame.";
  document.title=(active||"Stories")+" | Fameunfold";
  const list=articles.filter(a=>a.active!==false&&a.published!==false&&(!active||a.category===active)).sort((a,b)=>(a.order??999)-(b.order??999));
  $("storyGrid").innerHTML=list.map(card).join("");
  $("emptyStories").hidden=list.length>0;
}
try{
  onSnapshot(doc(db,"siteContent","main"),s=>applyChrome(s.exists()?s.data():{}),e=>console.error(e));
  onSnapshot(collection(db,"categories"),s=>{cats=s.docs.map(x=>({id:x.id,...x.data()})).filter(x=>x.kind==="story");render()},e=>console.error(e));
  onSnapshot(collection(db,"articles"),s=>{articles=s.docs.map(x=>({id:x.id,...x.data()}));render()},e=>console.error(e));
}catch(e){console.error(e)}
