const $ = id => document.getElementById(id);
const fileInput = $("fileInput"), dropZone = $("dropZone"), drawBtn = $("drawBtn");
let sourceFile = null, sourceData = null, selectedStyle = "pencil", selectedMode = "ai", resultUrl = null, animationTimer = null;

const styleNames = {pencil:"رصاص واقعي",charcoal:"رسم فحم",watercolor:"ألوان مائية",color:"ألوان خشبية",ink:"حبر وخطوط",pastel:"باستيل ناعم"};

function setHint(message){ $("hint").textContent = message; }
function showProgress(show, text="جاري تجهيز اللوحة...", value=0){
  $("progress").hidden = !show; $("progressText").textContent=text;
  $("progressValue").textContent=value+"%"; $("progressBar").style.width=value+"%";
}
function resetResult(){
  if(animationTimer) clearInterval(animationTimer);
  resultUrl=null; $("resultImage").hidden=true; $("drawCanvas").hidden=true;
  $("emptyState").hidden=false; $("downloadBtn").disabled=true; showProgress(false);
}
function loadImage(file){
  if(!file || !file.type.startsWith("image/")){setHint("من فضلك اختار ملف صورة.");return;}
  if(file.size > 10*1024*1024){setHint("حجم الصورة كبير. اختار صورة أقل من 10 ميجابايت.");return;}
  sourceFile=file;
  const reader=new FileReader();
  reader.onload=()=>{
    sourceData=reader.result;
    $("fileInfo").hidden=false; $("fileName").textContent=file.name;
    drawBtn.disabled=false; resetResult();
    setHint("صورتك جاهزة. اختار أسلوب الرسم واضغط ابدأ.");
    $("emptyState").querySelector("h3").textContent="الصورة جاهزة للرسم";
    $("emptyState").querySelector("p").textContent="اختار أسلوبك المفضل، ودعنا نبدأ.";
    const preview=new Image(); preview.onload=()=>{ $("emptyState").hidden=false; $("emptyState").innerHTML=`<img src="${sourceData}" alt="الصورة الأصلية" style="max-width:100%;max-height:350px;object-fit:contain;border-radius:10px"><p style="margin-top:12px">صورتك الأصلية — جاهزة للتحويل</p>`; }; preview.src=sourceData;
  };
  reader.readAsDataURL(file);
}
fileInput.addEventListener("change",e=>loadImage(e.target.files[0]));
$("removeImage").addEventListener("click",()=>{sourceFile=null;sourceData=null;fileInput.value="";$("fileInfo").hidden=true;drawBtn.disabled=true;resetResult();$("emptyState").innerHTML='<div class="empty-orbit"><span>✧</span></div><h3>هنا تبدأ الحكاية الفنية</h3><p>ارفع صورة من الجانب، وسنحوّلها إلى عمل فني مميز.</p>';setHint("ارفع صورة أولاً لتبدأ رحلتك الفنية.");});
["dragenter","dragover"].forEach(ev=>dropZone.addEventListener(ev,e=>{e.preventDefault();dropZone.classList.add("drag");}));
["dragleave","drop"].forEach(ev=>dropZone.addEventListener(ev,e=>{e.preventDefault();dropZone.classList.remove("drag");}));
dropZone.addEventListener("drop",e=>loadImage(e.dataTransfer.files[0]));

document.querySelectorAll(".style-card").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".style-card").forEach(b=>b.classList.remove("active"));btn.classList.add("active");selectedStyle=btn.dataset.style;
}));
document.querySelectorAll(".mode").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".mode").forEach(b=>b.classList.remove("active"));btn.classList.add("active");selectedMode=btn.dataset.mode;
  drawBtn.innerHTML=selectedMode==="ai"?"<span>✦</span> ابدأ الرسم <i>←</i>":"<span>✎</span> ابدأ الرسم بالقلم <i>←</i>";
}));

