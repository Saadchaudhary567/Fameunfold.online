import {initializeApp} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {getAuth,signInWithEmailAndPassword,onAuthStateChanged,signOut,EmailAuthProvider,reauthenticateWithCredential,updatePassword} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc,updateDoc,collection,onSnapshot,addDoc,deleteDoc,getDocs,writeBatch} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";
import {createEditor,plainToHtml} from "./richtext.js";

const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
let content={},products=[],articles=[],categories=[],storyCats=[],started=false;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[m]));

const ICON_PRESETS=["✦","♨","♜","⚔","▱","☕","▣","◉"];
const HOME_LIMIT=12; // max products per homepage section
// Which homepage section a product belongs to: "top", "decor" or "" (none). Older products that only had showOnHome=true count as "top".
const curSection=p=>p.homeSection||(p.showOnHome===true?"top":"");
let articleEditor=null;
let selectedTheme='sage';

function showTab(n){document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));$("tab-"+n).classList.add("active")}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));

$("loginForm").onsubmit=async e=>{
  e.preventDefault();
  try{$("loginMsg").textContent="Logging in…";await signInWithEmailAndPassword(auth,$("username").value.trim(),$("password").value)}
  catch(err){$("loginMsg").textContent=err.message}
};
$("logout").onclick=()=>signOut(auth);

onAuthStateChanged(auth,async u=>{
  if(!u){$("loginView").hidden=false;$("adminView").hidden=true;return}
  try{
    const a=await getDoc(doc(db,"admins",u.uid));
    if(!a.exists())throw new Error("This account is not an admin.");
    $("loginView").hidden=true;$("adminView").hidden=false;
    if(!started){started=true;start()}
  }catch(e){await signOut(auth);$("loginMsg").textContent=e.message}
});

function start(){
  onSnapshot(doc(db,"siteContent","main"),s=>{content=s.data()||{};fillAll()});
  onSnapshot(collection(db,"categories"),s=>{categories=s.docs.map(x=>({id:x.id,...x.data()}));$("categoryCount").textContent=categories.length;renderCategories()});
  onSnapshot(collection(db,"products"),s=>{products=s.docs.map(x=>({id:x.id,...x.data()}));$("productCount").textContent=products.length;renderProducts()});
  onSnapshot(collection(db,"articleCategories"),s=>{storyCats=s.docs.map(x=>({id:x.id,...x.data()}));renderStoryCats()});

  onSnapshot(collection(db,"articles"),s=>{articles=s.docs.map(x=>({id:x.id,...x.data()}));$("articleCount").textContent=articles.length;renderArticles()});
  loadGallery();
}

function fillAll(){
  const c=content;
  $('topBarInput').value=c.topBarText||"Fameunfold — Celebrity Homes and Lifestyle";
  $('heroTitleInput').value=c.heroTitle||"";
  $('heroSubtitleInput').value=c.heroSubtitle||"";
  $('topBarBg').value=c.topBarBg||"#163c21";
  $('topBarColor').value=c.topBarColor||"#ffffff";
  $('topBarFont').value=c.topBarFont||"";
  $('topBarFontSize').value=c.topBarFontSize||13;
  $('topBarSpeed').value=c.topBarSpeed||28;
  $('topBarAnimation').checked=c.topBarAnimation!==false;
  $('homeTopEyebrow').value=c.homeTopEyebrow||"Editor's selection";
  $('homeTopTitle').value=c.homeTopTitle||"Shop the look";
  $('homeArticlesBeforeDecor').value=c.homeArticlesBeforeDecor??4;
  $('homeDecorEyebrow').value=c.homeDecorEyebrow||"Home & decor";
  $('homeDecorTitle').value=c.homeDecorTitle||"Home Decor Picks";
  $('homeMoreTitle').value=c.homeMoreTitle||"More stories";
  $('aboutTitleInput').value=c.aboutTitle||"";
  $('aboutTextInput').value=c.aboutText||"";
  $('aboutImageInput').value=c.aboutImage||"";
  $('aboutImageInput').dispatchEvent(new Event('input'));
  $('aboutImageSize').value=c.aboutImageSize||"100%";
  $('aboutImageFit').value=c.aboutImageFit||"cover";
  $('contactEmailInput').value=c.contactEmail||"";
  const s=c.social||{};
  ["facebook","instagram","youtube","tiktok","pinterest"].forEach(k=>$(k+"Input").value=s[k]||"");
  $('xInput').value=s.x||"";
  $('footerTextInput').value=c.footerText||"";
  const l=c.legal||{};
  $('privacyInput').value=l.privacy||"";
  $('termsInput').value=l.terms||"";
  $('affiliateInput').value=l.affiliate||"";
  $('disclaimerInput').value=l.disclaimer||"";
  $('cookieInput').value=l.cookies||"";
  $('fontSelect').value=c.font||"inter";
  $('headingFont').value=c.headingFont||"";
  $('heroEyebrowInput').value=c.heroEyebrow??"Celebrity homes · net worth · success stories";
  $('heroButtonText').value=c.heroButtonText??"Read the latest stories";
  $('heroButtonLink').value=c.heroButtonLink||"#guides";
  $('heroButton2Text').value=c.heroButton2Text||"";
  $('heroButton2Link').value=c.heroButton2Link||"";
  $('heroAlign').value=c.heroAlign||"left";
  $('heroSize').value=c.heroSize||"large";
  $('heroOverlay').value=c.heroOverlay??50;
  $('heroBgImage').value=c.heroBgImage||"";
  $('heroBgImage').dispatchEvent(new Event('input'));
  selectedTheme=c.theme||"sage";
  document.querySelectorAll("[data-theme-choice]").forEach(x=>x.classList.toggle("selected",x.dataset.themeChoice===selectedTheme));
  $('productImageSize').value=c.productImageSize||"medium";
  $('productCardSize').value=c.productCardSize||"medium";
  $('productImageFit').value=c.productImageFit||"contain";
}

