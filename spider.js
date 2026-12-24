// The live scene: an orb web in the wind and a spider that walks it on eight inverse-kinematic legs.
// lite draws the same scene with less work, for phones.
// makeSpider(canvas) resolves to the handles at the bottom of this file, or rejects without WebGL. Set .on(name, value) to hear events.
window.makeSpider = async (canvas, still, lite) => {
  const T = window.THREE; if (!T) throw new Error('lib/three.js is missing');
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 0, 1), Y = V(0, 1, 0);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd();

  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, 0.1, 60); cam.position.z = 10;
  const time = { value: 0 }, shake = { value: 0 }, flash = { value: 0 }, rain = { value: 0 }, wet = { value: 0.3 };
  const grab = { value: new T.Vector2() }, pull = { value: new T.Vector2() }, stand = { value: new T.Vector2() }, feet = { value: Array.from({ length: 8 }, () => new T.Vector3()) };
  const api = {}, say = (name, x) => api.on?.(name, x);

  // out-of-focus city lights
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: time, flash, strike: { value: 0 }, aspect: { value: 1 }, look: { value: new T.Vector2() } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `varying vec2 p; uniform float t, aspect, flash, strike; uniform vec2 look;
float h(vec2 q){ q = fract(q*vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x*q.y); }
float n2(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
float cloud(vec2 q){ return .55*n2(q) + .28*n2(q*2.1 + 7.) + .17*n2(q*4.3 + 3.); }
vec3 discs(vec2 q, float size, float seed, float amount){
  vec3 sum = vec3(0); vec2 c = floor(q/size);
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
    vec2 id = c + vec2(i, j); float a = h(id + seed), b = h(id*1.7 + seed + 3.);
    if (a > amount) continue;
    vec2 o = (id + .5 + (vec2(b, h(id + seed + 9.)) - .5)*.8)*size; float r = size*mix(.22, .46, b), d = length(q - o)/r;
    float disc = smoothstep(1.02, .80, d)*(.7 + .3*smoothstep(.5, .9, d));
    vec3 tint = b < .62 ? vec3(1., .07, .06) : b < .88 ? vec3(1., .34, .12) : vec3(.72, .78, 1.);
    sum += tint*disc*(.55 + .45*sin(t*(.4 + a*2.) + b*40.));
  }
  return sum;
}
void main(){
  vec2 q = p*vec2(aspect, 1.);
  vec3 c = mix(vec3(.0012,.0008,.001), vec3(.011,.0012,.0016), smoothstep(.9, -1., p.y));
  float band = exp(-pow((q.y + .28 + .1*sin(q.x*1.3))*1.5, 2.));
  c += discs(q + look*.05 + vec2(t*.006, 0.), .46, 1., .34)*.016*band;
  c += discs(q + look*.03 - vec2(t*.004, 0.), .25, 5., .34)*.026*band;
  c += discs(q + look*.015, .12, 8., .3)*.034*band;
  // moon behind drifting cloud
  vec2 m = q - vec2(aspect*.13, .60) + look*.02; float d = length(m)*max(1., 1.25/aspect), veil = cloud(q*vec2(1.5, 2.6) + vec2(t*.035, 0.));
  float seas = .42 + .58*smoothstep(.36, .62, cloud(m*12. + 4.));
  c += vec3(.62, .70, .86)*(smoothstep(.142, .124, d)*seas*.44*(1. - .8*smoothstep(.42, .72, veil)) + exp(-d*3.4)*.05*(.5 + veil));
  c += vec3(.011, .012, .017)*smoothstep(.40, .85, veil)*smoothstep(-.5, .9, p.y);
  // sheet lightning, with an out-of-focus bolt inside the cloud
  float bx = strike*aspect + .22*(n2(vec2(q.y*3.2, strike*40.)) - .5) + .07*(n2(vec2(q.y*13., strike*90.)) - .5);
  c += flash*vec3(.66, .74, 1.)*(.055*smoothstep(-.9, 1., p.y)*(.4 + veil) + (.34*exp(-abs(q.x - bx)*26.) + .06*exp(-abs(q.x - bx)*4.))*smoothstep(-.15, .5, p.y));
  c *= 1. - .55*smoothstep(.5, 1.7, length(p*vec2(.9, 1.)));
  // alpha carries the ground fog that is laid over the scene later
  float fog = smoothstep(.30, .82, cloud(q*vec2(.9, 1.7) + vec2(t*.05, -t*.012)))*smoothstep(.45, -1., p.y);
  gl_FragColor = vec4(pow(max(c, 0.), vec3(.4545)), fog);
}` }));
  // it is all blur, so it is drawn at a fraction of the size and stretched
  const blur = new T.WebGLRenderTarget(320, 200, { depthBuffer: false }), far = new T.Scene(); sky.frustumCulled = false; far.add(sky);
  const back = new T.Mesh(sky.geometry, new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { map: { value: blur.texture }, t: time },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy*.5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: 'varying vec2 p; uniform sampler2D map; uniform float t; void main(){ float n = fract(sin(dot(gl_FragCoord.xy + fract(t)*61., vec2(12.9898, 78.233)))*43758.5453); gl_FragColor = vec4(texture2D(map, p).rgb + (n - .5)*.022, 1.); }' }));
  back.frustumCulled = false; back.renderOrder = -1; scene.add(back);
  const fog = new T.Mesh(sky.geometry, new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { map: { value: blur.texture }, flash }, vertexShader: back.material.vertexShader,
    fragmentShader: 'varying vec2 p; uniform sampler2D map; uniform float flash; void main(){ gl_FragColor = vec4(vec3(.20, .16, .18) + flash*.25, texture2D(map, p).a*.42); }' })); fog.frustumCulled = false; fog.renderOrder = 10; scene.add(fog);
  { // rain: every streak falls on its own clock, on the GPU
    const at = [], tip = []; for (let i = 0; i < 620; i++) { const q = [span(-9, 9), span(0, 1), span(-2, 5.5)]; at.push(...q, ...q); tip.push(0, 1); }
    const g = new T.BufferGeometry(); if (lite) g.setDrawRange(0, 640); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('tip', new T.Float32BufferAttribute(tip, 1));
    const drops = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: time, rain, flash },
      vertexShader: 'attribute float tip; uniform float t, rain; varying float a; void main(){ float id = fract(position.x*7.31 + position.y*3.7), f = fract(position.y - t*(.95 + .5*id)); vec3 q = vec3(position.x - f*.5 - tip*.035, f*11. - 5.5 + tip*(.34 + .3*id), position.z); a = tip*step(id, rain)*(.35 + .65*id); gl_Position = projectionMatrix*viewMatrix*vec4(q, 1.); }',
      fragmentShader: 'varying float a; uniform float flash; void main(){ gl_FragColor = vec4(vec3(.60, .66, .80)*a*(.34 + flash), 1.); }' })); drops.frustumCulled = false; drops.renderOrder = 9; scene.add(drops);
  }

  // studio reflections: this is what makes the black shell read as wet and glossy
  const studio = new T.Scene(), panel = (color, power, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  studio.background = new T.Color(0x050304);
  panel(0xdfe8ff, 9, 3, 5, 5, 2.4, 1.2); panel(0xffffff, 5, -1.5, 2, 7, 0.5, 2.6); panel(0xff1410, 4, -6, -2, 0, 1, 4); panel(0xff2a18, 4, 5, -5, -1, 4, 0.8); panel(0xbfd0ff, 4, 6, 1, 2, 0.5, 4);
  const reflect = () => { scene.environment = new T.PMREMGenerator(gl).fromScene(studio, 0.015).texture; }; reflect(); canvas.addEventListener('webglcontextrestored', reflect);
  const key = new T.DirectionalLight(0xe8eeff, 3.4); key.position.set(3, 5, 7); key.castShadow = true; key.shadow.mapSize.setScalar(lite ? 512 : 1024); key.shadow.bias = -0.0015; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  const rim = new T.DirectionalLight(0xff2a1c, 1.3); rim.position.set(-6, -2, -1); scene.add(key, key.target, rim);

  const root = new T.Group(); scene.add(root);

  // ---- web ---- the same wind moves the threads (GPU) and the feet standing on them (CPU)
  const wind = (x, y, t) => { const r = Math.hypot(x, y); return 0.09 * Math.sin(t * 0.9 + x * 0.7) + 0.05 * Math.sin(t * 1.7 + y * 1.3) + shake.value * 0.16 * Math.sin(t * 34 - r * 4) * Math.exp(-r * 0.45); };
  // what the web does to anything on it: wind, a hand pulling at it, and the feet gripping it
  const swayGLSL = `uniform float t, shake; uniform vec2 grab, pull, stand; uniform vec3 feet[8];
float wind(vec2 p){ float r = length(p); return .09*sin(t*.9 + p.x*.7) + .05*sin(t*1.7 + p.y*1.3) + shake*.16*sin(t*34. - r*4.)*exp(-r*.45); }
vec3 sway(vec2 p){ vec2 g = p - grab; vec3 o = vec3(pull*exp(-dot(g, g)*1.1), wind(p)); for (int i = 0; i < 8; i++) { vec2 d = p - feet[i].xy; float k = feet[i].z*exp(-dot(d, d)*20.); o.xy += (stand - feet[i].xy)*.075*k; o.z -= .12*k; } return o; }
`;
  const tug = p => { const k = Math.exp(-((p.x - grab.value.x) ** 2 + (p.y - grab.value.y) ** 2) * 1.1); p.x += pull.value.x * k; p.y += pull.value.y * k; return p; };
  const windy = m => { m.onBeforeCompile = s => { Object.assign(s.uniforms, { t: time, shake, grab, pull, stand, feet, wet });
    s.vertexShader = swayGLSL + `
      #ifdef USE_INSTANCING
        attribute float dry; uniform float wet;
      #else
        attribute float gone;
      #endif
      ` + s.vertexShader.replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
        vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        transformed *= smoothstep(dry, dry + .25, wet)*(.8 + .45*wet); transformed += sway(instanceMatrix[3].xy)/size;
      #else
        if (gone > .5) transformed = vec3(0., 0., -400.); else transformed += sway(transformed.xy);
      #endif
      #include <project_vertex>`); }; return m; };
  const web = {};
  {
    const N = 27, spokes = Array.from({ length: N }, (_, i) => (i + span(-0.22, 0.22)) / N * Math.PI * 2), pts = [], cols = [], beads = [];
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r * 1.06 + 0.02 * r];
    const line = (x0, y0, x1, y1, g0, g1) => { const f = 0.10 + 0.9 * Math.exp(-((Math.hypot(x1, y1) / 2.7) ** 2)); g0 *= f; g1 *= f; pts.push(x0, y0, 0, x1, y1, 0); cols.push(g0, g0, g0, g1, g1, g1); };
    spokes.forEach(a => { for (let r = 0.12; r < 9; r += 0.3) { const g = 0.34 + 0.3 * rnd(); line(...at(a, r), ...at(a, r + 0.3), g, g); } });
    web.spokes = pts.length / 3;
    const rings = []; for (let r = 0.16; r < 7.6; r += r < 0.6 ? 0.07 : 0.17 + r * 0.012) rings.push(r);
    rings.reverse().forEach(r => { for (let i = 0; i < N; i++) {
      if (r > 1.4 && rnd() < 0.035) continue; // torn threads
      const a = spokes[i], b = spokes[(i + 1) % N] + (i === N - 1 ? Math.PI * 2 : 0), r1 = r + span(-0.02, 0.02), r2 = r + span(-0.02, 0.02);
      let last = at(a, r1);
      for (let k = 1; k <= 5; k++) {
        const f = k / 5, sag = 1 - 0.055 * Math.sin(f * Math.PI), p = at(a + (b - a) * f, (r1 + (r2 - r1) * f) * sag), g = 0.12 + 0.5 * rnd() ** 2.5;
        line(...last, ...p, g, g); if (r > 0.7 && rnd() < 0.5 * Math.exp(-((r / 3.4) ** 2)) + 0.03) beads.push([...p, span(0.006, 0.02) * (rnd() < 0.12 ? 1.7 : 1)]); last = p;
      }
      if (r < 3.4 && !web.near) web.near = pts.length / 3; // rings wider than the screen are not worth watching
    } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); web.gone = new T.Float32BufferAttribute(new Float32Array(pts.length / 3), 1); g.setAttribute('gone', web.gone);
    const net = new T.LineSegments(g, windy(new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })));
    const dew = new T.InstancedMesh(new T.SphereGeometry(1, ...(lite ? [6, 5] : [10, 7])), windy(new T.MeshStandardMaterial({ color: 0xb9b9c0, metalness: 1, roughness: 0.06, envMapIntensity: 1.5 })), beads.length);
    dew.geometry.setAttribute('dry', new T.InstancedBufferAttribute(new Float32Array(beads.map(() => rnd() * 0.95 - 0.2)), 1)); // how wet it must be before this drop forms
    const m = new T.Matrix4(); web.bead = (i, there) => { const [x, y, r] = beads[i], k = there ? r : 1e-5; dew.setMatrixAt(i, m.makeScale(k, k * 1.15, k).setPosition(x, y, 0)); }; beads.forEach((_, i) => web.bead(i, true)); web.drops = beads;
    net.frustumCulled = dew.frustumCulled = false; root.add(net, dew); Object.assign(web, { pts, net, dew, total: pts.length / 3, beads: beads.length });
  }

  // ---- spider ---- body space: head towards +Y, back towards the viewer (+Z)
  const shell = (o = {}) => new T.MeshPhysicalMaterial({ color: 0x0d0807, roughness: 0.46, clearcoat: 0.7, clearcoatRoughness: 0.24, envMapIntensity: 1.15, ...o });
  const body = new T.Group(); root.add(body);
  const add = (geo, mat, x, y, z, parent = body) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const warp = (geo, f) => { const p = geo.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; };
  const hairMat = new T.MeshStandardMaterial({ color: 0x6b5146, roughness: 0.5, envMapIntensity: 1.1 });
  const bristle = (mesh, count, len, back) => { // hairs grow along the surface normal and lie towards the tail
    const p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal, geo = new T.ConeGeometry(0.0024, 1, 3); geo.translate(0, 0.5, 0);
    const h = new T.InstancedMesh(geo, hairMat, count), m = new T.Matrix4(), q = new T.Quaternion(), d = V(), o = V();
    for (let i = 0; i < count; i++) { const k = Math.floor(rnd() * p.count); o.fromBufferAttribute(p, k); d.fromBufferAttribute(n, k); d.x += span(-0.35, 0.35); d.y += span(-0.35, 0.35) - back; d.normalize(); h.setMatrixAt(i, m.compose(o, q.setFromUnitVectors(Y, d), V(1, len * span(0.5, 1.25), 1))); }
    if (lite) h.count = count * 0.45 | 0; mesh.add(h);
  };

  const skin = (size, paint) => { const c = document.createElement('canvas'); c.width = size * 2; c.height = size; paint(c.getContext('2d'), size * 2, size); const t = new T.CanvasTexture(c); t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const dot = (c, x, y, rx, ry, tone) => { c.fillStyle = tone; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  // blur a whole layer once: a filter on every dot stalls the GPU long enough to lose the context
  const soft = (c, px, paint) => { const l = document.createElement('canvas'); l.width = c.canvas.width; l.height = c.canvas.height; paint(l.getContext('2d')); c.filter = `blur(${px}px)`; c.drawImage(l, 0, 0); c.filter = 'none'; };
  const PITS = [[0.36, 62], [0.47, 84], [0.58, 70], [0.67, 48]]; // paired dents where muscles attach inside the abdomen
  const pits = (c, w, h, rx, ry, tone) => PITS.forEach(([y, x]) => [-1, 1].forEach(k => dot(c, w * 0.25 + x * k, h * y, rx, ry, tone)));
  // the marking: a ragged leaf down the back, dark at the rim, broken up by pores
  const mark = skin(1024, (c, w, h) => {
    c.fillStyle = '#1a100d'; c.fillRect(0, 0, w, h);
    soft(c, 6, l => { for (let i = 0; i < 1500; i++) dot(l, rnd() * w, rnd() * h, span(8, 60), span(5, 30), `rgba(${rnd() < 0.5 ? '74,42,32' : '2,1,1'},${span(0.05, 0.16)})`); });
    const leaf = (l, grow, tone) => { l.fillStyle = tone; l.beginPath();
      const edge = (f, side) => { const body = Math.sin(Math.PI * f) ** 0.7 * (0.55 + 0.45 * Math.cos(f * 12.5)) * 120 + 20, tooth = 14 * Math.abs(Math.sin(f * 31 + side)); return (body + tooth) * grow; };
      for (let i = 0; i <= 90; i++) { const f = i / 90; l.lineTo(w * 0.25 - edge(f, 0.4), h * (0.22 + 0.6 * f)); } for (let i = 90; i >= 0; i--) { const f = i / 90; l.lineTo(w * 0.25 + edge(f, 0), h * (0.22 + 0.6 * f)); } l.fill(); };
    soft(c, 8, l => leaf(l, 1.2, '#3a0705')); soft(c, 4, l => leaf(l, 1, '#74100b')); soft(c, 9, l => leaf(l, 0.62, '#a01c10'));
    soft(c, 5, l => { for (let i = 0; i < 700; i++) dot(l, rnd() * w, rnd() * h, span(5, 26), span(4, 16), `rgba(${rnd() < 0.6 ? '14,4,3' : '190,70,40'},${span(0.05, 0.22)})`); }); // blotches
    for (let i = 0; i < 12000; i++) dot(c, rnd() * w, rnd() * h, span(0.8, 2.4), span(0.8, 2.4), `rgba(6,2,2,${span(0.08, 0.4)})`);
    soft(c, 3, l => pits(l, w, h, 8, 7, 'rgba(3,1,1,.9)'));
  }); mark.colorSpace = T.SRGBColorSpace;
  const speck = (c, n, big, lo, hi) => { for (let i = 0; i < n; i++) { const g = span(lo, hi) | 0; dot(c, rnd() * c.canvas.width, rnd() * c.canvas.height, span(0.8, big), span(0.8, big * 0.75), `rgba(${g},${g},${g},.45)`); } };
  const pores = skin(1024, (c, w, h) => {
    c.fillStyle = '#909090'; c.fillRect(0, 0, w, h);
    soft(c, 6, l => { for (let i = 0; i < 1300; i++) { const g = span(110, 178) | 0; dot(l, rnd() * w, rnd() * h, span(14, 60), span(5, 14), `rgba(${g},${g},${g},.4)`); } });
    speck(c, 14000, 3, 70, 190); soft(c, 5, l => pits(l, w, h, 14, 12, '#101010'));
  });
  const grain = skin(512, (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); speck(c, 12000, 2.4, 70, 185); });

  const round = lite ? [72, 54] : [128, 96], tail = new T.Group(); tail.position.set(0, -0.32, 0.02); body.add(tail);
  const abdomen = add(warp(new T.SphereGeometry(0.62, ...round), v => { const f = v.y / 0.62; v.x *= 1.0 - 0.12 * f; v.z *= 1.0 - 0.08 * f; v.y *= 1.2; if (f < -0.45) { const k = ((-f - 0.45) / 0.55) ** 1.4 * 0.34; v.x *= 1 - k; v.z *= 1 - k; } v.z += 0.05 * Math.cos(f * 1.4); }), shell({ color: 0xffffff, map: mark, bumpMap: pores, bumpScale: 2.2, roughnessMap: pores, roughness: 0.72, clearcoat: 0.55, clearcoatRoughness: 0.3 }), 0, -0.68, 0.12, tail);
  bristle(abdomen, 5200, 0.062, 1.5);
  for (const [x, y, k] of [[-0.05, -1.42, 1], [0.05, -1.42, 1], [-0.028, -1.4, 0.7], [0.028, -1.4, 0.7]]) { const m = add(new T.CapsuleGeometry(0.03 * k, 0.1 * k, 6, 12), shell({ bumpMap: grain, bumpScale: 1 }), x, y, 0.05 + (1 - k) * 0.12, tail); m.rotation.z = -x * 4; }
  add(new T.CapsuleGeometry(0.07, 0.16, 6, 16), shell(), 0, -0.34, 0.02); // the narrow waist
  // head shield: raised head, a central pit, furrows running out to each leg
  const thorax = add(warp(new T.SphereGeometry(0.4, ...round), v => {
    const f = v.y / 0.4, x = v.x / 0.4, top = Math.max(0, v.z / 0.4); v.x *= 1.0 - 0.34 * Math.max(0, f) ** 1.3; v.y *= 1.16; v.z *= 0.6 + 0.2 * Math.exp(-(((f - 0.62) / 0.4) ** 2));
    const a = Math.atan2(x, f + 0.18), d = Math.hypot(x, f + 0.18), furrow = Math.max(0, Math.cos(a * 4)) ** 6 * Math.exp(-(((d - 0.42) / 0.26) ** 2)) * (f < 0.55 ? 1 : 0), pit = Math.exp(-((x / 0.07) ** 2) - (((f + 0.18) / 0.2) ** 2));
    const neck = Math.exp(-(((f - 0.3 - Math.abs(x) * 0.35) / 0.07) ** 2)); v.z -= top * (0.028 * furrow + 0.06 * pit + 0.022 * neck);
  }), shell({ bumpMap: grain, bumpScale: 2, color: 0x2a1a15, clearcoat: 0.4, clearcoatRoughness: 0.35 }), 0, 0.08, 0.04);
  bristle(thorax, 2600, 0.05, -0.8);
  const eye = new T.MeshPhysicalMaterial({ color: 0x050203, roughness: 0.02, clearcoat: 1, envMapIntensity: 1.9 });
  for (const s of [-1, 1]) {
    [[0.05, 0.492, 0.2, 0.04], [0.135, 0.465, 0.195, 0.03], [0.06, 0.42, 0.265, 0.03], [0.155, 0.39, 0.225, 0.026]].forEach(([x, y, z, k]) => { add(new T.SphereGeometry(k, 24, 18), eye, x * s, y, z); const lid = add(new T.TorusGeometry(k * 0.98, k * 0.22, 8, 24), shell(), x * s, y, z); lid.lookAt(body.localToWorld(V(x * s * 2.2, y + 0.35, z + 0.6))); });
    const jaw = add(warp(new T.SphereGeometry(0.105, 32, 24), v => { const f = v.y / 0.105; v.y *= 1.85; v.x *= 1 - 0.18 * f; }), shell({ color: 0x170b09, bumpMap: grain, bumpScale: 1 }), 0.095 * s, 0.58, 0); jaw.rotation.set(-0.45, 0, -0.07 * s); bristle(jaw, 420, 0.06, -0.8);
    const fang = add(warp(new T.ConeGeometry(0.03, 0.22, 16, 10), v => { const f = v.y / 0.22 + 0.5; v.x -= s * 0.05 * f * f; }), shell({ color: 0x2a0806, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }), 0.095 * s, 0.77, -0.1); fang.rotation.set(-0.8, 0, 0.12 * s);
  }

  // A leg is one continuous skin bent around its joints on the GPU, hairs included.
  // position = (t along the leg 0..3, angle round it, height above the skin)
  const girth = t => { // thigh, knee, shin, long foot, toe: each swells a little and pinches at its joint
    const swell = (a, b, r0, r1, belly) => { const f = (t - a) / (b - a); return r0 + (r1 - r0) * f + belly * Math.sin(Math.PI * Math.min(1, Math.max(0, f)) ** 0.8); };
    const k = t < 1 ? swell(0, 1, 0.062, 0.058, 0.030) : t < 1.26 ? swell(1, 1.26, 0.056, 0.052, 0.012) : t < 2 ? swell(1.26, 2, 0.050, 0.040, 0.014) : t < 2.66 ? swell(2, 2.66, 0.036, 0.022, 0.004) : swell(2.66, 3, 0.022, 0.007, 0.003);
    return k * (1 - [1, 1.26, 2, 2.66].reduce((s, j) => s + 0.2 * Math.exp(-(((t - j) / 0.022) ** 2)), 0));
  };
  const legSkin = (() => {
    const pos = [], rad = [], ext = [], col = [], uv = [], idx = [], R = 110, S = 18;
    const tone = t => { const j = [1, 1.26, 2, 2.66].reduce((s, k) => s + Math.exp(-(((t - k) / 0.05) ** 2)), 0) * 0.8, n = 0.85 + 0.3 * rnd(), late = Math.max(0, t - 2) * 0.010; return [(0.012 + 0.05 * j + late) * n, (0.0075 + 0.008 * j + late * 0.45) * n, (0.0065 + 0.005 * j + late * 0.3) * n]; };
    for (let i = 0; i <= R; i++) { const t = i / R * 3, c = tone(t); for (let k = 0; k <= S; k++) { pos.push(t, k / S * Math.PI * 2, 0); rad.push(girth(t)); ext.push(0, 0); col.push(...c); uv.push(k / S, t * 1.6); if (i < R && k < S) { const a = i * (S + 1) + k, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } } }
    for (let i = 0; i < 2800; i++) {
      const spine = rnd() < 0.05, t = 0.03 + 2.95 * rnd() ** 0.8, a = rnd() * Math.PI * 2, len = spine ? span(0.10, 0.17) : span(0.03, 0.085), w = spine ? 0.0042 : 0.0026, lean = len * span(0.5, 1.1), n = pos.length / 3, c = spine ? [0.012, 0.008, 0.007] : [0.20, 0.135, 0.10], g = girth(t);
      pos.push(t, a, -0.004, t, a, -0.004, t, a, len * 0.75); rad.push(g, g, g); ext.push(-w, 0, w, 0, 0, lean); col.push(...c, ...c, ...c); uv.push(0, 0, 0, 0, 0, 0); idx.push(n, n + 1, n + 2);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('aRad', new T.Float32BufferAttribute(rad, 1)); g.setAttribute('aExt', new T.Float32BufferAttribute(ext, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); if (lite) g.setDrawRange(0, R * S * 6 + 1400 * 3); return g;
  })();
  const bendGLSL = `uniform vec3 uP[4]; uniform vec3 uSide; uniform float uThick; attribute float aRad; attribute vec2 aExt;
vec3 bone(float t){ return t < 1. ? mix(uP[0], uP[1], t) : t < 2. ? mix(uP[1], uP[2], t - 1.) : mix(uP[2], uP[3], t - 2.); }
vec3 spineAt(float t){ float k = t < 1.5 ? 1. : 2., d = t - k, w = .2;
  vec3 c = bone(t); if (abs(d) < w) { float s = (d + w)/(2.*w); vec3 a = bone(k - w), b = bone(k), e = bone(k + w); c = mix(mix(a, b, s), mix(b, e, s), s); }
  vec3 out1 = normalize(cross(uSide, normalize(uP[3] - uP[0]))); return c + out1*uThick*(.035*sin(3.14159*min(t, 1.)) + .05*sin(3.14159*clamp(t - 2., 0., 1.))); }
void legAt(out vec3 P, out vec3 N){ float t = position.x; vec3 T1 = normalize(spineAt(min(3., t + .02)) - spineAt(max(0., t - .02))), B = normalize(cross(uSide, T1)); float c = cos(position.y), s = sin(position.y);
  N = B*c + uSide*s; vec3 R1 = uSide*c - B*s; P = spineAt(t) + N*(aRad*uThick + position.z) + R1*aExt.x + T1*aExt.y; }
`;
  const bent = (mat, u) => { mat.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = bendGLSL + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 legP, objectNormal; legAt(legP, objectNormal);').replace('#include <begin_vertex>', s.vertexShader.includes('MeshDepth') || mat.isMeshDepthMaterial ? 'vec3 legQ, legN; legAt(legQ, legN); vec3 transformed = legQ;' : 'vec3 transformed = legP;'); }; mat.customProgramCacheKey = () => 'leg' + mat.type; return mat; };
  const limb = (len, thick) => {
    const u = { uP: { value: [V(), V(), V(), V()] }, uSide: { value: V(1, 0, 0) }, uThick: { value: thick } };
    const m = new T.Mesh(legSkin, bent(shell({ color: 0xffffff, vertexColors: true, bumpMap: grain, bumpScale: 2.5, roughness: 0.55, clearcoat: 0.32, clearcoatRoughness: 0.4, side: T.DoubleSide, shadowSide: T.BackSide }), u)); m.customDepthMaterial = bent(new T.MeshDepthMaterial({ side: T.DoubleSide }), u);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); return { u, len: [0.36, 0.34, 0.44].map(k => k * len) };
  };
  const LEN = [3.0, 2.35, 1.75, 2.75], ANG = [0.42, 1.02, 1.82, 2.6], HIP = [[0.15, 0.27], [0.22, 0.13], [0.22, -0.02], [0.15, -0.16]];
  const legs = []; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) legs.push({ i, s, parts: limb(LEN[i], [1.05, 0.95, 0.86, 1.05][i]), group: (i + (s > 0 ? 1 : 0)) % 2, foot: null, from: V(), step: 1, hand: V(), busy: 0 });
  const palps = [-1, 1].map(s => ({ s, parts: limb(0.66, 0.6) }));

  const bend = Math.cos(2.35);
  function solve({ u, len: [a, b, c] }, hip, foot, up) {
    let far = Math.sqrt(b * b + c * c - 2 * b * c * bend); const dir = foot.clone().sub(hip);
    let d = dir.length(); far = Math.min(far, Math.hypot(a, d)); /* near targets: knee straight up, never back over the body */ dir.divideScalar(d || 1); d = Math.min(d, (a + far) * 0.998); foot = hip.clone().addScaledVector(dir, d);
    const rise = up.clone().addScaledVector(dir, -up.dot(dir)).normalize(), cos = Math.min(1, Math.max(-1, (a * a + d * d - far * far) / (2 * a * d)));
    const k1 = hip.clone().addScaledVector(dir, a * cos).addScaledVector(rise, a * Math.sqrt(1 - cos * cos));
    const e = foot.clone().sub(k1).normalize(), out = rise.clone().addScaledVector(e, -rise.dot(e)); if (out.lengthSq() < 1e-6) out.copy(dir); out.normalize();
    const along = (b * b + far * far - c * c) / (2 * far), k2 = k1.clone().addScaledVector(e, along).addScaledVector(out, Math.sqrt(Math.max(0, b * b - along * along)));
    [hip, k1, k2, foot].forEach((p, i) => u.uP.value[i].copy(p)); u.uSide.value.crossVectors(dir, rise).normalize();
    return foot;
  }

  // ---- prey ----
  const fly = new T.Group(), flyIn = new T.Group(); fly.add(flyIn); fly.visible = false; root.add(fly);
  const wings = [], cocoon = (() => {
    const dark = shell({ color: 0x14161a, roughness: 0.35, bumpMap: grain, bumpScale: 1 }), P = (geo, mat, x, y, z) => add(geo, mat, x, y, z, flyIn);
    P(new T.SphereGeometry(0.062, 20, 16), dark, 0, 0.02, 0.07).scale.set(1.25, 1.2, 1.05); P(new T.SphereGeometry(0.066, 20, 16), shell({ color: 0x1d2a2c, roughness: 0.22, clearcoat: 1 }), 0, -0.095, 0.065).scale.set(1.25, 1.3, 1); P(new T.SphereGeometry(0.042, 16, 12), dark, 0, 0.105, 0.07).scale.set(1.3, 0.9, 1);
    for (const s of [-1, 1]) {
      P(new T.SphereGeometry(0.034, 16, 12), new T.MeshPhysicalMaterial({ color: 0x8a120a, roughness: 0.25, clearcoat: 1 }), 0.04 * s, 0.118, 0.085);
      const o = new T.Shape(); o.absellipse(0.04, -0.13, 0.066, 0.165, 0, Math.PI * 2); const hinge = new T.Group(); hinge.position.set(0.03 * s, 0.04, 0.12); hinge.scale.x = s; hinge.add(new T.Mesh(new T.ShapeGeometry(o, 16), new T.MeshPhysicalMaterial({ color: 0xc8d4e0, emissive: 0x39424c, transparent: true, opacity: 0.34, roughness: 0.18, iridescence: 1, side: T.DoubleSide, depthWrite: false }))); flyIn.add(hinge); wings.push({ hinge, s });
      for (let i = 0; i < 3; i++) { const l = P(new T.CylinderGeometry(0.004, 0.003, 0.15, 4), dark, 0.095 * s, 0.05 - i * 0.05, 0.035); l.rotation.z = s * (1.1 + i * 0.4); l.rotation.y = 0.5 * s; }
    }
    const wound = skin(256, (c, w, h) => { c.fillStyle = '#a8a8a8'; c.fillRect(0, 0, w, h); for (let i = 0; i < 520; i++) { const y = rnd() * h; c.strokeStyle = rnd() < 0.5 ? 'rgba(235,235,235,.4)' : 'rgba(70,70,70,.35)'; c.lineWidth = span(0.6, 2); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + span(-46, 46)); c.stroke(); } });
    const m = add(new T.CapsuleGeometry(0.098, 0.2, 10, 24), new T.MeshStandardMaterial({ color: 0xcfccc6, map: wound, bumpMap: wound, bumpScale: 2, roughness: 0.62, transparent: true }), 0, -0.03, 0.07, fly); m.visible = false; return m;
  })();
  const prey = { state: null, t: 0, next: 5, spot: V(), from: V(), wrap: 0, allowed: false, buzz: 0 };
  const flyAt = () => ({ x: prey.spot.x, y: prey.spot.y });
  function choose() { for (let i = 0; i < 40; i++) { const a = Math.random() * 7, d = 1.35 + Math.random() * 0.8, x = Math.cos(a) * d, y = Math.sin(a) * d; root.localToWorld(v.set(x, y, 0)).project(cam); const px = (v.x + 1) / 2 * W, py = (1 - v.y) / 2 * H; if (px > (hub.narrow ? 40 : W * 0.5) && px < W - 70 && py > 110 && py < H * (hub.narrow ? 0.46 : 0.86) && !holes.some(o => Math.hypot(o.x - x, o.y - y) < 0.8)) return V(x, y, 0.03); } return null; }
  function hunted(dt, now) {
    const p = prey; p.t += dt; p.buzz = 0; if (!p.state) { if (p.allowed && !end && !me.act && !me.drop && (p.next -= dt) < 0) { const s = choose(); p.next = 3; if (s) { p.spot.copy(s); p.from.set(s.x + (s.x > 0 ? 5 : -5) * 0.8, s.y + 3.4, 3); p.state = 'in'; p.t = 0; p.wrap = 0; p.turn = Math.random() * 7; fly.scale.setScalar(1.55); flyIn.visible = true; cocoon.visible = false; } } fly.visible = !!p.state; return; }
    fly.visible = true; const away = p.state === 'in' ? 1 - Math.min(1, p.t / 1.7) : p.state === 'free' ? Math.min(1, p.t / 1.3) : 0, e = away * away, loose = Math.min(1, away * 5); let flap = 0;
    fly.position.copy(p.spot).lerp(p.from, e); fly.position.x += Math.sin(now * 7.3) * 0.22 * loose; fly.position.y += Math.sin(now * 9.1 + 1) * 0.18 * loose; fly.position.z += wind(p.spot.x, p.spot.y, now) * (1 - loose); if (!loose) tug(fly.position);
    fly.rotation.z = p.turn;
    if (p.state === 'in') { flap = 1; if (p.t > 1.7) { p.state = 'stuck'; p.t = 0; shake.value = Math.min(1, shake.value + 0.45); say('twang', 1); if (!me.act) { me.face = me.turn + near(Math.atan2(p.spot.y - me.pos.y, p.spot.x - me.pos.x) - Math.PI / 2 - me.turn); me.next = 2; } } }
    else if (p.state === 'stuck' || p.state === 'hunted') { flap = p.wrap > 0.35 ? 0 : Math.max(0, Math.sin(now * 2.3) + Math.sin(now * 5.1) * 0.6) > 0.7 ? 1 : 0; if (flap) { fly.rotation.z += Math.sin(now * 46) * 0.13; shake.value = Math.max(shake.value, 0.16); } if (p.state === 'stuck' && (p.t > 17 || end)) { p.state = 'free'; p.t = 0; shake.value = Math.min(1, shake.value + 0.4); } }
    else if (p.state === 'free') { flap = 1; if (p.t > 1.3) { p.state = null; p.next = 9 + Math.random() * 9; } }
    else if (p.state === 'wrapped') { if (p.t > 7 || end) { p.state = 'fall'; p.t = 0; } }
    else if (p.state === 'fall') { fly.position.y -= 7 * p.t * p.t; fly.rotation.z += p.t * 2; if (p.t > 1.4) { p.state = null; p.next = 9 + Math.random() * 9; } }
    if (p.wrap > 0) { cocoon.visible = true; cocoon.material.opacity = Math.min(1, p.wrap * 1.6); const k = 0.55 + 0.45 * p.wrap; cocoon.scale.set(k, 0.8 + 0.2 * p.wrap, k); cocoon.rotation.y = p.wrap * 14; flyIn.rotation.y = p.wrap * 14; flyIn.visible = p.wrap < 0.85; } else flyIn.rotation.y = 0;
    wings.forEach(({ hinge, s }) => { hinge.rotation.y = flap ? s * Math.sin(now * 90 + s) * 0.9 : s * -0.12; hinge.rotation.z = (flap ? 0.95 : 0.5) * s; }); p.buzz = flap * (loose ? 1 : 0.55);
  }

  // ---- tearing and mending ----
  const holes = [], held = { on: false, v: new T.Vector2(), to: new T.Vector2() };
  function tear(x, y) {
    const seg = [], drops = [], ragged = (px, py) => { const a = Math.atan2(py - y, px - x); return Math.hypot(px - x, py - y) < 0.56 * (0.8 + 0.25 * Math.sin(a * 3 + x * 9) + 0.16 * Math.sin(a * 7 + y * 5)); };
    for (let i = 0; i < web.total; i += 2) if (!web.gone.array[i] && ragged((web.pts[i * 3] + web.pts[i * 3 + 3]) / 2, (web.pts[i * 3 + 1] + web.pts[i * 3 + 4]) / 2)) { seg.push(i); web.gone.array[i] = web.gone.array[i + 1] = 1; }
    web.drops.forEach(([bx, by], i) => { if (ragged(bx, by)) { drops.push(i); web.bead(i, false); } });
    web.gone.needsUpdate = web.net.geometry.attributes.gone.needsUpdate = true; web.dew.instanceMatrix.needsUpdate = true; holes.push({ x, y, seg, drops, done: 0, f: 0, age: 0 }); shake.value = 1; wet.value *= 0.75;
  }
  function mend(h, f) { const n = Math.floor(h.seg.length * f); if (n === h.done && f < 1) return; for (; h.done < n; h.done++) { const i = h.seg[h.done]; web.gone.array[i] = web.gone.array[i + 1] = 0; } web.gone.needsUpdate = true; if (f >= 1) { h.drops.forEach(i => web.bead(i, true)); web.dew.instanceMatrix.needsUpdate = true; holes.splice(holes.indexOf(h), 1); } }

  // ---- weather ----
  const sky2 = { next: 9, since: 99, wait: 0 };
  function weather(dt, now) {
    rain.value = damp(rain.value, now < 3 ? 0 : 0.18 + 0.82 * Math.max(0, Math.sin(now * 0.085)) ** 1.5, 0.6, dt); // showers that come and go
    wet.value = Math.min(1, Math.max(0.2, wet.value + (rain.value * 0.05 - 0.012 - shake.value * 0.09) * dt)); // a good shake throws the drops off
    sky2.since += dt; if ((sky2.next -= dt) < 0) { sky2.next = 16 + Math.random() * 18; sky2.since = 0; sky.material.uniforms.strike.value = Math.random() * 1.3 - 0.5; say('thunder', 0.7 + Math.random() * 1.3); }
    const s = sky2.since; flash.value = s > 2 ? 0 : Math.max(Math.exp(-s * 8), s > 0.4 ? 0.7 * Math.exp(-(s - 0.4) * 5) : 0); // two soft pulses, kept well under three a second
    key.intensity = 3.4 * (1 + 1.3 * flash.value); scene.environmentIntensity = 1 + 0.9 * flash.value;
  }

  // ---- behaviour ----
  const me = { pos: V(0, 0, 0.42), vel: V(), turn: 2.0, spin: 0, goal: V(), face: 2.0, next: 3, act: null, drop: still ? null : { t: 0, go: false, done: null }, line: 0, quiet: 0, groom: null, scare: 0, calmFor: 0 };
  const mouse = { x: 0, y: 0, at: -1e9 };
  const hub = { x: 0, y: 0, k: 1 }, pose = { x: 0.42, y: 0.02, k: 1, face: 2.0, calm: 0 }; let W = 1, H = 1, spun = 1, end = null;
  const ray = new T.Raycaster(), plane = new T.Plane(UP, 0), hit = V();
  const toWeb = p => { ray.setFromCamera({ x: p.x / W * 2 - 1, y: 1 - p.y / H * 2 }, cam); ray.ray.intersectPlane(plane, hit); return root.worldToLocal(hit.clone()); };
  const place = (x, y, z) => V(x, y, z).applyAxisAngle(UP, me.turn).add(me.pos);
  const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
  const near = a => Math.atan2(Math.sin(a), Math.cos(a));
  const look = new T.Vector2(), eyeTo = new T.Vector2(), v = V();

  let sharp = lite ? 1.5 : 2, ticks = 0;
  // a phone that still cannot keep up gets a coarser picture, unless that turns out not to help (30fps battery savers)
  const pace = { from: 0, last: 0, n: 0, was: 0, done: !lite || still };
  function keepUp() {
    const t = performance.now(); if (t - pace.last > 1000) { pace.from = t; pace.n = 0; } pace.last = t; if (pace.n++ < 90) return;
    const each = (t - pace.from) / 90; pace.from = t; pace.n = 1;
    if (pace.was) { pace.done = true; if (each > pace.was * 0.9) sharp = 1.5; else return; } else if (each > 22) { pace.was = each; sharp = 1; } else return;
    gl.setPixelRatio(Math.min(sharp, devicePixelRatio || 1));
  }
  function resize() {
    const h = canvas.clientHeight || innerHeight; if (W === innerWidth && H === h) return; // a phone's address bar sliding away is not a new size
    W = innerWidth; H = h; const narrow = W < 736; gl.setPixelRatio(Math.min(sharp, devicePixelRatio || 1)); gl.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); sky.material.uniforms.aspect.value = W / H;
    hub.half = Math.tan(cam.fov * Math.PI / 360) * 10; hub.base = narrow ? Math.min(0.62, W / H * 1.12) : Math.min(1, W / H * 0.62); hub.narrow = narrow; hub.fresh = true;
  }

  function frame(dt, now) {
    if (still) { dt = 1; now = 1; }
    time.value = now; shake.value = damp(shake.value, 0, 3.2, dt); look.lerp(eyeTo, 1 - Math.exp(-2.5 * dt));
    if (!still) { cam.position.x = look.x * 0.35; cam.position.y = look.y * 0.22; cam.lookAt(0, 0, 0); } sky.material.uniforms.look.value.copy(look); cam.updateMatrixWorld(); root.updateMatrixWorld();

    // travel with the page
    const go = hub.fresh || still ? 1 : 1 - Math.exp(-6 * dt); hub.fresh = false;
    hub.x += ((hub.narrow ? 0 : hub.half * cam.aspect * pose.x) - hub.x) * go; hub.y += ((hub.narrow ? hub.half * 0.42 : hub.half * pose.y) - hub.y) * go; hub.k += (hub.base * (hub.narrow ? 1 + (pose.k - 1) * 0.25 : pose.k) - hub.k) * go;
    root.position.set(hub.x, hub.y, 0); root.scale.setScalar(hub.k); key.target.position.copy(root.position); key.position.set(hub.x + 3, hub.y + 5, 7); root.updateMatrixWorld();
    // spin the web: spokes for the first third, then the spiral, with the spider at the loose end
    { const f = spun, n = f >= 1 ? web.total : f < 0.34 ? web.spokes * f / 0.34 : web.near + (web.total - web.near) * (f - 0.34) / 0.66, k = Math.floor(n / 2) * 2;
      web.net.geometry.setDrawRange(0, k); web.dew.count = f >= 1 ? web.beads : Math.floor(web.beads * Math.max(0, (f - 0.4) / 0.6));
      if (f < 0.985) { const i = Math.max(0, k - 1) * 3; end = V(web.pts[i], web.pts[i + 1], 0); if (f < 0.34) end.clampLength(0, 1.5); else end.clampLength(0, 2.1); } else end = null; }

    if (!still) weather(dt, now);
    // a pulled web follows the hand, then springs back
    if (held.on) pull.value.lerp(held.to, 1 - Math.exp(-30 * dt)); else { held.v.addScaledVector(pull.value, -330 * dt).multiplyScalar(Math.exp(-6.5 * dt)); pull.value.addScaledVector(held.v, dt); }
    if (end) while (holes.length) mend(holes[0], 1); holes.forEach(h => { h.age += dt; });
    if (!still) hunted(dt, now); me.scare = damp(me.scare, 0, 2.2, dt); me.calmFor += dt; me.quiet += dt; me.line = me.drop ? 1 : Math.max(0, me.line - dt * 1.6);
    if (!me.act && !me.drop && !end && holes.length && holes[0].age > 1.1) { const h = holes[0]; me.act = { mode: 'mend', t: 0, spot: () => h, hole: h }; say('skitter'); }

    // wander when idle; brace and lean when working a thread
    const act = me.act; let aim = null, lean = V(); const steady = act && !act.spot;
    if (act?.spot) {
      const s = act.spot(); aim = V(s.x, s.y, 0); const d = aim.clone().sub(me.pos).setZ(0), l = d.length() || 1; me.face = me.turn + near(Math.atan2(d.y, d.x) - Math.PI / 2 - me.turn); me.groom = null; me.quiet = 0;
      if (!act.there) { me.goal.copy(aim).addScaledVector(d, -(act.mode === 'mend' ? 0.95 : 0.88) / l); if (me.goal.distanceTo(v.copy(me.pos).setZ(0)) < 0.16 || act.t > 2.6) { act.there = true; act.t = 0; if (act.mode === 'hunt') say('wrap'); } }
      else if (act.mode === 'hunt') { prey.wrap = Math.min(1, act.t / 2); if (act.t > 2.15) { prey.state = 'wrapped'; prey.t = 0; me.act = null; me.next = 1.5; act.done(true); } }
      else { act.hole.f = Math.min(1, act.hole.f + dt / 2.8); mend(act.hole, act.hole.f); if (act.hole.f >= 1) { me.act = null; me.next = 0.8; say('twang', 0); } }
    } else if (act) {
      aim = toWeb(act.at()); const to = Math.atan2(aim.y - me.pos.y, aim.x - me.pos.x) - Math.PI / 2; me.face = me.turn + near(to - me.turn) * 0.75;
      lean.set(aim.x - me.pos.x, aim.y - me.pos.y, 0).normalize().multiplyScalar(act.mode === 'reel' ? -0.3 + 0.16 * Math.sin(act.t * 21) : act.t < 0.1 ? -0.16 : 0.2);
    } else if (end) { me.groom = null; me.goal.copy(end); me.next = 0; if (end.distanceTo(me.pos) > 0.5) me.face = me.turn + near(Math.atan2(end.y - me.pos.y, end.x - me.pos.x) - Math.PI / 2 - me.turn); }
    else if (!still && now - mouse.at < 3.5 && me.scare < 0.25) { // keeps an eye on the cursor and edges towards it
      const m = toWeb(mouse), free = 1 - pose.calm * 0.9, l = Math.hypot(m.x, m.y) || 1, reach = Math.min(0.8, l * 0.3) * free; me.goal.set(m.x / l * reach, m.y / l * reach, 0); me.next = 1; me.groom = null; me.quiet = 0;
      if (Math.hypot(m.x - me.pos.x, m.y - me.pos.y) > 0.9) me.face = me.turn + near(pose.face + near(Math.atan2(m.y - me.pos.y, m.x - me.pos.x) - Math.PI / 2 - pose.face) * free - me.turn);
    }
    else if (me.groom) { if ((me.groom.t += dt) > 3.4) { me.groom = me.groom.again ? { t: 0, s: -me.groom.s } : null; me.quiet = me.groom ? 9 : 0; me.next = 0.8; } }
    else if (!still && me.quiet > 5 && pose.calm < 0.6 && prey.state !== 'in') me.groom = { t: 0, s: Math.random() < 0.5 ? -1 : 1, again: true }; // cleans one front leg, then the other
    else if (!still && (me.next -= dt) < 0) { me.next = span(2.2, 5); const a = rnd() * 7, r = span(0.1, 0.5) * (1 - pose.calm * 0.8); me.goal.set(Math.cos(a) * r, Math.sin(a) * r, 0); me.face = me.turn + near(pose.face + span(-0.5, 0.5) * (1 - pose.calm * 0.75) - me.turn); }
    if (still) { me.turn = me.face = pose.face; } else {
      me.spin += (near(me.face - me.turn) * (act ? 90 : 14) - me.spin * (act ? 15 : 6)) * dt; me.turn += me.spin * dt;
      v.copy(me.goal).add(lean).sub(me.pos); v.z = 0.42 - 0.16 * me.scare + 0.02 * Math.sin(now * 1.6) + wind(me.pos.x, me.pos.y, now) - me.pos.z;
      me.vel.addScaledVector(v, (steady ? 120 : act ? 46 : me.scare > 0.3 ? 60 : end ? 26 : 9) * dt).multiplyScalar(Math.exp(-(steady ? 13 : act || me.scare > 0.3 ? 10 : end ? 8 : 5) * dt)); me.pos.addScaledVector(me.vel, dt);
    }
    if (me.drop) { // comes down head first on its own line
      const D = me.drop; if (D.go) D.t += dt; const f = Math.min(1, D.t / 1.5), top = (hub.half - hub.y) / hub.k + 1.6; const e = f < 0.75 ? 1 - (1 - f / 0.75) ** 2 * 1 : 1 + 0.045 * Math.sin((f - 0.75) / 0.25 * Math.PI * 2) * (1 - f) * 4;
      me.pos.set(0.12 * Math.sin(D.t * 4) * (1 - f), top * (1 - e), 0.42 + 0.7 * (1 - f)); me.vel.set(0, 0, 0); me.spin = 0; me.turn = me.face = Math.PI + 0.16 * Math.sin(D.t * 5) * (1 - f);
      if (f >= 1) { me.drop = null; me.goal.set(0, 0, 0); me.next = 0.1; shake.value = 1; say('land'); D.done?.(); }
    }
    body.position.copy(me.pos); body.rotation.set(0, 0, me.turn); body.rotateX(-0.04 + Math.min(3, me.vel.length()) * 0.03 + (act ? 0.1 : 0) - me.scare * 0.12); body.updateMatrixWorld();
    const breath = 1 + 0.014 * Math.sin(now * 2.1); tail.scale.set(breath * 0.86, 0.86, breath * 0.86); tail.rotation.set(0.05 * Math.sin(now * 1.1), 0, 0.06 * Math.sin(now * 0.8) - me.spin * 0.04);

    legs.forEach(L => {
      const a = ANG[L.i] * -L.s, reach = LEN[L.i] * (me.drop ? 0.5 + 0.03 * Math.sin(now * 9 + L.i * 2 + L.s) : 0.7 - 0.09 * me.scare), rest = place(-Math.sin(a) * reach, Math.cos(a) * reach + 0.05, 0); rest.z = 0;
      const hip = place(HIP[L.i][0] * L.s, HIP[L.i][1], 0.02);
      if (!L.foot || still || me.drop) { L.foot = rest.clone(); L.from.copy(rest); L.to = rest.clone(); }
      const off = L.foot.distanceTo(rest), blocked = legs.some(o => o.step < 1 && o.group !== L.group);
      if (L.step >= 1 && (off > 0.62 || (off > 0.2 && !blocked))) { L.step = 0; L.from.copy(L.foot); }
      if (L.step < 1) { L.step = Math.min(1, L.step + dt / (act?.spot && !act.there || me.scare > 0.3 ? 0.085 : 0.17)); const e = L.step * L.step * (3 - 2 * L.step); L.foot.lerpVectors(L.from, rest, e); L.lift = Math.sin(Math.PI * L.step) * 0.3; } else L.lift = 0;
      const tip = tug(L.foot.clone()); tip.z = me.drop ? me.pos.z - 0.25 : wind(tip.x, tip.y, now) + L.lift - 0.06;

      // front legs throw and haul
      const working = act && L.i === 0 && (steady || act.there), clean = !act && me.groom?.s === L.s && L.i === 0; L.busy = damp(L.busy, working || clean ? 1 : 0, clean ? 7 : 16, dt);
      if (clean) { const q = me.groom.t; L.hand.lerp(place(0.05 * L.s + 0.03 * Math.sin(q * 11), 0.78 + 0.13 * Math.sin(q * 5.5), -0.06 + 0.05 * Math.cos(q * 11)), 1 - Math.exp(-14 * dt)); }
      else if (working && act.spot) { // turns the prey, or lays new thread, hand over hand
        const c = act.t * 17 + (L.s > 0 ? Math.PI : 0), d = aim.clone().sub(me.pos).setZ(0).normalize(); L.hand.lerp(me.pos.clone().addScaledVector(d, 0.92 + 0.2 * Math.sin(c)).add(V(-d.y, d.x, 0).multiplyScalar(-0.2 * L.s + 0.1 * Math.cos(c))).setZ(0.12 + 0.12 * Math.cos(c)), 1 - Math.exp(-30 * dt));
      } else if (working) {
        const d = aim.clone().sub(me.pos).setZ(0).normalize(), side = V(-d.y, d.x, 0), lead = L.s === act.side; let far, high, wide = 0.16;
        if (act.mode === 'reel') { const c = Math.sin(act.t * 21 + (lead ? 0 : Math.PI)); far = 1.6 + 0.6 * c; high = 0.62 + 0.18 * Math.cos(act.t * 21 + (lead ? 0 : Math.PI)); }
        else if (!lead) { far = 1.6; high = 0.35; wide = 0.6; }
        else if (act.t < 0.1) { far = 0.7; high = 1.6; } // wind up
        else { far = 2.45; high = 0.6; }
        const want = me.pos.clone().addScaledVector(d, far).addScaledVector(side, wide * (lead ? 0.2 : -1) * L.s).setZ(high);
        L.hand.lerp(want, 1 - Math.exp(-(lead ? 38 : 20) * dt));
      } else if (L.busy < 0.02) L.hand.copy(tip);
      if (L.busy > 0.02) tip.lerp(L.hand, L.busy);
      L.end = solve(L.parts, hip, tip, UP); feet.value[L.i * 2 + (L.s > 0 ? 1 : 0)].set(L.foot.x, L.foot.y, me.drop ? 0 : (1 - L.lift / 0.3) * (1 - L.busy));
    }); stand.value.set(me.pos.x, me.pos.y);
    palps.forEach(p => { const w = Math.sin(now * 5 + p.s * 1.4) * 0.05 + Math.sin(now * 1.3 + p.s) * 0.05; solve(p.parts, place(0.13 * p.s, 0.4, 0), place((0.17 + w) * p.s, 0.88 + w, 0.02 + w), UP); });
    if (act) act.t += dt;
    const all = !lite || still || !ticks, odd = ticks++ % 2; gl.shadowMap.autoUpdate = false; // lite takes turns: sky on one frame, shadows on the next
    if (all || !odd) { gl.setRenderTarget(blur); gl.render(far, cam); gl.setRenderTarget(null); }
    if (all || odd) gl.shadowMap.needsUpdate = true;
    gl.render(scene, cam); if (!pace.done) keepUp();
  }

  resize(); addEventListener('resize', () => { resize(); if (still) frame(1, 1); });
  gl.compile(scene, cam);
  return Object.assign(api, {
    frame,
    arrive() { return me.drop ? new Promise(done => { Object.assign(me.drop, { go: true, done }); }) : Promise.resolve(); },
    get line() { return me.line; }, get rain() { return rain.value; }, get buzz() { return prey.buzz; },
    hungry(yes) { prey.allowed = yes && pose.calm < 0.6; },
    // where the stuck fly is on screen, or null
    fly() { if (prey.state !== 'stuck') return null; root.localToWorld(v.copy(fly.position)).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; },
    hunt() { if (prey.state !== 'stuck' || me.drop) return Promise.resolve(false); prey.state = 'hunted'; say('skitter'); return new Promise(done => { me.act = { mode: 'hunt', t: 0, spot: flyAt, done }; }); },
    grab(p) { if (end || me.drop) return false; const w = toWeb(p); if (holes.some(h => Math.hypot(h.x - w.x, h.y - w.y) < 0.5)) return false; grab.value.set(w.x, w.y); pull.value.set(0, 0); held.v.set(0, 0); held.to.set(0, 0); held.on = true; return true; },
    // stretches less the further it is pulled, and gives way past two units
    drag(p) { if (!held.on) return false; const w = toWeb(p), x = w.x - grab.value.x, y = w.y - grab.value.y, d = Math.hypot(x, y) || 1e-6, k = 1.05 * (1 - Math.exp(-d / 1.05)) / d; held.to.set(x * k, y * k); if (d < 2) return false; tear(grab.value.x, grab.value.y); held.on = false; return true; },
    release() { if (!held.on) return 0; held.on = false; const n = pull.value.length(); shake.value = Math.min(1, shake.value + n * 0.6); return n; },
    pose(p) { if (Math.abs(p.face - pose.face) > 0.02) me.next = Math.min(me.next, 0.15); Object.assign(pose, p); },
    build(f) { spun = f; },
    feel(p, power) { if (me.act || end || me.drop) return; const w = toWeb(p); me.face = me.turn + near(Math.atan2(w.y - me.pos.y, w.x - me.pos.x) - Math.PI / 2 - me.turn) * 0.6; me.next = 1.6; shake.value = Math.min(0.8, shake.value + power); },
    // screen position of a body part: eyes, fangs, silk, claw, or a foot number
    part(name) {
      if (name === 'silk') tail.localToWorld(v.set(0, -1.46, 0.08)); else if (name === 'eyes') body.localToWorld(v.set(-0.05, 0.47, 0.24)); else if (name === 'fangs') body.localToWorld(v.set(0, 0.8, -0.05));
      else { const L = name === 'claw' ? legs[4] : legs[name]; if (!L.end) return { x: W, y: 0 }; root.localToWorld(v.copy(L.end)); }
      v.project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H };
    },
    look(x, y) {
      eyeTo.set(x / W * 2 - 1, 1 - y / H * 2); const t = performance.now(), gap = t - (mouse.ms ?? 0), fast = Math.hypot(x - mouse.x, y - mouse.y) / Math.max(8, gap); Object.assign(mouse, { x, y, ms: t, at: time.value });
      if (still || me.act || me.drop || end || held.on || gap > 120 || fast < 3.2 || me.calmFor < 3) return;
      const m = toWeb(mouse), dx = me.pos.x - m.x, dy = me.pos.y - m.y, l = Math.hypot(dx, dy) || 1; if (l > 2.6) return; // something fast went past
      me.scare = 1; me.calmFor = 0; me.groom = null; me.goal.set(dx / l * 0.9, dy / l * 0.9, 0); me.next = 1.6; shake.value = Math.min(1, shake.value + 0.5); say('skitter');
    },
    tip() { const L = legs.find(l => l.i === 0 && l.s === (me.act?.side ?? me.side ?? 1)); if (!L.end) return { x: W, y: 0 }; v.copy(L.end); root.localToWorld(v).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; },
    cast(at) { if (me.drop || me.act?.mode === 'hunt') return { at }; const p = toWeb(at()), rel = near(Math.atan2(p.y - me.pos.y, p.x - me.pos.x) - Math.PI / 2 - me.turn); me.side = rel > 0 ? -1 : 1; me.act = { at, mode: 'cast', t: 0, side: me.side }; return me.act; },
    reel(act) { if (me.act === act) { act.mode = 'reel'; act.t = 0; } shake.value = Math.min(1, shake.value + 0.7); },
    letGo(act) { if (me.act === act) { me.act = null; me.next = 1.2; me.goal.set(0, 0, 0); } shake.value = Math.min(1, shake.value + 0.35); },
  });
};
