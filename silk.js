/* The moving colour behind the first screen: a small WebGL shader that folds a noise
   field like silk and engraves map contour lines on it. If WebGL is missing, the
   still picture set in style.css (assets/silk-*.webp) stays visible. */
(() => {
  const canvas = document.querySelector('[data-silk]');
  const gl = canvas?.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: true });
  if (!gl) return;

  const FRAG = `precision highp float;
  uniform vec2 size; uniform float time; uniform float scale; uniform vec4 calm;   // calm: the text block, kept nearly free of stars
  uniform vec3 mouse; uniform vec3 sky;   // sky: how much sun, how golden, 1 at night
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float land(vec2 p){ return noise(p)*.62 + noise(p*1.9+7.)*.28 + noise(p*3.1+3.)*.10; }
  float fold(vec2 p){
    vec2 q = vec2(land(p*.8 + time*.035), land(p*.8 + 9. - time*.028));
    return land(p*.75 + q*1.9 + vec2(time*.02, 0.));
  }
  // One layer of stars: how many rows, dot radius in pixels, how rare, and a seed.
  float stars(float rows, float radius, float rare, float seed){
    vec2 g = gl_FragCoord.xy / size.y * rows, cell = floor(g) + seed;
    float r = hash(cell);
    vec2 at = .2 + .6 * vec2(hash(cell + 3.), hash(cell + 8.));
    float d = length(fract(g) - at) * size.y / rows / scale;
    float glow = smoothstep(radius, radius * .35, d) + .22 * smoothstep(radius * 4., 0., d);
    return step(rare, r) * glow * (.62 + .38 * sin(time * (1. + r) + r * 90.));
  }
  void main(){
    vec2 uv = gl_FragCoord.xy / size;
    vec2 p = (uv - .5) * vec2(size.x/size.y, 1.) * 1.55 + 4.;
    vec2 m = (uv - mouse.xy) * vec2(size.x/size.y, 1.);
    p += m * exp(-dot(m, m) * 9.) * mouse.z * .55;   // the silk parts gently around the pointer
    p = mat2(.86, .5, -.5, .86) * p;
    float h = fold(p), e = .012;
    vec2 slope = vec2(fold(p + vec2(e,0)) - h, fold(p + vec2(0,e)) - h) / e;
    // Morning sky: blue, then white cloud, then sun. White sits between blue and yellow so they never mix to green.
    // A second warm pool rises from the bottom right, bent by the folds so it melts into the blue.
    float pool = 1. - smoothstep(.05, .62, length((uv - vec2(1.02, -.06)) * vec2(.8, 1.)) + (h - .5) * .5);
    float tone = clamp((h - .5) * 1.5 + sky.x + uv.y * .55 + (uv.x - .7) * .30 + pool * .62, 0., 1.);
    vec3 c = mix(vec3(.38,.68,1.), vec3(.62,.83,1.), smoothstep(.0,.26,tone));
    c = mix(c, vec3(.88,.95,1.), smoothstep(.22,.46,tone));
    c = mix(c, vec3(1.), smoothstep(.42,.58,tone));
    c = mix(c, mix(vec3(1.,.92,.70), vec3(1.,.89,.74), sky.y), smoothstep(.60,.78,tone));
    c = mix(c, mix(vec3(1.,.80,.40), vec3(1.,.72,.44), sky.y), smoothstep(.76,.98,tone));
    // Shadows deepen towards clear blue (or warm sun), never towards grey.
    float light = dot(normalize(vec3(-slope*1.1, 1.)), normalize(vec3(-.5,.6,.75)));
    float shade = clamp((.80 - light) * .7, 0., .45);
    c = mix(c, tone < .5 ? vec3(.36,.66,1.) : vec3(1.,.86,.42), shade * smoothstep(.0, .14, abs(tone - .5)));
    c = mix(c, vec3(1.), pow(max(light,0.), 10.) * .30);
    float lines = abs(fract(h*24.) - .5) * 2.;
    c = mix(c, vec3(1.), smoothstep(.90, .99, lines) * .42);
    if (sky.z > .5) {   // night: deep blue folds under two layers of twinkling stars
      float deep = clamp((h - .3) * 1.7 + (.5 - uv.y) * .35, 0., 1.);
      c = mix(vec3(.175,.240,.385), vec3(.215,.292,.460), smoothstep(.0,.55,deep));
      c = mix(c, vec3(.285,.380,.575), smoothstep(.5,1.,deep));
      c *= .86 + .2 * light;
      // Afterglow: the last sun low on the right and a little on the far left, following the folds.
      float low = length((uv - vec2(1.0, -.10)) * vec2(.78, 1.05)) + (h - .5) * .75;
      float left = length((uv - vec2(-.10, -.12)) * vec2(1.7, 1.2)) + (h - .5) * .6;
      float warm = max(1. - smoothstep(.05, .80, low), .62 * (1. - smoothstep(.05, .52, left)));
      warm *= .12 + .88 * smoothstep(.0, .24, length(max(max(calm.xy - uv, uv - calm.zw), 0.)));   // cooler behind the words
      vec3 dusk = mix(vec3(.40,.35,.49), vec3(.84,.56,.48), smoothstep(.18,.52,warm));
      dusk = mix(dusk, vec3(.98,.78,.57), smoothstep(.50,.92,warm)) * (.82 + .26 * light);
      c = mix(c, dusk, smoothstep(.0,.55,warm) * .92);
      c = mix(c, mix(vec3(.55,.75,1.), vec3(1.,.80,.46), smoothstep(.0,.35,warm + (uv.x - .55) * .5)), smoothstep(.90,.99,lines) * .16);
      vec2 edge = smoothstep(vec2(0.), vec2(.03), min(uv - calm.xy, calm.zw - uv));
      float show = 1. - .88 * edge.x * edge.y;
      c += show * (stars(22., 1.8, .72, 0.) * vec3(.85,.93,1.) + stars(9., 2.9, .80, 5.) * vec3(1.,.95,.78));
    }
    gl_FragColor = vec4(c, 1.);
  }`;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.replaceWith(canvas.cloneNode()); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  const uSize = gl.getUniformLocation(prog, 'size');
  const uTime = gl.getUniformLocation(prog, 'time');

  const uSky = gl.getUniformLocation(prog, 'sky');
  const uScale = gl.getUniformLocation(prog, 'scale');
  const uCalm = gl.getUniformLocation(prog, 'calm');
  const words = document.querySelector('.hero > div') ?? document.querySelector('.title p');
  let calm = [0, .2, .5, .9];
  const uMouse = gl.getUniformLocation(prog, 'mouse');

  const at = { x: .7, y: .5, z: 0 }, to = { x: .7, y: .5, z: 0 };
  // The light follows the clock in Malaysia (UTC+8). After dark it stays a morning sky, unless the visitor picked dark.
  // Try another hour with ?sky=18 at the end of the address.
  const DAY = [[0, .36, .8], [6.8, .36, .8], [9, .28, .1], [13, .22, 0], [16.5, .28, .3], [18.3, .42, 1], [19.5, .36, 1], [24, .36, .8]];
  const asked = new URLSearchParams(location.search).get('sky') ?? canvas.dataset.hour;
  const light = () => {
    const h = asked != null ? Math.min(Math.max(+asked || 0, 0), 23.99) : (Date.now() / 36e5 + 8) % 24;
    const i = DAY.findIndex((d) => d[0] > h), a = DAY[i - 1], b = DAY[i], k = (h - a[0]) / (b[0] - a[0]);
    const night = document.documentElement.dataset.sky === 'night';
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, night ? 1 : 0];
  };
  let clock = 11, last = 0, playing = false, onScreen = true, queued = false;
  const paint = () => { gl.uniform2f(uSize, canvas.width, canvas.height); gl.uniform1f(uTime, clock); gl.uniform4fv(uCalm, calm); gl.uniform1f(uScale, canvas.width / canvas.clientWidth); gl.uniform3fv(uSky, light()); gl.uniform3f(uMouse, at.x, at.y, at.z); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const loop = (now) => {
    queued = false;
    if (!playing || !onScreen) { last = 0; return; }
    if (now - last > 32) { clock += last ? Math.min(now - last, 100) / 1000 : 0; last = now; for (const k in at) at[k] += (to[k] - at[k]) * .08; paint(); }   // about 30 frames a second is enough
    queued = true; requestAnimationFrame(loop);
  };
  const wake = () => { if (!queued && playing && onScreen) { queued = true; requestAnimationFrame(loop); } };
  canvas.parentElement.addEventListener('pointermove', (e) => {
    const b = canvas.getBoundingClientRect();
    to.x = (e.clientX - b.left) / b.width; to.y = 1 - (e.clientY - b.top) / b.height; to.z = 1;
  });
  canvas.parentElement.addEventListener('pointerleave', () => { to.z = 0; });
  new ResizeObserver(() => {
    const k = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.max(1, canvas.clientWidth * k); canvas.height = Math.max(1, canvas.clientHeight * k);
    if (words) {
      const c = canvas.getBoundingClientRect(), t = words.getBoundingClientRect();
      calm = [(t.left - c.left) / c.width - .03, 1 - (t.bottom - c.top) / c.height - .03, (t.right - c.left) / c.width + .02, 1 - (t.top - c.top) / c.height + .03];
    }
    gl.viewport(0, 0, canvas.width, canvas.height); paint();
  }).observe(canvas);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('sky', paint);   // light or dark was picked in the menu
  document.addEventListener('plan:playing', (e) => { playing = e.detail; wake(); });   // the Pause button stops this too
})();