async function saveMain(p,msg="Saved."){
  try{await setDoc(doc(db,"siteContent","main"),p,{merge:true});alert(msg)}
  catch(e){alert(e.message)}
}

// ---- Images: chosen from the computer, shrunk in the browser, stored in Firestore (collection "images") and referenced as "fs:ID" ----
const imgMem=new Map();
async function resolveImg(v){
  v=String(v||"");
  if(!v.startsWith("fs:"))return v;
  const id=v.slice(3);
  if(!imgMem.has(id))imgMem.set(id,getDoc(doc(db,"images",id)).then(s=>s.exists()?s.data().data:"").catch(()=>""));
  return imgMem.get(id);
}
const imgT=(v,extra="")=>{v=String(v||"");return v.startsWith("fs:")?`<img data-fs="${esc(v.slice(3))}" ${extra}>`:`<img src="${esc(v)}" ${extra}>`};
function hydrateAdm(){document.querySelectorAll('img[data-fs]').forEach(img=>{if(img.dataset.busy)return;img.dataset.busy="1";resolveImg("fs:"+img.dataset.fs).then(u=>{if(u)img.src=u})})}
new MutationObserver(()=>hydrateAdm()).observe(document.body,{childList:true,subtree:true});
async function setPreview(imgEl,v){
  if(!imgEl)return;
  const u=await resolveImg(v);
  if(u){imgEl.src=u;imgEl.hidden=false}else{imgEl.removeAttribute("src");imgEl.hidden=true}
}
function shrinkImage(file){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file),im=new Image();
    im.onerror=()=>reject(new Error("This file is not a picture the browser can open."));
    im.onload=()=>{
      const keepPng=/png/i.test(file.type);
      for(const max of [1400,1100,900,720,560,440]){
        const r=Math.min(1,max/Math.max(im.width,im.height)),w=Math.max(1,Math.round(im.width*r)),h=Math.max(1,Math.round(im.height*r));
        const c=document.createElement("canvas");c.width=w;c.height=h;
        const g=c.getContext("2d");
        if(!keepPng){g.fillStyle="#fff";g.fillRect(0,0,w,h)}
        g.drawImage(im,0,0,w,h);
        const out=keepPng?c.toDataURL("image/png"):c.toDataURL("image/jpeg",max>=900?.84:.78);
        if(out.length<780000){URL.revokeObjectURL(url);return resolve(out)}
        if(keepPng&&max<=720){const j=document.createElement("canvas");j.width=w;j.height=h;const jg=j.getContext("2d");jg.fillStyle="#fff";jg.fillRect(0,0,w,h);jg.drawImage(im,0,0,w,h);const o2=j.toDataURL("image/jpeg",.8);if(o2.length<780000){URL.revokeObjectURL(url);return resolve(o2)}}
      }
      reject(new Error("This picture is too large. Please choose a smaller one."));
    };
    im.src=url;
  });
}
// Returns "fs:ID". `folder` is only used as a label in the gallery.
async function uploadTo(folder,file){
  const data=await shrinkImage(file);
  const r=await addDoc(collection(db,"images"),{data,name:file.name,folder,at:Date.now()});
  imgMem.set(r.id,Promise.resolve(data));
  return "fs:"+r.id;
}
// Wires a file picker + hidden/text value + preview + remove button. Ids: fileId, valueId, previewId, removeId
function bindImageUpload(fileId,valueId,previewId,removeId,folder){
  const file=$(fileId),val=$(valueId),prev=$(previewId),rm=$(removeId);
  if(!file||!val)return;
  const show=()=>{const v=val.value.trim();setPreview(prev,v);if(rm)rm.hidden=!v};
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    try{val.value=await uploadTo(folder,f);show();file.value="";loadGallery()}catch(e){alert(e.message||e)}
  };
  val.oninput=show;
  if(rm)rm.onclick=()=>{val.value="";show()};
  show();
}

