const sk='#FFC7AE',sd='#F6A98E',ey='#6B4A58',hr='#C98B6B';
function baby(w,u=''){
  const b=w<4?0:w<7?1:w<12?2:w<20?3:w<30?4:5;
  let s='<svg viewBox="0 0 120 120"><defs><radialGradient id="bgr'+u+'" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" style="stop-color:var(--glow)"/></radialGradient></defs><circle cx="60" cy="60" r="57" fill="url(#bgr'+u+')"/><g fill="#fff" opacity=".6"><circle cx="22" cy="88" r="3"/><circle cx="98" cy="28" r="2.5"/><circle cx="100" cy="86" r="4"/></g>';
  if(!b)return s+`<g fill="#FFD3C0" stroke="${sd}" stroke-width="1.5"><circle cx="52" cy="54" r="12"/><circle cx="71" cy="52" r="12"/><circle cx="60" cy="68" r="12"/><circle cx="77" cy="68" r="10"/><circle cx="45" cy="70" r="10"/></g><g fill="#fff" opacity=".6"><circle cx="48" cy="50" r="3"/><circle cx="67" cy="48" r="3"/><circle cx="56" cy="64" r="3"/></g></svg>`;
  if(b<3){
    const t=b===1?22:28,hd=b===1?17:22;
    s+=`<path d="M72 30C46 28 34 58 46 80C56 98 84 94 86 74" stroke="${sk}" stroke-width="${t}" fill="none" stroke-linecap="round"/><circle cx="70" cy="36" r="${hd}" fill="${sk}"/><path d="M68 32C50 32 42 56 50 74" stroke="#fff" stroke-opacity=".35" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    if(b===1)s+=`<path d="M84 62Q90 60 92 58" stroke="#FFE2A0" stroke-width="3" fill="none"/><circle cx="97" cy="54" r="10" fill="#FFE9B0"/><circle cx="94" cy="51" r="3" fill="#fff" opacity=".7"/>`;
    if(b===1&&w>=6)s+=`<circle cx="58" cy="64" r="4" fill="#FF6F91"><animate attributeName="r" values="3;5;3" dur="1s" repeatCount="indefinite"/></circle>`;
    if(b===2)s+=`<circle cx="50" cy="62" r="6" fill="${sd}"/><circle cx="64" cy="95" r="6.5" fill="${sd}"/><path d="M62 38q4 4 9 0" stroke="${ey}" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="60" cy="46" r="3.5" fill="#FF9DB5" opacity=".6"/>`;
    return s+'</svg>';
  }
  const k=b===3?.88:b===4?1:1.1;
  s+=`<g transform="translate(60 64) scale(${k}) translate(-60 -64)"><path d="M82 78Q102 76 98 98" stroke="#FFB8CB" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="70" cy="80" rx="25" ry="28" transform="rotate(-20 70 80)" fill="${sk}"/><ellipse cx="78" cy="100" rx="17" ry="11" transform="rotate(-10 78 100)" fill="${sd}"/><ellipse cx="88" cy="104" rx="9" ry="6" fill="${sk}"/><circle cx="46" cy="48" r="25" fill="${sk}"/><ellipse cx="55" cy="74" rx="11" ry="8" transform="rotate(-25 55 74)" fill="${sd}"/><circle cx="46" cy="68" r="6.5" fill="${sk}"/><path d="M33 50q4 4 8 0M51 50q4 4 8 0" stroke="${ey}" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="32" cy="58" r="4.5" fill="#FF9DB5" opacity=".6"/><circle cx="60" cy="58" r="4.5" fill="#FF9DB5" opacity=".6"/>`;
  if(b>3)s+=`<circle cx="46" cy="56" r="1.8" fill="${sd}"/><path d="M42 62q4 3 8 0" stroke="${ey}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  if(b>4)s+=`<path d="M38 26q8-9 16 0" stroke="${hr}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  return s+'</g></svg>';
}

