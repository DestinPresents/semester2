import {supabase,requireUser,wireCommon,esc,getLanguage} from "./ms-auth.js";
import {MS_STORAGE_BUCKET} from "./ms-config.js";
wireCommon();
const user=await requireUser();
const params=new URLSearchParams(location.search),subjectId=params.get("id");
let lang=getLanguage(),subject=null,units=[],lessons=[],questions=[],materials=[],progress=new Set();
const $=id=>document.getElementById(id);
const t=(hi,en)=>lang==="en"?en:hi;
const cacheKey=`ms-cache-subject-${subjectId}-${lang}`;
if(!user)throw new Error("Login required");
if(!subjectId){$("unit-list").textContent="Subject ID नहीं मिला।";}else{await load();}
async function load(){
 $("unit-list").textContent=t("Lessons load ho rahe hain…","Loading lessons…");
 if(!navigator.onLine){
  try{
   const saved=JSON.parse(localStorage.getItem(cacheKey)||"null");
   if(saved?.subject){subject=saved.subject;units=saved.units||[];lessons=saved.lessons||[];questions=saved.questions||[];materials=saved.materials||[];render();return;}
  }catch(e){}
  $("unit-list").innerHTML=`<div class="empty-state">${t("Offline content abhi save nahi hai. Is subject ko pehle internet ke saath kholen.","This subject has not been saved for offline use yet. Open it once while online.")}</div>`;
  return;
 }
 const sr=await supabase.from("subjects").select("*").eq("id",subjectId).maybeSingle();
 if(sr.error||!sr.data){
  try{const saved=JSON.parse(localStorage.getItem(cacheKey)||"null");if(saved?.subject){subject=saved.subject;units=saved.units||[];lessons=saved.lessons||[];questions=saved.questions||[];materials=saved.materials||[];render();return;}}catch(e){}
  $("unit-list").innerHTML=`<div class="empty-state error-text">${esc(sr.error?.message||"Subject not found")}</div>`;return;
 } subject=sr.data;
 const [ur,qr,mr,pr]=await Promise.all([
  supabase.from("units").select("*").eq("subject_id",subjectId).order("sort_order"),
  supabase.from("questions").select("id,unit_id,question,answer,importance,sort_order").eq("subject_id",subjectId).order("sort_order"),
  supabase.from("study_materials").select("id,title,description,file_name,file_path,unit_id").eq("subject_id",subjectId).eq("is_published",true).order("created_at",{ascending:false}),
  supabase.from("study_progress").select("unit_id,completed").eq("user_id",user.id)
 ]);
 if(ur.error){$("unit-list").innerHTML=`<div class="empty-state error-text">Units error: ${esc(ur.error.message)}</div>`;return;}
 units=ur.data||[];questions=qr.data||[];materials=mr.data||[];progress=new Set((pr.data||[]).filter(x=>x.completed).map(x=>x.unit_id));
 if(units.length){const lr=await supabase.from("unit_contents").select("*").in("unit_id",units.map(x=>x.id)).eq("is_published",true).order("sort_order");
  if(lr.error){lessons=[];console.error("unit_contents:",lr.error);$("unit-list").insertAdjacentHTML("afterbegin",`<div class="empty-state error-text">Lessons load nahi hue: ${esc(lr.error.message)}. unit_contents ki SELECT policy aur column names check karein.</div>`);}else lessons=lr.data||[];
 }
 // Keep the last successfully loaded subject content available for offline reading on this device.
 try{localStorage.setItem(cacheKey,JSON.stringify({subject,units,lessons,questions,materials,at:Date.now()}));}catch(e){console.warn("Offline cache full",e);}
 render();
}
function titleOf(x){return lang==="en"?(x.title_english||x.title_hinglish||x.title||"Untitled"):(x.title_hinglish||x.title_english||x.title||"बिना शीर्षक");}
function contentOf(x){return lang==="en"?(x.content_english||x.content_hinglish||x.content||""):(x.content_hinglish||x.content_english||x.content||"");}
function render(){
 document.documentElement.lang=lang==="en"?"en":"hi";document.title=`${subject.name} | Mission Semester`;
 $("subject-title").textContent=subject.name;
 $("subject-description").textContent=lang==="en"?(subject.description||subject.hindi_name||""):(subject.hindi_name||subject.description||"");
 $("unit-count").textContent=units.length;$("question-count").textContent=questions.length;$("resource-count").textContent=materials.length;
 const stats=document.querySelectorAll(".subject-stats small");if(stats[0])stats[0].textContent=t("Units","Units");if(stats[1])stats[1].textContent=t("Questions","Questions");if(stats[2])stats[2].textContent=t("Resources","Resources");
 const list=$("unit-list");
 list.innerHTML=units.length?units.map(unit=>{
  const unitLessons=lessons.filter(x=>x.unit_id===unit.id);
  const unitTitle=lang==="en"?(unit.title_english||unit.title||unit.title_hinglish):(unit.title_hinglish||unit.title||unit.title_english);
  const unitDesc=lang==="en"?(unit.description_english||unit.description||""):(unit.description_hinglish||unit.description||"");
  return `<article class="unit-card unit-card-expanded"><div class="unit-main"><span class="unit-number">UNIT ${esc(unit.unit_number)}</span><h3>${esc(unitTitle||"")}</h3>${unitDesc?`<p>${esc(unitDesc)}</p>`:""}<div class="unit-lesson-list">${unitLessons.length?unitLessons.map((lesson,i)=>`<details class="lesson-card"><summary><span class="lesson-index">${i+1}</span><span class="lesson-heading">${esc(titleOf(lesson))}</span><span class="lesson-type">${esc(lesson.content_type||"lesson")}</span></summary><div class="lesson-body">${esc(contentOf(lesson))||t("Content abhi add nahi hua hai.","Content has not been added yet.")}</div></details>`).join(""):`<div class="lesson-empty">${t("Is Unit ke published lessons abhi available nahi hain.","No published lessons are available for this unit yet.")}</div>`}</div></div><label class="progress-check"><input type="checkbox" data-unit="${esc(unit.id)}" ${progress.has(unit.id)?"checked":""}> ${t("Complete","Complete")}</label></article>`;
 }).join(""):`<div class="empty-state">${t("Is subject ke units abhi add nahi hue.","No units are available for this subject.")}</div>`;
 list.querySelectorAll("[data-unit]").forEach(ch=>ch.addEventListener("change",async()=>{const val=ch.checked;const {error}=await supabase.from("study_progress").upsert({user_id:user.id,unit_id:ch.dataset.unit,completed:val},{onConflict:"user_id,unit_id"});if(error){alert(error.message);ch.checked=!val;}else if(val)progress.add(ch.dataset.unit);else progress.delete(ch.dataset.unit);}));
 $("question-list").innerHTML=questions.length?questions.map((q,i)=>`<details class="qa-item"><summary><span>Q${i+1}.</span> ${esc(q.question)}<small>${esc(q.importance||"")}</small></summary><div class="qa-answer">${esc(q.answer||t("Answer abhi available nahi hai.","Answer is not available yet."))}</div><button type="button" class="text-btn" data-bookmark="${esc(q.id)}">🔖 ${t("Bookmark","Bookmark")}</button></details>`).join(""):`<div class="empty-state">${t("Questions abhi available nahi hain.","No questions are available yet.")}</div>`;
 $("question-list").querySelectorAll("[data-bookmark]").forEach(b=>b.addEventListener("click",async()=>{const {error}=await supabase.from("bookmarks").insert({user_id:user.id,question_id:b.dataset.bookmark});b.textContent=error?(error.code==="23505"?t("Already saved","Already saved"):error.message):t("✓ Saved","✓ Saved");}));
 $("subject-materials").innerHTML=materials.length?materials.map(m=>`<a class="resource-item" href="#" data-path="${esc(m.file_path)}"><span class="file-icon">FILE</span><span><b>${esc(m.title)}</b><small>${esc(m.description||m.file_name||"")}</small></span><i>↓</i></a>`).join(""):`<div class="empty-state">${t("Koi published resource nahi hai.","No published resources are available.")}</div>`;
 $("subject-materials").querySelectorAll("[data-path]").forEach(a=>a.addEventListener("click",async e=>{e.preventDefault();const {data,error}=await supabase.storage.from(MS_STORAGE_BUCKET).createSignedUrl(a.dataset.path,300);if(error)alert(error.message);else window.open(data.signedUrl,"_blank","noopener");}));
 const headings=document.querySelectorAll(".content-section > h2");if(headings[0])headings[0].textContent=t("Units aur Chapters","Units & Chapters");if(headings[1])headings[1].textContent=t("Questions aur Answers","Questions & Answers");if(headings[2])headings[2].textContent=t("Study Material","Study Material");
 const testLink=$("subject-test-link");if(testLink)testLink.href=`ms-mock-test.html?id=${encodeURIComponent(subjectId)}`;
}
if(!navigator.onLine){try{const c=JSON.parse(localStorage.getItem(cacheKey)||"null");if(c?.subject){subject=c.subject;units=c.units||[];lessons=c.lessons||[];questions=c.questions||[];materials=c.materials||[];render();}}catch(e){}}
