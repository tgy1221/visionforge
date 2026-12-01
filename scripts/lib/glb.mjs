// Minimal binary glTF 2.0 writer: one lathe (surface of revolution) mesh with a PBR material.
const pad4 = (n) => (n + 3) & ~3;

export function latheGlb({ profile, segments, color }) {
  const rings = profile.length;
  const cols = segments + 1; // seam duplicated
  const count = cols * rings;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  for (let i = 0; i < rings; i++) {
    const [r, y] = profile[i];
    const [r0, y0] = profile[Math.max(i - 1, 0)];
    const [r1, y1] = profile[Math.min(i + 1, rings - 1)];
    let nr = y1 - y0, ny = -(r1 - r0); // outward normal in the (r, y) plane
    const len = Math.hypot(nr, ny) || 1;
    nr /= len; ny /= len;
    for (let j = 0; j < cols; j++) {
      const t = (j / segments) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      const k = (i * cols + j) * 3;
      pos.set([r * c, y, r * s], k);
      nor.set([nr * c, ny, nr * s], k);
    }
  }
  const idx = [];
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < count; v++) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], pos[v * 3 + k]);
    max[k] = Math.max(max[k], pos[v * 3 + k]);
  }
  const posBytes = pos.byteLength, idxBytes = idx.length * 2;
  const bin = Buffer.alloc(pad4(posBytes * 2 + idxBytes));
  Buffer.from(pos.buffer).copy(bin, 0);
  Buffer.from(nor.buffer).copy(bin, posBytes);
  idx.forEach((v, n) => bin.writeUInt16LE(v, posBytes * 2 + n * 2));

  const json = {
    asset: { version: '2.0', generator: 'visionforge latheGlb' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0, mode: 4 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: color, metallicFactor: 0, roughnessFactor: 0.6 }, doubleSided: true }],
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: 'VEC3', min, max },
      { bufferView: 1, componentType: 5126, count, type: 'VEC3' },
      { bufferView: 2, componentType: 5123, count: idx.length, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBytes, target: 34962 },
      { buffer: 0, byteOffset: posBytes, byteLength: posBytes, target: 34962 },
      { buffer: 0, byteOffset: posBytes * 2, byteLength: idxBytes, target: 34963 },
    ],
    buffers: [{ byteLength: bin.length }],
  };
  const jsonRaw = Buffer.from(JSON.stringify(json));
  const jsonBuf = Buffer.concat([jsonRaw, Buffer.alloc(pad4(jsonRaw.length) - jsonRaw.length, 0x20)]);
  const total = 12 + 8 + jsonBuf.length + 8 + bin.length;
  const out = Buffer.alloc(total);
  out.write('glTF', 0, 'latin1');
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  out.writeUInt32LE(jsonBuf.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16);
  jsonBuf.copy(out, 20);
  const o = 20 + jsonBuf.length;
  out.writeUInt32LE(bin.length, o);
  out.writeUInt32LE(0x004e4942, o + 4);
  bin.copy(out, o + 8);
  return out;
}