$("homeForm").onsubmit=e=>{
  e.preventDefault();
  saveMain({topBarText:$('topBarInput').value,heroTitle:$('heroTitleInput').value,heroSubtitle:$('heroSubtitleInput').value},"Home saved.");
};

$("heroForm").onsubmit=e=>{
  e.preventDefault();
  saveMain({
    heroEyebrow:$('heroEyebrowInput').value.trim(),
    heroButtonText:$('heroButtonText').value.trim(),
    heroButtonLink:$('heroButtonLink').value.trim()||"#guides",
    heroButton2Text:$('heroButton2Text').value.trim(),
    heroButton2Link:$('heroButton2Link').value.trim(),
    heroAlign:$('heroAlign').value,
    heroSize:$('heroSize').value,
    heroOverlay:Number($('heroOverlay').value)||0,
    heroBgImage:$('heroBgImage').value.trim()
  },"Banner saved.");
};

$("homeLayoutForm").onsubmit=e=>{
  e.preventDefault();
  const n=Math.max(0,Math.min(12,parseInt($('homeArticlesBeforeDecor').value,10)));
  saveMain({
    homeTopEyebrow:$('homeTopEyebrow').value.trim(),
    homeTopTitle:$('homeTopTitle').value.trim(),
    homeArticlesBeforeDecor:Number.isFinite(n)?n:4,
    homeDecorEyebrow:$('homeDecorEyebrow').value.trim(),
    homeDecorTitle:$('homeDecorTitle').value.trim(),
    homeMoreTitle:$('homeMoreTitle').value.trim()
  },"Homepage layout saved.");
};

$("saveTopBar").onclick=()=>{
  saveMain({
    topBarBg:$('topBarBg').value,
    topBarColor:$('topBarColor').value,
    topBarFont:$('topBarFont').value,
    topBarFontSize:Number($('topBarFontSize').value)||13,
    topBarSpeed:Number($('topBarSpeed').value)||28,
    topBarAnimation:$('topBarAnimation').checked
  },"Top bar style saved.");
};

bindImageUpload('aboutImageFile','aboutImageInput','aboutImagePreview','aboutImageRemove','about');
bindImageUpload('heroBgFile','heroBgImage','heroBgPreview','heroBgRemove','banner');

$("aboutForm").onsubmit=e=>{
  e.preventDefault();
  saveMain({
    aboutTitle:$('aboutTitleInput').value,
    aboutText:$('aboutTextInput').value,
    aboutImage:$('aboutImageInput').value,
    aboutImageSize:$('aboutImageSize').value,
    aboutImageFit:$('aboutImageFit').value,
    contactEmail:$('contactEmailInput').value,
    social:{facebook:$('facebookInput').value,instagram:$('instagramInput').value,youtube:$('youtubeInput').value,tiktok:$('tiktokInput').value,pinterest:$('pinterestInput').value,x:$('xInput').value}
  },"Information saved.");
};

$("footerForm").onsubmit=e=>{
  e.preventDefault();
  saveMain({
    footerText:$('footerTextInput').value,
    legal:{privacy:$('privacyInput').value,terms:$('termsInput').value,affiliate:$('affiliateInput').value,disclaimer:$('disclaimerInput').value,cookies:$('cookieInput').value}
  },"Footer and legal pages saved.");
};

document.querySelectorAll("[data-theme-choice]").forEach(b=>b.onclick=()=>{
  selectedTheme=b.dataset.themeChoice;
  document.querySelectorAll("[data-theme-choice]").forEach(x=>x.classList.remove("selected"));
  b.classList.add("selected");
});
$("saveAppearance").onclick=()=>saveMain({
  theme:selectedTheme||content.theme||"sage",
  font:$('fontSelect').value,
  headingFont:$('headingFont').value,
  productImageSize:$('productImageSize').value,
  productCardSize:$('productCardSize').value,
  productImageFit:$('productImageFit').value
},"Appearance saved.");

function categoryForm(c={active:true}){
  return `<h3>${c.id?"Edit":"Add"} Category</h3>
  <label>Name<input id="cname" value="${esc(c.name||c.label||"")}" required></label>
  <label>Icon / Symbol<input id="cicon" value="${esc(c.icon||"✦")}"></label>
  <div class="icon-presets">${ICON_PRESETS.map(ic=>`<button type="button" class="icon-pick" data-icon="${ic}">${ic}</button>`).join("")}</div>
  <label><input id="cactive" type="checkbox" ${c.active!==false?"checked":""}> Show on website</label>
  <button type="button" id="saveCategory">Save Category</button>`;
}

$("newCategory").onclick=()=>{$("categoryEditor").hidden=false;$('categoryEditor').innerHTML=categoryForm();bindCategory()};

