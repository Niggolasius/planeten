// ================= Aliens v2 + Astronaut v2: mehr Gliederung, Kerben, dunkle Fugen (Knete mit Tiefe) =================
// Eingefügt in combat-demo.template.html. Schnittstelle wie v1: alienGeo2(type, mp) -> { body, arm, leg, shoulder, hip, dome? }
let ALIEN_V2 = true, ASTRO_V2 = true;

// Drehkörper aus Profil [[radius, y], ...] -> weiche Knete-Form mit Taille, Brust, Hüfte
function lathe(prof, color, opt, seg) {
  const pts = prof.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  const g = new THREE.LatheGeometry(pts, LOD_LO ? Math.max(6, Math.round((seg || 20) / 2.5)) : (seg || 20));
  return paint(smooth(g), color, opt);
}
// Glied entlang -Y (hängt vom Gelenk nach unten): r0 oben, r1 unten
function limbG(len, r0, r1, color, opt) {
  const g = lathe([[0, 0], [r0 * 0.75, -0.02], [r0, -len * 0.12], [(r0 + r1) * 0.52, -len * 0.55], [r1, -len * 0.88], [r1 * 0.7, -len], [0, -len - 0.01]], color, opt, 14);
  return g;
}
// Muskel-/Hautkerben: Farbe dunkler in schmalen Bändern (gibt Falten und Rillen ohne neue Geometrie)
function creases(g, axis, freq, depth, phase) {
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const v = axis === 'y' ? p.getY(i) : axis === 'x' ? p.getX(i) : p.getZ(i);
    const k = Math.pow(Math.abs(Math.sin(v * freq + (phase || 0))), 10);
    const f = 1 - Math.min(0.8, depth * 1.7) * k; c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f);
  }
  return g;
}
// Hautflecken nach 3D-Rauschen (dunkler oder in Leuchtfarbe)
function spots(g, col, scale, th, mix, seed) {
  const p = g.attributes.position, c = g.attributes.color, sc = new THREE.Color(col);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * scale + (seed || 0), y = p.getY(i) * scale, z = p.getZ(i) * scale;
    const n = Math.sin(x * 1.7 + Math.sin(y * 2.3)) * Math.sin(y * 1.9 + Math.sin(z * 2.1)) * Math.sin(z * 1.3 + Math.sin(x * 2.7));
    const k = clamp((n - th) / 0.08, 0, 1) * mix;
    c.setXYZ(i, lerp(c.getX(i), sc.r, k), lerp(c.getY(i), sc.g, k), lerp(c.getZ(i), sc.b, k));
  }
  return g;
}
// Zusammenfügen mit dunklen Fugen: Ecken, an denen Teile aneinanderstoßen, werden abgedunkelt (Tiefe an Gelenken)
function aoMerge(list, strength) {
  const k = strength == null ? 0.55 : strength;
  const caps = list.map((g) => {
    g.computeBoundingBox(); const b = g.boundingBox, s = new THREE.Vector3(); b.getSize(s); const c = new THREE.Vector3(); b.getCenter(c);
    const ax = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2, half = [s.x, s.y, s.z][ax] / 2, rr = Math.max(0.01, Math.min(...[s.x, s.y, s.z].filter((_, i) => i !== ax)) / 2);
    const a = c.clone(), e = c.clone(); a.setComponent(ax, c.getComponent(ax) - Math.max(0, half - rr)); e.setComponent(ax, c.getComponent(ax) + Math.max(0, half - rr));
    return { a, e, r: rr };
  });
  const tmp = new THREE.Vector3(), seg = new THREE.Vector3();
  list.forEach((g, gi) => {
    const p = g.attributes.position, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      tmp.set(p.getX(i), p.getY(i), p.getZ(i)); let occ = 0;
      for (let j = 0; j < caps.length; j++) {
        if (j === gi) continue; const C = caps[j];
        seg.subVectors(C.e, C.a); const L2 = seg.lengthSq(); let t = L2 > 1e-8 ? clamp(tmp.clone().sub(C.a).dot(seg) / L2, 0, 1) : 0;
        const d = tmp.distanceTo(seg.multiplyScalar(t).add(C.a)) - C.r;
        const o = clamp(1 - d / (C.r * 0.6 + 0.04), 0, 1); occ = Math.max(occ, o * o);
      }
      const f = 1 - k * occ; c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f);
    }
  });
  return mergeGeos(list);
}
// Hand mit drei Fingern und Daumen (hängt nach unten)
function handG(s, color, nail) {
  const parts = [at(blob(0.07 * s, 0, 0.06, 1.1, 1.25, 0.6, color, 3), 0, -0.05 * s, 0)];
  for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.045 * s; parts.push(at(limbG(0.13 * s, 0.022 * s, 0.016 * s, color), x, -0.12 * s, 0.01 * s, 0.15, 0, (i - 1) * 0.12)); if (nail) parts.push(at(part(new THREE.ConeGeometry(0.014 * s, 0.05 * s, 6, 1), nail), x + (i - 1) * 0.016 * s, -0.27 * s, 0.03 * s, Math.PI + 0.2, 0, 0)); }
  parts.push(at(limbG(0.09 * s, 0.022 * s, 0.017 * s, color), 0.06 * s, -0.06 * s, 0.03 * s, 0.4, 0, 0.7));
  return parts;
}
function footG(s, color, claw) {
  const parts = [at(blob(0.1 * s, 0, 0.05, 1, 0.5, 1.5, color, 5), 0, 0, 0.06 * s)];
  for (let i = 0; i < 3; i++) { parts.push(at(blob(0.04 * s, 0, 0.05, 1, 0.8, 1.6, color, 7 + i), (i - 1) * 0.06 * s, -0.01 * s, 0.2 * s)); if (claw) parts.push(at(part(new THREE.ConeGeometry(0.018 * s, 0.07 * s, 6, 1), claw), (i - 1) * 0.06 * s, -0.01 * s, 0.27 * s, Math.PI / 2, 0, 0)); }
  return parts;
}
function eyeSocket(r, x, y, z, tilt, glow, dark) {
  return [at(blob(r * 1.25, 0, 0.02, 0.7, 1.05, 0.35, dark, 9, { grad: 0, ao: 0 }), x * 0.96, y, z - r * 0.12, 0, x * 0.9, tilt), ...almondEye(r, x, y, z, tilt, glow)];
}

