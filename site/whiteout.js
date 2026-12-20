// A deliberately over-the-top, one-shot blizzard for the test site.
// Everything is drawn locally; no fonts, image requests, sounds or date changes.
(function(win,doc){
  'use strict';
  const dialog = doc.getElementById('whiteout'), viewport = dialog.querySelector('canvas');
  // The train at the platform and the landscape are still for most of this
  // scene. Put just the moving flakes on a smaller transparent surface.
  const air = doc.createElement('canvas');
  air.style.pointerEvents = 'none';
  air.setAttribute('aria-hidden','true');
  viewport.after(air);
  const flakes = air.getContext('2d');
  const clear = doc.getElementById('clearSnow'), motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const pi = Math.PI, clamp = n=>Math.max(0,Math.min(1,n)), smooth=n=>n*n*(3-2*n);
  let c, scene, train, mask, scale, w, h, rail, unit, last, leaving, elapsed;
  let dust, strokes, pointer, lastPoint, resizePending, sceneDirty, reduced, raf = 0;
  let seed, slowScale;
  function rnd() { seed = (1664525*seed + 1013904223)>>>0; return seed / 4294967296; }
  function surface(width,height) {
    const el = doc.createElement('canvas');
    el.width = Math.ceil(width); el.height = Math.ceil(height);
    return el;
  }
  function gradient(x,y,x1,y1,stops) {
    const g=c.createLinearGradient(x,y,x1,y1);
    stops.forEach(([at,col])=>g.addColorStop(at,col));
    return g;
  }
  function box(x,y,a,b,color) {
    c.fillStyle=color; c.fillRect(x,y,a,b);
  }
  function oval(x,y,a,b,color) {
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,a,b,0,0,pi*2); c.fill();
  }
  function point(x,y,r,color) { oval(x,y,r,r,color); }
  function glow(x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    box(x-r,y-r,2*r,2*r,g);
  }
  function shape(coordinates,color,strokeWidth) {
    c.beginPath();
    for(let i=0;i<coordinates.length;i+=2) {
      if(i) c.lineTo(coordinates[i],coordinates[i+1]);
      else c.moveTo(coordinates[0],coordinates[1]);
    }
    if(strokeWidth) {c.strokeStyle=color; c.lineWidth=strokeWidth; c.stroke();}
    else {c.closePath(); c.fillStyle=color; c.fill();}
  }
  function fir(x,y,height,ink,snow) {
    c.save(); c.translate(x,y); c.scale(height/100,height/100);
    box(-2,-30,4,30,ink);
    for(let i=0;i<6;i++) {
      const t=-100+11*i, r=7+i*2.7;
      const bottom=t+22+i*3;
      shape([0,t,-r,bottom,-r*.55,bottom-3,-r*.62,bottom+1,1,bottom-4,r*.61,bottom,r*.55,bottom-3,r,bottom],ink);
      if(snow) {
        const d=bottom-7-rnd()*4;
        shape([-r*.81,d+4,-r*.23,t+4,r*.18,t+8,r*.62,d-1,r*.14,d-4,-r*.31,d+2,-r*.21,d-3],snow);
      }
    }
    c.restore();
  }
  function sky() {
    box(0,0,w,h,gradient(0,0,0,rail,[
      [0,'#06162f'],[.36,'#12356a'],[.65,'#286194'],[.87,'#6895bf'],[1,'#cedff5']
    ]));
    // Two ribbons of northern lights have luminous lower edges fading into the sky.
    c.save();
    c.globalCompositeOperation='screen';
    for(let band=0; band<2; band++) {
      const green=band===0;
      for(let x=-15;x<w*1.1;x+=2) {
        const u=x/w, y=h*(.26+.083*Math.sin(u*6+band*2.4)+.036*Math.sin(u*11+band*3));
        const extent=h*(.12+rnd()*.12), lean=w*.055;
        const col=gradient(x,y-extent,x,y,[[0,'#60fff200'],[.66,green?'#4ef5bd77':'#a79afa60'],[.98,green?'#70ffddcb':'#b8a1ff90'],[1,'#acffff00']]);
        c.globalAlpha=(.18+.32*rnd())*Math.min(1,Math.abs(u-.5)*3+.14);
        shape([x,y,x+2.8,y,x+lean+2.6,y-extent,x+lean,y-extent],col);
      }
    }
    c.restore();
    for(let i=0;i<w*h/3500;i++){
      const x=rnd()*w,y=rnd()*.46*h;
      c.globalAlpha=.3+rnd()*.55;
      point(x,y,.38+rnd()*.84,'#ecfbff');
      if(i%11===0) {
        glow(x,y,8,'#cfedff80');
        box(x-.55,y-3.5,1.1,7,'#fff'); box(x-2.5,y-.45,5,.9,'#fff');
      }
    }
    c.globalAlpha=1;
    const r=Math.min(w*.052,h*.047), mx=w*.14, my=h*.116;
    glow(mx,my,r*3.2,'#9ccfff55');
    c.beginPath();
    c.arc(mx,my,r,-.15*pi,1.38*pi);
    c.bezierCurveTo(mx-r*.7,my+r*.23,mx+r*.41,my+r*.62,mx+.89*r,my-r*.45);
    c.closePath(); c.fillStyle='#ffeed1'; c.fill();
    for(let b=0;b<3;b++){
      const ridge=[];
      for(let x=-6;x<w+10;x+=5){
        const y=rail-h*(.198-b*.042+.023*Math.sin(x/w*7+b*4)+.026*Math.cos(x/w*14+b*2)+rnd()*.005);
        ridge.push(x,y);
      }
      shape([...ridge,w,h,0,h],['#769cc3','#507ba9','#325782'][b]);
    }
    for(let b=0;b<2;b++) {
      for(let x=0;x<w+20;x+=2+rnd()*6){
        const y=rail-h*(.073-b*.027+.013*Math.sin(x/w*15+b));
        fir(x,y,(.04+rnd()*.052)*h,b?'#23466d':'#31577e');
      }
    }
    // A few distant windows catch the station lights.
    for(let i=0;i<w/7;i++){
      const x=rnd()*w, y=rail-h*(.067+rnd()*.022);
      if(i%4===0)glow(x,y,8,'#ffb04a66');
      box(x,y,1+rnd()*2,1.4,i%2?'#ffcd72':'#ffe6b4');
    }
  }
  function station() {
    const s = Math.min(w/490,h/470);
    const night='#172f50', light='#ffce78';
    c.save(); c.translate(w*.82,rail-.042*h); c.scale(s,s);
    c.lineJoin='round';
    box(-99,-63,198,62,'#334d70');
    box(-99,-59,198,4,'#203753');
    shape([-112,-61,-89,-89,89,-89,112,-61],'#1b3754');
    shape([-112,-64,-89,-91,89,-91,112,-64,93,-65,74,-74,-74,-74,-90,-65],'#c4ddf0');
    for(let j=-4;j<=4;j++){
      const x=j*21;
      if(Math.abs(j)<2)continue;
      box(x-7,-50,14,32,night);
      box(x-5,-48,10,26,light); box(x-.6,-48,1.2,27,night);
      box(x-5,-40,10,1.4,night); box(x-8,-20,16,2,'#c6def2');
      glow(x,-33,17,'#ffb33e50');
    }
    shape([-35,0,-35,-101,0,-127,35,-101,35,0],'#446789');
    shape([-40,-96,-35,-108,0,-133,35,-108,40,-96,0,-122],'#1b3555');
    shape([-42,-102,0,-135,42,-102,33,-103,0,-127,-32,-103],'#d2e7fb');
    box(-36,-67,72,3,'#c1d9e8');
    point(0,-95,15,'#152c47'); point(0,-95,12,'#ffefb6');
    for(let i=0;i<12;i++) point(9.8*Math.sin(i*pi/6),-95+9.8*Math.cos(i*pi/6),.82,night);
    shape([-5,-99,0,-95,1,-103],night,1.7);
    box(-29,-60,58,18,night);
    c.fillStyle='#f8fcff'; c.font='bold 11px system-ui, sans-serif'; c.textAlign='center';
    c.fillText('У Х Т А',0,-47);
    box(-15,-37,30,37,night);
    for(let j=-1;j<2;j+=2)box(j*7-5,-34,10,29,'#ffe0a2');
    shape([-115,-4,-27,-8,108,-5,119,4,-117,4],'#d7eaff');
    c.restore();
  }
  function snowman() {
    const s = Math.min(w/505,h/568);
    if(h<310 || w<310)return;
    c.save(); c.translate(w*(w<400 ? .123 : .146),h*.949); c.scale(s,s);
    const coal='#173858',carrot='#f18327',cream='#ffedaf';
    const snow=gradient(-36,-20,32,-21,[[0,'#93c4e6'],[.46,'#e1f3ff'],[.88,'#fff']]);
    oval(4,0,50,5,'#8ebad470');
    shape([-17,-31,-40,-49,-44,-63],coal,3);
    shape([-40,-49,-48,-51],coal,2);
    shape([17,-31,39,-53,43,-68],coal,3);
    shape([39,-53,52,-58],coal,2);
    shape([41,-60,36,-66],coal,2);
    oval(0,-22,32,28,snow); point(0,-62,21,snow);
    for(let i=0;i<3;i++) point(10,-33+i*11,2.4,coal);
    shape([-22,-47,-4,-44,17,-49,21,-40,4,-35,-22,-38,-30,-24,-42,-26,-29,-44],'#c52c3b');
    shape([-36,-30,-26,-27],cream,2.5);
    shape([-21,-43,1,-40,19,-45],cream,2.8);
    c.save(); c.translate(-3,-74); c.rotate(-.16);
    oval(0,-3,20,15,coal);box(-22,-7,44,10,'#ca3342');
    box(-21,-4,42,2,cream);point(0,-21,6,'#effaff');c.restore();
    point(0,-62,2.25,coal);point(14,-63,2.25,coal);
    point(-6,-57,2.9,'#ffb49a');
    shape([6,-61,27,-59,6,-56],carrot);
    for(let i=0;i<5;i++) point(1+i*3,-54+Math.sin(i*pi/4)*2,1.1,coal);
    oval(1,3,41,5,'#eaf7ff');
    c.restore();
  }
  function landscape() {
    sky();
    box(0,rail-.067*h,w,h,gradient(0,rail-.067*h,0,h,[[0,'#759fc6'],[.42,'#e1f4ff'],[1,'#a8cbea']]));
    station();
    const land = Math.min(w*.82,h);
    for(const [x,size] of [[.017,.33],[.094,.25],[.135,.19],[.24,.13],[.99,.28],[.94,.17],[.61,.14]]) {
      fir(x*w,rail-.04*h,size*land,'#123857','#abcfe9');
    }
    // Platform lamps, festoon lights and their wires.
    let prev=null;
    const poles=Math.max(2,Math.round(w/(h*.32)));
    for(let i=0;i<poles;i++) {
      const x=w*(.045+i*.91/(poles-1)), y=rail-.158*h;
      if(prev!==null) {
        c.beginPath(); c.moveTo(prev,y); c.quadraticCurveTo((x+prev)/2,y+h*.06,x,y);
        c.strokeStyle='#1c405d'; c.lineWidth=1.2; c.stroke();
        const n=Math.max(8,Math.ceil((x-prev)/22));
        for(let j=1;j<n;j++){
          const u=j/n,bx=prev+(x-prev)*u,by=y+h*.12*u*(1-u)+2;
          const tone=['#ffc478','#f45e66','#7cf2d7','#fdeb83'][j%4];
          glow(bx,by,7,tone+'9c'); point(bx,by,1.8,tone);
        }
      }
      box(x-1.6,y,3.2,.15*h,'#1c344f');
      glow(x,y,23,'#ffd582aa'); point(x,y,4.2,'#ffe2a0');
      shape([x-7,y-3,x,y-9,x+7,y-3],'#163453');
      shape([x-6,y-5,x,y-10,x+6,y-5],'#e1f5ff');
      prev=x;
    }
    oval(w*.47,rail,w*.6,h*.022,'#5882a8');
    for(let x=-12;x<w+10;x+=13*unit)box(x,rail+2*unit,7*unit,6*unit,'#516d89');
    box(0,rail,w,3*unit,'#193650'); box(0,rail-1.1*unit,w,1.3*unit,'#dfecfd');
    for(let j=0;j<4;j++) {
      const y=rail+h*(.013+j*.049);
      c.fillStyle=gradient(0,y-h*.008,0,y+h*.11,[[0,'#f8feff'],[.58,'#cae6fb'],[1,'#b7d6ef']]);
      c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w+7;x+=6)c.lineTo(x,y+h*(.011*Math.sin(10*x/w+4*j)+.007*Math.cos(21*x/w+6*j)));
      c.lineTo(w,h);c.fill();
    }
    for(let i=0; i<w*.21; i++){
      const x=rnd()*w,y=rail+.026*h+rnd()*.34*h;
      oval(x,y,1+rnd()*2,.8,rnd()>.5?'#ffffffb5':'#88acc83a');
    }
    for(const [x,size] of [[-.009,.32],[.045,.21],[.09,.13],[1.01,.36],[.956,.23],[.895,.167]]) {
      fir(w*x,h*.986,land*size,'#24486a','#f0faff');
    }
    oval(w*.13,h*1.02,w*.27,.064*h,'#e8f7ff');
    oval(w*.94,h*1.04,w*.34,.083*h,'#f8fcff');
    snowman();
  }
  function carriage() {
    const ink='#102944';
    box(0,-29,161,13,ink);
    box(0,-67,155,43,'#dae5ed');
    box(0,-63,155,24,'#243d57');
    box(0,-32,155,6,'#cf3e43');
    shape([0,-66,0,-70,146,-70,155,-65,155,-62,0,-63],'#68829b');
    shape([0,-71,121,-72,148,-71,153,-67,116,-68,72,-66,0,-67],'#e1f4ff');
    for(let i=0;i<8;i++){
      const x=6+16*i;
      box(x,-58,11,14,i%3 ? '#ffcc7b':'#f9e1a3');
      box(x,-58,11,3,'#da8844');
      glow(x+6,-51,12,'#ffc5546b');
      if(i%3===1) {point(x+5,-49,2.4,ink); oval(x+5,-44,4,3,ink);}
    }
    box(135,-63,14,39,'#687e92');box(138,-57,8,13,'#ffe4a3');
    for(const x of [18,36,117,135]) {point(x,-9,9,ink);point(x,-9,5,'#4c657e');point(x,-9,2,ink);}
    box(4,-14,44,5,'#263f59');box(107,-14,42,5,'#263f59');
  }
  function engine() {
    const ink='#0b2138', metal='#46627d', paint='#dd4140', cream='#ffefc2';
    // The vehicle is painted in local units, with the snowplough tip at (0,0).
    for(let i=1;i<=(w/unit+200)/161;i++) {
      c.save(); c.translate(-188-i*161,0); carriage(); c.restore();
    }
    box(-190,-26,163,10,ink); box(-128,-17,50,12,'#1b3856');
    for(const x of [-159,-138,-75,-54]) {
      point(x,-10,10,ink);point(x,-10,7,metal);point(x,-10,5,'#1b3856');point(x,-10,2.5,'#7d98af');
    }
    for(const x of [-173,-89]) {
      box(x,-16,48,4,'#526780');
      box(x+9,-11,31,3,'#96acbf');
    }
    // Raised collector, roof vents and packed snow.
    shape([-145,-75,-118,-92,-144,-102,-164,-92,-145,-75],ink,2.5);
    shape([-159,-103,-126,-103],metal,3);shape([-158,-105,-127,-105],cream,1.3);
    box(-176,-80,91,9,ink);
    box(-166,-86,10,7,metal); box(-119,-86,11,7,metal);
    shape([-188,-27,-188,-68,-175,-76,-48,-76,-24,-65,-14,-44,-14,-25,-33,-19,-179,-19],paint);
    shape([-187,-69,-178,-77,-48,-77,-23,-66,-30,-62,-184,-64],'#9c2635');
    shape([-188,-69,-178,-78,-71,-79,-39,-76,-26,-68,-46,-71,-123,-71,-153,-69,-173,-71],'#f4fcff');
    box(-188,-61,116,22,'#ac303b');
    for(let x=-169;x<-99;x+=7) {
      box(x,-59,4,17,'#591e30');
      box(x,-59,1.4,17,'#f77555');
    }
    box(-184,-58,9,27,'#832335'); box(-182,-56,5,11,'#ffe697');
    shape([-188,-35,-98,-35,-79,-46,-18,-46,-15,-39,-78,-39,-98,-29,-188,-29],cream);
    shape([-188,-26,-48,-26,-15,-32,-14,-22,-185,-19],ink);
    box(-95,-63,18,35,'#9b2936'); box(-92,-60,12,16,ink);box(-90,-58,8,12,'#ffb953');
    box(-95,-37,18,6,cream);
    shape([-72,-67,-30,-67,-18,-45,-72,-45],ink);
    box(-69,-64,21,15,'#ffcf76');
    shape([-45,-64,-32,-64,-23,-48,-45,-48],'#ffe7ab');
    shape([-39,-63,-34,-63,-28,-49,-32,-49],'#fff4d5');
    point(-57,-56,3,ink);oval(-57,-49,5,4,ink);
    shape([-57,-51,-50,-49],ink,2);
    // Snow-clearing wedge, diagonal warning stripes and a headlamp.
    shape([-42,-4,-27,-28,-17,-26,0,-3,-5,-1],ink);
    shape([-30,-21,-17,-24,-3,-5,-32,-5],'#e74636');
    shape([-18,-22,-24,-21,-32,-9,-32,-5,-28,-5],'#ffca4f');
    shape([-13,-17,-9,-13,-15,-5,-22,-5],'#ffca4f');
    shape([-2,-5,-31,-5,-34,-2,-1,-2],'#abc9db');
    box(-25,-39,12,5,'#fedb73'); point(-29,-68,4.7,ink);point(-28,-68,3.2,'#fffada');
    glow(-29,-67,17,'#fff5b4b5'); glow(-17,-36,18,'#ffda78bb');
    for(let x=-163;x<-105;x+=10)point(x,-68,1.65,x%4===-3?'#ffc363':'#8af9db');
  }
  function rebuild() {
    w=dialog.clientWidth; h=dialog.clientHeight;
    if(!w||!h)return false;
    slowScale=win.UTGTSnow.scaleGuard();
    dialog.classList.remove('fast-scale','wiping');
    scale=Math.min(win.devicePixelRatio || 1,2,Math.sqrt(1500000/(w*h)));
    viewport.width=Math.ceil(w*scale); viewport.height=Math.ceil(h*scale);
    const density=Math.min(1, Math.sqrt(700000/(w*h)));
    air.width=Math.ceil(w*density); air.height=Math.ceil(h*density);
    flakes.setTransform(air.width/w,0,0,air.height/h,0,0);
    rail=h*.625;
    unit=Math.min(w/395,h/562);
    seed=74747;
    scene=surface(viewport.width,viewport.height);
    c=scene.getContext('2d'); c.scale(scale,scale);
    landscape();
    train=surface((w+5)*scale,110*unit*scale);
    c=train.getContext('2d');
    c.setTransform(unit*scale,0,0,unit*scale,train.width-1,train.height);
    engine();
    mask=surface(viewport.width,viewport.height);
    c=mask.getContext('2d'); c.scale(scale,scale); c.lineCap=c.lineJoin='round';
    strokes=0; lastPoint=pointer=null;
    dust=Array.from({length:Math.min(530,Math.round(125+w*h/3000))},()=>{
      const z=rnd();
      return {x:rnd()*w,y:rnd()*h,r:.52+z*z*2.35,v:35+z*99,phase:rnd()*6.28};
    });
    c=viewport.getContext('2d');
    resizePending=false; sceneDirty=true;
    return true;
  }
  function paintStation(t,enter,exit) {
    const travelled=smooth(exit);
    const x=w*(.65+1.43*exit*exit);
    c.setTransform(scale,0,0,scale,0,0);
    c.clearRect(0,0,w,h);
    c.save();
    // Snow rolls up the screen in gusts instead of switching on a white panel.
    if(enter<1 && !exit) {
      const crest=h*(1.09-enter*1.23);
      c.beginPath();c.moveTo(0,h);
      for(let u=0;u<=w+7;u+=6) {
        const y=crest+h*(.043*Math.sin(10*u/w+t*5)+.028*Math.cos(21*u/w-t*8));
        c.lineTo(u,y);
      }
      c.lineTo(w,h);c.closePath();c.clip();
    }
    c.drawImage(scene,0,0,w,h);
    const beam=gradient(x-25*unit,0,x+130*unit,0,[[0,'#fff9cbb3'],[1,'#ffeda400']]);
    shape([x-28*unit,rail-69*unit,x+133*unit,rail-78*unit,x+120*unit,rail-22*unit,x-26*unit,rail-65*unit],beam);
    c.drawImage(train,x-(train.width-1)/scale,rail-train.height/scale,train.width/scale,train.height/scale);
    if(exit){
      // The plough throws powder ahead of its blade and the view clears behind it.
      for(let i=0;i<68;i++){
        const f=(t*2.8+i*.127)%1;
        const y=rail-unit*(6+4*f*(1-f)*(14+(i%13)*3));
        point(x+unit*f*(11+i%34),y,unit*(2+(i%7))*(1-f),'#e5f7ffdf');
      }
    }
    if(enter<1){
      box(0,0,w,h,gradient(0,h*(1.09-enter*1.23),0,h*(1.36-enter*1.23),[[0,'#ffffff'],[1,'#f0fcff00']]));
    }
    c.restore();
    clearGlass(c,travelled);
  }
  // Keep the wiped glass clear on both layers, including behind the plough.
  function clearGlass(context,travelled) {
    if(!strokes && !travelled)return;
    context.globalAlpha=1;
    context.globalCompositeOperation='destination-out';
    if(strokes) context.drawImage(mask,0,0,w,h);
    if(travelled){
      const edge=w*(travelled*1.32-.16);
      const fade=context.createLinearGradient(edge-w*.15,0,edge+w*.15,0);
      fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
      context.fillStyle=fade;
      context.fillRect(0,0,w,h);
    }
    context.globalCompositeOperation='source-over';
  }
  function render(t,dt) {
    if(resizePending&&!rebuild())return;
    if(!w||!h)return;
    const enter = reduced ? 1 : smooth(clamp(t/1.26));
    const exit = leaving==null ? 0 : clamp((t-leaving)/1.28);
    if(sceneDirty || enter<1 || leaving!=null) {
      paintStation(t,enter,exit);
      dialog.classList.toggle('arrived',enter===1);
      sceneDirty=enter<1;
    }
    flakes.clearRect(0,0,w,h);
    flakes.fillStyle='#f8fcff';
    const distance = reduced ? 0 : dt*(1+3*(1-enter)+exit*3);
    for(const p of dust){
      p.y=(p.y+distance*p.v)%(h+6);
      p.x=(p.x+distance*p.v*(.41+.38*Math.sin(t*.92+p.phase*.36))+w+6)%(w+6);
      flakes.globalAlpha=Math.min(.94,.24+p.r*.25);
      flakes.beginPath();flakes.arc(p.x-3,p.y-3,p.r,0,pi*2);flakes.fill();
    }
    clearGlass(flakes,smooth(exit));
  }
  function stop() {
    if(raf) win.cancelAnimationFrame(raf);
    raf=0; last=0;
  }
  function request() {
    if(!raf && dialog.hasAttribute('open') && !doc.hidden) raf=win.requestAnimationFrame(tick);
  }
  function tick(now) {
    raf=0;
    if(!dialog.hasAttribute('open') || doc.hidden)return;
    if(!resizePending && !reduced && last && slowScale((now-last)*.001)) dialog.classList.add('fast-scale');
    const dt=last ? Math.min((now-last)*.001,.1) : 0;
    last=now; elapsed+=dt;
    if(leaving!=null && (reduced || elapsed-leaving>=1.28)) {dialog.close();return;}
    render(elapsed,dt);
    if(!reduced)request();
  }
  function reveal(e) {
    if(!mask || leaving!=null || e.pointerId!==pointer) return;
    const x=e.clientX,y=e.clientY;
    const m=mask.getContext('2d'), r=Math.min(w*.16,h*.16,86);
    // A soft edge and a few thin streaks give the wipe a frosted rim.
    const a=lastPoint || {x:x-.01,y};
    m.beginPath(); m.moveTo(a.x,a.y); m.lineTo(x,y);
    for(let i=5;i>=0;i--){
      m.lineWidth=r*(1.55+i*.115);
      m.globalAlpha=i===0?1:.1+(5-i)*.065;
      m.stroke();
    }
    m.globalAlpha=.24;
    for(let i=0;i<9;i++){
      const angle=rnd()*pi*2, d=r*(.86+rnd()*.23);
      m.beginPath();m.arc(x+Math.cos(angle)*d,y+Math.sin(angle)*d,1+rnd()*3,0,pi*2);m.fill();
    }
    m.globalAlpha=1;
    lastPoint={x,y};strokes++;sceneDirty=true;
    dialog.classList.add('wiping');
    if(reduced)request();
  }
  viewport.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    pointer=e.pointerId; lastPoint=null;
    viewport.setPointerCapture?.(pointer); reveal(e);
  });
  viewport.addEventListener('pointermove',reveal);
  function lift(){pointer=lastPoint=null;}
  viewport.addEventListener('pointerup',lift);
  viewport.addEventListener('pointercancel',lift);
  dialog.querySelector('.storm-close').onclick=()=>dialog.close();
  clear.onclick=()=>{
    if(reduced || leaving!=null) {dialog.close();return;}
    leaving=elapsed;
    dialog.classList.add('departing');
    request();
  };
  function cover(on){doc.dispatchEvent(new CustomEvent('wintercover',{detail:on}));}
  dialog.addEventListener('close',()=>{
    stop(); cover(false); lift();
    dialog.classList.remove('departing','wiping','arrived','fast-scale');
    scene=train=mask=dust=c=null;
    viewport.width=viewport.height=air.width=air.height=1;
  });
  win.addEventListener('resize',()=>{resizePending=true; request();},{passive:true});
  doc.addEventListener('visibilitychange',()=>{ if(doc.hidden) stop(); else request(); });
  motion.addEventListener?.('change',()=>{reduced=motion.matches;request();});
  win.UTGTWhiteout = {
    open(){
      if(doc.querySelector('dialog[open]') || !flakes || !viewport.getContext('2d')) return;
      doc.querySelector('#stormHint span').textContent=win.matchMedia('(pointer:coarse)').matches?'пальцем':'мышью';
      reduced=motion.matches; resizePending=true;
      leaving=null; last=elapsed=0;
      dialog.showModal();
      cover(true); request();
    }
  };
})(window,document);