function bindCategory(id){
  document.querySelectorAll(".icon-pick").forEach(b=>b.onclick=()=>{$('cicon').value=b.dataset.icon});
  $('saveCategory').onclick=async e=>{
    e.preventDefault();
    const d={name:$('cname').value.trim(),icon:$('cicon').value.trim()||'✦',active:$('cactive').checked};
    if(!d.name)return alert("Category name is required.");
    const btn=$('saveCategory');
    btn.disabled=true;btn.textContent='Saving…';
    try{
      if(id){await updateDoc(doc(db,"categories",id),d)}
      else{await addDoc(collection(db,"categories"),d)}
      $('categoryEditor').hidden=true;
    }catch(err){
      console.error(err);
      alert(err.code==='permission-denied'?"Missing or insufficient permissions. Make sure your deployed Firestore rules allow the signed-in admin to write to categories.":err.message);
      btn.disabled=false;btn.textContent='Save Category';
    }
  };
}

function renderCategories(){
  $('categoryList').innerHTML=[...categories].sort((a,b)=>(a.order??999)-(b.order??999)).map(c=>`<div class="list-item"><div class="thumb">${c.image?imgT(c.image):esc(c.icon||"✦")}</div><div class="info"><h3>${esc(c.name||c.label)}</h3><p>${c.active===false?"Hidden":"Visible"}</p></div><button onclick="editCategory('${c.id}')">Edit</button><button class="danger" onclick="removeCategory('${c.id}')">Delete</button></div>`).join("");
}
window.editCategory=id=>{const c=categories.find(x=>x.id===id);$('categoryEditor').hidden=false;$('categoryEditor').innerHTML=categoryForm(c);bindCategory(id)};
window.removeCategory=async id=>{if(confirm("Delete this category? Products assigned to it will remain; they can be reassigned later."))await deleteDoc(doc(db,"categories",id))};

function productForm(p={active:true}){
  return `<h3>${p.id?"Edit":"Add"} Product</h3>
  <div class="form-grid">
  <label>Name<input id="pname" value="${esc(p.name)}" required></label>
  <label>Category<select id="pcat">${categories.map(c=>`<option value="${esc(c.name||c.label)}" ${p.category===(c.name||c.label)?"selected":""}>${esc(c.name||c.label)}</option>`).join("")}</select></label>
  <label>Description<textarea id="pdesc">${esc(p.description||p.text||"")}</textarea></label>
  <label>Price<input id="pprice" value="${esc(p.price||"")}"></label>
  <label>Previous Price<input id="pprevious" value="${esc(p.previousPrice||"")}"></label>
  <label>Rating<input id="prating" type="number" min="0" max="5" step="0.1" value="${esc(p.rating||"")}"></label>
  <label>Review Count<input id="pcount" value="${esc(p.reviewCount||"")}"></label>
  <label>Affiliate URL<input id="purl" value="${esc(p.affiliateUrl||p.url||"")}"></label>
  <label>Button Text<input id="pbutton" value="${esc(p.buttonText||"Check Price")}"></label>
  <label>Image Size<select id="pimagesize"><option value="small" ${p.imageSize==="small"?"selected":""}>Small</option><option value="medium" ${!p.imageSize||p.imageSize==="medium"?"selected":""}>Medium</option><option value="large" ${p.imageSize==="large"?"selected":""}>Large</option></select></label>
  <label>Card Size<select id="pcardsize"><option value="small" ${p.cardSize==="small"?"selected":""}>Small</option><option value="medium" ${!p.cardSize||p.cardSize==="medium"?"selected":""}>Medium</option><option value="large" ${p.cardSize==="large"?"selected":""}>Large</option></select></label>
  <label>Image Fit<select id="pfit"><option value="contain" ${p.imageFit!=="cover"?"selected":""}>Contain (show whole product, recommended)</option><option value="cover" ${p.imageFit==="cover"?"selected":""}>Cover (fills area, may crop)</option></select></label>
  <label>Image Zoom / Scale (%)<input id="pimagescale" type="range" min="60" max="150" value="${Number(p.imageScale)||100}"></label>
  <label>Image Position<select id="pimageposition"><option value="center" ${(!p.imagePosition||p.imagePosition==="center")?"selected":""}>Center</option><option value="top" ${p.imagePosition==="top"?"selected":""}>Top</option><option value="bottom" ${p.imagePosition==="bottom"?"selected":""}>Bottom</option><option value="left" ${p.imagePosition==="left"?"selected":""}>Left</option><option value="right" ${p.imagePosition==="right"?"selected":""}>Right</option></select></label>
  <label>Order (position on All Products page)<input id="porder" type="number" value="${Number(p.order)||0}"></label>
  </div>
  <label>Product Image
  <div class="image-field"><input type="file" id="pimageFile" accept="image/*"><p class="upl-note">Choose a picture from your computer — or paste a link below.</p><input id="pimage" placeholder="https://... (optional link)" value="${esc(p.image||"")}"><img id="pimagePreview" class="image-preview" hidden><button type="button" id="pimageRemove" hidden>Remove Image</button></div>
  <p class="hint">Paste any image URL (including an Amazon product image URL where technically accessible). It fits automatically inside the fixed, Amazon-style image area — no upload needed.</p>
  </label>
  <label><input id="pactive" type="checkbox" ${p.active!==false?"checked":""}> Show / Publish Product</label>
  <label><input id="ptop" type="checkbox" ${p.topRated?"checked":""}> Mark as Top-Rated</label>
  <label><input id="pfeatured" type="checkbox" ${p.featured?"checked":""}> Mark as Featured</label>
  <label>Homepage Placement<select id="phomesection"><option value="" ${curSection(p)===""?"selected":""}>Not on homepage</option><option value="top" ${curSection(p)==="top"?"selected":""}>Top section (top picks)</option><option value="decor" ${curSection(p)==="decor"?"selected":""}>Home Decor section (below the first articles)</option></select></label>
  <p class="hint">You can also manage all homepage placements together from the <b>Homepage Products</b> tab.</p>
  <br><button id="saveProduct">Save Product</button>`;
}

