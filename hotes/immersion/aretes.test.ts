import { BoxGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { noeudDeLaPiece, poseDeLaPiece, uvDeLaPiece } from './aretes';

describe('pose d’une pièce de kit', () => {
  it('étire la pièce sur la longueur de l’arête et la hauteur de son mur, à la taille du modèle', () => {
    // Le kit `cloture` mesure 2 × 1,25 m ; une arête de 2 cases de 1,5 m, haute de 1 m, de sens vers le sud.
    const pose = poseDeLaPiece({ milieu: { x: 3, y: 4.5 }, sens: { x: 0, y: 2 }, pied: 0.25, hauteurM: 1 }, 1.5, { x: 2, y: 1.25 });
    expect(pose.position.toArray()).toEqual([4.5, 0.25, 6.75]);
    expect(pose.echelle.x).toBeCloseTo(1.5);
    expect(pose.echelle.y).toBeCloseTo(0.8);
    expect(pose.echelle.z).toBe(1);
    // Le +X local court le long du sens, le +Z local vers le dehors (−sens.y, sens.x).
    expect(new Vector3(1, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), pose.lacet).toArray().map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([0, 0, 1]);
    expect(new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), pose.lacet).toArray().map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([-1, 0, 0]);
  });

  it('prend le nœud de la pièce à sa place dans l’ouverture, sinon celui de la pièce, sinon aucun', () => {
    const noms = new Set(['mur', 'porte-ouverte', 'porte-ouverte--gauche']);
    expect(noeudDeLaPiece(noms, 'porte-ouverte', 'gauche')).toBe('porte-ouverte--gauche');
    expect(noeudDeLaPiece(noms, 'porte-ouverte', 'milieu')).toBe('porte-ouverte');
    expect(noeudDeLaPiece(noms, 'fenetre', 'seule')).toBeNull();
  });

  it('garde le motif métrique sur la pièce étirée', () => {
    // Un cube d'un mètre étiré à 3 m de long et 2 m de haut : sa face +Z couvre 3 × 2 m de texture.
    const cube = new BoxGeometry(1, 1, 1).toNonIndexed();
    const uv = uvDeLaPiece(cube, new Vector3(3, 2, 1));
    const normales = cube.getAttribute('normal');
    const face = [...Array(normales.count).keys()].filter((i) => normales.getZ(i) === 1);
    const us = face.map((i) => uv.getX(i));
    const vs = face.map((i) => uv.getY(i));
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(3);
    expect(Math.max(...vs) - Math.min(...vs)).toBeCloseTo(2);
  });
});
