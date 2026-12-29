(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),o=document.querySelector('.opt');if(o)return o.click();
const cv=document.querySelector('#pinmap'),q=/Where is ([^,?]+)/.exec(document.querySelector('.app').innerText)[1].trim(),t=await(await fetch('daily-data.js')).text(),x={};new Function('window',t)(x);
let h=null;const walk=a=>{if(h||!a||typeof a!=='object')return;if(Array.isArray(a)&&a[0]===q&&typeof a[2]==='number'&&typeof a[3]==='number')return void(h=a);for(const k in a)walk(a[k])};walk(x.DV);if(!h)return;
const r=cv.getBoundingClientRect();let b=[1e9,0,0];for(let i=0;i<r.width;i+=2)for(let j=0;j<r.height;j+=2){const p=cv.mxP(i,j),d=Math.hypot(p[0]-h[2]+2,p[1]-h[3]+3.5);if(d<b[0])b=[d,i,j]}
cv.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+b[1],clientY:r.top+b[2]}));await w(700);document.querySelector('#lock').click();window.scrollTo(0,0)})()