function bindProduct(id){
  bindImageUpload('pimageFile','pimage','pimagePreview','pimageRemove','products');

  $('saveProduct').onclick=async()=>{
    const d={
      name:$('pname').value.trim(),
      description:$('pdesc').value,
      category:$('pcat').value,
      image:$('pimage').value.trim(),
      price:$('pprice').value,
      previousPrice:$('pprevious').value,
      rating:Number($('prating').value)||0,
      reviewCount:$('pcount').value,
      affiliateUrl:$('purl').value.trim(),
      buttonText:$('pbutton').value.trim()||"Check Price",
      imageSize:$('pimagesize').value,
      cardSize:$('pcardsize').value,
      imageFit:$('pfit').value,
      imageScale:Number($('pimagescale').value)||100,
      imagePosition:$('pimageposition').value,
      order:Number($('porder').value)||0,
      active:$('pactive').checked,
      published:$('pactive').checked,
      topRated:$('ptop').checked,
      featured:$('pfeatured').checked
    };
    if(!d.name)return alert("Product name is required.");
    const section=$('phomesection').value;
    const sameSectionCount=products.filter(x=>x.id!==id&&curSection(x)===section).length;
    if(section&&sameSectionCount>=HOME_LIMIT){
      alert(`This homepage section already has ${HOME_LIMIT} products. Remove one first (here or in the Homepage Products tab) before adding another.`);
      return;
    }
    d.showOnHome=!!section;
    d.homeSection=section||null;
    if(section){
      const existing=id?products.find(x=>x.id===id):null;
      d.homeOrder=(existing&&curSection(existing)===section&&Number(existing.homeOrder))||(sameSectionCount+1);
    }else{
      d.homeOrder=null;
    }
    try{
      id?await setDoc(doc(db,"products",id),d,{merge:true}):await addDoc(collection(db,"products"),d);
      $('productEditor').hidden=true;
    }catch(e){alert(e.message)}
  };
}

$('newProduct').onclick=()=>{
  if(!categories.length)return alert("Add at least one category first.");
  $('productEditor').hidden=false;$('productEditor').innerHTML=productForm();bindProduct();
};

function renderProducts(){
  $('productList').innerHTML=[...products].sort((a,b)=>(a.order??999)-(b.order??999)).map(p=>`<div class="list-item"><div class="thumb">${p.image?imgT(p.image):"✦"}</div><div class="info"><h3>${esc(p.name)}</h3><p>${esc(p.category||"Uncategorized")} · ${p.active===false?"Hidden":"Visible"} · ${esc(p.price||"")}${p.featured?" · Featured":""}${p.topRated?" · Top-Rated":""}${curSection(p)==="top"?" · Homepage: Top":curSection(p)==="decor"?" · Homepage: Home Decor":""}</p></div><button onclick="editProduct('${p.id}')">Edit</button><button class="danger" onclick="removeProduct('${p.id}')">Delete</button></div>`).join("");
  renderHomeProducts();
}

