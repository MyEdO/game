/** Les normales des sommets d'un lot, tirées de ses triangles. MyEdO/game#7374 */

/** Le premier sommet posé à la place de chaque sommet de `p`, au millimètre. */
function rangsSoudes(p: Float32Array): Uint32Array {
  const premiers = new Map<string, number>();
  return Uint32Array.from({ length: p.length / 3 }, (_, i) => {
    const cle = [0, 1, 2].map((k) => Math.round(1000 * p[3 * i + k])).join();
    if (!premiers.has(cle)) premiers.set(cle, i);
    return premiers.get(cle)!;
  });
}

/** `normals` de `maconnerie.js` : produit vectoriel et accumulation en float32, normalisés sur un octet ; le linge les partage d'une face à l'autre. */
export function normales(p: Float32Array, idx: Uint16Array | Uint32Array, mat: string): Int8Array {
  const n = new Float32Array(p.length), soudes = mat === 'linge' ? rangsSoudes(p) : undefined;
  for (let j = 0; j < idx.length; j += 3) {
    const a = 3 * idx[j], b = 3 * idx[j + 1], c = 3 * idx[j + 2];
    const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2];
    const vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x;
    n[a + 1] += y;
    n[a + 2] += z;
    n[b] += x;
    n[b + 1] += y;
    n[b + 2] += z;
    n[c] += x;
    n[c + 1] += y;
    n[c + 2] += z;
  }
  if (soudes) {
    const seules = n.slice();
    soudes.forEach((k, i) => { if (k !== i) for (let c = 0; c < 3; c++) n[3 * k + c] += seules[3 * i + c]; });
    soudes.forEach((k, i) => { for (let c = 0; c < 3; c++) n[3 * i + c] = n[3 * k + c]; });
  }
  const octets = new Int8Array((n.length / 3) * 4);
  for (let j = 0, k = 0; j < n.length; j += 3, k += 4) {
    const scale = 127 / (Math.sqrt(n[j] * n[j] + n[j + 1] * n[j + 1] + n[j + 2] * n[j + 2]) || 1);
    octets[k] = Math.round(n[j] * scale);
    octets[k + 1] = Math.round(n[j + 1] * scale);
    octets[k + 2] = Math.round(n[j + 2] * scale);
  }
  return octets;
}
