'use strict';
/* Night ocean, rendered live with WebGL: moonlit swell, drifting cloud, horizon fog,
   distant lightning — plus a lone galleon silhouette riding the waves.
   Purely decorative: nothing here touches the timer or the log. */
const Sea = (() => {
  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uPitch; uniform float uFlash;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
float fbm3(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<3;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
float waves(vec2 p,float t){
  float h=0.;
  h+=.30*sin(dot(p,vec2(.12,.05))+t*.9);
  h+=.20*sin(dot(p,vec2(-.07,.13))*1.3+t*1.1);
  h+=.13*sin(dot(p,vec2(.55,.28))+t*1.7);
  h+=.07*sin(dot(p,vec2(-.38,.86))+t*2.3);
  h+=.30*(fbm3(p*.18+vec2(t*.05,t*.03))-.5);
  h+=.14*(fbm3(p*.95-vec2(t*.22,0.))-.5);
  return h;
}
const vec3 MOON=vec3(.155,.205,.95);
vec3 sky(vec3 rd,float t){
  vec3 m=normalize(MOON);
  float y=max(rd.y,0.);
  vec3 col=mix(vec3(.085,.125,.15),vec3(.012,.02,.032),pow(y,.45));
  float md=max(dot(rd,m),0.);
  col+=vec3(.20,.26,.30)*pow(md,10.)*.7;
  col+=vec3(.55,.62,.66)*pow(md,260.);
  col=mix(col,vec3(.93,.95,.92),smoothstep(.99978,.99988,md));
  vec2 cp=rd.xz/(rd.y+.09)*1.15+vec2(t*.012,t*.004);
  float c=smoothstep(.42,.86,fbm(cp*.9));
  float lit=pow(md,7.)*.95+uFlash*.9;
  vec3 cc=mix(vec3(.025,.035,.05),vec3(.36,.42,.46),lit);
  col=mix(col,cc,c*smoothstep(0.,.13,rd.y)*.93);
  return col;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float t=uTime;
  vec3 ro=vec3(0.,3.2,t*.55);
  vec3 rd=normalize(vec3(uv.x,uv.y-uPitch,1.6));
  vec3 col;
  if(rd.y>0.){col=sky(rd,t);}
  else{
    float d=-ro.y/rd.y; vec3 p=ro+rd*d;
    float e=.09; float h=waves(p.xz,t);
    vec3 n=normalize(vec3(waves(p.xz-vec2(e,0.),t)-waves(p.xz+vec2(e,0.),t),2.*e,waves(p.xz-vec2(0.,e),t)-waves(p.xz+vec2(0.,e),t)));
    n=normalize(mix(n,vec3(0.,1.,0.),clamp(d/110.,0.,.8)));
    vec3 r=reflect(rd,n); r.y=abs(r.y);
    float fres=pow(1.-max(dot(n,-rd),0.),5.)*.9+.04;
    vec3 water=vec3(.004,.018,.024)+vec3(.02,.07,.075)*clamp(h+.35,0.,1.);
    col=mix(water,sky(r,t),fres);
    vec3 m=normalize(MOON);
    col+=vec3(.9,.92,.86)*pow(max(dot(r,m),0.),700.)*2.4;
    col+=vec3(.12,.17,.18)*pow(max(dot(r,m),0.),50.)*.6;
    col=mix(col,vec3(.07,.1,.12)+uFlash*.06,1.-exp(-d*.011));
  }
  float band=exp(-pow((uv.y-uPitch)*13.,2.));
  col=mix(col,vec3(.13,.17,.19),band*.38);
  col+=uFlash*.035;
  vec2 q=gl_FragCoord.xy/uRes;
  col*=.3+.7*pow(16.*q.x*q.y*(1.-q.x)*(1.-q.y),.2);
  col+=(hash(gl_FragCoord.xy+fract(t*7.)*91.)-.5)*.028;
  gl_FragColor=vec4(pow(max(col,0.),vec3(.92)),1.);
}`;

  const SHIP = `<svg viewBox="-640 -600 1400 700" aria-hidden="true">
  <defs><filter id="sg" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="soft"><feGaussianBlur stdDeviation=".8"/></filter></defs>
  <g filter="url(#soft)" fill="#04080b">
    <path d="M-372 -42 L-352 -122 L-218 -112 L-200 -62 L232 -48 L300 -76 L370 -66 Q396 -30 372 2 Q40 30 -330 14 Q-376 -6 -372 -42Z"/>
    <path d="M370 -66 L560 -175" stroke="#04080b" stroke-width="7"/>
    <g stroke="#04080b"><path d="M-215 -50 L-215 -378" stroke-width="9"/><path d="M0 -50 L0 -518" stroke-width="11"/><path d="M200 -50 L200 -448" stroke-width="10"/></g>
    <g stroke="#04080b" stroke-width="1.6" fill="none" opacity=".85"><path d="M0 -500 L-215 -360 M0 -500 L200 -430 M200 -430 L560 -175 M-215 -360 L-360 -120 M0 -500 L560 -175 M-215 -360 L-300 -60 M-215 -360 L-130 -55 M0 -500 L-90 -58 M0 -500 L90 -52 M200 -430 L120 -50 M200 -430 L290 -70"/></g>
    <g opacity=".93">
      <path d="M-305 -350 L-125 -346 Q-118 -300 -130 -262 L-150 -270 L-175 -258 L-200 -272 L-232 -256 L-262 -270 L-300 -258 Q-312 -300 -305 -350Z"/>
      <path d="M-290 -240 L-140 -236 Q-132 -195 -142 -150 L-170 -162 L-205 -146 L-240 -160 L-282 -148 Q-296 -195 -290 -240Z"/>
      <path d="M-120 -480 L120 -476 Q130 -420 118 -370 L84 -382 L40 -364 L0 -380 L-46 -362 L-90 -380 L-118 -368 Q-130 -420 -120 -480Z"/>
      <path d="M-135 -350 L135 -346 Q146 -280 132 -220 L96 -236 L46 -214 L0 -232 L-54 -212 L-100 -232 L-132 -218 Q-146 -280 -135 -350Z"/>
      <path d="M-140 -200 L140 -196 Q150 -140 136 -90 L80 -104 L20 -86 L-40 -104 L-100 -88 L-136 -100 Q-150 -140 -140 -200Z" opacity=".6"/>
      <path d="M100 -410 L300 -406 Q310 -360 298 -318 L262 -330 L220 -312 L176 -330 L130 -314 L102 -326 Q92 -360 100 -410Z"/>
      <path d="M92 -290 L308 -286 Q318 -230 304 -180 L262 -196 L210 -176 L160 -194 L112 -178 L96 -190 Q84 -230 92 -290Z"/>
      <path d="M200 -440 L470 -190 L250 -172Z" opacity=".7"/>
    </g>
    <path d="M0 -518 L0 -548 Q24 -552 58 -544 L48 -538 L60 -530 Q30 -526 0 -530Z"/>
  </g>
  <ellipse cx="60" cy="10" rx="560" ry="46" fill="#1b282e" opacity=".55" filter="url(#sg)"/>
  <g class="lights">
    <circle cx="-360" cy="-136" r="22" fill="#ff9a3c" opacity=".35" filter="url(#sg)"/><circle cx="-360" cy="-136" r="4.5" fill="#ffc77a"/>
    <rect x="-330" y="-104" width="80" height="26" fill="#ff9a3c" opacity=".3" filter="url(#sg)"/>
    <g fill="#ffb560" opacity=".85"><rect x="-326" y="-100" width="10" height="11"/><rect x="-306" y="-100" width="10" height="11"/><rect x="-286" y="-100" width="10" height="11"/><rect x="-266" y="-100" width="10" height="11"/></g>
    <circle cx="0" cy="-420" r="16" fill="#ff9a3c" opacity=".25" filter="url(#sg)"/><circle cx="0" cy="-420" r="3" fill="#ffc77a" opacity=".8"/>
  </g>
</svg>`;

  let gl, prog, buf, U = {}, cv, ship, raf = 0, on = true, t0 = performance.now(), flash = 0, nextFlash = 0, scale = 0.6;
  function compile(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  function resize() { if (!cv) return; cv.width = Math.round(innerWidth * scale); cv.height = Math.round(innerHeight * scale); gl && gl.viewport(0, 0, cv.width, cv.height); }
  const pitchAt = (t) => -0.075 + 0.0045 * Math.sin(t * 0.42) + 0.002 * Math.sin(t * 1.1);
  function lightning(now) {
    if (!nextFlash) nextFlash = now + 12000 + Math.random() * 20000;
    if (now > nextFlash) { const a = now - nextFlash; flash = a < 90 ? 0.9 : a < 160 ? 0.15 : a < 260 ? 0.65 : Math.max(0, 0.65 - (a - 260) / 900); if (a > 1300) { flash = 0; nextFlash = now + 22000 + Math.random() * 30000; } }
  }
  function draw(now) {
    const t = (now - t0) / 1000, pitch = pitchAt(t);
    lightning(now);
    gl.uniform2f(U.res, cv.width, cv.height); gl.uniform1f(U.time, t); gl.uniform1f(U.pitch, pitch); gl.uniform1f(U.flash, flash);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // keep the ship sitting on the rendered horizon, riding the swell
    ship.style.top = ((0.5 - pitch) * 100).toFixed(3) + '%';
    ship.style.transform = `translate(-50%, ${(-85.7 + Math.sin(t * 0.9) * 0.6).toFixed(2)}%) rotate(${(Math.sin(t * 0.7) * 1.1).toFixed(2)}deg)`;
    ship.style.filter = `brightness(${(1 + flash * 1.4).toFixed(2)})`;
  }
  function loop(now) { raf = requestAnimationFrame(loop); draw(now); }
  function init(canvas, shipEl, quality) {
    cv = canvas; ship = shipEl; ship.innerHTML = SHIP; scale = quality || 0.6;
    try {
      gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('no webgl');
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      U = { res: gl.getUniformLocation(prog, 'uRes'), time: gl.getUniformLocation(prog, 'uTime'), pitch: gl.getUniformLocation(prog, 'uPitch'), flash: gl.getUniformLocation(prog, 'uFlash') };
      resize(); addEventListener('resize', resize);
      return true;
    } catch (e) { console.warn('Sea: falling back to static background', e); document.body.classList.add('no-gl'); gl = null; return false; }
  }
  function animate(yes) {
    on = yes; cancelAnimationFrame(raf); if (!gl) return;
    if (yes && !matchMedia('(prefers-reduced-motion: reduce)').matches) raf = requestAnimationFrame(loop);
    else draw(t0 + 40000);   // a single still frame
  }
  return { init, animate };
})();
