// Brass and enamel drawings for the eighteen landing objects. Only authored
// shapes and labels go into SVG. Resume data and URLs stay in the HTML layer.
const gold='#ffda90', jade='#69f5dd', ink='#081c2c', paper='#fff1cd', coral='#ff925f';
const repeat=(count,f)=>Array.from({length:count},(_,i)=>f(i)).join('');
const path=(d,stroke=gold,fill='none',w=1.4)=>`<path d="${d}" stroke="${stroke}" fill="${fill}" stroke-width="${w}"/>`;
const circle=(x,y,r,stroke=gold,fill=ink)=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="${stroke}" fill="${fill}"/>`;
const at=(x,y,art,angle=0,scale=1)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`;
const label=(x,y,text,color=paper,size=13)=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}">${text}</text>`;
const glow=art=>`<g class="lit">${art}</g>`;
const star=(x,y,r=5,c=gold)=>at(x,y,path('M0-10 2-2 9 0 2 2 0 10-2 2-9 0-2-2Z',c,c),0,r/10);
const ring=(x,y,r,n=48)=>at(x,y,circle(0,0,r,gold,'none')+repeat(n,i=>
  at(0,0,path(`M0 ${-r+1}v${i%3?3:7}`,i%3?'#c18e52':gold, 'none',1),360*i/n)));
const orbit=(x,y,w,h,angle=0)=>at(x,y,`<ellipse rx="${w}" ry="${h}" fill="none" stroke="#aa884e"/>`,angle);
const route=d=>path(d,'#396066','none',3)+`<g class="current">${path(d,jade,'none',2)}</g>`;
const check=path('M-9 0-3 6 10-7',jade,'none',3);
const cloud=path('M-16 9C-28 9-28-6-17-7C-16-20 5-21 8-10C19-14 27-3 20 6Q18 9 12 9Z',jade,'#134556',2);
const terminal=path('M-20-14H20V11H-20ZM-25 16H25M-10-6-3 0-10 6M1 6H11',jade);
const disks=repeat(3,i=>at(0,i*11-11,path('M-18-5H18V4H-18Z',gold,'#173141')+circle(-12,0,1,jade,jade)+path('M-5 0H12','#92a8af')));
const icons=[cloud,terminal,disks];
const data=(title,art,action,routeId)=>({title,art,action,routeId});

function compass(n){
  const k=n%3;
  const face=ring(170,83,68,60)+circle(170,83,56,'#ac804e','none')+
    repeat(12,i=>at(170,83,path('M0-52 6-10 0 0-6-10Z','#7b6848',i%2?'#664727':'#1c4750',.7),30*i))+
    at(170,83,path('M0-62 8 0 0 36-8 0Z',gold,coral)+path('M0-62V36L-8 0Z',gold,paper),k*120-90)+
    circle(170,83,10,gold)+glow(star(170,83,8,jade));
  const ports=[[55,83],[253,34],[253,132]];
  return data(['Cloud computing','Development','IT support'][k],face+
    ports.map(([x,y],i)=>at(x,y,circle(0,0,26,i===k?jade:'#936f47',i===k?'#164b55':ink)+
      (i===k?glow(icons[i]):icons[i]))).join(''),'Turn compass',['skills','projects','experience'][k]);
}

function atlas(n){
  const ports=[[54,62],[122,128],[225,112],[139,79],[156,44],[262,42]];
  const k=n%5+1;
  const shore='M-123-25 -99-40 -68-34 -46-49 -21-40 11-58 35-28 58-31 71-44 110-47 95-15 76-3 92 15 74 44 32 39 9 54 -14 42 -49 54 -65 36 -99 22 -90 0Z';
  const map=repeat(4,i=>at(160,81,path(shore,i===1?gold:'#35666a',i===1?'#133c42':'none',1),0,1.1-i*.1))+
    repeat(5,i=>at(98+i*22,78+11*Math.sin(i),path('M-17 11 0-13 17 11 3 4 0-1-6 7Z',gold,'#326771',1)))+
    route(`M54 62 Q125 -8 ${ports[k].join(' ')}`)+ports.map(([x,y],i)=>circle(x,y,5)+glow(star(x,y,i===k?14:5,i===k?jade:gold))).join('');
  return data(['','Lantern Shipyard','Tide Forge','Sky Observatory','Windworks','Beacon Tower'][k],
    map,'Next port',['','experience','projects','education','skills','contact'][k]);
}

