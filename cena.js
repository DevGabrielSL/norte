'use strict';
// A paisagem do Norte. A montanha foi esculpida uma vez (ferramentas/paisagem.html) e aqui é iluminada
// ao vivo: a hora do aparelho decide sol, céu e cor do app; o progresso do dia limpa a névoa e acende o lago.
(function (root) {
  // ---------- paleta por hora ----------
  // zênite, horizonte, névoa, luz direta, luz ambiente, chão (fundo do app), painel, luz (destaque do app)
  const NOITE = ['#0a1a2c', '#1f3c52', '#1b3446', '#6f93b8', '#1b2f45', '#08131a', '#11212b', '#a9d6e5'];
  const HORAS = [
    [0, ...NOITE], [4.6, ...NOITE],
    [5.6, '#20385a', '#c98a86', '#6c6f8c', '#f0a08a', '#3b4c6e', '#0d1822', '#182732', '#f5b7a0'],
    [6.6, '#4d7ba6', '#f6c9a4', '#b9a8a8', '#ffc08a', '#5d7896', '#0f1f28', '#1a2e39', '#ffc79b'],
    [8.5, '#3f86bb', '#cfe3e6', '#a9c6d2', '#fff0d2', '#7fa3bd', '#0d232c', '#17323d', '#ffd9a0'],
    [15.5, '#3a80b4', '#d3e2dc', '#a8c3cb', '#ffeccb', '#7c9fb6', '#0d232c', '#17323d', '#ffd9a0'],
    [17.4, '#41719c', '#f7c58c', '#c2a59a', '#ffb066', '#64799a', '#101e27', '#1b2d38', '#ffbd85'],
    [18.5, '#2b3f6b', '#f08a63', '#8a6478', '#ff8455', '#4a4d74', '#0f1721', '#1b2631', '#ff9f7a'],
    [19.4, '#16294a', '#7a5a7c', '#42466a', '#b98aa6', '#2c3a5a', '#0a141d', '#14222d', '#d9b3c9'],
    [20.6, ...NOITE], [24, ...NOITE],
  ];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const css = (c) => `rgb(${c.map((x) => Math.round(x * 255)).join(' ')})`;
  function paleta(hora) {
    let i = 0;
    while (i < HORAS.length - 2 && HORAS[i + 1][0] <= hora) i++;
    const a = HORAS[i], b = HORAS[i + 1], t = (hora - a[0]) / (b[0] - a[0]);
    const [zenite, horizonte, nevoa, direta, ambiente, chao, painel, luz] = a.slice(1).map((c, k) => mix(rgb(c), rgb(b[k + 1]), t));
    return { zenite, horizonte, nevoa, direta, ambiente, chao, painel, luz };
  }
  // sol das 5h30 às 18h30; à noite, a lua faz o mesmo caminho mais alta
  function astro(hora) {
    const dia = hora >= 5.4 && hora <= 18.7;
    const t = dia ? (hora - 5.4) / 13.3 : ((hora + 24 - 18.7) % 24) / 10.7;
    return { dia: dia ? 1 : 0, t, x: -.95 + t * 1.9, y: Math.sin(t * Math.PI) };
  }

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
uniform vec2 R; uniform float T, D, neblina, feito, dia, aurora; uniform vec3 cam; uniform vec2 sol;
uniform vec3 cZ,cH,cN,cD,cA,cC,cL; uniform sampler2D relevo,sombra,materia,distancia; uniform vec4 onda; uniform vec3 luzes[8];
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
const float FAIXA=.6; // altura da faixa esculpida em relação à largura
vec3 ceu(vec2 p,float nitido){
  float y=clamp(p.y/1.15,0.,1.);
  vec3 c=mix(cH,cZ,pow(smoothstep(0.,1.,y),.62));
  vec2 s=p-sol; float d=length(s);
  c+=cD*(.42*exp(-d*3.4)+.16*exp(-d*1.1))*mix(.35,1.,dia);
  if(nitido>.5){
    float disco=smoothstep(.034,.031,d);
    if(dia<.5){ float m=vn(s*70.+4.)*.6+vn(s*160.)*.4; c+=disco*vec3(.86,.90,.92)*(.62+.38*m); } else c=mix(c,vec3(1.3,1.24,1.1),smoothstep(.040,.030,d));
    // estrelas
    vec2 g=p*46.; vec2 id=floor(g); float r=h1(id); if(r>.86){ vec2 o=vec2(h1(id+3.),h1(id+8.))*.7+.15; float l=length(fract(g)-o); float br=(r-.86)*7.; c+=(1.-dia)*smoothstep(.09*br+.02,0.,l)*br*(.65+.35*sin(T*(1.+r*3.)+r*90.))*smoothstep(.05,.45,p.y); }
  }
  // nuvens altas
  float n=fbm(vec2(p.x*1.5+T*.006,p.y*4.2-T*.002)+3.); float m=smoothstep(.50,.86,n)*smoothstep(.08,.5,p.y)*(1.-smoothstep(1.,1.5,p.y));
  c=mix(c,mix(cH,cD,.55)*1.02+.03,m*mix(.22,.55,dia));
  // aurora: só nas noites em que o dia foi cumprido
  if(aurora>.01){ float q=p.x*1.7+.35*sin(p.x*2.2+T*.11)+.4*fbm(vec2(p.x*2.+T*.05,T*.03)); float b=.62+.13*sin(q*2.1+T*.07); float f=smoothstep(b-.02,b+.05,p.y)*exp(-(p.y-b)*4.2)*step(b-.02,p.y); float raio=.55+.45*vn(vec2(q*13.,T*.25)); c+=aurora*f*raio*mix(vec3(.18,.85,.62),vec3(.35,.45,.95),smoothstep(b,b+.42,p.y))*.85; }
  return c;
}
vec3 mundo(vec2 p,float nitido){ // p.y=0 na linha d'água, unidade = largura da tela
  vec3 c=ceu(p,nitido);
  vec2 uv=vec2(p.x*.5+.5,p.y/(FAIXA*2.)); // p.x vai de -1 a 1
  if(uv.y>=.995||uv.y<0.) return c;
  float prof=texture2D(distancia,uv).r; uv.x+=cam.x*.05*(1.-prof); uv.x=clamp(uv.x,.002,.998);
  vec3 mt=texture2D(materia,uv).rgb; if(mt.b<.01) return c;
  vec3 rl=texture2D(relevo,uv).rgb, sb=texture2D(sombra,uv).rgb;
  vec2 nn=rl.rg*2.-1.; vec3 n=vec3(nn,-sqrt(max(0.,1.-dot(nn,nn))));
  float lado=clamp(sol.x*.9+.5,0.,1.); vec3 L=normalize(vec3(clamp(sol.x*1.15,-.9,.9),.28+.55*max(sol.y,.05),-.46));
  float s=mix(sb.g,sb.b,lado); float dif=max(dot(n,L),0.)*s;
  // com o sol baixo só os cumes pegam luz
  float baixo=1.-smoothstep(.02,.34,sol.y); dif*=mix(1.,smoothstep(.10,.55,p.y+.05*(vn(p*9.)-.5)),baixo*.85);
  vec3 rocha=mix(vec3(.24,.245,.27),vec3(.37,.355,.35),vn(p*vec2(14.,60.))); vec3 mata=vec3(.060,.098,.078)*(.75+.5*vn(p*vec2(40.,18.)));
  vec3 alb=mix(mix(rocha,mata,mt.g),vec3(.93,.95,.98),mt.r*.96);
  float ao=rl.b; vec3 col=alb*(cD*dif*mix(1.25,1.9,dia)+cA*(.35+.65*(n.y*.5+.5))*ao*mix(1.,1.05,dia));
  col+=alb*mt.r*cH*.12*ao;
  // ar: distância e bruma do vale
  float ar=1.-exp(-prof*mix(.62,1.9,neblina)); vec3 cAr=mix(cN,cH,.35*smoothstep(.0,.5,p.y)); col=mix(col,cAr,ar*.80);
  float b=fbm(vec2(p.x*2.6-T*.016,p.y*9.+T*.010)); float banco=smoothstep(.34,.0,p.y-(.10+.26*neblina)*b)*smoothstep(.30,.72,b+.34*neblina)*smoothstep(.04,.30,prof+.12*neblina);
  col=mix(col,mix(cN,cH,.45)*1.04,banco*mix(.10,.90,neblina));
  return mix(c,col,smoothstep(.25,.85,mt.b));
}
void main(){
  vec2 f=gl_FragCoord.xy; float esc=2./(R.x*cam.z); // 2 unidades por largura
  float agua=R.y*D; vec2 p=vec2((f.x-R.x*.5)*esc+cam.x*.55, (f.y-agua)*esc+cam.y);
  vec3 c;
  if(p.y>=0.) c=mundo(p,1.);
  else {
    float z=-p.y; // 0 na margem
    vec2 q=vec2(p.x*(1.6/(z+.30)),1./(z+.055)); float amp=smoothstep(0.,.5,z);
    float o1=vn(q*vec2(3.2,2.1)+vec2(T*.20,T*.55))-.5, o2=vn(q*vec2(8.,4.6)-vec2(T*.35,-T*.8))-.5; float ond=o1*.65+o2*.35;
    float an=0.; if(onda.w>0.){ vec2 w=vec2(p.x-onda.x,(p.y-onda.y)*2.6); float r=length(w); float t=onda.z; an=sin((r-t*.62)*44.)*exp(-pow((r-t*.62)*8.,2.))*exp(-t*1.5)*onda.w; }
    vec2 e=vec2(p.x+ond*(.012+.075*amp)+an*.05, z*(1.02)+ond*(.02+.17*amp)+an*.07); e.y=abs(e.y);
    vec3 r=mundo(e,0.);
    float dS=abs(e.x-sol.x); float gl=exp(-dS*dS*26.)*smoothstep(.54,.86,vn(q*vec2(16.,7.)+vec2(T*.6,T*1.3))); r+=cD*gl*.55*smoothstep(.0,.25,z)*(1.-smoothstep(.45,1.0,z));
    float fr=mix(.88,.42,smoothstep(0.,.9,z)); vec3 fundo=cC*1.25; c=mix(fundo,r*vec3(.86,.93,.97),fr); c+=an*cL*.22;
    // uma luz no lago para cada hábito feito
    for(int i=0;i<8;i++){ vec3 l=luzes[i]; if(l.z<.004) continue; vec2 b=vec2(l.x,l.y+.004*sin(T*1.1+l.x*20.)); vec2 v=p-b; float k=.75-l.y*1.0; float d=length(v*vec2(1.,1.25))/k;
      c+=l.z*vec3(1.,.70,.36)*(.0011/(d*d+.0007)+.16*exp(-d*13.));
      float cx=v.x+ond*.05; float rf=exp(-cx*cx*2600./(k*k))*smoothstep(0.,-.01,v.y)*exp(v.y*8.)*(.55+.9*vn(vec2(p.x*30.,p.y*110.+T*1.6))); c+=l.z*vec3(1.,.58,.24)*rf*.75; }
    c=mix(c,mix(cN,cH,.4),exp(-z*46.)*.34*(.5+neblina));
  }
  // o lago vira o fundo do app
  c=mix(c,cC,smoothstep(agua*.80,agua*.02,f.y));
  // topo mais denso para o texto
  c*=1.-.20*smoothstep(R.y*.72,R.y,f.y);
  c+=(h1(f+fract(T)*61.)-.5)/160.;
  gl_FragColor=vec4(c,1.);
}`;

  function Cena(cv) {
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const calmo = matchMedia('(prefers-reduced-motion: reduce)');
    const nomes = 'R T D neblina feito dia aurora cam sol cZ cH cN cD cA cC cL relevo sombra materia distancia onda luzes'.split(' ');
    let U, fixa = false, pronta = false, parada = false, t0 = performance.now(), ultimo = 0, pedido = 0, acordada = 0;
    const alvo = { x: 0, y: 0, z: 1, D: .36, neblina: .75, aurora: 0 }, est = { ...alvo, y: .10, z: 1.16, neblina: 1 };
    const luzes = Array.from({ length: 8 }, () => ({ v: 0, a: 0 }));
    let onda = { x: 0, y: 0, t0: -1e9 }, hora = 12, pal = paleta(12), larg = 0, alt = 0, escala = 1, lentos = 0, medidos = 0;

    function programa() {
      const p = gl.createProgram();
      for (const [tipo, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
        const x = gl.createShader(tipo); gl.shaderSource(x, s); gl.compileShader(x);
        if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x));
        gl.attachShader(p, x);
      }
      gl.linkProgram(p); gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      U = Object.fromEntries(nomes.map((n) => [n, gl.getUniformLocation(p, n)]));
    }
    async function texturas() {
      const imgs = await Promise.all(['relevo', 'sombra', 'materia', 'distancia'].map((n) => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error(n)); i.src = `cena/${n}.webp`; })));
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      imgs.forEach((im, i) => {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      });
      pronta = true; cv.classList.add('viva'); acordar();
    }
    function tamanho() {
      const r = cv.getBoundingClientRect(); if (!r.width) return;
      const k = Math.min(devicePixelRatio || 1, 1.75) * Math.min(1, 620 / r.width + .25) * escala;
      larg = r.width; alt = r.height;
      const w = Math.round(r.width * k), h = Math.round(r.height * k);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); acordar(); }
    }
    const zoom = () => Math.max(Math.min(est.z, 1), est.z * Math.min(1, alt / larg / 1.25)); // tela larga: afasta para o cume caber
    function quadro(agora) {
      pedido = 0;
      if (!pronta || parada || document.hidden) return;
      const vivo = agora < acordada, dt = Math.min(.05, (agora - ultimo) / 1000);
      if (!vivo && agora - ultimo < 40) { pedido = requestAnimationFrame(quadro); return; } // parada: 24 quadros por segundo
      // aparelho lento: menos pontos na tela em vez de animação engasgada
      if (vivo && agora - ultimo < 200) { medidos++; if (agora - ultimo > 27) lentos++; if (medidos === 40) { if (lentos > 20 && escala > .5) { escala *= .75; tamanho(); } medidos = lentos = 0; } }
      ultimo = agora;
      const k = calmo.matches ? 1 : 1 - Math.exp(-dt * 2.6);
      for (const p in alvo) est[p] += (alvo[p] - est[p]) * k;
      for (const l of luzes) l.v += (l.a - l.v) * (calmo.matches ? 1 : 1 - Math.exp(-dt * 3.2));
      const as = astro(hora), T = calmo.matches ? 20 : (agora - t0) / 1000 + 20, to = (agora - onda.t0) / 1000;
      gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, T); gl.uniform1f(U.D, est.D);
      gl.uniform1f(U.neblina, est.neblina); gl.uniform1f(U.dia, as.dia); gl.uniform1f(U.aurora, est.aurora * (1 - as.dia));
      gl.uniform3f(U.cam, est.x, est.y, zoom()); gl.uniform2f(U.sol, as.x * .92, as.dia ? -.05 + as.y * 1.42 : .42 + as.y * .92);
      for (const [u, c] of [['cZ', 'zenite'], ['cH', 'horizonte'], ['cN', 'nevoa'], ['cD', 'direta'], ['cA', 'ambiente'], ['cC', 'chao'], ['cL', 'luz']]) gl.uniform3fv(U[u], pal[c]);
      gl.uniform1i(U.relevo, 0); gl.uniform1i(U.sombra, 1); gl.uniform1i(U.materia, 2); gl.uniform1i(U.distancia, 3);
      gl.uniform4f(U.onda, onda.x, onda.y, to, to < 4 && !calmo.matches ? 1 : 0);
      gl.uniform3fv(U.luzes, new Float32Array(luzes.flatMap((l, i) => [POS[i][0], POS[i][1], l.v])));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!calmo.matches && !(fixa && agora > acordada)) pedido = requestAnimationFrame(quadro);
    }
    // calmo: desenha só quando algo muda
    function acordar(ms = 1800) { acordada = performance.now() + ms; if (!pedido && pronta && !parada) pedido = requestAnimationFrame(quadro); }

    const api = {
      hora(h) { hora = h; pal = paleta(h); acordar(100); return { chao: css(pal.chao), painel: css(pal.painel), luz: css(pal.luz), nevoa: css(pal.nevoa), horizonte: css(pal.horizonte), zenite: css(pal.zenite) }; },
      camera(c) { Object.assign(alvo, c); acordar(2600); },
      progresso(pct, feitos, total) {
        alvo.neblina = .92 - pct * .86; alvo.aurora = pct >= 1 ? 1 : 0;
        luzes.forEach((l, i) => { l.a = i < feitos ? 1 : i < total ? .035 : 0; }); acordar(2600);
      },
      onda(xTela) { onda = { x: ((xTela - cv.getBoundingClientRect().left) / larg * 2 - 1) / zoom(), y: -.42, t0: performance.now() }; acordar(4200); },
      pausar(v) { if (parada === v) return; parada = v; if (!v) { tamanho(); acordar(); } },
      quadro: () => { cancelAnimationFrame(pedido); quadro(performance.now() + 100); }, // usado nos testes e no gerador de ícones
      parar(v) { fixa = v; acordar(); },
      pronta: () => pronta,
    };
    const POS = [[-.30, -.30], [.26, -.36], [-.02, -.24], [.50, -.27], [-.56, -.38], [.06, -.44], [-.74, -.25], [.74, -.42]];
    try { programa(); } catch (err) { console.warn('cena:', err.message); return null; }
    texturas().catch((err) => console.warn('cena: faltou a textura', err.message));
    cv.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); pronta = false; cv.classList.remove('viva'); });
    cv.addEventListener('webglcontextrestored', () => { programa(); tamanho(); texturas().catch(() => {}); });
    new ResizeObserver(tamanho).observe(cv);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) acordar(); });
    tamanho();
    return api;
  }
  root.NorteCena = { criar: Cena, paleta, css };
})(window);
