(()=>{const t=MXApp.today(),r={};for(let i=1;i<=11;i++){const p=[25,25,[25,12,25,18][i%4],[21,14,24,9,19][i%5]];r[t-i]={score:p.reduce((a,b)=>a+b),pts:p}}
localStorage.setItem('dailycity:dailyvoyage:v1',JSON.stringify({results:r}));localStorage.setItem('dailycity:coach','done');
const s=(o,f)=>{const x={};for(let i=1;i<=o;i++)if(f(i))x[t-i]={score:700+i*17};return x};localStorage.setItem('dailycity:crossings:v1',JSON.stringify({results:s(20,i=>i%3)}));localStorage.setItem('dailycity:fathoms:v1',JSON.stringify({results:s(16,i=>i%2)}));localStorage.setItem('dailycity:v2',JSON.stringify({results:s(24,i=>i%4<2),games:{}}));
const k={},T=t+30;'AR BO BR CL CO EC GY PY PE SR UY VE CA US MX GT BZ PA CR PT ES FR BE NL DE CH AT GB IE LU NO SE FI IS DK EE IT GR HR AL EG MA DZ TN LY NG GH SN ML ZA NA BW ZW MZ MG TR IR IQ SA IN PK NP CN JP MN KR TH VN MY ID PH AU NZ PG CV BB'.split(' ').forEach(c=>k[c]=[[2,T],[1,T],[1,T]]);
localStorage.setItem('mxschool:v1',JSON.stringify({v:1,k,n:31}))})()