function plume(n){
  const k=n%3;
  const wing=repeat(9,i=>at(0,0,path(`M0 0 Q-24 -29 ${-25-i*13} ${-56+i*8} Q-74 16 0 22`,
    i%3===0?gold:'#ff9c48',['#8e3422','#c65524','#23645e'][i%3],1.3),i*2));
  const bird=at(170,77,wing+`<g transform="scale(-1 1)">${wing}</g>`+
    path('M0 51Q-32 14-4-25L-13-45 3-33 17-22 5-21Q3-6 16 0Z',gold,'#d77223')+
    glow(star(0,1,13,jade)));
  return data(['Active Directory','HiveMind','FlexiFit'][k],bird+
    repeat(3,i=>circle(106+64*i,138,17,i===k?jade:gold)+label(106+64*i,143,['AD','HM','FF'][i],i===k?jade:gold)),
    'Next project','projects');
}

function tiles(n){
  const phone=n%2, x=phone?45:110;
  const screen=path(`M${-x}-61H${x}V61H${-x}Z`,gold,'#102b40',2)+
    path(`M${-x}-47H${x}M${-x} 39H${x}`)+repeat(3,i=>circle(-x+8+i*7,-54,1.6,jade,jade))+
    at(0,-5,circle(13,-11,11,gold,'#f6ac52')+path('M-36 19-10-15 3 4 14-6 34 19Z',jade,'#11515a',2)+
      path('M-19-3-9-14-2-3-9-6Z',paper,paper),0,phone?.89:1.34)+
    repeat(5,i=>at(i*14-28,50,path('M-5-5H5V5H-5Z',i===2?gold:jade,i===2?'#ab5d2e':ink)));
  return data('Sanskrit Pictionary',at(170,72,screen)+(phone?'':path('M42 136H298L288 141H52Z',gold,'#8f673f'))+
    label(170,162,'JavaScript   ·   HTML   ·   CSS'),phone?'Desktop view':'Phone view');
}

function support(n){
  const devices=n%2;
  const window=devices?terminal:circle(0,-5,5,gold,gold)+path('M-10 10Q-10-2 0 0Q10-2 10 10Z',gold,gold);
  return data('Help desk',repeat(2,i=>repeat(5,j=>at(78+46*j,26+39*i,
    circle(0,0,17,'#658f87')+at(0,0,window,0,devices?.52:.88))))+
    glow(label(170,123,devices?'10+':'100+',jade,38))+label(170,149,devices?'Workstations & wireless devices':'Users supported'),devices?'Show users':'Show devices');
}

function batch(n){
  const shell=n%2?'Bash':'PowerShell';
  return data('Task automation',at(55,81,terminal,0,1.55)+route('M94 81H136')+ring(170,81,34)+
    at(170,81,repeat(8,i=>at(0,0,path('M-4-21H4V-12H-4Z',gold,gold),i*45))+circle(0,0,12,jade))+
    repeat(3,i=>route(`M204 81 Q242 81 254 ${30+51*i}`)+at(278,30+51*i,disks,.0,.76)+at(306,30+51*i,check,0,.62))+
    label(54,126,shell,jade),n%2?'Run PowerShell':'Run Bash');
}

