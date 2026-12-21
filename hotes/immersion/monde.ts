/**
 * La géométrie du monde du noyau (`volumeDuMonde`, `toitsDuMonde`, `couronnesDuMonde`, contrat « Monde ») en maillages
 * three : jumeau de `VolumeDeScene._maillage_de` de l'hôte Godot. Le repère du noyau (mètres, X à l'est, Y en haut, Z
 * au sud) est celui de three.
 */
import { BufferAttribute, BufferGeometry, Color, SRGBColorSpace } from 'three';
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
