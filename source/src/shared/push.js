// Turning notifications on. Shared by mom's, dad's and the family page.
const pushOK=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const onIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const installed=navigator.standalone===true||!!(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
const keyBytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
async function subscribePush(reg,key){
  const o={userVisibleOnly:true,applicationServerKey:keyBytes(key)};
  try{return await reg.pushManager.subscribe(o)}
  catch(e){const old=await reg.pushManager.getSubscription();if(old&&e.name!=='NotAllowedError'){await old.unsubscribe();return reg.pushManager.subscribe(o)}throw e}
}