function replication(n){
  return data('Active Directory lab',orbit(170,81,132,41)+
    route(n%2?'M260 81H80':'M80 81H260')+repeat(2,i=>at(68+204*i,81,
    circle(0,0,37,gold)+at(0,0,disks,0,1.27)+label(0,60,'DC 0'+(i+1))))+
    circle(170,81,15,jade)+at(170,81,check)+label(170,20,'Windows Server 2022')+
    label(170,157,'DNS   ·   Hyper-V   ·   GNS3',jade),n%2?'Sync to DC 02':'Sync to DC 01');
}

function hive(n){
  const moved=!!(n%2);
  const board=at(0,0,path('M-45-43H45V43H-45Z',gold,'#102434')+
    path('M0-42V42M-44-27H44')+label(-22,-31,'To do',paper,10)+label(22,-31,'Done',paper,10)+
    at(moved?22:-22,-10,path('M-16-12H16V12H-16Z',jade,'#155461')+(moved?check:star(0,0,7)))+
    path('M-38 12H-7V29H-38Z','#618896','#203b50'));
  return data('HiveMind',route('M90 82H250')+at(62,82,board)+at(278,82,board)+
    at(170,82,path('M-25 0-13-22H13L25 0 13 22H-13Z',gold,'#5b3821')+glow(star(0,0,15)))+
    label(170,22,'React   ·   Next.js')+label(170,149,'Firebase   ·   Live sync',jade),moved?'Reopen task':'Complete task');
}

function booking(n){
  const booked=n%2;
  return data('FlexiFit',at(119,75,path('M-75-53H75V56H-75Z',gold,'#152939')+
    path('M-75-30H75M-50-60V-44M50-60V-44',gold,'none',3)+label(0,-37,'Classes')+
    repeat(12,i=>at(-52+35*(i%4),-14+27*Math.floor(i/4),
      circle(0,0,11,i===6?jade:'#37566b',i===6?'#19736a':ink)+label(0,4,i+1,paper,11))))+
    route('M195 83H233')+ring(267,83,35,24)+at(267,83,booked?glow(check):star(0,0,12),0,1.7)+
    label(267,137,booked?'Booked':'Open',jade)+label(119,154,'ASP.NET MVC   ·   SQL Server'),
    booked?'Cancel booking':'Book class 7');
}
function folio(n){
  const open=!!(n%2);
  const pages=repeat(2,i=>`<g transform="translate(170 78) scale(${i?1:-1} 1)">`+
    path('M0-39Q35-62 106-48V48Q28 34 0 56Z',gold,'#183645',2)+
    path('M0-39Q25-66 99-56V40Q28 26 0 56Z',gold,'#34444b')+
    repeat(5,j=>path(`M16 ${-22+j*12}q22 -14 67 -10`,j===0?gold:'#a18e66'))+'</g>');
  return data('Sheridan College',pages+at(170,75,circle(0,0,33,gold)+ring(0,0,29,32)+
    (open?at(0,0,cloud,0,.8):label(0,6,'CS',gold,20)))+
    label(170,157,open?'Cloud computing specialty':'Honours Bachelor of Computer Science',jade,14),open?'View degree':'View specialty');
}

function planets(n){
  const key=n%3;
  const arts=[terminal,disks,check];
  const labels=['Compute','Storage','Identity'];
  return data('Cloud computing',repeat(3,i=>orbit(170,82,114,34,i*25-25))+
    circle(170,82,33,gold,'#134756')+glow(at(170,84,cloud))+
    repeat(3,i=>{
      const [x,y]=[[64,39],[276,39],[170,138]][i];
      return at(x,y,circle(0,0,20,i===key?jade:gold,i===key?'#226366':ink)+at(0,0,arts[i],0,.69)+
        label(i===2?55:0,i===2?5:37,labels[i],i===key?jade:paper));
    }),'Next orbit');
}