function alienGeo2(type, mp) {
  const key = 'alien2_' + type + '_' + mp.hue.toFixed(3) + '_' + mp.sat + (LOD_LO ? '_lo' : ''); if (geoCache[key]) return geoCache[key];
  const skin = hx(mp.body(0, 0.42)), skinD = hx(mp.body(0.03, 0.26)), skinL = hx(mp.body(-0.03, 0.58)), deep = hx(mp.body(0.05, 0.16)), glow = hx(mp.eye), bone = '#efe8da';
  const g = {};
  if (type === 'spaeher') {
    // schlank, Eierkopf mit Stirnwulst und Adern, Rippen, Gelenke, Dreifinger-Hände
    const torso = creases(lathe([[0, 0.78], [0.17, 0.8], [0.19, 0.92], [0.14, 1.05], [0.17, 1.2], [0.24, 1.36], [0.26, 1.46], [0.2, 1.54], [0.08, 1.58], [0, 1.585]], skin), 'y', 38, 0.18);
    spots(torso, skinD, 7, 0.55, 0.7, 2);
    const head = spots(lathe([[0, 1.62], [0.1, 1.63], [0.17, 1.7], [0.27, 1.85], [0.36, 2.0], [0.39, 2.12], [0.36, 2.24], [0.26, 2.33], [0.1, 2.37], [0, 2.375]], skinL), skinD, 6, 0.62, 0.6, 5);
    head.scale(1, 1, 1.08);
    const parts = [
      torso, head,
      at(part(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 12), skin), 0, 1.6, 0),
      at(limbG(0.16, 0.025, 0.02, skinD), 0.05, 1.68, 0.02, 0.15, 0, 0.2), at(limbG(0.16, 0.025, 0.02, skinD), -0.05, 1.68, 0.02, 0.15, 0, -0.2),
      at(blob(0.3, 0, 0.04, 1.1, 0.22, 0.5, skin, 4), 0, 2.08, 0.2, -0.25),
      at(blob(0.06, 0, 0.05, 1.5, 0.8, 0.9, skin, 6), 0.17, 1.86, 0.27), at(blob(0.06, 0, 0.05, 1.5, 0.8, 0.9, skin, 7), -0.17, 1.86, 0.27),
      at(part(new THREE.CapsuleGeometry(0.012, 0.09, 3, 6), deep), 0, 1.75, 0.3, 0, 0, Math.PI / 2),
      at(blob(0.012, 0, 0, 1, 1.6, 1, deep, 8), 0.025, 1.84, 0.33), at(blob(0.012, 0, 0, 1, 1.6, 1, deep, 9), -0.025, 1.84, 0.33),
      ...eyeSocket(0.12, 0.13, 1.96, 0.3, 0.55, glow, deep), ...eyeSocket(0.12, -0.13, 1.96, 0.3, -0.55, glow, deep)
    ];
    // Adern am Hinterkopf (leuchtend), Rippen, Schlüsselbeine, Bauchnabel-Leuchtpunkt
    for (let i = 0; i < 3; i++) parts.push(at(part(new THREE.TorusGeometry(0.3 - i * 0.02, 0.012, 6, 20, 1.6), glow, { grad: 0, ao: 0 }), 0, 2.08 + i * 0.07, -0.02 - i * 0.02, 0.3, Math.PI / 2, 0.2 + i * 0.3));
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) parts.push(at(blob(0.09, 0, 0.05, 1.2, 0.3, 0.5, skinL, 10 + i), sd * 0.13, 1.18 + i * 0.075, 0.12, 0, sd * 0.4, sd * -0.35));
    for (const sd of [-1, 1]) parts.push(at(limbG(0.18, 0.03, 0.025, skinL), sd * 0.02, 1.5, 0.12, 0, 0, sd * 1.35));
    parts.push(at(blob(0.04, 0, 0, 1, 1, 0.5, glow, 12, { grad: 0, ao: 0 }), 0, 1.0, 0.16));
    g.body = aoMerge(parts);
    g.arm = aoMerge([
      at(blob(0.075, 0, 0.04, 1, 1, 1, skin, 13), 0, 0, 0), limbG(0.3, 0.055, 0.045, skin), at(blob(0.05, 0, 0.05, 1, 1, 1, skinD, 14), 0, -0.31, 0),
      at(creases(limbG(0.3, 0.045, 0.035, skin), 'y', 60, 0.12), 0, -0.32, 0.01), ...handG(1, skinD, bone).map((p) => at(p, 0, -0.62, 0.01))
    ]);
    g.leg = aoMerge([
      limbG(0.34, 0.08, 0.06, skin), at(blob(0.065, 0, 0.05, 1, 1, 1.1, skinD, 15), 0, -0.34, 0.02),
      at(creases(limbG(0.3, 0.055, 0.04, skin), 'y', 55, 0.12), 0, -0.36, 0), ...footG(0.9, skinD, bone).map((p) => at(p, 0, -0.7, 0))
    ]);
    g.shoulder = [0.27, 1.42, 0]; g.hip = [0.12, 0.8, 0];
  } else if (type === 'stachler') {
    // Raubtier: gebeugt, Langkopf mit Kiefer und Zähnen, vier Augen, Rückenplatten, Krallen, Sporne
    const torso = creases(lathe([[0, 0], [0.26, 0.02], [0.33, 0.2], [0.3, 0.42], [0.36, 0.62], [0.4, 0.8], [0.33, 0.95], [0.15, 1.02], [0, 1.03]], skin), 'y', 30, 0.2);
    spots(torso, skinD, 5, 0.45, 0.8, 1); torso.rotateX(0.45); torso.translate(0, 0.9, -0.12);
    const skull = spots(lathe([[0, -0.32], [0.12, -0.3], [0.2, -0.18], [0.24, 0], [0.22, 0.14], [0.14, 0.24], [0, 0.27]], skinL), skinD, 6, 0.5, 0.7, 3);
    skull.rotateX(Math.PI / 2 - 0.2); skull.translate(0, 1.88, 0.42);
    const parts = [torso, skull,
      at(blob(0.17, 0, 0.05, 1.1, 0.45, 1.6, skin, 21), 0, 1.72, 0.55, 0.15),
      ...eyeSocket(0.06, 0.12, 1.94, 0.6, 0.45, glow, deep), ...eyeSocket(0.06, -0.12, 1.94, 0.6, -0.45, glow, deep),
      ...eyeSocket(0.045, 0.19, 1.86, 0.56, 0.6, glow, deep), ...eyeSocket(0.045, -0.19, 1.86, 0.56, -0.6, glow, deep),
      at(blob(0.02, 0, 0, 1.6, 1, 1, deep, 22), 0.05, 1.86, 0.74), at(blob(0.02, 0, 0, 1.6, 1, 1, deep, 23), -0.05, 1.86, 0.74)
    ];
    for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) parts.push(at(part(new THREE.ConeGeometry(0.018, 0.08, 5, 1), bone), sd * (0.06 + i * 0.022), 1.76, 0.72 - i * 0.04, Math.PI, 0, 0));
    for (let i = 0; i < 7; i++) parts.push(at(part(new THREE.ConeGeometry(0.11 - i * 0.008, 0.36 - i * 0.025, 4, 1), i % 2 ? glow : skinD, { grad: 0.4 }), 0, 1.92 - i * 0.16, 0.05 - i * 0.1, -0.7 - i * 0.08, Math.PI / 4, 0));
    for (let i = 0; i < 4; i++) parts.push(at(blob(0.2 - i * 0.02, 0, 0.06, 1.3, 0.35, 0.9, skinD, 24 + i), 0, 1.6 - i * 0.2, -0.22 - i * 0.03, -0.55));
    parts.push(at(limbG(0.9, 0.12, 0.03, skin), 0, 0.85, -0.3, -2.2, 0, 0));
    g.body = aoMerge(parts);
    g.arm = aoMerge([
      at(blob(0.12, 0, 0.06, 1, 1, 1, skinD, 30), 0, 0, 0), limbG(0.42, 0.085, 0.065, skin), at(blob(0.07, 0, 0.05, 1, 1, 1, skinD, 31), 0, -0.43, 0),
      at(creases(limbG(0.42, 0.065, 0.05, skin), 'y', 45, 0.15), 0, -0.44, 0.02, 0.15),
      ...handG(1.35, skinD, glow).map((p) => at(p, 0, -0.86, 0.08))
    ]);
    g.leg = aoMerge([
      at(limbG(0.4, 0.13, 0.09, skin), 0, 0, 0, 0.35), at(blob(0.09, 0, 0.05, 1, 1, 1, skinD, 32), 0, -0.37, 0.14),
      at(creases(limbG(0.36, 0.08, 0.055, skin), 'y', 40, 0.15), 0, -0.38, 0.14, -0.45), at(part(new THREE.ConeGeometry(0.03, 0.14, 6, 1), bone), 0, -0.45, -0.06, -2.2, 0, 0),
      ...footG(1.25, skinD, bone).map((p) => at(p, 0, -0.74, 0.02))
    ]);
    g.shoulder = [0.4, 1.55, 0.18]; g.hip = [0.22, 0.95, -0.05];
  } else if (type === 'waechter') {
    // gepanzert: Rückenschild mit Kanten, geschichtete Schulterplatten, Visier-Schlitz mit einem Auge, Hirnkuppel mit Windungen
    const torso = creases(lathe([[0, 0.78], [0.38, 0.82], [0.44, 1.0], [0.4, 1.2], [0.52, 1.5], [0.62, 1.8], [0.58, 2.05], [0.36, 2.2], [0, 2.24]], skin), 'y', 16, 0.15);
    torso.scale(1.15, 1, 0.85);
    const parts = [torso];
    for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) parts.push(at(creases(blob(0.17, 0, 0.06, 1.15, 0.6, 0.45, skinD, 40 + i), 'x', 30, 0.25), sd * 0.21, 1.1 + i * 0.22, 0.42 + i * 0.03, -0.15));
    for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) parts.push(at(blob(0.42 - i * 0.07, 0, 0.08, 1.1, 0.42, 1, i % 2 ? skin : skinD, 44 + i), sd * (0.72 - i * 0.04), 2.1 - i * 0.16, -0.02, 0, 0, sd * -(0.35 + i * 0.12)));
    parts.push(at(creases(blob(0.52, 1, 0.06, 1.2, 0.9, 0.55, skinD, 48), 'y', 22, 0.3), 0, 1.6, -0.36));
    // Kopf: Helmkiefer, Visier-Schlitz, ein Auge
    parts.push(at(blob(0.38, 1, 0.04, 1, 0.85, 1, skinL, 49), 0, 2.38, 0.1), at(blob(0.3, 0, 0.04, 1.2, 0.5, 0.8, skin, 50), 0, 2.22, 0.22));
    parts.push(at(blob(0.24, 0, 0.02, 1.5, 0.45, 0.3, deep, 51, { grad: 0, ao: 0 }), 0, 2.38, 0.38), ...almondEye(0.17, 0, 2.38, 0.44, 0, glow));
    for (const sd of [-1, 1]) parts.push(at(part(new THREE.ConeGeometry(0.07, 0.35, 6, 1), bone), sd * 0.34, 2.5, 0.04, 0, 0, sd * -0.9));
    g.body = aoMerge(parts);
    const dome = blob(0.3, 1, 0.06, 1.05, 0.7, 1, glow, 52, { grad: 0.35, ao: 0 });
    creases(dome, 'x', 40, 0.35); creases(dome, 'z', 32, 0.3, 1);
    g.dome = at(dome, 0, 2.66, 0.0);
    g.arm = aoMerge([
      at(blob(0.19, 0, 0.06, 1, 1, 1, skinD, 53), 0, 0, 0), limbG(0.5, 0.15, 0.12, skin), at(blob(0.13, 0, 0.05, 1, 1, 1, skinD, 54), 0, -0.5, 0),
      at(limbG(0.5, 0.13, 0.11, skin), 0, -0.52, 0.02), at(creases(blob(0.15, 0, 0.05, 1.05, 1.6, 0.85, skinD, 55), 'y', 34, 0.3), 0, -0.76, 0.06),
      ...handG(2.0, skinD, bone).map((p) => at(p, 0, -1.05, 0.04))
    ]);
    g.leg = aoMerge([
      limbG(0.45, 0.2, 0.16, skin), at(creases(blob(0.15, 0, 0.05, 1.1, 0.9, 0.7, skinD, 56), 'y', 30, 0.3), 0, -0.45, 0.1),
      at(limbG(0.38, 0.16, 0.13, skin), 0, -0.46, 0), ...footG(2.0, skinD, bone).map((p) => at(p, 0, -0.86, -0.04))
    ]);
    g.shoulder = [0.82, 1.95, 0]; g.hip = [0.28, 0.95, 0];
  } else {
    // Koloss: Buckel, kleiner Kopf unter Stirnwulst, Mund-Tentakel, Kristalle, Knöchel, Hautfalten
    const torso = creases(lathe([[0, 1.05], [0.6, 1.1], [0.74, 1.4], [0.8, 1.8], [1.0, 2.25], [1.08, 2.6], [0.92, 2.95], [0.5, 3.15], [0, 3.2]], skin), 'y', 14, 0.22);
    spots(torso, skinD, 2.5, 0.4, 0.75, 4); torso.scale(1.2, 1, 0.68); torso.rotateX(0.22); torso.translate(0, -0.3, -0.3);
    const parts = [torso];
    // Bauch aus überlappenden Hornplatten statt einer glatten Fläche
    for (let i = 0; i < 4; i++) parts.push(at(creases(blob(0.5 - i * 0.05, 1, 0.08, 1.25, 0.42, 0.5, i % 2 ? skinL : skin, 60 + i * 0.1), 'x', 26, 0.3), 0, 1.4 + i * 0.36, 0.62 + (1.4 + i * 0.36) * 0.24, -0.2 + i * 0.06));
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) parts.push(at(blob(0.16, 0, 0.06, 1, 0.7, 0.6, deep, 80 + i), sd * 0.62, 1.6 + i * 0.4, 0.4 + (1.6 + i * 0.4) * 0.24, 0, sd * 0.6, 0));
    parts.push(at(blob(0.38, 1, 0.05, 1.1, 0.9, 1.1, skinL, 61), 0, 3.0, 0.75), at(blob(0.3, 0, 0.05, 1.6, 0.4, 0.8, skinD, 62), 0, 3.2, 0.95, -0.2));
    parts.push(...eyeSocket(0.09, 0.15, 3.05, 1.07, 0.45, glow, deep), ...eyeSocket(0.09, -0.15, 3.05, 1.07, -0.45, glow, deep));
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.1; parts.push(at(limbG(0.28 + (i % 2) * 0.08, 0.04, 0.02, skinD), x, 2.85, 1.02, 0.5 + Math.abs(i - 2) * 0.1, 0, -x * 1.5), at(blob(0.022, 0, 0, 1, 1, 1, glow, 63 + i, { grad: 0, ao: 0 }), x * 1.2, 2.5 - (i % 2) * 0.07, 1.05)); }
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.26; parts.push(at(part(new THREE.ConeGeometry(0.12 + (i % 3) * 0.05, 0.6 + (i % 3) * 0.35, 5, 1), glow, { grad: 0.4 }), Math.sin(a) * 0.85, 3.0 + Math.cos(a) * 0.1, -0.55 + Math.abs(a) * 0.2, -0.75, i * 0.7, -a * 0.8)); }
    for (let i = 0; i < 3; i++) parts.push(at(part(new THREE.TorusGeometry(0.75 - i * 0.05, 0.035, 6, 24, 2.4), skinD), 0, 1.45 + i * 0.22, 0.05, Math.PI / 2 + 0.25, 0, Math.PI * 0.6 + 0.2));
    g.body = aoMerge(parts);
    g.arm = aoMerge([
      at(blob(0.42, 1, 0.08, 1, 1, 1, skinD, 70), 0, 0, 0), at(creases(limbG(0.75, 0.33, 0.27, skin), 'y', 20, 0.2), 0, 0, 0.05), at(blob(0.25, 0, 0.06, 1, 1, 1, skinD, 71), 0, -0.76, 0.08),
      at(creases(limbG(0.75, 0.3, 0.33, skin), 'y', 18, 0.22), 0, -0.78, 0.12), at(blob(0.46, 1, 0.1, 1.05, 0.85, 1.1, skinD, 72), 0, -1.62, 0.18),
      ...[-1, 0, 1].map((i) => at(blob(0.13, 0, 0.05, 1, 1, 1, skinL, 73 + i), i * 0.2, -1.66, 0.6))
    ]);
    g.leg = aoMerge([
      creases(limbG(0.55, 0.36, 0.28, skin), 'y', 22, 0.2), at(blob(0.24, 0, 0.05, 1, 1, 1, skinD, 76), 0, -0.55, 0.12),
      at(limbG(0.4, 0.28, 0.3, skin), 0, -0.56, 0), ...footG(3.2, skinD, bone).map((p) => at(p, 0, -0.98, -0.1))
    ]);
    g.shoulder = [1.15, 2.6, 0.2]; g.hip = [0.45, 1.15, -0.1];
  }
  geoCache[key] = g; return g;
}

