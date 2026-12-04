import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const ready = window.CAKE_SUPABASE_URL?.startsWith("https://") &&
  window.CAKE_SUPABASE_ANON_KEY && !window.CAKE_SUPABASE_ANON_KEY.startsWith("YOUR_");
const supabase = ready ? createClient(window.CAKE_SUPABASE_URL, window.CAKE_SUPABASE_ANON_KEY) : null;
const $ = (s) => document.querySelector(s);
const state = { user: null, staff: false, mode: "login" };
const show = (s, on = true) => $(s).classList.toggle("hidden", !on);
const escapeHtml = (v = "") => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateText = (v) => new Date(v).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"});
const statusTag = (s) => '<span class="status '+(s==="closed"?"closed":"")+'">'+escapeHtml(s.replace("_"," ").toUpperCase())+'</span>';

$("#year").textContent = new Date().getFullYear();
if (!ready) show("#config-warning");

function authMode(mode) {
  state.mode = mode;
  const signup = mode === "signup";
  $("#login-tab").classList.toggle("active",!signup);
  $("#signup-tab").classList.toggle("active",signup);
  show("#name-wrap",signup);
  $("#full-name").required = signup;
  $("#auth-title").textContent = signup ? "Create your account" : "Sign in";
  $("#auth-subtitle").textContent = signup ? "A place to manage your Cake Studios projects." : "Pick up where your project left off.";
  $("#auth-submit").textContent = signup ? "Create account ↗" : "Sign in ↗";
  show("#forgot",!signup);
  $("#auth-message").textContent = "";
}
$("#login-tab").addEventListener("click",()=>authMode("login"));
$("#signup-tab").addEventListener("click",()=>authMode("signup"));

$("#auth-form").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!supabase) return;
  const btn=$("#auth-submit");btn.disabled=true;$("#auth-message").textContent="";
  try {
    const email=$("#email").value.trim(),password=$("#password").value;
    if(state.mode==="signup"){
      const {data,error}=await supabase.auth.signUp({email,password,options:{
        data:{full_name:$("#full-name").value.trim()},
        emailRedirectTo:location.origin+location.pathname
      }});
      if(error) throw error;
      if(!data.session) $("#auth-message").textContent="Account created. Check your email for the verification link, then sign in here.";
      else await loadSession();
    } else {
      const {error}=await supabase.auth.signInWithPassword({email,password});
      if(error) throw error;
      await loadSession();
    }
  } catch(err){$("#auth-message").textContent=err.message||"Something went wrong.";}
  finally{btn.disabled=false;}
});

$("#forgot").addEventListener("click",async()=>{
  if(!supabase)return;
  const email=$("#email").value.trim();
  if(!email){$("#auth-message").textContent="Enter your email address first.";return;}
  const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
  $("#auth-message").textContent=error?error.message:"If an account exists, a password reset link has been sent.";
});

$("#signout").addEventListener("click",async()=>{await supabase.auth.signOut();state.user=null;show("#app-view",false);show("#auth-view",true);});
$("#new-ticket").addEventListener("click",()=>{show("#ticket-list",false);show("#new-ticket-panel",true);});
$("#cancel-ticket").addEventListener("click",()=>{show("#new-ticket-panel",false);show("#ticket-list",true);});

async function loadSession(){
  if(!supabase)return;
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){show("#auth-view",true);show("#app-view",false);return;}
  state.user=session.user;
  $("#account-email").textContent=session.user.email;
  const first=session.user.user_metadata?.full_name?.trim().split(/\s+/)[0];
  $("#welcome").textContent=first?"Welcome, "+first+".":"Welcome back.";
  const {data:staff,error}=await supabase.rpc("is_cake_staff");
  state.staff=!error&&staff===true;
  show("#auth-view",false);show("#app-view",true);
  show("#staff-view",state.staff);show("#customer-view",!state.staff);
  if(state.staff)await loadStaffTickets();else await loadCustomerTickets();
}

function ticketButton(t){
  return '<button class="ticket-card" type="button" data-ticket="'+t.id+'"><span class="ticket-top"><strong>'+escapeHtml(t.subject)+'</strong>'+statusTag(t.status)+'</span><small>'+escapeHtml(t.department)+' · Updated '+dateText(t.updated_at)+'</small></button>';
}
async function loadCustomerTickets(){
  const {data,error}=await supabase.from("tickets").select("id,subject,department,status,created_at,updated_at").order("updated_at",{ascending:false});
  if(error){$("#ticket-list").innerHTML='<p class="muted">Could not load tickets. Please refresh.</p>';return;}
  $("#ticket-list").innerHTML=data.length?data.map(ticketButton).join(""):'<div class="empty">No tickets yet.<br>Start a new request when you need something.</div>';
  $("#ticket-list").querySelectorAll("[data-ticket]").forEach(b=>b.addEventListener("click",()=>openTicket(b.dataset.ticket,false)));
}
$("#ticket-form").addEventListener("submit",async e=>{
  e.preventDefault();const btn=e.submitter;btn.disabled=true;
  try{
    const {data,error}=await supabase.from("tickets").insert({
      user_id:state.user.id,department:$("#department").value,subject:$("#subject").value.trim()
    }).select("id").single();
    if(error)throw error;
    const {error:msgError}=await supabase.from("ticket_messages").insert({
      ticket_id:data.id,author_id:state.user.id,body:$("#ticket-body").value.trim()
    });
    if(msgError)throw msgError;
    $("#ticket-form").reset();show("#new-ticket-panel",false);show("#ticket-list",true);
    await loadCustomerTickets();await openTicket(data.id,false);
  }catch(err){alert("Couldn't submit ticket: "+err.message);}
  finally{btn.disabled=false;}
});

