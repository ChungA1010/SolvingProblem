/* Local vector plates. Coordinates match the 320 × 165 handbook interaction layer.
   Keep paint ids unique when the end-of-day review and the handbook share a page. */
(function(root){
  'use strict';
  let serial=0;
  const ink='#284b47',muted='#55746a',amber='#a75e20',blue='#15768d';
  const path=(d,fill='none',stroke=ink,w=1,attrs='')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'" '+attrs+'/>';
  const line=(d,stroke=ink,w=1,attrs='')=>path(d,'none',stroke,w,attrs);
  const box=(x,y,w,h,fill,r=0,stroke=ink,sw=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
  const oval=(x,y,rx,ry,fill,stroke='none',w=1)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
  const dot=(x,y,r,fill,stroke='none',w=1)=>oval(x,y,r,r,fill,stroke,w);
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const label=(x,y,s,color=ink,size=9,align='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" style="font-size:'+size+'px;font-weight:720;fill:'+color+'">'+s+'</text>';
  const group=(attrs,content)=>'<g '+attrs+'>'+content+'</g>';
  const shift=(x,y,content)=>group('transform="translate('+x+' '+y+')"',content);
  const dashed='stroke-dasharray="3 2.6"';
  const guide=(x,y,dx,dy,l)=>line('M'+x+' '+y+'l'+dx+' '+dy+'h'+l,muted,.8)+dot(x,y,1.65,'#fffdf2',muted,.9);
  const shadow=(x,y,r)=>oval(x,y,r,7,'url(#@shade)');
  const arrow=(x,y)=>shift(x,y,line('M-9 0H8m-6-6 6 6-6 6','#347b67',2.6));
  const defs=()=>{
    const gradient=(id,colors,horizontal=false)=>'<linearGradient id="@'+id+'" x2="'+(horizontal?1:0)+'" y2="'+(horizontal?0:1)+'">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
    return '<defs>'+
      gradient('film',['#b0dec4','#72b99b','#54a78c'])+gradient('top',['#e6f5d9','#91d1b6'])+
      gradient('pad',['#83c4a6','#519b82','#387866'])+gradient('padTop',['#c1e4c5','#90cdb0'])+
      gradient('gold',['#ffdc96','#edaa5f','#c7783b'])+gradient('polish',['#ffe5ac','#e8a05a','#ffcd80','#fff1be','#dd944e'],true)+
      gradient('steel',['#90aaa9','#d8e4df','#f3f7ee','#b8ccc9','#9db6b6','#d5e3dc','#7e9c9e'],true)+
      gradient('slate',['#779397','#425e64'])+gradient('cool',['#b3cfcc','#799d9c'])+
      gradient('water',['#adf0f5','#5ebbd0','#2985a2'])+gradient('glow',['#a9ded3','#f1f7e9'])+
      '<radialGradient id="@shade"><stop stop-color="#16392e" stop-opacity=".22"/><stop offset="1" stop-color="#184332" stop-opacity="0"/></radialGradient>'+
      '<pattern id="@hatch" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M-1 1 1-1M0 4 4 0M3 5 5 3" fill="none" stroke="#274940" opacity=".2" stroke-width=".7"/></pattern>'+
      '<pattern id="@pores" width="12" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r="1" fill="#315c49" opacity=".26"/><circle cx="8" cy="6" r=".8" fill="#f5ffe2" opacity=".5"/></pattern>'+
      '</defs>';
  };

  // The gold interconnects and the underlying stack are the same on both sides.
  function chip(x,flat){
    const top=flat?'M0 76H108':'M0 70H18V46H40V70H66V54H88V70H108';
    const film=top+'V96H0Z';
    const planes=flat?[[0,76,108]]:[[0,70,18],[18,46,22],[40,70,26],[66,54,22],[88,70,20]];
    const topFaces=planes.map(([x,y,w])=>path('M'+x+' '+y+'l13-12h'+w+'l-13 12Z','url(#@top)',ink,.9)).join('');
    return shift(x,0,
      shadow(61,117,68)+
      path('M108 96l13-12v19l-13 12Z','#3e6262')+
      line('M108 102l13-12m-13 16 13-12','#9cb9b4',1)+
      box(0,96,108,19,'url(#@slate)',1)+box(0,96,108,6,'url(#@steel)',.5)+
      line('M2 106h104','#abc3c0',.8)+box(.5,107,107,7,'url(#@hatch)',0,'none')+
      path('M108 '+(flat?76:70)+'l13-12V84l-13 12Z','#36866c')+
      topFaces+
      (flat?'':path('M40 46l13-12v24L40 70Z','#50947d')+path('M88 54l13-12v16L88 70Z','#50947d'))+
      path(film,'url(#@film)')+line(top,'#26564b',1.25)+
      line('M1 93h106','#ceeed8',.7)+
      repeat(2,i=>shift(i*48,0,box(21,82,16,14,'url(#@gold)',1,ink,.9)+
        box(25,96,8,7,'url(#@polish)',.5,ink,.7)+
        line('M23 84h12','#ffebbe',1.2)+line('M17 105h24','#e8ac67',1.7)))+
      label(59,141,flat?'연마 후':'연마 전',ink,10.2));
  }
  function beforeAfter(){
    return chip(12,false)+chip(184,true)+arrow(158,79)+
      guide(94,52,17,-24,26)+label(122,21,'쌓인 막',muted,8.3)+
      guide(214,88,-16,-48,-12)+label(188,34,'아래 회로',muted,8.3);
  }

  // Section through a carrier, the wafer and a separate polishing pad.
  function bed(x,y,w){
    return shift(x,y,shadow(w/2,25,w*.59)+box(3,12,w-6,10,'url(#@steel)',2)+
      box(6,18,w-12,3,'url(#@slate)',.8,ink,.6)+
      box(0,0,w,14,'url(#@pad)',2)+box(1,2,w-2,11,'url(#@pores)',1,'none')+
      repeat(Math.floor((w-10)/14),i=>line('M'+(10+14*i)+' .5v5.5h2V.5','#326956',1.25))+
      line('M2 1.4H'+(w-2),'#cff1cf',1.35)+line('M1 0H'+(w-1),ink,1));
  }
  function carrier(cx,y,w){
    const half=w/2;
    return shift(cx,y,
      box(-15,-51,30,21,'url(#@steel)',1.7)+
      box(-19,-40,38,8,'url(#@slate)',2)+box(-24,-35,48,8,'url(#@steel)',2)+
      path('M-'+half+' -12v-7l12-8h'+(w-24)+'l12 8v7Z','url(#@steel)')+
      line('M-'+(half-1)+' -18h'+(w-2),ink,.7)+
      box(-half-2,-14,w+4,10,'url(#@cool)',2)+box(-half+3,-4,w-6,4,'url(#@slate)',1)+
      box(-half+12,-8,w-24,7,'#486768',1)+
      repeat(4,i=>{const x=-half+10+i*(w-20)/3;return dot(x,-22,2.1,'#4a6669','#617b7b',.7)+line('M'+(x-1)+' -21l2-2','#d3e1da',.7);})+
      repeat(2,i=>shift(i===0?-half:half-10,0,box(0,-10,10,13,'url(#@steel)',1)+line('M3-8V0M7-8V0','#516967',.55)))+
      line('M-'+(half-2)+' -12.5h'+(w-4),'#e6eddf',.9));
  }
  function wafer(x,y,w,h){
    return box(x,y,w,h,'url(#@polish)',2)+box(x+1,y+1,w-2,h-2,'url(#@hatch)',1,'none')+
      box(x,y+h-4,w,4,'#cb7842',1,'#844b2d',.8)+line('M'+(x+2)+' '+(y+1)+'h'+(w-4),'#fff1c0',1);
  }
  function head(){
    return bed(42,113,236)+box(94,110,132,3,'#71c9dc',1,blue,.6)+
      group('data-carrier=""',carrier(160,69,152)+wafer(96,69,128,41)+
      guide(103,51,-18,-16,-34)+label(61,29,'헤드')+
      guide(211,88,23,-15,40)+label(255,67,'웨이퍼'))+
      guide(237,122,11,20,34)+label(265,154,'연마 패드')+
      line('M71 67v31m-5-6 5 6 5-6','#3c8b71',2.4);
  }
  function force(){
    const arrow=(x,down)=>shift(x,66,group('transform="scale(1 '+(down?1:-1)+')"',
      path('M-5-21H5V6H13L0 22-13 6H-5Z','url(#@gold)',amber,1.2)+line('M-2-18V6','#fff1c3',1.1)));
    return bed(34,113,252)+carrier(160,93,128)+wafer(106,93,108,18)+
      group('data-contact=""',line('M106 112H214','#edaa4e',2)+
      repeat(7,i=>line('M'+(115+i*15)+' 111v4','#ffd887',1.2)))+
      arrow(55,true)+arrow(265,false)+
      guide(193,76,21,-42,16)+label(220,28,'헤드',muted,8.8)+
      guide(210,112,23,30,40)+label(253,154,'접촉면',ink,8.7);
  }
  const drop=(x,y,k)=>shift(x,y,group('transform="scale('+k+')"',path('M0-9C-1-6-6 0-6 3A6 6 0 0 0 6 3C6 0 1-6 0-9Z','url(#@water)',blue,.85)+line('M-3 1q-1 2 .4 4','#e7fbfa',1.4)));
  function liquid(){
    return bed(28,113,264)+carrier(188,86,140)+wafer(128,86,120,14)+
      path('M25 27h34q12 0 12 11v15H60V40q0-2-4-2H25Z','url(#@steel)')+
      line('M26 30h29q12 0 12 8V48','#fffdf1',1.5)+box(56,47,19,8,'url(#@slate)',1.5)+box(60,55,11,6,'url(#@steel)',1)+
      group('data-drop=""',drop(65,76,.85))+group('data-drop=""',drop(67,94,.53))+
      path('M39 112q7-1 11-5t11-2q8 4 23 0l44-3h122q9 1 12 10Z','url(#@water)',blue,.85)+
      line('M75 109L136 107H240','#f2ffff',1.5,'class="hb-flow" stroke-dasharray="6 5"')+
      repeat(13,i=>dot(86+13*i,107+Math.sin(i*2)*2.7,.9,'#197996'))+
      line('M80 95H109m-5-4 5 4-5 4',blue,1.6)+
      label(53,20,'공급 노즐')+label(35,83,'슬러리',blue,8.7)+
      guide(228,69,16,-42,31)+label(260,21,'헤드')+
      guide(238,93,26,-11,31)+label(281,76,'웨이퍼',amber,8.3)+
      guide(101,120,-16,22,-35)+label(68,154,'패드');
  }
  function spin(){
    const center=(x,y)=>dot(x,y,5.2,'#fff9df',ink,.8)+dot(x,y,2.8,ink)+line('M'+(x-7)+' '+y+'h14m-7-7v14',ink,.65);
    return shadow(156,152,85)+dot(154,84,68,'url(#@pad)',ink,1.3)+dot(154,84,65,'url(#@padTop)',ink,.8)+
      repeat(9,i=>dot(154,84,12+i*5.95,'none','#629f85',.65))+
      group('data-spokes=""',repeat(16,i=>group('transform="rotate('+(i*22.5)+' 154 84)"',line('M154 20V64','#6ba083',.75))))+
      path('M95 52A67 67 0 0 1 152 17','none','#266c5a',2.5)+path('M146 13l11 4-10 6Z','#266c5a','none')+
      dot(190,64,35,'#2249442b')+dot(190,61,34,'url(#@polish)',ink,1.1)+dot(190,61,31.5,'none','#ad6a30',.6)+
      '<clipPath id="@dice"><circle cx="190" cy="61" r="30"/></clipPath>'+
      group('clip-path="url(#@dice)"',repeat(9,i=>line('M160 '+(30+i*8)+'h60M'+(159+i*8)+' 31v60','#aa6b37',.6)))+
      line('M172 43a25 25 0 0 1 41 9','#874b23',2)+path('M208 50l7 8 2-10Z','#874b23','none')+
      center(154,84)+center(190,61)+
      guide(120,112,-46,10,-42)+label(54,114,'패드',ink,10)+label(54,135,'Stage 회전',muted,8.3)+
      guide(214,76,31,-14,46)+label(268,54,'웨이퍼',ink,10)+label(268,75,'Wafer 회전',amber,8.3);
  }
  function profile(){
    const old='M34 94H75V58H132V94H182V41H239V94H286',surface='M34 102H75V96H132V102H182V93H239V102H286';
    return shadow(160,138,146)+box(34,119,252,15,'url(#@steel)',1.5)+box(35,121,250,12,'url(#@hatch)',1,'none')+
      path('M34 94H75V58H132V94H182V41H239V94H286V110H34Z','#ffde9d88','none')+
      path(surface+'V119H34Z','url(#@film)')+line(surface,ink,1.4)+
      line(old,amber,1.25,dashed)+
      line('M63 58H47v36h16M47 58l-3 5m3-5 3 5M47 94l3-5m-3 5-3-5',muted,.8)+
      line('M249 41h18v52h-18M267 41l3 5m-3-5-3 5M267 93l-3-5m3 5 3-5',muted,.8)+
      line('M97 110h13m94 0h13','#d9f3d0',1)+
      line('M78 20h20',amber,1.5,dashed)+label(124,23,'가공 전',amber,9)+
      line('M178 20h20',ink,1.5)+label(223,23,'가공 후')+label(160,153,'막의 단면',muted,8.1);
  }
  function dress(){
    const relief='M30 105H62L70 94 78 105H87L94 90 101 105H112L119 93 126 105H137L144 90 152 105H162L169 94 177 105H187L194 90 202 105H215L222 94 229 105H242L248 90 256 105H290';
    return shadow(160,139,146)+box(30,125,260,10,'url(#@steel)',1.5)+
      path(relief+'V125H30Z','url(#@pad)')+path(relief+'V125H30Z','url(#@pores)','none')+
      box(127,16,39,26,'url(#@steel)',2)+box(117,36,59,10,'url(#@slate)',2)+
      path('M62 65V49Q62 42 146 42T230 49V65Z','url(#@steel)')+
      oval(146,48,84,6,'#d6e3dc',ink,.8)+oval(146,48,68,3.2,'#a3bcb7',ink,.65)+
      box(62,62,168,9,'url(#@slate)',1)+box(63,71,166,8,'url(#@gold)',1)+
      repeat(7,i=>shift(71+25*i,77,
        path('M-6 1H6L9 6 0 17-9 6Z','#92d3da')+path('M-3 6H7L0 16Z','#409ba6','none')+
        line('M-8 6H8M-3 1l-1 5 4 10 3-10-2-5','#f4fffb',.75)))+
      line('M173 22q30-1 36 6t-32 6m6-4-6 4 6 4','#367761',1.7)+
      guide(97,57,-30,-30,-34)+label(52,21,'디스크')+
      guide(228,83,21,-23,51)+label(273,54,'다이아몬드',blue,8.3)+label(273,72,'입자',blue,8.3)+
      guide(220,116,20,26,35)+label(258,154,'연마 패드',ink,8.7);
  }
  function endpoint(){
    const curve='M37 44l6 1 4-3 7 2 5-1 6 2 8-2 5 1 3-2 2 1C88 47 87 111 95 111L101 110C105 110 105 45 111 44L115 43 119 45 125 42 132 44 136 43 143 46 148 42 156 44 163 43 170 45 176 43 181 46C201 54 201 104 218 109L224 111 229 109 236 110 242 112 247 110 252 112 260 111 265 109 270 111 276 110 281 112 288 109 296 111';
    return box(37,88,259,43,'#f5dcab50',0,'none')+
      repeat(5,i=>line('M37 '+(31+25*i)+'H296','#a2bcb0',.52,'stroke-dasharray="1 3"'))+
      repeat(8,i=>line('M'+(65+31*i)+' 31v100','#b5cabb',.5,'stroke-dasharray="1 3"'))+
      path(curve+'V131H37Z','url(#@glow)','none',0,'opacity=".8"')+
      line('M37 26V131H300m-4-3 4 3-4 3',muted,1)+
      line('M37 88H296',amber,1.05,dashed)+label(30,91,'0.40',amber,8.6,'end')+
      line(curve,'#287962',2)+dot(296,111,2.3,'#287962')+
      label(38,18,'광학 신호',muted,8.6,'start')+label(297,147,'시간',muted,8.6,'end')+
      line('M225 114V119M284 114V119M225 117H284',blue,.85)+label(254,128,'0.6초',blue,8.3);
  }
  function gauge(){
    const sample=(x,h)=>shift(x,0,shadow(46,125,55)+box(0,110,92,12,'url(#@steel)',1)+box(0,110,92,3,'url(#@slate)',.5)+
      box(0,110-h,92,h,'url(#@film)',1)+line('M1 '+(112-h)+'h90','#e2f4d8',1.35)+
      box(1,104,90,5,'url(#@hatch)',0,'none'));
    return sample(32,80)+sample(196,56)+
      box(196,30,92,24,'#f8d69266',0,'none')+box(196,30,92,24,'url(#@hatch)',0,'none')+
      line('M196 54V30H288V54',amber,1.1,dashed)+
      line('M28 30h-6v80h6M292 54h6v56h-6',muted,1)+
      repeat(11,i=>line('M22 '+(30+i*8)+'h'+(i%5===0?-5:-2.5),muted,.7))+
      repeat(8,i=>line('M298 '+(54+i*8)+'h'+(i%5===0?5:2.5),muted,.7))+
      label(78,20,'500 nm',ink,10)+label(242,20,'350 nm',ink,10)+
      label(78,145,'연마 전')+label(242,145,'연마 후')+arrow(160,75)+label(160,62,'120초',muted,8.6);
  }
  const plates={beforeAfter,head,force,liquid,spin,profile,dress,endpoint,gauge};
  function diagram(type){
    const id='hb-plate-'+(++serial)+'-';
    return ('<svg class="hb-plate" aria-hidden="true" focusable="false" viewBox="0 0 320 165" stroke-linecap="round" stroke-linejoin="round">'+defs()+plates[type]()+'</svg>').replaceAll('@',id);
  }
  root.CMPHandbookArt=Object.freeze({diagram});
})(globalThis);