// Astronaut v2: Anzug mit Nähten, Gelenkringen, Brustpanel mit Lichtern, Handschuhe, Stiefel mit Sohle, Rucksack mit Tanks
function makeAstronaut2() {
  const g = new THREE.Group(), suit = '#ece6db', suitD = '#cfc7b8', acc = '#6fd3ff', dk = '#3a4166', mid = '#7b819e', org = '#ffb02e';
  const mat = () => toon({ vertexColors: true });
  const add = (geo, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat()); m.position.set(x, y, z); m.castShadow = true; addOutline(m, 1); (parent || g).add(m); return m; };
  // Rumpf
  const torso = creases(lathe([[0, 0.72], [0.3, 0.74], [0.34, 0.86], [0.31, 1.0], [0.36, 1.2], [0.4, 1.36], [0.36, 1.46], [0.2, 1.52], [0, 1.53]], suit), 'y', 26, 0.08);
  const body = aoMerge([
    torso,
    at(part(new THREE.TorusGeometry(0.335, 0.04, 8, 28), dk), 0, 0.88, 0, Math.PI / 2),
    at(blob(0.06, 0, 0.02, 1.4, 0.8, 0.5, org, 2), 0.0, 0.88, 0.33),
    at(blob(0.2, 0, 0.03, 1.15, 0.85, 0.35, suitD, 3), 0, 1.2, 0.3),
    at(blob(0.13, 0, 0.02, 1.2, 0.7, 0.3, dk, 4), 0, 1.22, 0.36),
    ...[0, 1, 2].map((i) => at(blob(0.025, 0, 0, 1, 1, 0.6, [acc, '#7cf08a', org][i], 5 + i, { grad: 0, ao: 0 }), -0.07 + i * 0.07, 1.24, 0.41)),
    at(part(new THREE.TorusGeometry(0.26, 0.045, 8, 26), suitD), 0, 1.5, 0, Math.PI / 2),
    at(blob(0.07, 0, 0.02, 1, 1, 0.4, acc, 8), -0.28, 1.3, 0.2, 0, -0.7, 0),
    at(part(new THREE.CapsuleGeometry(0.012, 0.5, 3, 6), suitD), 0.0, 1.05, 0.33, 0, 0, Math.PI / 2)
  ]);
  add(body, 0, 0, 0);
  // Helm mit Rahmen, Visier, Seitenlichtern
  const helm = add(aoMerge([blob(0.38, 1, 0.015, 1, 0.95, 1, suit, 5), at(part(new THREE.TorusGeometry(0.3, 0.045, 8, 28), suitD), 0, -0.04, 0.14, 0.1), at(blob(0.08, 0, 0.02, 0.6, 1, 1, suitD, 9), 0.36, 0, 0), at(blob(0.08, 0, 0.02, 0.6, 1, 1, suitD, 10), -0.36, 0, 0), at(part(new THREE.CapsuleGeometry(0.012, 0.25, 3, 6), dk), 0.3, 0.3, -0.1, 0, 0, -0.5)]), 0, 1.78, 0);
  const visor = new THREE.Mesh(blob(0.27, 0, 0.01, 1.05, 0.72, 0.6, '#1b2a44', 1, { top: '#3d6f9a' }), toon({ vertexColors: true, roughness: 0.25, emissive: new THREE.Color(acc), emissiveIntensity: 0.15 })); visor.position.set(0, -0.02, 0.2); helm.add(visor);
  const lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 1), new THREE.MeshBasicMaterial({ color: '#fff6c8', toneMapped: false })); lamp.position.set(0.37, 0.04, 0.07); helm.add(lamp);
  // Rucksack mit zwei Tanks, Lüftung, Antenne
  add(aoMerge([
    blob(0.3, 0, 0.04, 1, 1.15, 0.55, dk, 3),
    ...[-1, 1].map((s) => at(part(new THREE.CapsuleGeometry(0.09, 0.4, 6, 12), mid), s * 0.15, 0.02, -0.12)),
    ...[-1, 1].map((s) => at(part(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10), org), s * 0.15, 0.32, -0.12)),
    ...[0, 1, 2].map((i) => at(part(new THREE.BoxGeometry(0.18, 0.02, 0.03, 2, 1, 1), '#252a45'), 0, -0.18 + i * 0.05, -0.18)),
    at(part(new THREE.CylinderGeometry(0.008, 0.012, 0.45, 6), mid), 0.2, 0.45, -0.05)
  ]), 0, 1.15, -0.36);
  // Beine: Oberschenkel, Kniering mit Polster, Unterschenkel, Stiefel mit Sohle
  const legs = [-0.17, 0.17].map((x) => {
    const p = new THREE.Group(); p.position.set(x, 0.74, 0);
    add(aoMerge([
      limbG(0.32, 0.15, 0.12, suit), at(part(new THREE.TorusGeometry(0.125, 0.03, 8, 20), suitD), 0, -0.33, 0, Math.PI / 2), at(blob(0.09, 0, 0.03, 1, 1, 0.6, suitD, 11), 0, -0.34, 0.1),
      at(limbG(0.28, 0.12, 0.11, suit), 0, -0.34, 0), at(blob(0.13, 0, 0.03, 1, 0.75, 1.45, dk, 12), 0, -0.66, 0.05), at(part(new THREE.CylinderGeometry(0.14, 0.15, 0.04, 16), '#252a45'), 0, -0.72, 0.05)
    ]), 0, 0, 0, p);
    g.add(p); return p;
  });
  // Arm mit Ellbogenring und Handschuh
  const arm = new THREE.Group(); arm.position.set(0.44, 1.34, 0.05); g.add(arm);
  const armG = aoMerge([at(blob(0.13, 0, 0.02, 1, 1, 1, suitD, 13), 0, 0, 0), limbG(0.24, 0.11, 0.09, suit), at(part(new THREE.TorusGeometry(0.09, 0.025, 8, 18), suitD), 0, -0.25, 0, Math.PI / 2), at(limbG(0.22, 0.09, 0.08, suit), 0, -0.26, 0), ...handG(1.15, dk).map((p) => at(p, 0, -0.5, 0))]);
  const am = new THREE.Mesh(armG, mat()); am.rotation.x = Math.PI / 2; am.castShadow = true; addOutline(am, 1); arm.add(am);
  const arm2 = new THREE.Mesh(armG, mat()); arm2.position.set(-0.44, 1.34, 0.02); arm2.rotation.set(0.15, 0, -0.12); arm2.castShadow = true; addOutline(arm2, 1); g.add(arm2);
  const gun = new THREE.Group(); arm.add(gun);
  const blade = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 1.3, 4, 8), new THREE.MeshBasicMaterial({ color: acc, toneMapped: false })); blade.visible = false; arm.add(blade);
  const sh = softShadow(0.55, 0.45); sh.position.y = 0.03; g.add(sh);
  return { g, legs, arm, gun, blade, helm };
}