async function openTicket(id,isStaff){
  const {data:t,error}=await supabase.from("tickets").select("*").eq("id",id).single();
  if(error){alert("Couldn't open ticket: "+error.message);return;}
  const {data:msgs,error:msgError}=await supabase.from("ticket_messages").select("id,author_id,body,created_at").eq("ticket_id",id).order("created_at");
  if(msgError){alert("Couldn't load messages: "+msgError.message);return;}
  const target=isStaff?"#staff-detail":"#ticket-detail";
  $(target).innerHTML='<div class="detail"><div class="detail-head"><button class="link" data-back>← '+(isStaff?"Inbox":"All tickets")+'</button>'+statusTag(t.status)+'</div><h3>'+escapeHtml(t.subject)+'</h3><p class="muted">'+escapeHtml(t.department)+' · Created '+dateText(t.created_at)+'</p><div class="messages">'+msgs.map(m=>'<article class="msg '+(m.author_id===state.user.id?"":"staff")+'"><div class="msg-head"><b>'+(m.author_id===state.user.id?(isStaff?"Staff":"You"):(isStaff?"Customer":"Cake Studios"))+'</b><time>'+dateText(m.created_at)+'</time></div><p>'+escapeHtml(m.body)+'</p></article>').join("")+'</div>'+
    (t.status==="closed"&&!isStaff?'<p class="muted">This ticket is closed. Contact us if you need it reopened.</p>':'<form class="reply-form" id="reply-form"><label>Reply<textarea id="reply-body" required maxlength="5000" rows="3" placeholder="Write a message…"></textarea></label><button class="primary">Send reply ↗</button></form>')+
    (isStaff?'<label>Ticket status<select id="ticket-status"><option value="open">Open</option><option value="in_progress">In progress</option><option value="closed">Closed</option></select></label><button class="primary" id="save-status">Save status</button>':'')+'</div>';
  $ (target).querySelector("[data-back]").addEventListener("click",()=>{
    if(isStaff)$(target).innerHTML='<p class="muted">Choose a ticket to view the conversation.</p>';
    else show("#ticket-detail",false);
  });
  if(isStaff){
    $("#ticket-status").value=t.status;
    $("#save-status").addEventListener("click",async()=>{
      const {error}=await supabase.from("tickets").update({status:$("#ticket-status").value}).eq("id",id);
      if(error)alert("Couldn't update status: "+error.message);
      else{await loadStaffTickets();await openTicket(id,true);}
    });
  }
  const reply=$("#reply-form");
  if(reply)reply.addEventListener("submit",async e=>{
    e.preventDefault();const btn=e.submitter;btn.disabled=true;
    const {error}=await supabase.from("ticket_messages").insert({ticket_id:id,author_id:state.user.id,body:$("#reply-body").value.trim()});
    if(error)alert("Couldn't send reply: "+error.message);
    else{if(isStaff)await loadStaffTickets();else await loadCustomerTickets();await openTicket(id,isStaff);}
    btn.disabled=false;
  });
  if(!isStaff){show("#ticket-list",false);show("#ticket-detail",true);show("#new-ticket-panel",false);}
}

async function loadStaffTickets(){
  const {data,error}=await supabase.from("tickets").select("id,subject,department,status,created_at,updated_at").order("updated_at",{ascending:false});
  if(error){$("#staff-list").innerHTML='<p class="muted">Could not load inbox. Check staff setup.</p>';return;}
  $("#staff-list").innerHTML=data.length?data.map(ticketButton).join(""):'<div class="empty">No tickets yet.</div>';
  $("#staff-list").querySelectorAll("[data-ticket]").forEach(b=>b.addEventListener("click",()=>openTicket(b.dataset.ticket,true)));
}
$("#refresh").addEventListener("click",loadStaffTickets);
supabase?.auth.onAuthStateChange((_event,session)=>{
  if(session?.user&&!state.user)setTimeout(loadSession,0);
  if(!session){state.user=null;state.staff=false;show("#app-view",false);show("#auth-view",true);}
});
if(supabase)loadSession();
