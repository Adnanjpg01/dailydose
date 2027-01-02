// DailyDose browser app. Supabase URL + anon key only. Never place service_role key here.
const SUPABASE_URL="https://cnxnctddtftshsjktdvt.supabase.co";
const SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNueG5jdGRkdGZ0c2hzamt0ZHZ0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg3MjQ5ODMsImV4cCI6MjExNDMwMDk4M30.NYqBIl712xHq8--shKuE9OSv69B6YjFhOWk6DBL0bhI";
const configured=!SUPABASE_URL.startsWith("YOUR_")&&!!window.supabase;
const db=configured?window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY):null;
let user=null,profile=null,authMode="login",filter="all",profileTargetId=null;
const $=id=>document.getElementById(id);
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const shiftDate=(n)=>{const [y,m,d]=today().split("-").map(Number);const dt=new Date(Date.UTC(y,m-1,d+n));return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth()+1).padStart(2,"0")}-${String(dt.getUTCDate()).padStart(2,"0")}`};
const tomorrow=()=>shiftDate(1),yesterday=()=>shiftDate(-1);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function show(id){document.querySelectorAll(".view").forEach(v=>v.classList.add("hidden"));$(id).classList.remove("hidden");document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.view===id));if(id==="admin")loadAdmin();if(id==="leaderboard"){loadLeaderboard("yesterday");loadProposals()}if(id==="infinite"){loadInfiniteStats();renderInfiniteProfile()}if(id==="search"){$("profileSearchInput").focus()}if(id==="profile"){if(!user&&profileTargetId===null){panel("authPanel",true);show("feed");return}loadProfile(profileTargetId||user?.id)}}
document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{if(b.dataset.view==="profile")profileTargetId=user?.id||null;show(b.dataset.view)});
function panel(id,on){$(id).classList.toggle("hidden",!on)}
function closeProfileMenu(){panel("profileMenu",false);panel("profileMenuShade",false);$("profileMenuTrigger").setAttribute("aria-expanded","false")}
let resetNoticeTimer=null;
async function refreshResetNotification(){if(!db||!user||!$("resetNotification"))return;const {data,error}=await db.functions.invoke("password-recovery",{body:{action:"notification"}});if(error||data?.error){$("resetNotification").textContent="Password notifications unavailable.";return}if(!data?.active){$("resetNotification").innerHTML="<b>Notifications</b><span>No active password code.</span>";return}const seconds=Math.max(0,Math.ceil((new Date(data.expires_at).getTime()-Date.now())/1000));$("resetNotification").innerHTML=`<b>🔔 Password reset code</b><strong>${esc(data.otp)}</strong><span>Enter this code on the device requesting a password reset. Expires in ${seconds}s.</span>`}
function startResetNoticeUpdates(){if(resetNoticeTimer)clearInterval(resetNoticeTimer);if(user){refreshResetNotification();resetNoticeTimer=setInterval(()=>{if(user)refreshResetNotification()},5000)}}
$("profileMenuTrigger").onclick=()=>{const opening=$("profileMenu").classList.contains("hidden");panel("profileMenu",opening);panel("profileMenuShade",opening);$("profileMenuTrigger").setAttribute("aria-expanded",String(opening))};
$("closeProfileMenu").onclick=closeProfileMenu;$("profileMenuShade").onclick=closeProfileMenu;
$("menuHowItWorks").onclick=()=>{closeProfileMenu();show("guide")};
 $("menuFeedback").onclick=()=>{closeProfileMenu();show("feedback")};
$("menuChangePassword").onclick=()=>{closeProfileMenu();$("changePasswordMessage").textContent="";$("changePasswordForm").reset();panel("passwordPanel",true)};
$("closePasswordPanel").onclick=()=>panel("passwordPanel",false);
$("changePasswordForm").onsubmit=async e=>{e.preventDefault();if(!user)return;const a=$("changePasswordNew").value,b=$("changePasswordConfirm").value;if(a.length<8||a.length>72)return $("changePasswordMessage").textContent="Password must be 8–72 characters.";if(a!==b)return $("changePasswordMessage").textContent="The passwords do not match.";$("changePasswordSubmit").disabled=true;$("changePasswordMessage").textContent="Updating…";const {error}=await db.auth.updateUser({password:a});$("changePasswordSubmit").disabled=false;$("changePasswordMessage").textContent=error?error.message:"Password changed successfully.";if(!error){$("changePasswordForm").reset();setTimeout(()=>panel("passwordPanel",false),1200)}};
$("menuLogout").onclick=async()=>{closeProfileMenu();if(!user)return;const {error}=await db.auth.signOut();if(error)return alert("Could not log out: "+error.message);location.reload()};

$("signInBtn").onclick=()=>panel("authPanel",true);$("closeAuth").onclick=()=>panel("authPanel",false);
$("forgotPassword").onclick=e=>{e.preventDefault();$("authForm").classList.add("hidden");$("authSwitch").classList.add("hidden");$("forgotPassword").classList.add("hidden");$("forgotPanel").classList.remove("hidden");$("resetUsername").value=$("username").value.trim();$("resetRequestMessage").textContent="";$("resetVerifyMessage").textContent=""};
$("backToLogin").onclick=()=>{$("forgotPanel").classList.add("hidden");$("authForm").classList.remove("hidden");$("authSwitch").classList.remove("hidden");$("forgotPassword").classList.remove("hidden")};
$("requestResetForm").onsubmit=async e=>{e.preventDefault();const username=$("resetUsername").value.trim();if(!/^[A-Za-z0-9_]{3,20}$/.test(username))return $("resetRequestMessage").textContent="Enter a valid username.";const {data,error}=await db.functions.invoke("password-recovery",{body:{action:"request",username}});$("resetRequestMessage").textContent=error?"Could not request a code. Please try again.":(data?.message||"If that account exists, a code has been sent to its active profile.");$("verifyResetForm").classList.remove("hidden")};
$("verifyResetForm").onsubmit=async e=>{e.preventDefault();const username=$("resetUsername").value.trim(),otp=$("resetOtp").value.trim(),a=$("resetNewPassword").value,b=$("resetConfirmPassword").value;if(a!==b)return $("resetVerifyMessage").textContent="The passwords do not match.";const {data,error}=await db.functions.invoke("password-recovery",{body:{action:"verify",username,otp,newPassword:a}});$("resetVerifyMessage").textContent=error?"Could not verify the code. Please try again.":(data?.error||data?.message||"Could not reset password.");if(data?.ok){$("verifyResetForm").reset();$("verifyResetForm").classList.add("hidden")}};
$("plusBtn").onclick=()=>$("postBtn").click();
let notificationTimer=null;
async function refreshNotificationBadge(){
 if(!db||!user){$("notificationBadge").classList.add("hidden");return}
 const {count,error}=await db.from("notifications").select("id",{count:"exact",head:true}).is("read_at",null);
 if(error){console.warn("Notifications:",error.message);return}
 const badge=$("notificationBadge");badge.textContent=count>99?"99+":String(count||"");badge.classList.toggle("hidden",!count);
}
async function openNotifications(){
 if(!user){panel("authPanel",true);return}
 panel("notificationPanel",true);
 $("notificationList").innerHTML='<div class="empty">Loading notifications…</div>';
 const {data,error}=await db.from("notifications").select("id,actor_id,type,rank_date,rank,body,created_at,read_at").order("created_at",{ascending:false}).limit(50);
 if(error){$("notificationList").innerHTML='<div class="empty">Could not load notifications. Please try again.</div>';return}
 const actorIds=[...new Set((data||[]).map(n=>n.actor_id).filter(Boolean))];
 const {data:people}=actorIds.length?await db.from("profiles").select("id,username").in("id",actorIds):{data:[]};
 const names=Object.fromEntries((people||[]).map(p=>[p.id,p.username]));
 $("notificationList").innerHTML=(data||[]).map(n=>{
  const titles={follow:"New follower",top10:"Top 10 achievement",like:"New like",comment:"New comment",announcement:"DailyDose announcement"};
  const details={
   follow:"@"+(names[n.actor_id]||"Someone")+" started following you.",
   top10:"You ranked #"+n.rank+" for "+n.rank_date+".",
   like:"@"+(names[n.actor_id]||"Someone")+" liked your post.",
   comment:"@"+(names[n.actor_id]||"Someone")+" commented on your post.",
   announcement:n.body||"A new update from DailyDose."
  };
  return '<article class="notification-item '+(n.read_at?"":"unread")+'"><b>'+esc(titles[n.type]||"Notification")+'</b><p>'+esc(details[n.type]||n.body||"You have a new notification.")+'</p><small>'+new Date(n.created_at).toLocaleString()+'</small></article>';
 }).join("")||'<div class="empty">No notifications yet. Updates from followers, posts and DailyDose will appear here.</div>';
 const unread=(data||[]).filter(n=>!n.read_at).map(n=>n.id);
 if(unread.length){const {error:markError}=await db.from("notifications").update({read_at:new Date().toISOString()}).in("id",unread);if(!markError)refreshNotificationBadge()}
}
$("notificationBtn").onclick=openNotifications;
$("closeNotifications").onclick=()=>panel("notificationPanel",false);
$("postBtn").onclick=$("heroPost").onclick=$("challengePost").onclick=()=>{if(!user){panel("authPanel",true);return}panel("postPanel",true)};
$("closePost").onclick=()=>panel("postPanel",false);
function setAuthMode(mode){authMode=mode;$("authTitle").textContent=mode==="login"?"Welcome back":"Create your account";$("authSubmit").textContent=mode==="login"?"Sign in":"Create account";$("authSwitch").innerHTML=mode==="login"?'New here? <a href="#" id="switchAuth">Create an account</a>':'Already joined? <a href="#" id="switchAuth">Sign in</a>';$("switchAuth").onclick=e=>{e.preventDefault();setAuthMode(authMode==="login"?"signup":"login")}}
$("switchAuth").onclick=e=>{e.preventDefault();setAuthMode("signup")};
function notify(msg){$("postMessage").textContent=msg}
async function refreshUser(){if(!db){$("accountArea").innerHTML='<button class="outline" id="signInBtn">Sign in</button>';$("signInBtn").onclick=()=>panel("authPanel",true);return}
 const {data:{session}}=await db.auth.getSession();user=session?.user||null;profile=null;
 if(user){const {data}=await db.from("profiles").select("*").eq("id",user.id).maybeSingle();profile=data;startResetNoticeUpdates();$("accountArea").innerHTML="";$("adminNav").classList.toggle("hidden",(!profile?.is_admin||profile?.is_banned))}
 else{if(resetNoticeTimer)clearInterval(resetNoticeTimer);resetNoticeTimer=null;$("accountArea").innerHTML='<button class="outline" id="signInBtn">Sign in</button>';$("signInBtn").onclick=()=>panel("authPanel",true);$("adminNav").classList.add("hidden")}
}
$("authForm").onsubmit=async e=>{e.preventDefault();if(!db)return alert("DailyDose is not connected to Supabase.");const username=$("username").value.trim(),password=$("password").value;
 if(!/^[A-Za-z0-9_]{3,20}$/.test(username))return alert("Use 3–20 letters, numbers or underscores.");
 const {data,error}=await db.functions.invoke("username-auth",{body:{action:authMode,username,password}});
 if(error)return alert(error.message||"Could not connect to sign-in. Please try again.");
 if(data?.error)return alert(data.error);
 if(!data?.session)return alert("Sign-in did not complete. Please try again.");
 const {error:sessionError}=await db.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
 if(sessionError)return alert("Sign-in could not finish. Please try again.");
 panel("authPanel",false);await refreshUser();await loadAll()};


async function loadProfile(targetId){
 if(!db||!targetId)return;
 profileTargetId=targetId;
 const {data:person,error:personError}=await db.from("profiles").select("id,username,bio,avatar_url").eq("id",targetId).maybeSingle();
 if(personError||!person){$("profilePosts").innerHTML='<div class="empty">Could not load this profile.</div>';return}
 $("profileName").textContent="@"+(person.username||"creator");
 $("profileBio").textContent=person.bio||"No bio yet.";
 $("profileAvatar").src=person.avatar_url?db.storage.from("avatars").getPublicUrl(person.avatar_url).data.publicUrl:"";
 $("profileAvatar").classList.toggle("avatar-empty",!person.avatar_url);
 const own=targetId===user?.id;
 $("editProfileBtn").classList.toggle("hidden",!own);$("profileMenuTrigger").classList.toggle("hidden",!own);
 $("profileFollowBtn").classList.toggle("hidden",own||!user);
 $("profileFollowBtn").textContent="Follow";
 $("profileFollowBtn").disabled=true;
 const [postsResult,followersResult,followingResult,followResult]=await Promise.all([
  db.from("posts").select("id,user_id,storage_path,caption,post_type,status,created_at,likes(user_id)").eq("user_id",targetId).order("created_at",{ascending:false}).limit(60),
  db.from("follows").select("follower_id",{count:"exact",head:true}).eq("following_id",targetId),
  db.from("follows").select("following_id",{count:"exact",head:true}).eq("follower_id",targetId),
  user&&!own?db.from("follows").select("follower_id").eq("follower_id",user.id).eq("following_id",targetId).maybeSingle():Promise.resolve({data:null,error:null})
 ]);
 const {data:items,error}=postsResult;
 if(error){$("profilePosts").innerHTML='<div class="empty">'+esc(error.message)+'</div>';return}
 const rows=(items||[]).filter(p=>own||p.status==="approved");
 $("profilePostCount").textContent=rows.length;
 $("profileLikeCount").textContent=rows.reduce((n,p)=>n+(p.likes?.length||0),0);
 $("profileFollowersCount").textContent=followersResult.count??0;
 $("profileFollowingCount").textContent=followingResult.count??0;
 if(user&&!own){$("profileFollowBtn").textContent=followResult.data?"Following":"Follow";$("profileFollowBtn").disabled=false}
 $("profileFollowBtn").onclick=async()=>{
  if(!user)return panel("authPanel",true);
  $("profileFollowBtn").disabled=true;
  const current=$("profileFollowBtn").textContent==="Following";
  const result=current?await db.from("follows").delete().eq("follower_id",user.id).eq("following_id",targetId):await db.from("follows").insert({follower_id:user.id,following_id:targetId});
  if(result.error)alert("Could not update follow: "+result.error.message);
  await loadProfile(targetId);
 };
 $("profilePosts").innerHTML="";
 if(!rows.length){$("profilePosts").innerHTML='<div class="empty">No posts yet.</div>';return}
 for(const p of rows){
  const url=await signedImage(p.storage_path);
  const card=document.createElement("button");card.type="button";card.className="profile-tile";card.dataset.openProfilePost=p.id;card.setAttribute("aria-label","Open post");card.onclick=()=>openProfilePost(p.id);
  card.innerHTML='<img src="'+esc(url)+'" alt="Post image"><span class="profile-tile-overlay"><span>♥ '+(p.likes?.length||0)+'</span><span>'+esc(p.status||"")+'</span></span>';
  $("profilePosts").appendChild(card);
 }
}
async function searchProfiles(){
 const q=$("profileSearchInput").value.trim();
 if(q.length<2){$("profileSearchResults").innerHTML='<div class="empty">Type at least 2 letters to find people.</div>';return}
 $("profileSearchResults").innerHTML='<div class="empty">Searching…</div>';
 const {data,error}=await db.from("profiles").select("id,username,bio,avatar_url").ilike("username","%"+q+"%").eq("is_banned",false).order("username").limit(30);
 if(error){$("profileSearchResults").innerHTML='<div class="empty">Search failed. Please try again.</div>';return}
 if(!data?.length){$("profileSearchResults").innerHTML='<div class="empty">No profiles found.</div>';return}
 $("profileSearchResults").innerHTML=data.map(p=>'<button class="search-person" data-open-profile="'+p.id+'"><img src="'+(p.avatar_url?esc(db.storage.from("avatars").getPublicUrl(p.avatar_url).data.publicUrl):'')+'" alt=""><span><b>@'+esc(p.username)+'</b><small>'+esc(p.bio||"No bio yet.")+'</small></span><strong>›</strong></button>').join("");
}
let profileSearchTimer=null;
$("profileSearchInput").addEventListener("input",()=>{clearTimeout(profileSearchTimer);profileSearchTimer=setTimeout(searchProfiles,250)});
async function showFollowList(kind){
 const target=profileTargetId||user?.id;if(!target)return;
 $("followListTitle").textContent=kind==="followers"?"Followers":"Following";
 $("followListBody").innerHTML='<div class="empty">Loading…</div>';panel("followListPanel",true);
 const col=kind==="followers"?"follower_id":"following_id",filterCol=kind==="followers"?"following_id":"follower_id";
 const {data,error}=await db.from("follows").select(col).eq(filterCol,target).order("created_at",{ascending:false}).limit(200);
 if(error){$("followListBody").innerHTML='<div class="empty">Could not load list.</div>';return}
 const ids=(data||[]).map(x=>x[col]);if(!ids.length){$("followListBody").innerHTML='<div class="empty">No '+kind+' yet.</div>';return}
 const {data:people}=await db.from("profiles").select("id,username,bio,avatar_url").in("id",ids);
 const map=new Map((people||[]).map(p=>[p.id,p]));
 $("followListBody").innerHTML=ids.map(id=>{const p=map.get(id);return p?'<button class="search-person" data-open-profile="'+p.id+'"><img src="'+(p.avatar_url?esc(db.storage.from("avatars").getPublicUrl(p.avatar_url).data.publicUrl):'')+'" alt=""><span><b>@'+esc(p.username)+'</b><small>'+esc(p.bio||"")+'</small></span><strong>›</strong></button>':""}).join("")||'<div class="empty">No profiles to show.</div>';
}
document.addEventListener("click",e=>{
 const person=e.target.closest("[data-open-profile]");if(person){profileTargetId=person.dataset.openProfile;panel("followListPanel",false);show("profile");}
});
$("profileFollowersBtn").onclick=()=>showFollowList("followers");
$("profileFollowingBtn").onclick=()=>showFollowList("following");
$("closeFollowList").onclick=()=>panel("followListPanel",false);
$("closeProfilePostDetail").onclick=()=>panel("profilePostDetail",false);
$("editProfileBtn").onclick=()=>{if(!user||profileTargetId!==user.id)return;$("editUsername").value=profile?.username||"";$("editBio").value=profile?.bio||"";$("editAvatar").value="";$("profileEditMessage").textContent="";panel("editProfilePanel",true)};
$("closeEditProfile").onclick=()=>panel("editProfilePanel",false);
$("editProfileForm").onsubmit=async e=>{
 e.preventDefault();if(!user)return;
 const username=$("editUsername").value.trim(),bio=$("editBio").value.trim(),file=$("editAvatar").files[0];
 if(!/^[A-Za-z0-9_]{3,20}$/.test(username))return $("profileEditMessage").textContent="Use 3–20 letters, numbers or underscores.";
 if(file&&(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>2*1024*1024))return $("profileEditMessage").textContent="Choose a JPG, PNG or WEBP image up to 2 MB.";
 $("saveProfileBtn").disabled=true;$("profileEditMessage").textContent="Saving…";
 let avatar_url=profile?.avatar_url||null;
 if(file){const ext=file.type.split("/")[1];const path=user.id+"/"+crypto.randomUUID()+"."+ext;const {error:uploadError}=await db.storage.from("avatars").upload(path,file,{contentType:file.type,upsert:false});if(uploadError){$("profileEditMessage").textContent=uploadError.message;$("saveProfileBtn").disabled=false;return}avatar_url=path}
 const {error}=await db.from("profiles").update({username,bio,avatar_url}).eq("id",user.id);
 $("saveProfileBtn").disabled=false;
 if(error){$("profileEditMessage").textContent=error.code==="23505"?"That username is already taken.":error.message;return}
 await refreshUser();profileTargetId=user.id;await loadProfile(user.id);await loadAll();panel("editProfilePanel",false);
};

async function loadTopic(){if(!db){$("todayTopic").textContent="Your next creative prompt";return}const {data,error}=await db.from("daily_topics").select("*").eq("challenge_date",today()).maybeSingle();$("todayTopic").textContent=data?.topic||"A topic is on its way";$("topicDescription").textContent=data?.description||"The next topic will appear when the community vote closes.";if(error)console.warn(error)}
async function signedImage(path){const {data,error}=await db.storage.from("post-images").createSignedUrl(path,3600);return error?"":data.signedUrl}
async function openProfilePost(postId){
 const {data:p,error}=await db.from("posts").select("id,user_id,storage_path,caption,post_type,status,created_at,likes(user_id),comments(id,body,user_id)").eq("id",postId).maybeSingle();
 if(error||!p){$("profilePostDetailBody").innerHTML='<p class="empty">This post could not be opened.</p>';panel("profilePostDetail",true);return}
 const [url,personResult]=await Promise.all([signedImage(p.storage_path),db.from("profiles").select("username").eq("id",p.user_id).maybeSingle()]);
 const who=personResult.data?.username||"creator";
 $("profilePostDetailBody").innerHTML='<img class="profile-post-detail-image" src="'+esc(url)+'" alt="Post image"><div class="post-body"><div class="post-meta"><span>@'+esc(who)+'</span><span>'+esc(p.status||"")+'</span></div><h3>'+esc(p.caption||"Untitled moment")+'</h3><p class="small muted">'+new Date(p.created_at).toLocaleDateString()+' · '+(p.likes?.length||0)+' likes · '+(p.comments?.length||0)+' comments</p></div>';
 panel("profilePostDetail",true);
}
async function loadPosts(){if(!db){$("posts").innerHTML='<div class="empty">Connect Supabase using SETUP.md to activate the community.</div>';return}
 let q=db.from("posts").select("id,user_id,storage_path,caption,post_type,created_at,likes(user_id),comments(id,body,user_id)").eq("status","approved").order("created_at",{ascending:false}).limit(200);
 if(filter==="challenge")q=q.eq("post_type","challenge");if(filter==="community")q=q.eq("post_type","community");
 const {data,error}=await q;if(error){$("posts").innerHTML=`<div class="empty">${esc(error.message)}</div>`;return}
 const ids=[...new Set((data||[]).flatMap(p=>[p.user_id,...(p.comments||[]).map(c=>c.user_id)]).filter(Boolean))];const {data:people}=ids.length?await db.from("profiles").select("id,username").in("id",ids):{data:[]};const names=Object.fromEntries((people||[]).map(x=>[x.id,x.username]));const rows=(data||[]).map(p=>({...p,profiles:{username:names[p.user_id]},comments:(p.comments||[]).map(c=>({...c,profiles:{username:names[c.user_id]}}))}));const enriched=await Promise.all(rows.map(async p=>({...p,image_url:await signedImage(p.storage_path)})));
 // Put unseen posts first in newest-first order. Shuffle the rest; when caught up, shuffle everything.
 const seenKey="dailydose_seen_posts_v1";let seen=[];try{seen=JSON.parse(localStorage.getItem(seenKey)||"[]")}catch{seen=[]}
 const seenSet=new Set(seen);const fresh=enriched.filter(p=>!seenSet.has(p.id)).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));const older=enriched.filter(p=>seenSet.has(p.id));
 const shuffle=list=>{const copy=[...list];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]]}return copy};
 const feedOrder=fresh.length?[...fresh,...shuffle(older)]:shuffle(enriched);
 try{localStorage.setItem(seenKey,JSON.stringify([...new Set([...seen,...enriched.map(p=>p.id)])].slice(-1000)))}catch{}
 renderPosts(feedOrder,$("posts"));renderPosts(enriched.filter(p=>p.post_type==="challenge"&&new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(p.created_at))===today()),$("challengePosts"));
 const {data:mine}=user?await db.from("posts").select("id,status").eq("user_id",user.id).gte("created_at",today()+"T00:00:00+05:30").lt("created_at",tomorrow()+"T00:00:00+05:30").maybeSingle():{data:null};
 $("postStatus").textContent=mine?`You've posted today (${mine.status}). Your next post slot opens tomorrow.`:"You have one image post available today.";
}
function renderPosts(posts,target){target.innerHTML=posts.length?"":'<div class="empty">No approved images yet. Be the first to share a perspective.</div>';posts.forEach(p=>{const liked=p.likes?.some(l=>l.user_id===user?.id);const ownPost=p.user_id===user?.id;const adminCanLikeOwn=!!profile?.is_admin;const el=document.createElement("article");el.className="post";el.innerHTML=`<img class="feed-photo" src="${p.image_url}" alt="Community image" style="display:block;width:100%;height:auto;max-height:55vh;object-fit:contain;background:#f5f5f5"><div class="post-body"><div class="post-meta"><button class="profile-link" data-profile="${p.user_id}">@${esc(p.profiles?.username||"creator")}</button><span>${p.post_type==="challenge"?"DAILY CHALLENGE":"COMMUNITY"}</span></div><h3>${esc(p.caption||"Untitled moment")}</h3><div class="post-actions"><button class="action ${liked?"liked":""}" data-like="${p.id}" ${ownPost&&!adminCanLikeOwn?"disabled title=\"You cannot like your own post\"":""}>${liked?"♥":"♡"} ${p.likes?.length||0} likes</button><span class="small muted">${p.comments?.length||0} comments</span><button class="reportbtn" data-report="${p.id}">Report</button></div><div class="comments">${(p.comments||[]).slice(-3).map(c=>`<div class="comment-line"><b>@${esc(c.profiles?.username||"user")}</b> ${esc(c.body)} ${c.user_id===user?.id?`<button class="reportbtn" data-delete-comment="${c.id}">Delete</button>`:""}</div>`).join("")}<input maxlength="250" placeholder="Write a comment…" data-comment="${p.id}"><button data-send="${p.id}">Send</button></div></div>`;target.appendChild(el)})}
document.addEventListener("click",async e=>{
 const like=e.target.dataset.like;if(like){if(!user)return alert("Sign in to like posts.");const {data:existing,error:findError}=await db.from("likes").select("id").eq("post_id",like).eq("user_id",user.id).maybeSingle();if(findError)return alert("Could not check your like: "+findError.message);const result=existing?await db.from("likes").delete().eq("id",existing.id):await db.from("likes").insert({post_id:like,user_id:user.id});if(result.error)alert("Like failed: "+result.error.message);await loadPosts()}
 const deleteComment=e.target.dataset.deleteComment;if(deleteComment){if(!user)return alert("Sign in first.");if(!confirm("Delete your comment?"))return;const {error}=await db.from("comments").delete().eq("id",deleteComment).eq("user_id",user.id);if(error)alert("Could not delete comment: "+error.message);else await loadPosts()}
 const send=e.target.dataset.send;if(send){if(!user)return alert("Sign in to comment.");const input=document.querySelector(`[data-comment="${send}"]`);if(!input.value.trim())return;const {error}=await db.from("comments").insert({post_id:send,user_id:user.id,body:input.value.trim()});if(error)alert(error.message);else await loadPosts()}
 const report=e.target.dataset.report;if(report){if(!user)return alert("Sign in to report.");const reason=prompt("Why are you reporting this image?");if(!reason?.trim())return;const {error}=await db.from("reports").insert({post_id:report,reporter_id:user.id,reason:reason.trim().slice(0,300)});alert(error?"Could not submit report: "+error.message:"Report submitted. Thank you.");}
});
document.querySelectorAll(".chip").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("selected",x===b));loadPosts()});
$("postForm").onsubmit=async e=>{e.preventDefault();if(!db||!user)return alert("Sign in first.");const file=$("imageFile").files[0];if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024)return notify("Choose a JPG, PNG or WEBP image up to 5 MB.");
 const {data:existing}=await db.from("posts").select("id").eq("user_id",user.id).gte("created_at",today()+"T00:00:00+05:30").lt("created_at",tomorrow()+"T00:00:00+05:30").maybeSingle();if(existing)return notify("You've already used today's one-image post. Come back tomorrow.");
 const path=`${user.id}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;let {error}=await db.storage.from("post-images").upload(path,file,{contentType:file.type,upsert:false});if(error)return notify(error.message);
const {error:pe}=await db.from("posts").insert({user_id:user.id,image_path:path,storage_path:path,caption:$("caption").value.trim(),post_type:$("postType").value,challenge_date:today()});if(pe){await db.storage.from("post-images").remove([path]);return notify(pe.message)}
 notify("Submitted for moderator review. Your daily image slot is now used.");panel("postPanel",false);await loadPosts()};
async function loadProposals(){
 if(!db){$("voteNotice").textContent="Connect to your account to vote."; $("proposals").innerHTML='<div class="empty">Sign in to join the community vote.</div>';return}
 $("voteNotice").textContent="Loading community proposals…";
 const {data,error}=await db.from("topic_proposals").select("id,topic,user_id,profiles(username),votes(user_id,proposal_id,vote_date)").eq("challenge_date",tomorrow()).order("created_at");
 if(error){$("voteNotice").textContent="Voting is temporarily unavailable: "+error.message;$("proposals").innerHTML='<div class="empty">Could not load proposals. Please refresh and try again.</div>';return}
 const allVotes=(data||[]).flatMap(p=>p.votes||[]);
 const myVote=allVotes.find(v=>v.user_id===user?.id&&v.vote_date===today());
 $("voteNotice").textContent=user?(myVote?"Your vote is saved. You can vote once per day.":"Choose one proposal. You get one vote per day."):"Sign in to vote. Everyone gets one vote per day.";
 $("proposals").innerHTML=(data||[]).map(p=>{
  const count=p.votes?.length||0, chosen=myVote?.proposal_id===p.id;
  return '<div class="proposal"><div><b>'+esc(p.topic)+'</b><div class="small muted">Proposed by @'+esc(p.profiles?.username||"creator")+' · '+count+' votes</div></div><button data-vote="'+p.id+'" class="'+(chosen?"voted":"")+'" '+(myVote?"disabled":"")+'>'+(chosen?"Your vote":myVote?"Vote closed":user?"Vote":"Sign in to vote")+'</button></div>';
 }).join("")||'<div class="empty">No topic proposals are open yet. New proposals can be submitted by yesterday’s Top 10.</div>';
 document.querySelectorAll("[data-vote]").forEach(b=>b.onclick=async()=>{
  if(!user){panel("authPanel",true);return}
  if(b.disabled)return;
  b.disabled=true;b.textContent="Saving…";
  const {error:voteError}=await db.from("votes").insert({proposal_id:b.dataset.vote,user_id:user.id,vote_date:today()});
  if(voteError){$("voteNotice").textContent=voteError.code==="23505"?"You have already voted today.":voteError.message;await loadProposals();return}
  $("voteNotice").textContent="Your vote has been counted. Thanks for helping choose tomorrow’s prompt!";
  await loadProposals();
 });
 const {data:eligible,error:eligibilityError}=user?await db.from("daily_top10").select("user_id").eq("rank_date",yesterday()).eq("user_id",user.id).maybeSingle():{data:null,error:null};
 $("proposalForm").classList.toggle("hidden",!eligible);
 $("proposalHint").textContent=eligibilityError?"Could not check proposal eligibility.":eligible?"You are in yesterday’s Top 10. Submit one topic proposal for tomorrow.":"Only yesterday’s Top 10 creators can propose a topic.";
}
$("proposalForm").onsubmit=async e=>{
 e.preventDefault();if(!user){panel("authPanel",true);return}
 const topic=$("proposalText").value.trim();if(topic.length<3)return $("proposalHint").textContent="Please enter at least 3 characters.";
 const submit=$("proposalForm").querySelector("button");submit.disabled=true;submit.textContent="Submitting…";
 const {error}=await db.from("topic_proposals").insert({user_id:user.id,topic,vote_date:today(),challenge_date:tomorrow()});
 submit.disabled=false;submit.textContent="Submit proposal";
 if(error){$("proposalHint").textContent=error.code==="23505"?"You have already submitted a proposal today.":error.message;return}
 $("proposalText").value="";$("proposalHint").textContent="Your proposal is live!";await loadProposals();
};

/* The Infinite Button — mini experiences, rare discoveries and community counter. */
const infiniteEvents=[
 {id:"tiny-win",rarity:"common",kind:"message",title:"A tiny win",text:"You made it this far. That counts. Take the win."},
 {id:"compliment",rarity:"common",kind:"message",title:"Official announcement",text:"Your future self just sent a message: keep going."},
 {id:"fortune",rarity:"common",kind:"message",title:"Fortune cookie",text:"A small unexpected thing will make you smile soon."},
 {id:"weird-fact",rarity:"common",kind:"message",title:"Brain snack",text:"Octopuses have three hearts. Two help move blood to the gills; one serves the rest of the body."},
 {id:"plot-twist",rarity:"common",kind:"message",title:"Plot twist",text:"You thought you were pressing a button. The button thinks you are pressing it."},
 {id:"choose",rarity:"common",kind:"choice",title:"Choose your chaos",text:"Pick your temporary superpower.",choices:["Pause time for 5 seconds","Talk to cats","Always find lost things"]},
 {id:"riddle",rarity:"uncommon",kind:"riddle",title:"Tiny brain test",text:"What has keys but cannot open locks?",answer:"keyboard",hint:"You might be using one right now."},
 {id:"emoji",rarity:"common",kind:"message",title:"Emoji weather",text:"Today's forecast: 40% chance of snacks, 60% chance of doing absolutely fine. ☀️"},
 {id:"mission",rarity:"uncommon",kind:"challenge",title:"Side quest unlocked",text:"Do one kind thing for someone today. No announcement needed."},
 {id:"no-blink",rarity:"uncommon",kind:"challenge",title:"The impossible challenge",text:"Try not to tap anything for 8 seconds. The timer starts now."},
 {id:"reaction",rarity:"rare",kind:"reaction",title:"Reflex test",text:"Wait for the green signal, then tap as fast as you can."},
 {id:"memory",rarity:"uncommon",kind:"memory",title:"Memory flash",text:"Memorise these symbols, then repeat them.",sequence:"★ ● ▲"},
 {id:"coin",rarity:"common",kind:"message",title:"Coin flip",text:"The universe says: take the chance you've been overthinking."},
 {id:"glitch",rarity:"rare",kind:"visual",title:"Reality glitch",text:"The page has briefly slipped into another dimension."},
 {id:"confetti",rarity:"uncommon",kind:"visual",title:"Tiny celebration",text:"Confetti for absolutely no reason. You deserve it."},
 {id:"secret",rarity:"epic",kind:"message",title:"Secret transmission",text:"If you found this, you're officially part of the curious club."},
 {id:"legend",rarity:"legendary",kind:"message",title:"LEGENDARY DISCOVERY",text:"You found a one-in-a-thousand moment. This discovery is now in your collection."},
 {id:"space",rarity:"rare",kind:"visual",title:"Lost in space",text:"For a moment, imagine the whole internet is quiet and you are floating among stars."},
 {id:"would-you",rarity:"common",kind:"choice",title:"One impossible choice",text:"Which world would you visit?",choices:["A city in the clouds","An underwater library","A planet made of candy"]},
 {id:"dad-joke",rarity:"common",kind:"message",title:"Terrible joke",text:"I told my computer I needed a break. It said: no problem, I'll go to sleep."},
 {id:"focus",rarity:"uncommon",kind:"challenge",title:"20-second reset",text:"Relax your shoulders, take one slow breath, and look away from the screen."},
 {id:"math",rarity:"uncommon",kind:"riddle",title:"Quick maths",text:"What is 9 × 7?",answer:"63",hint:"A little less than 70."},
 {id:"mirror",rarity:"rare",kind:"visual",title:"Mirror universe",text:"For the next few seconds, everything feels backwards. Welcome to the other side."},
 {id:"kindness",rarity:"common",kind:"message",title:"A message for you",text:"You don't have to have everything figured out today."},
 {id:"tap-code",rarity:"epic",kind:"riddle",title:"Secret password",text:"Type the word hidden in this sentence: 'The key is hidden in the word INFINITE.'",answer:"infinite",hint:"Read the sentence carefully."},
 {id:"tiny-game",rarity:"uncommon",kind:"game",title:"Catch the star",text:"Tap the star before it disappears!"},
 {id:"lucky",rarity:"rare",kind:"message",title:"Lucky number",text:"Your lucky number today is "+(Math.floor(Math.random()*90)+10)+". Make something of it."},
 {id:"alien",rarity:"epic",kind:"message",title:"Alien visitor",text:"👽 Earth human, your planet has been selected for a complimentary high-five."},
 {id:"secret-door",rarity:"rare",kind:"message",title:"A door appeared",text:"Behind this door is… another door. You are getting closer. Probably."},
 {id:"legendary-cat",rarity:"legendary",kind:"message",title:"THE CAT HAS CHOSEN YOU",text:"A mysterious cat has selected you as its favourite human. This honour cannot be returned."}
];
const infiniteStoreKey="dailydose_infinite_v1";
function infiniteStore(){try{return JSON.parse(localStorage.getItem(infiniteStoreKey))||{clicks:0,found:[],streak:0,lastDay:""}}catch{return{clicks:0,found:[],streak:0,lastDay:""}}}
function saveInfiniteStore(s){localStorage.setItem(infiniteStoreKey,JSON.stringify(s))}
function renderInfiniteProfile(){const s=infiniteStore();$("infinitePersonalClicks").textContent=s.clicks;$("infiniteDiscoveries").textContent=s.found.length;$("infiniteCollection").innerHTML=s.found.length?s.found.map(id=>{const e=infiniteEvents.find(x=>x.id===id);return e?'<span class="infinite-badge" title="'+esc(e.title)+'">'+(e.rarity==="legendary"?"👑":e.rarity==="epic"?"💎":e.rarity==="rare"?"🌟":"✦")+' '+esc(e.title)+'</span>':""}).join(""):'<p class="muted small">Your discoveries will appear here.</p>'}
async function loadInfiniteStats(){if(!db){$("infiniteGlobalClicks").textContent="—";return}const {data,error}=await db.rpc("get_infinite_button_clicks");if(error){$("infiniteGlobalClicks").textContent="Unavailable";console.warn(error.message);return}$("infiniteGlobalClicks").textContent=Number(data).toLocaleString()}
function pickInfiniteEvent(){
 const roll=Math.random();let rarity=roll<.002?"legendary":roll<.012?"epic":roll<.07?"rare":roll<.32?"uncommon":"common";
 const pool=infiniteEvents.filter(e=>e.rarity===rarity);return pool[Math.floor(Math.random()*pool.length)]||infiniteEvents[Math.floor(Math.random()*infiniteEvents.length)];
}
let infiniteTimer=null;
function renderInfiniteEvent(e){
 const box=$("infiniteResult");box.className="infinite-result rarity-"+e.rarity;
 let extra="";
 if(e.kind==="riddle")extra='<form id="infiniteAnswerForm" class="infinite-answer"><input id="infiniteAnswer" autocomplete="off" placeholder="Your answer" required><button class="primary">Check</button><small id="infiniteAnswerFeedback"></small></form>';
 if(e.kind==="choice")extra='<div class="infinite-choices">'+e.choices.map((c,i)=>'<button type="button" data-infinite-choice="'+i+'">'+esc(c)+'</button>').join("")+'</div>';
 if(e.kind==="reaction")extra='<button id="reactionStart" class="primary">Start reflex test</button><p id="reactionMessage" class="small muted"></p>';
 if(e.kind==="memory")extra='<p id="memorySequence" class="memory-sequence">'+esc(e.sequence)+'</p><button id="memoryHide" class="outline">Hide symbols</button><form id="memoryForm" class="infinite-answer hidden"><input id="memoryAnswer" placeholder="Repeat the symbols" required><button class="primary">Check</button><small id="memoryFeedback"></small></form>';
 if(e.kind==="game")extra='<button id="catchStar" class="catch-star" aria-label="Catch the star">⭐</button><p id="catchMessage" class="small muted">You have 5 seconds.</p>';
 if(e.kind==="challenge"&&e.id==="no-blink")extra='<button id="startWait" class="outline">Start 8-second challenge</button><p id="waitMessage" class="small muted"></p>';
 $("infiniteResult").innerHTML='<div class="infinite-rarity">'+e.rarity.toUpperCase()+'</div><h2>'+esc(e.title)+'</h2><p>'+esc(e.text)+'</p>'+extra+'<button id="shareDiscovery" class="infinite-share">Share discovery ↗</button>';
 if(e.kind==="visual"){document.body.classList.add("infinite-glitch");setTimeout(()=>document.body.classList.remove("infinite-glitch"),1700);if(e.id==="confetti")launchConfetti()}
 $("infiniteAnswerForm")?.addEventListener("submit",ev=>{ev.preventDefault();const ok=$("infiniteAnswer").value.trim().toLowerCase()===(e.answer||"").toLowerCase();$("infiniteAnswerFeedback").textContent=ok?"Correct! You cracked it.":"Not quite. Hint: "+e.hint;$("infiniteAnswerFeedback").className=ok?"success":"muted small"});
 $("infiniteAnswerForm")?.querySelector("input")?.setAttribute("aria-label","Answer");
 $("infiniteChoices")?.addEventListener("click",()=>{});
 document.querySelectorAll("[data-infinite-choice]").forEach(b=>b.onclick=()=>{b.parentElement.innerHTML='<p class="success">Unlocked: '+esc(e.choices[Number(b.dataset.infiniteChoice)])+'. Your imagination has excellent taste.</p>'});
 $("reactionStart")?.addEventListener("click",()=>{
  const b=$("reactionStart"),m=$("reactionMessage");b.disabled=true;b.textContent="Wait for green…";const delay=1200+Math.random()*3000;
  if(infiniteTimer)clearTimeout(infiniteTimer);
  infiniteTimer=setTimeout(()=>{b.disabled=false;b.textContent="TAP NOW!";b.classList.add("reaction-ready");const started=performance.now();b.onclick=()=>{const ms=Math.round(performance.now()-started);m.textContent="Your reaction time: "+ms+" ms";b.disabled=true;b.textContent="Nice reflexes!"}},delay);
 });
 $("memoryHide")?.addEventListener("click",()=>{$("memorySequence").classList.add("hidden");$("memoryForm").classList.remove("hidden")});
 $("memoryForm")?.addEventListener("submit",ev=>{ev.preventDefault();$("memoryFeedback").textContent=$("memoryAnswer").value.replace(/\s/g,"")==="★●▲"?"Perfect memory!":"Not quite. The symbols were ★ ● ▲."});
 $("catchStar")?.addEventListener("click",()=>{$("catchMessage").textContent="⭐ Caught! You're quick.";$("catchStar").disabled=true});
 $("startWait")?.addEventListener("click",()=>{const b=$("startWait"),m=$("waitMessage");b.disabled=true;m.textContent="Stay still… 8";let n=8;infiniteTimer=setInterval(()=>{n--;m.textContent=n?"Stay still… "+n:"Challenge complete! You have self-control.";if(!n){clearInterval(infiniteTimer);b.disabled=false;b.textContent="Try again"}},1000)});
 $("shareDiscovery").onclick=async()=>{const txt="I discovered '"+e.title+"' on DailyDose's Infinite Button! Try your luck: "+location.href;if(navigator.share){try{await navigator.share({title:"Infinite Button discovery",text:txt})}catch{}}else if(navigator.clipboard){await navigator.clipboard.writeText(txt);$("shareDiscovery").textContent="Copied link ✓"}};
}
function launchConfetti(){const layer=document.createElement("div");layer.className="infinite-confetti";layer.textContent="✦ ✧ ✦ ✧ ✦ ✧ ✦ ✧ ✦";document.body.appendChild(layer);setTimeout(()=>layer.remove(),1500)}
$("infiniteButton").onclick=async()=>{
 const b=$("infiniteButton");if(b.disabled)return;b.disabled=true;b.classList.add("pressed");
 const s=infiniteStore();s.clicks++;const day=today();if(s.lastDay!==day){s.streak=s.lastDay===shiftDate(-1)?s.streak+1:1;s.lastDay=day}
 const e=pickInfiniteEvent();if(!s.found.includes(e.id))s.found.push(e.id);saveInfiniteStore(s);renderInfiniteProfile();renderInfiniteEvent(e);
 $("infiniteClickCount").textContent=s.clicks.toLocaleString();$("infiniteLastEvent").textContent=e.rarity.toUpperCase()+" DISCOVERY";
 if(db){const {data,error}=await db.rpc("record_infinite_button_click");if(!error)$("infiniteGlobalClicks").textContent=Number(data).toLocaleString();else $("infiniteGlobalClicks").textContent="Retry later"}
 setTimeout(()=>{b.disabled=false;b.classList.remove("pressed")},350);
};

let leaderboardRange="yesterday";
async function loadLeaderboard(range=leaderboardRange){
 leaderboardRange=range;
 document.querySelectorAll("[data-board-date]").forEach(b=>b.classList.toggle("selected",b.dataset.boardDate===range));
 if(!db){$("leaderboardList").innerHTML='<div class="empty">Connect to view creator rankings.</div>';return}
 const rankDate=range==="today"?today():yesterday();
 $("leaderboardDateNote").textContent=range==="today"?"Today's approved daily challenge rankings. Rankings update as the daily results are published.":"Yesterday’s approved daily challenge rankings.";
 const {data,error}=await db.from("daily_leaderboard").select("rank_date,rank,user_id,likes_count,profiles(username)").eq("rank_date",rankDate).order("rank",{ascending:true}).limit(10);
 $("leaderboardList").innerHTML=error?`<div class="empty">${esc(error.message)}</div>`:(data||[]).map(r=>`<div class="leader-row"><span class="rank">${r.rank<=3?["🥇","🥈","🥉"][r.rank-1]:"#"+r.rank}</span><strong>@${esc(r.profiles?.username||"creator")}</strong><span>${r.likes_count} likes</span></div>`).join("")||'<div class="empty">No rankings published for this day yet.</div>';
}
document.querySelectorAll("[data-board-date]").forEach(b=>b.onclick=()=>loadLeaderboard(b.dataset.boardDate));

async function loadAdmin(){if(!profile?.is_admin||profile?.is_banned)return $("pendingPosts").innerHTML='<div class="empty">Admin access required.</div>';
 const {data:posts,error:postError}=await db.from("posts").select("id,user_id,storage_path,caption,post_type,created_at").eq("status","pending").order("created_at");if(postError){$("pendingPosts").innerHTML=`<div class="empty">${esc(postError.message)}</div>`;return}const adminIds=[...new Set((posts||[]).map(p=>p.user_id).filter(Boolean))];const {data:adminPeople}=adminIds.length?await db.from("profiles").select("id,username").in("id",adminIds):{data:[]};const adminNames=Object.fromEntries((adminPeople||[]).map(x=>[x.id,x.username]));$("pendingPosts").innerHTML="";
 for(const p of posts||[]){const url=await signedImage(p.storage_path);const el=document.createElement("article");el.className="post";el.innerHTML=`<img src="${url}"><div class="post-body"><b>@${esc(adminNames[p.user_id]||"member")}</b><p>${esc(p.caption)}</p><div class="admin-actions"><button class="approve" data-approve="${p.id}">Approve</button><button class="reject" data-reject="${p.id}">Reject</button></div></div>`;$("pendingPosts").appendChild(el)}
 const {data:reports,error:reportError}=await db.from("reports").select("id,reason,status,created_at,posts(caption,id)").eq("status","open").order("created_at");if(reportError){$("reportsList").innerHTML=`<div class="empty">${esc(reportError.message)}</div>`;return}$("reportsList").innerHTML=(reports||[]).map(r=>`<div class="proposal"><div><b>${esc(r.reason)}</b><div class="small muted">${esc(r.posts?.caption||"Image post")} · ${r.created_at.slice(0,10)}</div></div><button data-resolve="${r.id}">Resolve</button></div>`).join("")||'<div class="empty">No open reports.</div>';await loadFeedbackInbox()}
$("announcementForm").onsubmit=async e=>{
 e.preventDefault();if(!profile?.is_admin||profile?.is_banned)return;
 const btn=$("sendAnnouncementBtn"),message=$("announcementText").value.trim();
 if(message.length<5||message.length>500)return $("announcementMessage").textContent="Write 5–500 characters.";
 btn.disabled=true;$("announcementMessage").textContent="Sending announcement…";
 const {error}=await db.from("admin_announcements").insert({created_by:user.id,message});
 btn.disabled=false;
 $("announcementMessage").textContent=error?"Could not send: "+error.message:"Announcement sent to all active members.";
 if(!error)$("announcementText").value="";
};
async function loadFeedbackInbox(){
 if(!profile?.is_admin||profile?.is_banned)return;
 const {data,error}=await db.from("user_feedback").select("id,user_id,category,message,status,created_at,profiles(username)").order("created_at",{ascending:false}).limit(100);
 const box=$("feedbackInbox");if(error){box.innerHTML='<div class="empty">Could not load messages: '+esc(error.message)+'</div>';return}
 $("feedbackNewCount").textContent=(data||[]).filter(x=>x.status==="new").length;
 box.innerHTML=(data||[]).map(f=>'<article class="feedback-message"><div class="feedback-message-head"><b>'+esc(f.category)+'</b><span>'+esc(f.status)+'</span></div><p>'+esc(f.message).replace(/\n/g,"<br>")+'</p><div class="small muted">From @'+esc(f.profiles?.username||"member")+' · '+new Date(f.created_at).toLocaleString()+'</div><label class="small muted">Status <select data-feedback-status="'+f.id+'"><option value="new" '+(f.status==="new"?"selected":"")+'>New</option><option value="reviewed" '+(f.status==="reviewed"?"selected":"")+'>Reviewed</option><option value="planned" '+(f.status==="planned"?"selected":"")+'>Planned</option><option value="done" '+(f.status==="done"?"selected":"")+'>Done</option></select></label></article>').join("")||'<div class="empty">Your inbox is empty.</div>';
}
$("feedbackForm").onsubmit=async e=>{
 e.preventDefault();if(!user)return panel("authPanel",true);
 const btn=$("sendFeedbackBtn");btn.disabled=true;$("feedbackMessage").textContent="Sending…";
 const {error}=await db.from("user_feedback").insert({user_id:user.id,category:$("feedbackCategory").value,message:$("feedbackText").value.trim()});
 btn.disabled=false;
 if(error){$("feedbackMessage").textContent="Could not send: "+error.message;return}
 $("feedbackText").value="";$("feedbackMessage").textContent="Sent! Your message has been delivered to the admin inbox.";
};
$("refreshFeedback").onclick=loadFeedbackInbox;
document.addEventListener("change",async e=>{
 const id=e.target.dataset.feedbackStatus;if(!id)return;
 if(!profile?.is_admin)return;
 const {error}=await db.from("user_feedback").update({status:e.target.value}).eq("id",id);
 if(error)alert("Could not update message: "+error.message);
 await loadFeedbackInbox();
});
document.addEventListener("click",async e=>{const id=e.target.dataset.approve||e.target.dataset.reject;if(id){const status=e.target.dataset.approve?"approved":"rejected";const {error}=await db.from("posts").update({status,moderated_at:new Date().toISOString(),moderated_by:user.id}).eq("id",id);if(error)alert("Moderation failed: "+error.message);await loadAdmin();await loadPosts()}const rid=e.target.dataset.resolve;if(rid){const {error}=await db.from("reports").update({status:"resolved",resolved_at:new Date().toISOString(),resolved_by:user.id}).eq("id",rid);if(error)alert("Could not resolve report: "+error.message);await loadAdmin()}});
$("topicForm").onsubmit=async e=>{e.preventDefault();if(!profile?.is_admin)return;const {error}=await db.from("daily_topics").upsert({challenge_date:today(),topic:$("adminTopic").value.trim(),description:$("adminDescription").value.trim()},{onConflict:"challenge_date"});$("adminMessage").textContent=error?error.message:"Today's topic has been published.";await loadTopic()};
$("refreshAdmin").onclick=loadAdmin;
async function loadAll(){await loadTopic();await loadPosts();}
async function init(){if(!db){$("posts").innerHTML='<div class="empty">Website design is ready. Follow SETUP.md to connect the secure database and activate the site.</div>';$("todayTopic").textContent="A new perspective";return}await refreshUser();await loadAll();await refreshNotificationBadge();if(notificationTimer)clearInterval(notificationTimer);notificationTimer=setInterval(refreshNotificationBadge,30000);db.auth.onAuthStateChange(()=>{setTimeout(async()=>{await refreshUser();await loadAll();await refreshNotificationBadge()},0)})}
init();
