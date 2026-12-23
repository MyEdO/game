/**
 * La géométrie du monde du noyau (`volumeDuMonde`, `toitsDuMonde`, `couronnesDuMonde`, contrat « Monde ») en maillages
 * three : jumeau de `VolumeDeScene._maillage_de` de l'hôte Godot. Le repère du noyau (mètres, X à l'est, Y en haut, Z
 * au sud) est celui de three.
 */
import { BufferAttribute, BufferGeometry, Color, SRGBColorSpace } from 'three';
import { resteSansConvexes } from '../../src/geometry/contour';
import type { MorceauDuMonde } from '../../src/noyau/index';

/** Une géométrie du monde : un morceau, une nappe ou une couronne. */
type GeometrieDuMonde = Pick<MorceauDuMonde, 'positions' | 'normales' | 'couleurs' | 'uv' | 'surfaces'>;

/**
 * La géométrie three de `g` et la matière de chacun de ses groupes, dans l'ordre : un groupe par surface peinte, ses
 * sommets, normales, coordonnées de texture (m) et couleurs, converties de sRGB en linéaire. Une surface `priseSeulement`
 * n'a ni normales, ni couleurs, ni coordonnées dans `g` : elle ne se dessine pas, et décale les suivantes.
 */
export function geometrieDuMaillage(g: GeometrieDuMonde): { geometrie: BufferGeometry; matieres: string[] } {
  const peintes = g.surfaces.filter((s) => !s.priseSeulement);
  const sommets = peintes.reduce((n, s) => n + s.fin - s.debut, 0);
  const positions = new Float32Array(sommets * 3);
  const couleurs = new Float32Array(sommets * 3);
  const geometrie = new BufferGeometry();
  const c = new Color();
  let rang = 0;
  for (const s of g.surfaces) {
    const n = s.fin - s.debut;
    if (s.priseSeulement) continue;
    positions.set(g.positions.slice(3 * s.debut, 3 * s.fin), 3 * rang);
    for (let i = 0; i < n; i++) {
      const k = 4 * (rang + i);
      c.setRGB(g.couleurs[k], g.couleurs[k + 1], g.couleurs[k + 2], SRGBColorSpace);
      couleurs.set([c.r, c.g, c.b], 3 * (rang + i));
    }
    geometrie.addGroup(rang, n, geometrie.groups.length);
    rang += n;
  }
  geometrie.setAttribute('position', new BufferAttribute(positions, 3));
  geometrie.setAttribute('normal', new BufferAttribute(new Float32Array(g.normales), 3));
  geometrie.setAttribute('uv', new BufferAttribute(new Float32Array(g.uv), 2));
  geometrie.setAttribute('color', new BufferAttribute(couleurs, 3));
  return { geometrie, matieres: peintes.map((s) => s.matiere) };
}

/** Le sol de `geometrie` ouvert au-dessus des caves : ses triangles à plat à la cote zéro, moins les convexes `trous` (plan XZ). */
export function ouvrirLeSol(geometrie: BufferGeometry, trous: readonly (readonly { x: number; y: number }[])[]): BufferGeometry {
  if (!trous.length) return geometrie;
  const source = geometrie.index ? geometrie.toNonIndexed() : geometrie;
  const noms = Object.keys(source.attributes), position = source.getAttribute('position');
  const xs = trous.flat().map((p) => p.x), zs = trous.flat().map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const sommet = (i: number) => [position.getX(i), position.getZ(i), ...noms.flatMap((nom) => {
    const a = source.getAttribute(nom);
    return Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k));
  })];
  const sortie: number[][] = [], groupes: { start: number; count: number; materialIndex?: number }[] = [];
  for (const { start, count, materialIndex } of source.groups.length ? source.groups : [{ start: 0, count: position.count, materialIndex: 0 }]) {
    const debut = sortie.length;
    for (let i = start; i < start + count; i += 3) {
      const triangle = [sommet(i), sommet(i + 1), sommet(i + 2)];
      const touche = [0, 1, 2].every((k) => Math.abs(position.getY(i + k)) < 0.05)
        && Math.max(...triangle.map((s) => s[0])) > x0 && Math.min(...triangle.map((s) => s[0])) < x1
        && Math.max(...triangle.map((s) => s[1])) > z0 && Math.min(...triangle.map((s) => s[1])) < z1;
      if (!touche) sortie.push(...triangle);
      else for (const reste of resteSansConvexes(triangle, trous)) for (let k = 2; k < reste.length; k++) sortie.push([...reste[0]], [...reste[k - 1]], [...reste[k]]);
    }
    groupes.push({ start: debut, count: sortie.length - debut, materialIndex });
  }
  const ouverte = new BufferGeometry();
  let rang = 2;
  for (const nom of noms) {
    const taille = source.getAttribute(nom).itemSize, debut = rang;
    ouverte.setAttribute(nom, new BufferAttribute(new Float32Array(sortie.flatMap((s) => s.slice(debut, debut + taille))), taille));
    rang += taille;
  }
  for (const g of source.groups.length ? groupes : []) ouverte.addGroup(g.start, g.count, g.materialIndex);
  return ouverte;
}
