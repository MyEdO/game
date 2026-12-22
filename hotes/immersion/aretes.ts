/**
 * Les arêtes de la scène posées par les pièces des kits `arete--<famille>` : jumeau de la pose de l'hôte Godot
 * (`VolumeDeScene._groupe`, `noeud_de_la_piece`, `piece_peinte` ; `MiseEnPage.centre_d_arete`, `lacet_d_arete`,
 * `echelle_d_arete_servie`, `echelle_de_motif_etire`), en mètres.
 */
import { BufferAttribute, type BufferGeometry, Vector3 } from 'three';
import type { AreteDessinee } from '../../src/noyau/index';

/** La place d'une pièce posée sur une arête : son pied, son lacet (radians, autour de +Y) et son étirement, en mètres. */
export interface PoseDePiece {
  position: Vector3;
  lacet: number;
  echelle: Vector3;
}

/**
 * La pose d'une pièce d'un kit dont le modèle mesure `taille` (m, sa boîte) sur l'arête `a` d'une scène de `mpc` mètres
 * par case : au milieu de l'arête, à son pied, le +Z de la pièce vers le dehors de l'arête, étirée en longueur sur
 * l'arête et en hauteur sur son mur (à la hauteur de son modèle si `surLaMasse.aLaHauteurDuModele`), métrique en
 * épaisseur.
 */
export function poseDeLaPiece(a: Pick<AreteDessinee, 'milieu' | 'sens' | 'pied' | 'hauteurM' | 'surLaMasse'>, mpc: number, taille: { x: number; y: number }): PoseDePiece {
  return {
    position: new Vector3(a.milieu.x * mpc, a.pied, a.milieu.y * mpc),
    lacet: Math.atan2(-a.sens.y, a.sens.x),
    echelle: new Vector3(Math.hypot(a.sens.x, a.sens.y) * mpc / taille.x, a.surLaMasse?.aLaHauteurDuModele ? 1 : a.hauteurM / taille.y, 1),
  };
}

/** Le nœud racine d'un kit qui porte la pièce `piece` à la place `position` de son ouverture, parmi `noms` :
 *  `<pièce>--<position>`, sinon `<pièce>`, sinon aucun. */
export function noeudDeLaPiece(noms: ReadonlySet<string>, piece: AreteDessinee['piece'], position: AreteDessinee['position']): string | null {
  const place = `${piece}--${position}`;
  if (noms.has(place)) return place;
  return noms.has(piece) ? piece : null;
}

/**
 * Les coordonnées de texture, en mètres de la pièce posée, de `geometrie`, une pièce de kit (sans UV) étirée de
 * `echelle` : chaque sommet projeté sur le plan de l'axe dominant de sa normale étirée, ses coordonnées à l'échelle de
 * la pièce posée, si bien que le motif reste métrique quel que soit l'étirement.
 */
export function uvDeLaPiece(geometrie: BufferGeometry, echelle: Vector3): BufferAttribute {
  const positions = geometrie.getAttribute('position');
  const normales = geometrie.getAttribute('normal');
  const uv = new Float32Array(positions.count * 2);
  const p = new Vector3();
  const n = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    p.fromBufferAttribute(positions, i).multiply(echelle);
    n.fromBufferAttribute(normales, i).divide(echelle);
    const [ax, ay, az] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    const [u, v] = ax >= ay && ax >= az ? [p.z, p.y] : ay >= az ? [p.x, p.z] : [p.x, p.y];
    uv[2 * i] = u;
    uv[2 * i + 1] = v;
  }
  return new BufferAttribute(uv, 2);
}
