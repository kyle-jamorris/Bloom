const kk='@@PK@@-kicks-'+iso(today());kicks=+store.get(kk)||0;
  const kc=()=>$('#kc').textContent=kicks===0?'No kicks yet today':kicks+(kicks===1?' kick':' kicks')+' today';kc();
  $('#kick').onclick=()=>{kicks++;store.set(kk,kicks);kc()};