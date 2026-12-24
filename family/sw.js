// Bloom background script: shows the notifications sent by the Bloom sync server.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
  let m={};try{m=e.data?e.data.json():{}}catch(x){m={body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(m.title||'Knit Together',{body:m.body||'',tag:m.tag||'bloom',icon:'icon-192.png',badge:'icon-192.png',data:{url:self.registration.scope}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs)if(c.url.startsWith(self.registration.scope)&&'focus' in c)return c.focus();
    return self.clients.openWindow(self.registration.scope);
  }));
});