// Homepage Products tab: each product can be placed in the "Top" section (kitchen appliances / top picks),
// the "Home Decor" section (shown below the first few articles), or left off the homepage.
function renderHomeProducts(){
  const list=$('homeProductList');
  if(!list)return;
  const cnt=k=>products.filter(p=>curSection(p)===k).length;
  $('homeTopCount').textContent=cnt("top");
  $('homeDecorCount').textContent=cnt("decor");
  const rank={top:0,decor:1,"":2};
  const sorted=[...products].sort((a,b)=>{
    const sa=curSection(a),sb=curSection(b);
    if(sa!==sb)return rank[sa]-rank[sb];
    return sa?((a.homeOrder??999)-(b.homeOrder??999)):((a.order??999)-(b.order??999));
  });
  list.innerHTML=sorted.map(p=>{
    const sec=curSection(p);
    return `<div class="list-item"><div class="thumb">${p.image?imgT(p.image):"✦"}</div><div class="info"><h3>${esc(p.name)}</h3><p>${esc(p.category||"Uncategorized")}${p.active===false?" · Hidden (won't show even if selected)":""}</p></div>
    <label style="margin:0;display:flex;align-items:center;gap:6px;font-weight:600">Section<select data-home-sec="${p.id}"><option value="" ${sec===""?"selected":""}>Not on homepage</option><option value="top" ${sec==="top"?"selected":""}>Top section</option><option value="decor" ${sec==="decor"?"selected":""}>Home Decor section</option></select></label>
    <label style="margin:0;display:flex;align-items:center;gap:6px">Position<input type="number" data-for="${p.id}" value="${Number(p.homeOrder)||""}" min="1" max="${HOME_LIMIT}" style="width:60px"></label></div>`;
  }).join("");
}
$('saveHomeProducts')?.addEventListener("click",async()=>{
  const picks={};
  document.querySelectorAll('[data-home-sec]').forEach(x=>{picks[x.dataset.homeSec]=x.value});
  const counts={top:0,decor:0};
  Object.values(picks).forEach(v=>{if(v)counts[v]++});
  if(counts.top>HOME_LIMIT||counts.decor>HOME_LIMIT){alert(`Each homepage section can hold at most ${HOME_LIMIT} products (Top: ${counts.top}, Home Decor: ${counts.decor}).`);return}
  const btn=$('saveHomeProducts');
  btn.disabled=true;btn.textContent="Saving…";
  try{
    for(const p of products){
      const sec=picks[p.id]??curSection(p);
      const orderInput=document.querySelector(`[data-for="${p.id}"]`);
      const homeOrder=sec?(Number(orderInput?.value)||0):null;
      if(curSection(p)!==sec||(sec&&p.homeOrder!==homeOrder)||(sec&&!p.homeSection)){
        await updateDoc(doc(db,"products",p.id),{showOnHome:!!sec,homeSection:sec||null,homeOrder});
      }
    }
    alert("Homepage selection saved.");
  }catch(e){alert(e.message)}
  btn.disabled=false;btn.textContent="Save Homepage Selection";
});
window.editProduct=id=>{const p=products.find(x=>x.id===id);$('productEditor').hidden=false;$('productEditor').innerHTML=productForm(p);bindProduct(id)};
window.removeProduct=async id=>{if(confirm("Delete this product?"))await deleteDoc(doc(db,"products",id))};

function articleForm(a={active:true}){
  return `<h3>${a.id?"Edit":"Add"} Article</h3>
  <label>Title<input id="atitle" value="${esc(a.title||"")}" required></label>
  <label>Excerpt / Description<textarea id="aexcerpt">${esc(a.excerpt||"")}</textarea></label>
  <label>Article Content</label>
  <div id="acontentEditor"></div>
  <p class="hint">Select any text, then use the toolbar: change its <b>size</b>, make it <b>bold</b> / <i>italic</i>, or press <b>🔗 Link</b> to turn it into a blue affiliate link that opens another website. Use <b>🖼 Image</b> to place a picture inside the text, with a link underneath it. Click an image to resize, move or remove it.</p>
  <label>Featured Image
  <div class="image-field"><input type="file" id="aimageFile" accept="image/*"><p class="upl-note">Choose a picture from your computer — or paste a link below.</p><input id="aimage" placeholder="https://... (optional link)" value="${esc(a.image||"")}"><img id="aimagePreview" class="image-preview" hidden><button type="button" id="aimageRemove" hidden>Remove Image</button></div>
  
  </label>
  <label>Story Category<select id="acategory">${(()=>{const names=storyCats.map(c=>c.name);if(a.category&&!names.includes(a.category))names.push(a.category);return (names.length?names:["General"]).map(n=>`<option ${n===a.category?"selected":""}>${esc(n)}</option>`).join("")})()}</select></label>
  <label>Order<input id="aorder" type="number" value="${Number(a.order)||0}"></label>
  <h4>Products in this article</h4>
  <div class="product-picker">${products.map(p=>`<label><input type="checkbox" data-article-product value="${p.id}" ${(a.productIds||a.products||[]).some(x=>(typeof x==="string"?x:x.id)===p.id)?"checked":""}> ${esc(p.name)}</label>`).join("")}</div>
  <label><input id="aactive" type="checkbox" ${a.active!==false?"checked":""}> Publish Article</label>
  <p class="hint">Publishing opens this article as a complete, dedicated article page (article.html) — not a small popup — with related articles from the same category shown automatically.</p>
  <button id="saveArticle">Save Article</button>`;
}

$('newArticle').onclick=()=>{$('articleEditor').hidden=false;$('articleEditor').innerHTML=articleForm();bindArticle()};