function sundial(n){
  const end=n%2;
  return data('Academic timeline',at(170,110,path('M-110 0A110 110 0 0 1 110 0M-125 0H125')+
    repeat(25,i=>at(0,0,path(`M0-109v${i%4?6:14}`),-90+7.5*i))+
    at(0,0,path('M-5 0 0-96 5 0Z',gold,'#f9924a')+glow(star(0,-96,10,jade)),end?62:-62)+
    circle(0,0,9,jade)+label(0,-43,end?'Aug':'Jan',gold,14)+label(0,-17,end?'2026':'2023',paper,25))+
    label(170,146,'Sheridan College',jade),end?'Start date':'End date');
}

function packet(n){
  const names=n%2?['Client','DHCP','IP lease']:['Client','DNS','Directory'];
  return data('Network services',route('M51 79H289')+
    [terminal,disks,n%2?check:cloud].map((symbol,i)=>at(56+i*114,79,ring(0,0,39,30)+circle(0,0,30,jade)+
      symbol+label(0,63,names[i],paper,14))).join('')+label(170,18,n%2?'Address assignment':'Service lookup',jade),
    n%2?'Trace DNS':'Trace DHCP');
}

function providers(n){
  const azure=n%2;
  return data(azure?'Microsoft Azure':'AWS',at(170,53,cloud,0,1.72)+
    (azure?['VMs','Blob Storage','Entra ID']:['EC2','S3','IAM']).map((name,i)=>{
      const x=62+i*108;
      return route(`M170 69 Q170 80 ${x} 92`)+at(x,113,circle(0,0,22,jade)+
        at(0,0,[terminal,disks,check][i],0,.78)+label(0,43,name,jade,14));
    }).join(''),azure?'Switch to AWS':'Switch to Azure');
}

function pipeline(n){
  const main=n%2;
  const branch=path('M-9-11V11 M9-10Q11 5-9 5')+
    circle(-9,-10,4,jade)+circle(-9,10,4,jade)+circle(9,-10,4,jade);
  return data('GitHub Actions',label(170,22,main?'main':'experiment / portfolio-minigame',jade)+
    route(main?'M64 85H274':'M64 85H165')+
    [branch,check,cloud].map((symbol,i)=>at(62+i*108,85,circle(0,0,31,i===2&&!main?'#596471':gold)+
      (i===2&&!main?path('M-8 0H8','#b0baba','none',3):symbol)+
      label(0,58,['Push','Build & test',main?'Pages':'Skipped'][i]))).join(''),main?'Preview branch':'Preview main');
}

function signal(n){
  const art=[
    path('M-51-31H51V31H-51ZM-50-30 0 9 50-30M-51 31-11 0M51 31 11 0',gold,'#153143',2)+glow(star(0,7,10,jade)),
    at(-17,0,ring(0,0,35,24),-20)+at(17,0,circle(0,0,35,jade,'none'))+label(0,7,'in',paper,28),
    repeat(2,i=>`<g transform="scale(${i?-1:1} 1)">${path('M0 21Q-40 24-84-33L-34-13-21 0-43-2Z',gold,'#155869')}</g>`)+
      path('M-21-32H9L22-19V29H-21ZM9-32V-19H22M-11-9H12M-11 0H12M-11 9H6',gold,ink,2),
  ][n];
  return data(['Email','LinkedIn','Portfolio files'][n],ring(170,83,72,72)+orbit(170,83,123,33,-13)+
    at(170,83,art)+glow(star(56,98,8,jade)+star(284,67,8,gold)));
}

const sketches={
  about:[compass,atlas,plume],experience:[tiles,support,batch],projects:[replication,hive,booking],
  education:[folio,planets,sundial],skills:[packet,providers,pipeline],
  contact:[()=>signal(0),()=>signal(1),()=>signal(2)],
};

function drawExhibit(id,index,step=0) {
  const result=sketches[id][index](step);
  const stars=repeat(28,i=>star(12+(i*113)%318,8+(i*i*13)%150,i%3===0?2.7:1.5,i%2?jade:gold));
  result.art=`<svg viewBox="0 0 340 170" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round"><g opacity=".42">${stars}</g>${result.art}</svg>`;
  return result;
}

export { drawExhibit };
