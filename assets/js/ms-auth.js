import {createClient} from "https://esm.sh/@supabase/supabase-js@2?bundle";
import {MS_SUPABASE_URL,MS_SUPABASE_PUBLISHABLE_KEY,MS_SITE_URL} from "./ms-config.js";
export const supabase=createClient(MS_SUPABASE_URL,MS_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
export async function requireUser(){const {data,error}=await supabase.auth.getSession();if(error||!data.session){location.href="ms-login.html";return null;}return data.session.user;}
export async function getProfile(id){const {data,error}=await supabase.from("profiles").select("id,full_name,role").eq("id",id).maybeSingle();if(error)console.warn(error.message);return data;}
export async function requireAdmin(){const user=await requireUser();if(!user)return null;const profile=await getProfile(user.id);if(profile?.role!=="admin"){alert("यह page केवल admin के लिए है।");location.href="ms-dashboard.html";return null;}return {user,profile};}
export async function signOut(){await supabase.auth.signOut();location.href="index.html";}
export function getLanguage(){return localStorage.getItem("ms-language")==="en"?"en":"hi";}
export function wireCommon(){
 document.getElementById("logout-btn")?.addEventListener("click",signOut);
 document.getElementById("theme-toggle")?.addEventListener("click",()=>{document.body.classList.toggle("light-mode");localStorage.setItem("ms-theme",document.body.classList.contains("light-mode")?"light":"dark");});
 if(localStorage.getItem("ms-theme")==="light")document.body.classList.add("light-mode");
 const header=document.querySelector(".dash-top");
 if(header&&!document.getElementById("ms-language-toggle")){
  const b=document.createElement("button");b.id="ms-language-toggle";b.type="button";b.className="btn btn-soft language-toggle";
  b.textContent=getLanguage()==="hi"?"English":"हिंग्लिश";
  b.addEventListener("click",()=>{localStorage.setItem("ms-language",getLanguage()==="hi"?"en":"hi");location.reload();});
  header.appendChild(b);
 }
}
export const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

if("serviceWorker" in navigator && location.protocol.startsWith("http")){window.addEventListener("load",()=>navigator.serviceWorker.register("ms-sw.js").catch(err=>console.warn("PWA registration:",err)));}