function bindArticle(id){
  const existing=id?articles.find(x=>x.id===id):null;
  const startHtml=existing?.contentHtml||plainToHtml(existing?.content||"");
  articleEditor=createEditor($('acontentEditor'),startHtml,{uploadImage:async f=>{const u=await uploadTo("images/articles",f);loadGallery();return u}});
  bindImageUpload('aimageFile','aimage','aimagePreview','aimageRemove','articles');

  $('saveArticle').onclick=async()=>{
    const d={
      title:$('atitle').value.trim(),
      excerpt:$('aexcerpt').value,
      contentHtml:articleEditor.getHTML(),
      content:$('acontentEditor').querySelector('.rte-area').innerText,
      image:$('aimage').value,
      category:$('acategory').value.trim()||"General",
      order:Number($('aorder').value)||0,
      productIds:[...document.querySelectorAll('[data-article-product]:checked')].map(x=>x.value),
      active:$('aactive').checked,
      published:$('aactive').checked
    };
    if(!d.title)return alert("Article title is required.");
    try{
      id?await setDoc(doc(db,"articles",id),d,{merge:true}):await addDoc(collection(db,"articles"),d);
      $('articleEditor').hidden=true;
    }catch(e){alert(e.message)}
  };
}

function renderArticles(){
  $('articleList').innerHTML=[...articles].sort((a,b)=>(a.order??999)-(b.order??999)).map(a=>`<div class="list-item"><div class="thumb">${a.image?imgT(a.image):"✦"}</div><div class="info"><h3>${esc(a.title)}</h3><p>${esc(a.category||"Buying Guide")} · ${a.active===false?"Hidden":"Published"}</p></div><button onclick="editArticle('${a.id}')">Edit</button><button class="danger" onclick="removeArticle('${a.id}')">Delete</button></div>`).join("");
}
window.editArticle=id=>{const a=articles.find(x=>x.id===id);$('articleEditor').hidden=false;$('articleEditor').innerHTML=articleForm(a);bindArticle(id)};
window.removeArticle=async id=>{if(confirm("Delete this article?"))await deleteDoc(doc(db,"articles",id))};

$('uploadImage').onclick=async()=>{
  const f=$('imageFile').files[0];
  if(!f)return alert("Choose an image first.");
  try{
    $('uploadMsg').textContent="Uploading…";
    const url=await uploadTo("images",f);
    $('uploadMsg').innerHTML=`Uploaded successfully. URL: <input readonly value="${esc(url)}">`;
    $('imageFile').value="";
    loadGallery();
  }catch(e){$('uploadMsg').textContent=e.message}
};

async function loadGallery(){
  try{
    const snap=await getDocs(collection(db,"images"));
    const items=snap.docs.map(d=>({id:d.id,name:d.data().name||"image",at:d.data().at||0})).sort((x,y)=>y.at-x.at);
    $('imageCount').textContent=items.length;
    $('imageGallery').innerHTML=items.map(x=>`<div class="gallery-item"><img data-fs="${esc(x.id)}" alt=""><small>${esc(x.name)}</small><button class="danger" onclick="removeImage('${esc(x.id)}')">Delete</button></div>`).join("");
  }catch(e){$('imageCount').textContent="0"}
}
window.removeImage=async id=>{
  if(!confirm("Delete this uploaded image? Pages that use it will lose the picture."))return;
  try{await deleteDoc(doc(db,"images",id));imgMem.delete(id);loadGallery()}
  catch(e){alert(e.message)}
};

$('passwordForm').onsubmit=async e=>{
  e.preventDefault();
  const cur=$('currentPassword').value,neu=$('newPassword').value,conf=$('confirmPassword').value;
  if(neu!==conf)return $('passwordMsg').textContent="New passwords do not match.";
  try{
    const cred=EmailAuthProvider.credential(auth.currentUser.email,cur);
    await reauthenticateWithCredential(auth.currentUser,cred);
    await updatePassword(auth.currentUser,neu);
    $('passwordMsg').textContent="Password updated successfully.";
    $('passwordForm').reset();
  }catch(err){$('passwordMsg').textContent=err.message}
};

