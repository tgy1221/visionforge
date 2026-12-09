// Minimal binary glTF 2.0 reader for tests: the JSON chunk, the binary chunk, and accessor data as typed arrays.
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = {
  5126: [Float32Array, 4, 0],
  5125: [Uint32Array, 4, 0xffffffff],
  5123: [Uint16Array, 2, 0xffff],
  5121: [Uint8Array, 1, 0xff],
};

export function readGlb(buf) {
  if (buf.length < 20 || buf.toString('latin1', 0, 4) !== 'glTF') throw new Error('not a GLB file');
  const jsonLength = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLength));
  const binStart = 20 + jsonLength;
  const bin = binStart + 8 <= buf.length ? buf.subarray(binStart + 8, binStart + 8 + buf.readUInt32LE(binStart)) : Buffer.alloc(0);
  return { json, bin };
}

/** Accessor data, unpacked: normalised integers come back as floats 0..1, strided views are compacted. */
export function accessor({ json, bin }, index) {
  const a = json.accessors[index];
  const view = json.bufferViews[a.bufferView];
  const size = SIZES[a.type];
  const [Typed, bytes, max] = TYPES[a.componentType];
  const stride = view.byteStride || size * bytes;
  const start = (view.byteOffset || 0) + (a.byteOffset || 0);
  const out = a.normalized ? new Float32Array(a.count * size) : new Typed(a.count * size);
  const read = {
    5126: (o) => bin.readFloatLE(o),
    5125: (o) => bin.readUInt32LE(o),
    5123: (o) => bin.readUInt16LE(o),
    5121: (o) => bin.readUInt8(o),
  }[a.componentType];
  for (let i = 0; i < a.count; i++) {
    for (let k = 0; k < size; k++) {
      const v = read(start + i * stride + k * bytes);
      out[i * size + k] = a.normalized ? v / max : v;
    }
  }
  return { array: out, count: a.count, size };
}
