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

type Attribut = ReturnType<BufferGeometry['getAttribute']>;
/** Le sommet `i` à plat : son x et son z dans `position`, puis les composantes de chaque attribut `lus`. */
export function sommetAPlat(position: Attribut, lus: readonly Attribut[], i: number): number[] {
  const sommet = [position.getX(i), position.getZ(i)];
  for (const a of lus) for (let k = 0; k < a.itemSize; k++) sommet.push(a.getComponent(i, k));
  return sommet;
}

/** Le sol de `geometrie` ouvert au-dessus des caves : ses triangles à plat à la cote zéro, moins les convexes `trous` (plan XZ). */
export function ouvrirLeSol(geometrie: BufferGeometry, trous: readonly (readonly { x: number; y: number }[])[]): BufferGeometry {
  if (!trous.length) return geometrie;
  const source = geometrie.index ? geometrie.toNonIndexed() : geometrie;
  const noms = Object.keys(source.attributes), lus = noms.map((nom) => source.getAttribute(nom)), position = source.getAttribute('position');
  const xs = trous.flat().map((p) => p.x), zs = trous.flat().map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const sommet = (i: number) => sommetAPlat(position, lus, i);
  const parCoin = (lire: (coin: number) => number, i: number) => [lire(i), lire(i + 1), lire(i + 2)] as const;
  const x = (i: number) => position.getX(i), z = (i: number) => position.getZ(i), hauteur = (i: number) => Math.abs(position.getY(i));
  const touche = (i: number) => Math.max(...parCoin(hauteur, i)) < 0.05
    && Math.max(...parCoin(x, i)) > x0 && Math.min(...parCoin(x, i)) < x1 && Math.max(...parCoin(z, i)) > z0 && Math.min(...parCoin(z, i)) < z1;
  const sorties = lus.map((): number[] => []), groupes: { start: number; count: number; materialIndex?: number }[] = [];
  let sortis = 0;
  for (const { start, count, materialIndex } of source.groups.length ? source.groups : [{ start: 0, count: position.count, materialIndex: 0 }]) {
    const debut = sortis;
    for (let i = start; i < start + count; i += 3) {
      if (!touche(i)) {
        lus.forEach((a, rang) => { for (let s = i; s < i + 3; s++) for (let k = 0; k < a.itemSize; k++) sorties[rang].push(a.getComponent(s, k)); });
        sortis += 3;
      } else for (const reste of resteSansConvexes([sommet(i), sommet(i + 1), sommet(i + 2)], trous)) for (let k = 2; k < reste.length; k++) for (const s of [reste[0], reste[k - 1], reste[k]]) {
        let rang = 2;
        lus.forEach((a, n) => { for (let c = 0; c < a.itemSize; c++) sorties[n].push(s[rang++]); });
        sortis++;
      }
    }
    groupes.push({ start: debut, count: sortis - debut, materialIndex });
  }
  const ouverte = new BufferGeometry();
  noms.forEach((nom, i) => ouverte.setAttribute(nom, new BufferAttribute(new Float32Array(sorties[i]), lus[i].itemSize)));
  for (const g of source.groups.length ? groupes : []) ouverte.addGroup(g.start, g.count, g.materialIndex);
  return ouverte;
}