// ---------- Story (article) categories ----------
function storyCatForm(c={active:true}){
  return `<h3>${c.id?"Edit":"Add"} Story Category</h3>
  <label>Name<input id="scname" value="${esc(c.name||"")}" placeholder="e.g. Net Worth"></label>
  <label>Icon / Emoji<input id="scicon" value="${esc(c.icon||"✦")}"></label>
  <label>Short description (shown under the name)<input id="scdesc" value="${esc(c.description||"")}"></label>
  <label>Order (1 shows first)<input id="scorder" type="number" value="${Number(c.order)||0}"></label>
  <label><input id="scactive" type="checkbox" ${c.active!==false?"checked":""}> Show on website</label>
  <button type="button" id="saveStoryCat">Save Story Category</button>`;
}
$("newStoryCat").onclick=()=>{$("storyCatEditor").hidden=false;$("storyCatEditor").innerHTML=storyCatForm();bindStoryCat()};
function bindStoryCat(id){
  $("saveStoryCat").onclick=async()=>{
    const d={name:$("scname").value.trim(),icon:$("scicon").value.trim()||"✦",description:$("scdesc").value.trim(),order:Number($("scorder").value)||0,active:$("scactive").checked};
    if(!d.name)return alert("Category name is required.");
    try{
      if(id){
        const old=storyCats.find(x=>x.id===id);
        await updateDoc(doc(db,"articleCategories",id),d);
        if(old&&old.name!==d.name){ // keep existing articles attached to the renamed category
          for(const ar of articles.filter(x=>x.category===old.name))await updateDoc(doc(db,"articles",ar.id),{category:d.name});
        }
      }else await addDoc(collection(db,"articleCategories"),d);
      $("storyCatEditor").hidden=true;
    }catch(err){alert(err.code==="permission-denied"?"Permission denied. Publish the new firestore.rules from the zip, then try again.":err.message)}
  };
}
function renderStoryCats(){
  $("storyCatList").innerHTML=[...storyCats].sort((x,y)=>(x.order??999)-(y.order??999)).map(c=>`<div class="list-item"><div class="thumb">${esc(c.icon||"✦")}</div><div class="info"><h3>${esc(c.name)}</h3><p>${esc(c.description||"")} · ${articles.filter(x=>x.category===c.name).length} articles${c.active===false?" · Hidden":""}</p></div><button onclick="editStoryCat('${c.id}')">Edit</button><button class="danger" onclick="removeStoryCat('${c.id}')">Delete</button></div>`).join("")||'<p class="hint">No story categories yet. Add one, or use Starter Content.</p>';
}
window.editStoryCat=id=>{const c=storyCats.find(x=>x.id===id);$("storyCatEditor").hidden=false;$("storyCatEditor").innerHTML=storyCatForm(c);bindStoryCat(id)};
window.removeStoryCat=async id=>{if(confirm("Delete this story category? Articles in it stay, but you should move them to another category."))await deleteDoc(doc(db,"articleCategories",id))};

// ---------- Starter content import ----------
$("runImport").onclick=async()=>{
  const msg=$("importMsg");
  msg.textContent="Loading starter content…";
  try{
    const r=await fetch("starter-content.json?v="+Date.now());
    if(!r.ok)throw new Error("starter-content.json was not found on the website. Upload it to GitHub next to index.html.");
    const S=await r.json();
    const ops=[];
    if($("impCats").checked){
      (S.storyCategories||[]).forEach(c=>{const {id,...d}=c;ops.push(["articleCategories",id,d,false])});
      (S.productCategories||[]).forEach(c=>{const {id,...d}=c;ops.push(["categories",id,d,false])});
    }
    if($("impArticles").checked)(S.articles||[]).forEach(c=>{const {id,...d}=c;ops.push(["articles",id,d,false])});
    if($("impSite").checked&&S.site)ops.push(["siteContent","main",S.site,true]);
    let n=0;
    for(let i=0;i<ops.length;i+=20){
      const b=writeBatch(db);
      ops.slice(i,i+20).forEach(([col,id,d,merge])=>{b.set(doc(db,col,id),d,{merge})});
      await b.commit();n+=Math.min(20,ops.length-i);
      msg.textContent=`Imported ${n} of ${ops.length}…`;
    }
    msg.textContent=`Done. ${ops.length} items imported. Open the Articles, Story Categories and Product Categories tabs to see them.`;
  }catch(e){
    msg.textContent="Import failed: "+(e.code==="permission-denied"?"permission denied. Publish the new firestore.rules from the zip first.":(e.message||e));
  }
};

// ---------- Remove old (non-starter) content ----------
$("runCleanup").onclick=async()=>{
  const msg=$("cleanMsg");
  const oldArts=$("delOldArticles").checked?articles.filter(x=>!x.id.startsWith("seed-")):[];
  const oldProds=$("delOldProducts").checked?products:[];
  const oldCats=$("delOldCats").checked?categories.filter(x=>!x.id.startsWith("pcat-")):[];
  const total=oldArts.length+oldProds.length+oldCats.length;
  if(!total){msg.textContent="Nothing selected, or nothing to delete.";return}
  if(!confirm(`Delete ${oldArts.length} articles, ${oldProds.length} products and ${oldCats.length} product categories? This cannot be undone.`))return;
  try{
    for(const x of oldArts)await deleteDoc(doc(db,"articles",x.id));
    for(const x of oldProds)await deleteDoc(doc(db,"products",x.id));
    for(const x of oldCats)await deleteDoc(doc(db,"categories",x.id));
    msg.textContent=`Deleted ${total} old items.`;
  }catch(e){msg.textContent="Failed: "+(e.code==="permission-denied"?"permission denied.":(e.message||e))}
};
