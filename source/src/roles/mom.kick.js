let ks=0,ke=0,kn=0,iv=null;
  const mm=t=>{const s=Math.floor(t/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
  const kr=()=>{const el=(ke||Date.now())-ks;
    if(!ks){$('#kc').textContent='Tap at your first movement';$('#kn').textContent=''}
    else if(kn>=10){$('#kc').textContent='10 movements in '+mm(el);$('#kn').textContent=el>72e5?'That took over 2 hours. Call your provider right away.':'Done. Every baby has a pattern, so call your provider if it changes.'}
    else{$('#kc').textContent=kn+' of 10 · '+mm(el);$('#kn').textContent=el>72e5?'Over 2 hours with fewer than 10 movements. Call your provider right away.':''}};
  
  $('#kick').onclick=()=>{if(kn>=10)return;if(!ks){ks=Date.now();iv=setInterval(kr,1000)}kn++;if(kn>=10){ke=Date.now();clearInterval(iv)}kr()};
  $('#kreset').onclick=()=>{clearInterval(iv);ks=ke=kn=0;kr()};kr();