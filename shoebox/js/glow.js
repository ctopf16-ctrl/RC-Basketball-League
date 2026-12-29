// Night vision: neon that blooms, and a wet floor that mirrors it.
// Colours brighter than 1 bleed light into what is around them. Everything else is left as it is.
import * as T from '../../vendor/three.min.js';

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const pass = (body, uniforms) => new T.ShaderMaterial({
  uniforms: { src: { value: null }, px: { value: new T.Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D src; uniform vec2 px; ${body}`,
});
const target = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...o });

export class Glow {
  constructor(r, mobile) {
    this.r = r; this.on = true; this.gain = 0.55; this.levels = mobile ? 4 : 5; this.scene = target({ depthBuffer: true, samples: mobile ? 2 : 4 }); this.mips = Array.from({ length: this.levels }, () => target());
    // only what is brighter than white, and never one stray pixel (a weighted average keeps fireflies down)
    this.pick = pass('vec3 f(vec2 o) { vec3 c = min(texture2D(src, v + o * px).rgb, vec3(24.)); float m = max(c.r, max(c.g, c.b)); return c * max(0., m - .95) / max(m, 1e-4); } void main() { vec3 c = f(vec2(-1.)) + f(vec2(1.)) + f(vec2(-1., 1.)) + f(vec2(1., -1.)); gl_FragColor = vec4(c * .25, 1.); }');
    this.down = pass('void main() { vec3 c = texture2D(src, v).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., i == 0 || i == 2 ? -1. : 1.); c += texture2D(src, v + o * px).rgb; } gl_FragColor = vec4(c / 8., 1.); }');
    this.up = pass('void main() { vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(src, v + vec2(x, y) * px).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * gain, 1.); }'.replace('void main', 'uniform float gain; void main'), { gain: { value: 0.85 } }); this.up.blending = T.AdditiveBlending; this.up.transparent = true;
    this.out = pass(`uniform sampler2D glow; uniform float gain; uniform float edge; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 roll(vec3 c) { vec3 k = max(c - .72, 0.) / .28; return min(c, .72) + .28 * (1. - exp(-k)); }
      void main() { vec3 c = texture2D(src, v).rgb + texture2D(glow, v).rgb * gain; vec2 q = v - .5; c *= 1. - edge * smoothstep(.18, .75, dot(q, q) * 1.6); c = roll(c);
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - .5) / 160., 1.); }`, { glow: { value: null }, gain: { value: 0.55 }, edge: { value: 0.35 } });
  }
  size(w, h) { this.scene.setSize(w, h); let a = w, b = h; for (const m of this.mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); } }
  blit(m, src, to) { m.uniforms.src.value = src.texture; m.uniforms.px.value.set(1 / src.width, 1 / src.height); quad.material = m; this.r.setRenderTarget(to); this.r.render(quad, flat); }
  render(scene, camera) {
    const r = this.r, M = this.mips, auto = r.autoClear; r.setRenderTarget(this.scene); r.render(scene, camera); const info = { calls: r.info.render.calls, triangles: r.info.render.triangles };
    if (this.on) { this.blit(this.pick, this.scene, M[0]); for (let i = 1; i < M.length; i++) this.blit(this.down, M[i - 1], M[i]); r.autoClear = false; for (let i = M.length - 1; i > 0; i--) this.blit(this.up, M[i], M[i - 1]); r.autoClear = auto; }
    this.out.uniforms.glow.value = M[0].texture; this.out.uniforms.gain.value = this.on ? this.gain : 0; this.blit(this.out, this.scene, null); this.last = info;
  }
}

// The floor mirrors a second, upside-down copy of the scenery, drawn small and soft. Only things that never move are in it.
export class Mirror {
  constructor(r) { this.r = r; this.on = true; this.scene = new T.Scene(); this.scene.background = new T.Color(0); this.rt = target({ depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.uniforms = { mirror: { value: this.rt.texture }, mirrorSize: { value: new T.Vector2(1, 1) }, mirrorOn: { value: 1 } }; }
  size(w, h) { this.rt.setSize(Math.max(64, w >> 2), Math.max(64, h >> 2)); this.uniforms.mirrorSize.value.set(w, h); }
  clear() { this.scene = new T.Scene(); this.scene.background = new T.Color(0); } // another court: start with an empty mirror
  add(mesh) { const o = new T.Mesh(mesh.geometry, mesh.material); mesh.updateWorldMatrix(true, false); o.matrixAutoUpdate = false; o.matrix.makeScale(1, -1, 1).multiply(mesh.matrixWorld); o.frustumCulled = false; this.scene.add(o); return o; }
  render(camera) { this.uniforms.mirrorOn.value = this.on ? 1 : 0; if (!this.on) return; this.r.setRenderTarget(this.rt); this.r.render(this.scene, camera); this.r.setRenderTarget(null); }
  // Makes a floor material wet. mask: a texture over the same uv, white = puddle, black = dry
  wet(material, mask, { dry = 0.1, wet = 0.75, ripple = 1 } = {}) {
    const U = { ...this.uniforms, wetMask: { value: mask } }; material.userData.mask = mask; // so it can be thrown away with the material
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWet; varying vec3 vWetAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWet = uv; vWetAt = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWet; varying vec3 vWetAt; uniform sampler2D mirror, wetMask; uniform vec2 mirrorSize; uniform float mirrorOn;').replace('#include <opaque_fragment>', `
        { float w = texture2D(wetMask, vWet).r; vec2 q = vWetAt.xz; vec2 n = vec2(sin(q.x * .9 + sin(q.y * .7) * 1.3) + .5 * sin(q.y * 1.7 - q.x * .6), sin(q.y * .8 + sin(q.x * .6) * 1.4) + .5 * sin(q.x * 1.5 + q.y * .9)) * ${(0.0035 * ripple).toFixed(5)} * (1.3 - w);
          vec2 uvm = gl_FragCoord.xy / mirrorSize + n; vec3 m = vec3(0.); for (int i = -2; i <= 2; i++) m += texture2D(mirror, uvm + vec2(0., float(i) * .012 * (1.4 - w)), 1.6 + (1. - w) * 2.).rgb * .2; outgoingLight = mix(outgoingLight, outgoingLight * .55, w * mirrorOn) + min(m, vec3(3.)) * mix(${dry.toFixed(3)}, ${wet.toFixed(3)}, w) * mirrorOn; }
        #include <opaque_fragment>`);
    };
    return material;
  }
}
