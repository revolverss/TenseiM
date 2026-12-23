'use strict';
// Плавность видео на быстрых мониторах. В ролике 60 кадров в секунду, на 144 Гц они ложатся неровно.
// Видеокарта ищет, куда сдвинулась каждая часть картинки между двумя кадрами, и строит кадр ровно на нужный момент.
// Где движение не нашлось (смена сцены, вспышка), показывается родной кадр, поэтому хуже исходного не становится.
class Smooth {
  constructor(canvas, w, hh) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, desynchronized: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('видеокарта не умеет');
    this.w = w; this.h = hh; this.sizes = [320, 160, 80, 40, 20].map(x => [x, Math.max(4, Math.round(x * hh / w))]);
    const vs = '#version 300 es\nout vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,0,1);}', top = '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;';
    const make = (src, names) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, top + src]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const l = {}; for (const n of names) l[n] = gl.getUniformLocation(p, n); gl.useProgram(p); names.filter(n => /^[a-c]$/.test(n)).forEach((n, i) => gl.uniform1i(l[n], i)); return { p, l }; };
    // яркость и её наклон: r яркость, gb наклон по x и y
    this.pLum = make('uniform sampler2D a;uniform vec2 s;void main(){vec3 c=vec3(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture(a,u+vec2(x,y)*s/3.).rgb;o=vec4(dot(c/9.,vec3(.38,.42,.2)),0,0,1);}', ['a', 's']);
    this.pGrad = make('uniform sampler2D a;uniform vec2 s;float f(float x,float y){return texture(a,u+vec2(x,y)*s).r;}void main(){o=vec4(f(0.,0.),(f(1.,0.)-f(-1.,0.))*.5,(f(0.,1.)-f(0.,-1.))*.5,1);}', ['a', 's']);
    // сдвиг ищется от середины: точка x пришла из A(x-v/2) и уйдёт в B(x+v/2). rg сдвиг в пикселях уровня, b ошибка
    this.pFlow = make(`uniform sampler2D a,b,c;uniform vec2 s;uniform float up;uniform int first;
      float cost(vec2 v){float e=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 q=u+vec2(x,y)*s*1.5;e+=abs(texture(b,q+v*s*.5).r-texture(a,q-v*s*.5).r);}return e/9.;}
      void main(){vec2 v=vec2(0);if(first==0){v=texture(c,u).xy*up;float e=cost(v)*.96,n;vec2 k;ivec2 z=textureSize(c,0);for(int i=0;i<9;i++){k=i==8?vec2(0):texture(c,u+vec2(i%3-1,i/3-1)/vec2(z)).xy*up;n=cost(k);if(n<e){e=n;v=k;}}}
      for(int i=0;i<4;i++){float xx=0.,xy=0.,yy=0.;vec2 r=vec2(0);for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){vec2 d=vec2(x,y),q=u+d*s;vec3 A=texture(a,q-v*s*.5).rgb,B=texture(b,q+v*s*.5).rgb;vec2 g=(A.yz+B.yz)*.5;float t=B.x-A.x,w=exp(-dot(d,d)*.18);w/=1.+abs(t)*14.;xx+=w*g.x*g.x;xy+=w*g.x*g.y;yy+=w*g.y*g.y;r+=w*g*t;}
      xx+=2e-4;yy+=2e-4;float D=xx*yy-xy*xy;vec2 d=-vec2(yy*r.x-xy*r.y,xx*r.y-xy*r.x)/D;v+=clamp(d,-1.5,1.5);}
      o=vec4(v,cost(v),1);}`, ['a', 'b', 'c', 's', 'up', 'first']);
    // соседние сдвиги сглаживаются, причём удачные весят больше
    this.pCalm = make('uniform sampler2D a;uniform vec2 s;void main(){vec4 m=texture(a,u);vec3 t=vec3(0);float n=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 q=texture(a,u+vec2(x,y)*s).xyz;float w=1./(.004+q.z)*(x==0&&y==0?2.:1.);w/=1.+dot(q.xy-m.xy,q.xy-m.xy)*.25;t+=q*w;n+=w;}o=vec4(t/n,1);}', ['a', 's']);
    this.pShow = make(`uniform sampler2D a,b,c;uniform vec2 s;uniform float t;
      void main(){vec2 q=vec2(u.x,1.-u.y);vec4 f=texture(c,q);vec2 v=f.xy*s;vec3 A=texture(a,q-v*t).rgb,B=texture(b,q+v*(1.-t)).rgb,N=t<.5?texture(a,q).rgb:texture(b,q).rgb;vec3 d=abs(A-B);
      float k=(1.-smoothstep(.05,.13,f.z))*(1.-smoothstep(.22,.5,max(d.r,max(d.g,d.b))));o=vec4(mix(N,mix(A,B,t),k),1);}`, ['a', 'b', 'c', 's', 't']);
    this.fb = gl.createFramebuffer(); gl.bindVertexArray(gl.createVertexArray());
    this.tmp = this.sizes.map(([x, y]) => this.tex(x, y, true)); this.flows = this.sizes.map(([x, y]) => [this.tex(x, y, true), this.tex(x, y, true)]);
    this.ring = Array.from({ length: 5 }, () => ({ at: -1, tex: this.tex(w, hh), pyr: this.sizes.map(([x, y]) => this.tex(x, y, true)) })); this.pair = null;
  }
  tex(w, hh, half) {
    const gl = this.gl, t = gl.createTexture(); (this.all ||= []).push(t); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, half ? gl.RGBA16F : gl.RGBA8, w, hh);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
  }
  pass(prog, to, w, hh, list, nums) {
    const gl = this.gl; gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? this.fb : null); if (to) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0); gl.viewport(0, 0, w, hh);
    list.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    for (const [k, v] of Object.entries(nums)) if (k === 'first') gl.uniform1i(prog.l[k], v); else if (Array.isArray(v)) gl.uniform2f(prog.l[k], v[0], v[1]); else gl.uniform1f(prog.l[k], v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  push(src, at) { // новый кадр ролика занимает место самого старого
    const gl = this.gl, f = this.ring.reduce((m, x) => x.at < m.at ? x : m); f.at = at; if (this.pair && (this.pair.a === f || this.pair.b === f)) this.pair = null;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    let from = f.tex; this.sizes.forEach(([x, y], i) => { this.pass(this.pLum, this.tmp[i], x, y, [from], { s: [1 / x, 1 / y] }); from = this.tmp[i]; this.pass(this.pGrad, f.pyr[i], x, y, [from], { s: [1 / x, 1 / y] }); });
  }
  flow(a, b) {
    if (this.pair && this.pair.a === a && this.pair.b === b && this.pair.at === b.at) return; let was = null; const n = this.sizes.length;
    for (let i = n - 1; i >= 0; i--) { const [x, y] = this.sizes[i], [p, q] = this.flows[i], s = [1 / x, 1 / y]; this.pass(this.pFlow, p, x, y, [a.pyr[i], b.pyr[i], was || this.flows[n - 1][1]], { s, up: 2, first: was ? 0 : 1 }); this.pass(this.pCalm, q, x, y, [p], { s }); was = q; }
    this.pair = { a, b, at: b.at };
  }
  draw(at) { // кадр ровно на момент at
    const all = this.ring.filter(f => f.at >= 0).sort((x, y) => x.at - y.at); if (!all.length) return false;
    let b = all.find(f => f.at > at), a = all.filter(f => f.at <= at).pop(); a ||= b; b ||= a; const gap = b.at - a.at, t = gap > 0 ? Math.min(1, (at - a.at) / gap) : 0, gl = this.gl, [x, y] = this.sizes[0];
    if (gap > 0) this.flow(a, b); this.pass(this.pShow, null, gl.drawingBufferWidth, gl.drawingBufferHeight, [a.tex, b.tex, this.flows[0][1]], { s: gap > 0 ? [1 / x, 1 / y] : [0, 0], t }); return true;
  }
  free() { const gl = this.gl; for (const t of this.all) gl.deleteTexture(t); this.all = this.ring = this.flows = this.tmp = []; this.pair = null; gl.canvas.width = gl.canvas.height = 1; gl.getExtension('WEBGL_lose_context')?.loseContext(); } // память видеокарты отдаём сразу, не дожидаясь уборки
}
