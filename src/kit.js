// Byggklossar: allt i världen byggs av enkla, mjuka former med färg direkt i hörnen.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { Font } from '../vendor/FontLoader.js';
import { GLYPHS } from './glyphs.js';
import { lerp } from './math.js';
export * from './math.js';

// Världen böjer sig lite bort från kameran, som en liten planet.
export const BEND = 0.0011;
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace(
  'gl_Position = projectionMatrix * mvPosition;',
  `if (projectionMatrix[2][3] < -0.5) mvPosition.y -= mvPosition.z * mvPosition.z * ${BEND};
  gl_Position = projectionMatrix * mvPosition;`);

export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
// Träd, hus och lyktstolpar blir prickigt genomskinliga när de skymmer åkaren.
export const SKATER_VIEW = { value: new THREE.Vector3(0, 0, -8) };
export const SEE = new THREE.MeshLambertMaterial({ vertexColors: true });
SEE.onBeforeCompile = s => {
  s.uniforms.skaterView = SKATER_VIEW;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 skaterView;')
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    { vec3 f = -vViewPosition; float L = length(skaterView); vec3 d = skaterView / L; float t = dot(f, d);
      if (t < L - 1.3) { float hole = 1. - smoothstep(.75, 1., length(f - d * t) / mix(1.1, 2.1, clamp(t / L, 0., 1.)));
        ivec2 q = ivec2(mod(gl_FragCoord.xy, 4.)); int i = q.x + q.y * 4;
        int b[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
        if (hole * .92 > (float(b[i]) + .5) / 16.) discard; } }`);
};

const font = new Font(GLYPHS);
export function letterGeometry(text, size = 1, depth = 0.35) {
  const g = new THREE.ExtrudeGeometry(font.generateShapes(text, size), {
    depth: depth * size, curveSegments: 6, bevelEnabled: true, bevelSize: 0.035 * size, bevelThickness: 0.05 * size, bevelSegments: 2 });
  g.computeBoundingBox();
  const b = g.boundingBox;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  return g;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), C1 = new THREE.Color(), C2 = new THREE.Color();

export class Kit {
  constructor() { this.parts = []; }
  // color: '#hex', eller [nederst, överst] för en mjuk toning.
  add(geo, color, p = [0, 0, 0], s = 1, r = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3);
    if (Array.isArray(color)) {
      g.computeBoundingBox(); const { min, max } = g.boundingBox, h = max.y - min.y || 1;
      C1.set(color[0]); C2.set(color[1]);
      for (let i = 0; i < n; i++) { const t = (pos.getY(i) - min.y) / h; col[i * 3] = lerp(C1.r, C2.r, t); col[i * 3 + 1] = lerp(C1.g, C2.g, t); col[i * 3 + 2] = lerp(C1.b, C2.b, t); }
    } else { C1.set(color); for (let i = 0; i < n; i++) C1.toArray(col, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    S.set(...(Array.isArray(s) ? s : [s, s, s]));
    g.applyMatrix4(M.compose(P.set(...p), Q.setFromEuler(EU.set(...r)), S));
    g.groups = []; this.parts.push(g); return this;
  }
  box(c, p, size, r, rad = 0.12) { return this.add(new RoundedBoxGeometry(...size, 2, Math.min(rad, Math.min(...size) / 2.01)), c, p, 1, r); }
  ball(c, p, s, r, seg = 18) { return this.add(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), c, p, s, r); }
  dome(c, p, s, r) { return this.add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, p, s, r); }
  cyl(c, p, [top, bottom, h], r, seg = 18) { return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), c, p, 1, r); }
  cone(c, p, [rad, h], r, seg = 18) { return this.add(new THREE.ConeGeometry(rad, h, seg), c, p, 1, r); }
  ring(c, p, [rad, tube], r, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(rad, tube, 8, 24, arc), c, p, 1, r); }
  text(c, p, text, size, r, depth) { return this.add(letterGeometry(text, size, depth), c, p, 1, r); }
  rod(c, a, b, rad) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const g = new THREE.CapsuleGeometry(rad, len, 4, 10);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    return this.add(g, c, A.add(B).multiplyScalar(0.5).toArray());
  }
  eye(p, s = 0.1, r = [0, 0, 0]) {
    this.ball('#241a38', p, [s, s * 1.25, s * 0.6], r);
    return this.ball('#ffffff', [p[0] + s * 0.3, p[1] + s * 0.5, p[2] + s * 0.45], s * 0.32, r, 8);
  }
  // Lägg in en annan Kit på en plats i världen.
  put(kit, p, rot = 0, s = 1) {
    M.compose(P.set(...p), Q.setFromAxisAngle(UP, rot), S.setScalar(s));
    for (const g of kit.parts) this.parts.push(g.clone().applyMatrix4(M));
    return this;
  }
  geometry() { return mergeGeometries(this.parts); }
  mesh(shadow = true, mat = MAT) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
}
