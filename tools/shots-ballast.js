(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));await w(600);for(let k=0;k<2;k++){document.querySelector('#dropBtn').click();await w(3600)}window.scrollTo(0,0)})()