async function drawWithAI(){
  showProgress(true,"الذكاء الاصطناعي بيجهز اللوحة...",12);
  setHint("يتم إرسال الصورة لخدمة الذكاء الاصطناعي. قد تستغرق العملية بعض الوقت.");
  const steps=[28,46,63,79,91];let p=0;
  const ticker=setInterval(()=>{p=Math.min(p+1,steps.length-1);$("progressValue").textContent=steps[p]+"%";$("progressBar").style.width=steps[p]+"%";},3200);
  try{
    const apiBase = (window.ELALMY_API_BASE || "").replace(/\\/$/, "");
    if (!apiBase) {
      clearInterval(ticker);
      throw new Error("الموقع منشور على GitHub Pages، وده لا يشغّل خادم الذكاء الاصطناعي. محاكاة الرسم بالقلم تعمل هنا، أما الرسم بالذكاء الاصطناعي فيحتاج نشر الخادم على استضافة تدعم Node.js وربط رابطها في config.js.");
    }
    const response=await fetch(`${apiBase}/api/draw`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image:sourceData,style:selectedStyle})});
    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); } catch { throw new Error("خادم الرسم رجّع صفحة غير متوقعة. تأكد من رابط API وأن الخادم يعمل."); }
    clearInterval(ticker);
    if(!response.ok) throw new Error(data.error||"تعذر إنشاء الرسمة.");
    resultUrl=data.imageUrl;
    $("resultImage").src=resultUrl;$("resultImage").hidden=false;$("emptyState").hidden=true;$("drawCanvas").hidden=true;
    $("downloadBtn").disabled=false;$("resultCaption").textContent="تم إنشاء "+styleNames[selectedStyle]+" بالذكاء الاصطناعي";showProgress(false);
    setHint("رسـمتك جاهزة! اضغط تحميل الرسمة لحفظها.");
  }catch(err){clearInterval(ticker);showProgress(false);setHint(err.message);alert(err.message);}
}
function makeLocalSketch(){
  const img=new Image();
  img.onload=()=>{
    const canvas=$("drawCanvas"),ctx=canvas.getContext("2d");
    const max=1300,scale=Math.min(1,max/Math.max(img.width,img.height));
    canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
    ctx.filter=selectedStyle==="watercolor"?"saturate(1.35) contrast(1.05)":selectedStyle==="color"?"saturate(.7) contrast(1.15)":selectedStyle==="pastel"?"saturate(.65) brightness(1.12)": "grayscale(1) contrast(1.55)";
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    if(["pencil","charcoal","ink"].includes(selectedStyle)){
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),d=pixels.data;
      for(let i=0;i<d.length;i+=4){let v=(d[i]*.299+d[i+1]*.587+d[i+2]*.114);let grain=(Math.random()-.5)*(selectedStyle==="charcoal"?24:12);v=Math.max(0,Math.min(255,v+grain));d[i]=d[i+1]=d[i+2]=v;}
      ctx.putImageData(pixels,0,0);
    }
    $("emptyState").hidden=true;canvas.hidden=false;showProgress(true,"محاكاة رسم الخطوط بالقلم...",0);
    const total=canvas.height,step=Math.max(2,Math.ceil(total/90));let y=0;
    ctx.save();const snapshot=ctx.getImageData(0,0,canvas.width,canvas.height);ctx.clearRect(0,0,canvas.width,canvas.height);
    animationTimer=setInterval(()=>{
      const h=Math.min(step,total-y);ctx.putImageData(snapshot,0,0,0,y,canvas.width,h);y+=h;
      const pct=Math.min(100,Math.round(y/total*100));$("progressValue").textContent=pct+"%";$("progressBar").style.width=pct+"%";
      if(y>=total){clearInterval(animationTimer);ctx.restore();showProgress(false);resultUrl=canvas.toDataURL("image/png");$("downloadBtn").disabled=false;$("resultCaption").textContent="محاكاة "+styleNames[selectedStyle]+" بالقلم";setHint("اكتملت المحاكاة! يمكنك تحميل النتيجة.");}
    },28);
  };
  img.src=sourceData;
}
drawBtn.addEventListener("click",()=>{
  if(!sourceData)return;
  resetResult();
  if(selectedMode==="ai")drawWithAI();else makeLocalSketch();
});
$("downloadBtn").addEventListener("click",async()=>{
  if(!resultUrl)return;
  try{
    let url=resultUrl;
    if(resultUrl.startsWith("http")){const r=await fetch(resultUrl);const blob=await r.blob();url=URL.createObjectURL(blob);}
    const a=document.createElement("a");a.href=url;a.download=`ELALMY-AI-DRAW-${selectedStyle}.png`;document.body.appendChild(a);a.click();a.remove();
    if(url.startsWith("blob:"))setTimeout(()=>URL.revokeObjectURL(url),5000);
  }catch{window.open(resultUrl,"_blank");}
});
