// Sand Jars painted art: the atlas loader and every painter that draws from the raster pack (art/art-data.js + art/atlases/).
// Simulation, layout, timing and hit targets stay in index.html. There is no code-art fallback: index.html shows only its plain
// loading screen until the promise returned here resolves (every page loaded AND decoded), and failed pages are retried, never
// replaced. Code still draws what the art brief keeps in code (numbers, sand bands, unit lines, ticks, stream, particles, shadows).
'use strict';
window.SJ_INSTALL_ART = function () {
  if (window.SJ_ART_READY) return window.SJ_ART_READY;
  const M = window.SJ_ART;
  const pages = {}, cuts = new Map(), sized = new Map(), patterns = new Map(), tintedStars = new Map(), errors = [];
  let sizedLayout='';
  // An optional variant (gaze, glance, blink, clap phase) is used only when it is in the manifest AND its page has arrived
  // (Nell's variant pages load after gameReady); until then drawNell keeps her base painted frame for that pose.
  const has = (id) => { const f = M.frames[id]; return !!(f && pages[f.page]); };
  const clipReady = (clip) => clip.frames.every(has);   // a clip plays only when every phase page is in (no half-loaded cycle)
  const cut = id => {
    if (cuts.has(id)) return cuts.get(id);
    const f = M.frames[id], img = f && pages[f.page]; if (!img) return null;
    const [x,y,w,h] = f.rect, c = document.createElement('canvas'); c.width=w;c.height=h;
    const g=c.getContext('2d');g.drawImage(img,x,y,w,h,0,0,w,h);
    if(/^sand_[A-H]$/.test(id)){
      g.save();g.globalCompositeOperation='soft-light';g.globalAlpha=.8;g.drawImage(cut('sand_grain'),0,0,w,h);g.restore();
      // Calibrate painted grain to the exact gameplay base colour, once, before downsampling.
      // This is colour management, not lighting: cylinder shading remains in paintSand().
      const d=g.getImageData(0,0,w,h),a=d.data,mean=[0,0,0],hex=COLOURS[id.slice(-1)].col,n=parseInt(hex.slice(1),16),base=[n>>16,(n>>8)&255,n&255];
      for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)mean[k]+=a[i+k]/(w*h);
      for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)a[i+k]=Math.max(0,Math.min(255,a[i+k]+base[k]-mean[k]));
      g.putImageData(d,0,0);
    }
    cuts.set(id,c);return c;
  };
  const draw = (id,x,y,w,h) => { const c=cut(id); if(c)ctx.drawImage(c,x,y,w,h);return !!c; };
  const atSize = (id,w,h) => {
    if(sizedLayout!==LYkey){sized.clear();patterns.clear();tintedStars.clear();sizedLayout=LYkey;}
    const k=id+':'+Math.round(w*DPR)+'x'+Math.round(h*DPR);
    if(sized.has(k))return sized.get(k);
    let im=cut(id);if(!im)return null;
    const tw=Math.max(1,Math.round(w*DPR)),th=Math.max(1,Math.round(h*DPR));
    // Halve large masters before the final resize; never resample an atlas neighbourhood.
    while(im.width>tw*2 && im.height>th*2){const c=document.createElement('canvas');c.width=Math.ceil(im.width/2);c.height=Math.ceil(im.height/2);c.getContext('2d').drawImage(im,0,0,c.width,c.height);im=c;}
    const c=document.createElement('canvas');c.width=tw;c.height=th;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,tw,th);sized.set(k,c);return c;
  };
  const fill = (id,x,y,w,h,tileW,tileH) => {
    const im=atSize(id,tileW,tileH);if(!im)return false;
    const key=id+':'+im.width+'x'+im.height;
    let pat=patterns.get(key);if(!pat){pat=ctx.createPattern(im,'repeat');patterns.set(key,pat);}if(!pat)return false;
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(x,y);ctx.scale(1/DPR,1/DPR);ctx.fillStyle=pat;ctx.fillRect(0,0,w*DPR,h*DPR);ctx.restore();return true;
  };
  sandTex=function(c,T,muted){
    T=Math.max(8,Math.round(T*(c==='C'||c==='H'?1.18:1)));const key='art:'+c+T+':'+DPR+':'+!!muted;let e=TEX.get(key);if(e)return e;
    const im=atSize('sand_'+c,T,T),cv=document.createElement('canvas');cv.width=cv.height=im.width;const g=cv.getContext('2d');
    if(muted)g.filter='saturate(.55) brightness(1.12)';g.drawImage(im,0,0);const pat=ctx.createPattern(cv,'repeat');
    e={pat:pat||(muted?mutedColours(c):COLOURS[c]).col,T,s:1/DPR,sparks:c==='F'?[[.16*T,.27*T,0],[.59*T,.12*T,2],[.82*T,.74*T,4]]:[]};TEX.set(key,e);return e;
  };
  paintPlanks=function(x,y,w,h){const pw=Math.max(22,.075*Math.min(W,H));fill('bg_planks',x,y,w,h,pw*8,pw*16);};
  paintCounter=function(x,y,x1,y1){
    const h=y1-y,tw=Math.max(180,Math.min(W,H)*.85);fill('bg_counter',x,y,x1-x,h,tw,tw/2);
    const t=Math.max(5,.012*Math.max(W,H));
    // Draw only the lip over the filled wood, preserving the counter face's grain scale.
    const im=cut('bg_counter');ctx.drawImage(im,0,0,im.width,im.height*.08,x,y,x1-x,t);
  };
  // The raised step: index.html draws its shadow on the wall, the step itself is the painted counter's top boards.
  const stepShadow=paintStep;
  paintStep=function(R,w){stepShadow(R,w);const x0=R.x0+.05*w,x1=R.x1-.05*w;const im=cut('bg_counter');ctx.drawImage(im,0,0,im.width,im.height*.24,x0-2,R.bottom-1,x1-x0+4,.165*w+1);};
  paintDecor=function(x0,x1,y,s){const w=Math.min(x1-x0,s*4.5);draw('decor_shelf',(x0+x1-w)/2,y-s*.95,w,w/3);};
  paintGlassFront=function(G,compact=false){
    const im=cut('jar_glass'),w=G.w,sc=w/256,dx=-136*sc,dy=-G.H-8*sc,pw=272*sc,ph=G.H+16*sc,end=64*sc;
    const painted=()=>{
      ctx.drawImage(im,0,0,272,64,dx,dy,pw,end);
      ctx.drawImage(im,0,64,272,393,dx,dy+end,pw,ph-2*end);
      ctx.drawImage(im,0,457,272,64,dx,dy+ph-end,pw,end);
    };
    // Exact geometry clips the painterly edges. Clear interior preserves the sand's colour and all counts.
    ctx.save();jarOutline(G);ctx.closePath();ctx.clip();
    ctx.beginPath();ctx.rect(-w/2,-G.H,w,G.H);ctx.rect(-G.iw/2,-G.yS,G.iw,G.yS-G.base);ctx.clip('evenodd');painted();ctx.restore();
    jarOutline(G);ctx.strokeStyle='rgba(110,109,91,.65)';ctx.lineWidth=1.1;ctx.stroke();
    ctx.save();ctx.strokeStyle='rgba(255,251,230,.75)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-.47*w,-G.yS+.03*w);ctx.lineTo(-.47*w,-.23*w);ctx.quadraticCurveTo(-.47*w,-.025*w,-.24*w,-.025*w);ctx.stroke();ctx.restore();
    // One soft reflection over the sand, never an opaque white pill.
    const g=ctx.createLinearGradient(0,-G.yS,0,-G.base);g.addColorStop(0,'rgba(255,250,230,0)');g.addColorStop(.3,'rgba(255,250,230,.25)');g.addColorStop(1,'rgba(255,250,230,0)');ctx.fillStyle=g;ctx.fillRect(-.32*w,-G.yS,.025*w,G.yS-G.base);
    for(let k=1;!compact&&k<=G.cap;k++){
      const y=-(G.base+k*G.u);ctx.lineWidth=1;ctx.strokeStyle='rgba(80,68,51,.45)';ctx.beginPath();ctx.moveTo(-.48*w,y+1);ctx.lineTo(-.36*w,y+1);ctx.moveTo(.48*w,y+1);ctx.lineTo(.36*w,y+1);ctx.stroke();ctx.lineWidth=1.5;ctx.strokeStyle='rgba(255,253,239,.85)';ctx.beginPath();ctx.moveTo(-.48*w,y);ctx.lineTo(-.36*w,y);ctx.moveTo(.48*w,y);ctx.lineTo(.36*w,y);ctx.stroke();
    }
    ctx.drawImage(im,24,4,224,40,-.44*w,-G.H,.88*w,.10*w);
    ctx.beginPath();ctx.ellipse(0,-G.H+.03*w,.38*w,.03*w,0,0,TAU);ctx.fillStyle='rgba(70,65,45,.13)';ctx.fill();
  };
  const assetSprite=(id,G)=>{
    const k='painted:'+id+G.w;let s=VC.seal.get(k);if(s)return s;
    const f=M.frames[id],scale=G.w/256,w=f.rect[2]*scale,h=f.rect[3]*scale;
    s={c:atSize(id,w,h),x:-f.anchor[0]*scale,y:-f.anchor[1]*scale,w,h};VC.seal.set(k,s);return s;
  };
  corkSprite=function(G){return assetSprite('seal_cork',G);};
  tagSprite=function(G){return assetSprite('seal_tag',G);};
  twineSprite=function(G){const s=assetSprite('seal_twine',G);return {...s,y:s.y-G.yS-.04*G.w};};
  miniJar=function(ic,f){
    const G=jarGeom(ic.w*.92,3),w=G.w,fillH=3*G.u;
    ctx.save();ctx.translate(ic.x,ic.bottom-ic.h*.02);ctx.scale(1,ic.h*.86/G.H);
    paintGlassBack(G);
    ctx.save();sandClip(G);ctx.clip();
    const band=(muted,progress)=>{
      const tex=sandTex(ic.c,Math.max(8,w*.65),muted),height=fillH*progress;
      setPat(tex,-w/2,-G.base-fillH);ctx.fillStyle=tex.pat;
      ctx.fillRect(-G.iw/2,-G.base-height,G.iw,height);
      const light=ctx.createLinearGradient(-w/2,0,w/2,0);
      light.addColorStop(0,'rgba(45,31,12,.22)');light.addColorStop(.35,'rgba(255,252,234,.1)');light.addColorStop(.55,'rgba(255,252,234,0)');light.addColorStop(1,'rgba(45,31,12,.25)');
      ctx.fillStyle=light;ctx.fillRect(-G.iw/2,-G.base-height,G.iw,height);
      ctx.strokeStyle=hexA((muted?mutedColours(ic.c):COLOURS[ic.c]).light,.75);ctx.lineWidth=Math.max(.7,.025*w);
      ctx.beginPath();ctx.moveTo(-G.iw/2,-G.base-height);ctx.quadraticCurveTo(0,-G.base-height-.035*w,G.iw/2,-G.base-height);ctx.stroke();
    };
    if(f<1)band(true,1);if(f>0)band(false,f);ctx.restore();
    paintGlassFront(G,true);
    // An undo taking the seal off (VIS-33): boardCork(c) 1 -> 0, the little cork lifts and fades while the sand drains.
    const ck=f>=1?1:typeof boardCork==='function'?boardCork(ic.c):0;
    if(ck>0){
      ctx.save();if(ck<1)ctx.globalAlpha*=ck*ck;ctx.translate(0,-G.H+.03*w-(1-ck)*.5*w);blit(assetSprite('seal_cork',G));ctx.restore();
      // The front of the rolled rim overlaps the inserted cork, as on the full-size souvenir.
      const im=cut('jar_glass');ctx.drawImage(im,24,25,224,12,-.44*w,-G.H+.055*w,.88*w,.03*w);
    }
    ctx.restore();
  };
  const nine=(id,x,y,w,h,tall=false)=>{
    const im=cut(id);if(!im)return;
    const sx=[0,40,im.width-40,im.width],sy=[0,40,im.height-40,im.height],edge=Math.min(18,w*.14,h*.36),v=Math.min(12,h*.24),dx=[x,x+edge,x+w-edge,x+w],dy=[y,y+v,y+h-v,y+h];
    for(let r=0;r<3;r++)for(let c=0;c<3;c++)ctx.drawImage(im,sx[c],tall&&r===1?64:sy[r],sx[c+1]-sx[c],tall&&r===1?4:sy[r+1]-sy[r],dx[c],dy[r],dx[c+1]-dx[c],dy[r+1]-dy[r]);
  };
  drawBoard=function(L){
    const icons=boardIcons(L);if(!icons.length)return;
    const B=L.board,first=icons[0],pad=Math.max(10,first.w*.75),x0=Math.min(...icons.map(q=>q.x))-first.w/2-pad,x1=Math.max(...icons.map(q=>q.x))+first.w/2+pad,y0=B.y+B.h*.04,y1=B.y+B.h*.96;
    // Twisted rope stays sharp at 2–3 px; the board and both mini-jar layers are painted.
    // The finale's big souvenir board (B.finale) stands on the stand instead of hanging: no ropes, a soft contact shadow.
    if(B.finale){ctx.save();ctx.fillStyle='rgba(60,38,18,.22)';ctx.beginPath();ctx.ellipse((x0+x1)/2,y1+3,(x1-x0)*.5,Math.max(4,(y1-y0)*.06),0,0,TAU);ctx.fill();ctx.restore();}
    else for(const x of [x0+12,x1-12]){
      ctx.strokeStyle='#8A6B4A';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,L.aH-6);ctx.lineTo(x,y0+7);ctx.stroke();
      ctx.save();ctx.setLineDash([1.3,2.2]);ctx.strokeStyle='#E0CFAB';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x-.25,L.aH-6);ctx.lineTo(x-.25,y0+7);ctx.stroke();ctx.restore();
    }
    if(B.rows>1)ctx.drawImage(cut('board_plank_2row'),x0,y0,x1-x0,y1-y0);
    else nine('board_plank',x0,y0,x1-x0,y1-y0);
    const fillOf=B.fill||boardFill;icons.forEach(ic=>miniJar(ic,fillOf(ic.c)));
    if(!B.finale&&S.state==='win'&&S.ovT>.5&&S.ovT<.9){
      const k=(S.ovT-.5)/.4,x=lerp(x0-20,x1+20,k);ctx.save();rrect(x0,y0,x1-x0,y1-y0,7);ctx.clip();ctx.fillStyle=hexA('#fff7df',.35*Math.sin(k*Math.PI));ctx.beginPath();ctx.moveTo(x-8,y1);ctx.lineTo(x+4,y1);ctx.lineTo(x+18,y0);ctx.lineTo(x+6,y0);ctx.closePath();ctx.fill();ctx.restore();
    }
  };
  woodToken=function(r,scale,alpha,icon,dis){
    const vertical=r.h>r.w*1.1,pill=r.w>r.h*1.1||vertical,id=pill?(vertical?'ui_token_pill_v':'ui_token_pill_h'):'ui_token_round';
    const x=r.x+r.w/2,y=r.y+r.h/2,u=Math.min(r.w,r.h)/52;
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.globalAlpha=alpha;
    const token=atSize(id,r.w,r.h);
    ctx.save();ctx.shadowColor='rgba(60,35,15,.24)';ctx.shadowBlur=3;ctx.shadowOffsetY=2;
    if(dis)ctx.filter='brightness(.84) saturate(.78)';ctx.drawImage(token,-r.w/2,-r.h/2,r.w,r.h);ctx.restore();
    const glyph=(name,gx,gy,size,opacity=1)=>{
      ctx.save();ctx.globalAlpha=alpha*(dis?.38:1)*opacity;ctx.drawImage(atSize(name,size,size),gx-size/2,gy-size/2,size,size);ctx.restore();
    };
    if(pill){
      let nudge=0;if(VIS.jamT>.1){const k=clamp01((VIS.jamT-.1)/.4),ph=((VIS.jamT-.1)%.9)/.9;nudge=-3*u*k*(.5-.5*Math.cos(ph*TAU));}
      glyph('icon_undo',vertical?0:-r.w/2+26*u+nudge,vertical?-r.h/2+26*u+nudge:0,27*u);
      for(let k=0;k<TUNING.undos;k++){
        const sx=vertical?0:-r.w/2+(62+k*21)*u,sy=vertical?-r.h/2+(62+k*21)*u:2*u,full=k<S.undos,pop=VIS.scoop&&VIS.scoop.k===k?Math.max(0,1.2*(1-VIS.scoop.t/.15)):0;
        if(full)glyph('icon_scoop_full',sx,sy,23*u);
        else{glyph('icon_scoop_empty',sx,sy,23*u,.55);if(pop>0)glyph('icon_scoop_full',sx,sy,23*u*pop);}
      }
    }else glyph(r===L.nextBtn?'icon_next':'icon_restart',0,0,(r===L.nextBtn?31:30)*u);
    ctx.restore();
  };
  // The finale's replay token: the painted round token and restart arrow around a "1" (code draws numbers): start again at 1.
  replayToken=function(r,scale,alpha){
    const x=r.x+r.w/2,y=r.y+r.h/2,u=Math.min(r.w,r.h)/52;
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.globalAlpha=alpha;
    ctx.save();ctx.shadowColor='rgba(60,35,15,.28)';ctx.shadowBlur=4;ctx.shadowOffsetY=2;ctx.drawImage(atSize('ui_token_round',r.w,r.h),-r.w/2,-r.h/2,r.w,r.h);ctx.restore();
    const g=38*u;ctx.drawImage(atSize('icon_restart',g,g),-g/2,-g/2,g,g);
    ctx.font=`900 ${Math.round(15*u)}px system-ui, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='rgba(80,45,18,.45)';ctx.fillText('1',.6*u,1.8*u);ctx.fillStyle='#F7EBD0';ctx.fillText('1',0,.8*u);
    ctx.restore();
  };
  drawHand=function(L){
    const m=handMove();if(!m||S.anim)return;
    let i,c;if(S.sel===m[0]){i=m[1];c=(S.t%1)/.6;}else if(S.sel<0){const q=S.t%1.6;i=q<.8?m[0]:m[1];c=(q%.8)/.6;}else return;
    const J=L.jars[i],s=Math.max(22,J.w*.42),press=c>.35&&c<.6?1:0,x=J.cx+J.w*.08,y=J.bottom-J.G.H*.45+press*4;
    if(c>.45&&c<1){const k=(c-.45)/.55;ctx.strokeStyle=hexA('#fffaf0',.85*(1-k));ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,s*(.15+.5*k),0,TAU);ctx.stroke();}
    ctx.save();ctx.translate(x,y);ctx.rotate(-.32);ctx.scale(press?.94:1,press?.94:1);
    const w=.88*s,h=1.23*s;ctx.drawImage(atSize('ui_hand',w,h),-.42*w,0,w,h);ctx.restore();
  };
  star=function(x,y,r,col,al){
    const size=Math.max(2,Math.round(r*2*DPR)),key=col+':'+size;
    let im=tintedStars.get(key);if(!im){
      const original=atSize('fx_sparkle',size/DPR,size/DPR),c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');g.drawImage(original,0,0,size,size);
      if(col!=='#FFFFFF'){g.globalCompositeOperation='multiply';g.fillStyle=col;g.fillRect(0,0,size,size);g.globalCompositeOperation='destination-in';g.drawImage(original,0,0,size,size);}tintedStars.set(key,im=c);
    }
    const a0=ctx.globalAlpha;ctx.globalAlpha=a0*al;ctx.drawImage(im,x-r,y-r,r*2,r*2);ctx.globalAlpha=a0;   // keeps the caller's alpha (a fading jar)
  };
  drawNell=function(L){
    let mood=nellMood(),id='nell_'+mood;
    const N=L.nell,NL=VIS.nl||{},target=nellTarget(L,mood);let gx=target?Math.sign(target.x-N.cx):0;
    VIS.gx+=(gx-VIS.gx)*.25;
    if(mood==='watching'&&has('nell_watch_'+(VIS.gx<-.35?'l':VIS.gx>.35?'r':'c')))id='nell_watch_'+(VIS.gx<-.35?'l':VIS.gx>.35?'r':'c');
    if(mood==='idle'&&NL.glanceT>0&&has('nell_glance'))id='nell_glance';
    if(!['win','delighted'].includes(mood)&&nellBlinking()&&has(id+'_blink'))id+='_blink';
    if(mood==='win'&&M.clips['nell.clap']&&clipReady(M.clips['nell.clap'])){const clip=M.clips['nell.clap'],t=(((S.state==='win'?S.ovT-.12:S.t)%1.4+1.4)%1.4)*1000;let at=0,cid=clip.holdFrame;for(let i=0;i<clip.frames.length;i++){at+=clip.durationsMs[i];if(t<at){cid=clip.frames[i];break;}}if(has(cid))id=cid;}
    const f=M.frames[id],scale=N.u/f.sourceHeadWidth,sw=f.rect[2]*scale,sh=f.rect[3]*scale;
    let bounce=0;
    if(mood==='delighted')bounce=-.04*N.u*Math.abs(Math.sin((.9-Math.max(0,VIS.delight))/.45*Math.PI));
    const breath=.005*Math.sin(S.t*TAU/3.2),t=Math.max(5,.012*Math.max(W,H)),x1=L.port?W:N.panelR+2;
    // Counter first: painted folded arms and hands rest over its upper edge.
    {const im=cut('bg_counter');ctx.drawImage(im,0,0,im.width,im.height*.08,0,N.counterY-t*.4,x1,t);}
    const im=atSize(id,sw,sh);
    ctx.save();ctx.translate(N.cx,N.counterY+bounce);ctx.scale(1,1+breath);ctx.drawImage(im,-f.anchor[0]*scale,-f.anchor[1]*scale,sw,sh);ctx.restore();
    if(mood==='win'){
      const ct=((S.state==='win'?S.ovT-.12:S.t)%1.4+1.4)%1.4,since=ct>=.45?ct-.45:ct>=.15?ct-.15:9;
      if(since<.12){ctx.save();ctx.strokeStyle=hexA('#E0A93B',.9*(1-since/.12));ctx.lineWidth=1.7;ctx.lineCap='round';const x=N.cx,y=N.counterY-.95*N.u;[-1.3,-.8,.8,1.3].forEach(a=>{a-=Math.PI/2;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*.23*N.u,y+Math.sin(a)*.23*N.u);ctx.lineTo(x+Math.cos(a)*.38*N.u,y+Math.sin(a)*.38*N.u);ctx.stroke();});ctx.restore();}
    }
  };
  // Scene pieces index.html composes (sea, clouds, awning, counter face, post).
  window.SJ_PAINT = {
    cloud(x,y,w,q=0){draw(q?'cloud_b':'cloud_a',x-w*.55,y-w*.32,w*1.1,w*.44);},
    awning(L){   // the tiles go to a layer first so the awning casts one soft contact shadow (alpha-shaped, as the scallops)
      const sw=.09*Math.min(W,H),im=cut('awning_tile'),o=offscreen(W,L.aH+18);
      withCtx(o.g,()=>{for(let x=0;x<W;x+=2*sw)ctx.drawImage(im,x,-L.aH*.22,2*sw,L.aH*1.22);});
      ctx.save();ctx.shadowColor='rgba(60,40,20,0.16)';ctx.shadowBlur=3;ctx.shadowOffsetY=2;ctx.drawImage(o.c,0,0,W,L.aH+18);ctx.restore();
    },
    sea(L){
      const B=sceneBands(L),im=cut('bg_seaview'),end=L.port?L.nell.counterY:H,scale=Math.max(B.skyX1/im.width,(B.beach-B.sea)/(.20*im.height)),sw=B.skyX1/scale,sx=(im.width-sw)/2,y=B.sea-.565*im.height*scale,bottom=y+im.height*scale;
      ctx.save();ctx.beginPath();ctx.rect(0,0,B.skyX1,end);ctx.clip();ctx.drawImage(im,sx,0,sw,im.height,0,y,B.skyX1,im.height*scale);
      if(bottom<end)ctx.drawImage(im,sx,im.height-80,sw,80,0,bottom,B.skyX1,end-bottom);ctx.restore();
    },
    counterFace(x,y,w,h){const im=cut('bg_counter'),scale=w/im.width,sh=Math.min(im.height*.8,h/scale);ctx.drawImage(im,0,im.height*.1,im.width,sh,x,y,w,h);},
    post(x,y,w,h){fill('bg_post',x,y,w,h,w,w*16);},
  };
  // Loader, in two waves; a page counts once it is loaded AND decoded. A failed page is retried after 0.5, 1, 2, 4 s, then
  // every 5 s for as long as it takes (nothing is ever drawn in its place).
  // Wave 1 (SJ_ART_READY, gates gameReady): every page needed to draw and play: scene, board, glass, sand, UI, seals and Nell's
  // base page (nell.webp: idle, watching, delighted, win). The loading screen stays until all of them are in.
  // Wave 2 (SJ_ART_COMPLETE, after wave 1, while the player plays): Nell's variant pages (blinks, gazes, the 4 clap pages).
  // Until a variant page is in, drawNell uses her base painted frame for that pose (never code art); see `has` / clapReady.
  const RETRY_MS=[500,1000,2000,4000],RETRY_EVERY=5000;
  const LATER=/^nell_(blinks|gazes|gazes_blink|clap_\d+)$/;
  const all=Object.entries(M.pages),first=all.filter(([n])=>!LATER.test(n)),later=all.filter(([n])=>LATER.test(n));
  const total=first.reduce((a,[,p])=>a+(p.bytes||1),0);let loaded=0;
  // progress / loaded / total describe wave 1 (what the loading screen waits for); complete = wave 2 is in as well.
  const V=window.SJ_VISUAL={manifest:M,pages,errors,ready:false,complete:false,progress:0,loaded:0,total:first.length,later:later.map(([n])=>n)};
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const load=async(name,p,count)=>{
    for(let attempt=0;;attempt++){
      try{
        const im=new Image();im.decoding='async';im.src='art/'+p.file+(attempt?'?retry='+attempt:'');
        if(im.decode)await im.decode();else await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;});
        if(!im.naturalWidth)throw new Error('empty image');
        pages[name]=im;if(count){loaded+=p.bytes||1;V.loaded++;V.progress=loaded/total;}return;
      }catch(e){errors.push(name+' attempt '+(attempt+1));await wait(attempt<RETRY_MS.length?RETRY_MS[attempt]:RETRY_EVERY);}
    }
  };
  const wave=(list,count,n)=>{let next=0;const worker=async()=>{while(next<list.length){const[k,p]=list[next++];await load(k,p,count);}};
    return Promise.all(Array.from({length:Math.min(n,list.length)},worker));};
  window.SJ_ART_READY=wave(first,true,4).then(()=>{
    TEX.clear();BG=null;AW=null;VC.key='';V.progress=1;V.ready=true;
  });
  // Wave 2 starts once the game is playable, 2 at a time so a slow link keeps some room for the player's first moves.
  window.SJ_ART_COMPLETE=window.SJ_ART_READY.then(()=>wave(later,false,2)).then(()=>{V.complete=true;});
  return window.SJ_ART_READY;
};
