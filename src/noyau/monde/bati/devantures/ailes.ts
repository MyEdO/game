/** `habillerAiles` (`ailes-etroites.js`) : les faces d'une annexe `aile`. */
import type { Emprise } from '../../scene';
import { lotDe } from '../lot';
import { fenetreDuRez } from '../modelesDeFenetre';
import { auCote } from './ajouts';
import type { PosteDesDevantures, SceneDuReleve } from './poste';

export function habillerAiles(poste: PosteDesDevantures, emprise: Emprise, scene: SceneDuReleve) {
  const { atelier, menuiserie } = poste;
  const { box, rod } = atelier;
  const { maison, repere, ring, niveaux } = lotDe(emprise, scene);
  const spec = maison.aile;
  if (!spec) return;
  const { h, genre: type, floors, story } = maison;
  const id = emprise.graine;
  const { windowAt, porteDeFacade: poserPorte } = menuiserie;
  const bois = 0x5c3927, chene = 0x916441, bronze = 0xbd8b42, fer = 0x4c423b;
  function vantaux(u: number, y: number, b: number, h: number, c: number) {
    box(u, y + h / 2, 0.046, b + 0.19, h + 0.14, 0.147, 'ash', bois);
    atelier.marquerSeuil(u, 0.046, b, y + h);
    for (const s of [-1, 1]) {
      const x = u + (s * b) / 4;
      for (let j = 0; j < 5; j++) box(x + ((j - 2) * b) / 10, y + h / 2, 0.119, b / 10 - 0.009, h, 0.082, 'worn', c, 1.56);
      for (const q of [-1, 1]) {
        const v = y + h * (0.5 + q * 0.339);
        box(x + s * 0.032, v, 0.174, b * 0.47, 0.081, 0.039, 'iron', fer);
        for (let l = -1; l <= 1; l++) box(x + l * 0.146 * b, v, 0.198, 0.029, 0.031, 0.015, 'iron', bronze);
      }
      rod([x + s * b * 0.204, y + 0.17 * h, 0.167], [x - s * b * 0.204, y + 0.83 * h, 0.167], 0.085, 0.047, bois);
      box(x - s * b * 0.188, y + h * 0.49, 0.184, 0.073, 0.154, 0.054, 'iron', fer);
    }
    box(u, y + h + 0.092, 0.079, b + 0.36, 0.163, 0.311, 'ash', bois);
    box(u, y - 0.023, 0.064, b + 0.28, 0.082, 0.347, 'stone', 0xbba685);
  }
  const { faces, porte } = spec;
  const nain = type === 'dawi', riche = type === 'villas', quai = type === 'quais';
  const teinte = [0x395650, 0x71402d, 0x584536, 0x5d4935, 0x73402b][id % 5];
  const pierre = nain ? 0x998e7c : 0xd9c49b;
  for (const j of faces) for (const { anneau, bas, haut } of niveaux ?? [{ anneau: ring, bas: 0, haut: h }]) {
    if (emprise.ajouts?.some((p) => p.cote === j && p.type === 'portail')) continue;
    atelier.rattacher(emprise.id, j, 'habillage');
    const l = auCote(atelier, repere, anneau, j);
    const n = Math.max(1, Math.round(l / (quai ? 3.16 : 2.86))), pas = l / n;
    const pierreTaille = nain || riche, mat = pierreTaille ? 'stone' : 'ash';
    for (let f = 1; f <= floors; f++) {
      const H = f === floors ? h - 0.125 : story * f + 0.13;
      if (H < bas || H >= haut) continue;
      box(0, H, 0.034, l + 0.05, 0.206, 0.232, mat, pierreTaille ? pierre : bois, 1.66);
      if (riche || nain) box(0, H - 0.145, 0.064, l, 0.077, 0.297, 'stone', 0xb29c7b);
    }
    for (let k = 0; k <= n; k++) {
      const b = (l - 0.179) * (k / n - 0.5);
      box(b, (bas + haut) / 2, 0.022, 0.169, haut - bas, 0.172, mat, pierreTaille ? pierre : bois, 1.56);
      if (bas === 0) box(b, 0.286, 0.076, 0.25, 0.572, 0.251, 'stone', pierre, 1.65);
      if (haut < h) continue;
      if (nain) {
        box(b, h - 0.449, 0.084, 0.307, 0.277, 0.234, 'stone', pierre);
        box(b, h - 0.429, 0.206, 0.123, 0.119, 0.03, 'iron', bronze);
      } else if (!riche && pas > 1.92) {
        for (const s of [-1, 1]) if ((k > 0 || s > 0) && (k < n || s < 0)) rod([b, h - 0.836, 0.068], [b + s * 0.575, h - 0.175, 0.068], 0.135, 0.12, chene);
      }
    }
    for (let k = 0; k < n; k++) {
      const b = pas * (k + 0.5) - l / 2;
      if (bas === 0) {
        const entree = j === porte && k === Math.floor(n / 2);
        if (!entree && (maison.sansFenetres || maison.fenetresManuelles)) continue;
        if (entree) {
          if (quai || nain) {
            const w = Math.min(pas - 0.55, nain ? 1.38 : 1.98);
            vantaux(b, 0.09, w, nain ? 1.87 : 2.31, teinte);
            if (nain) {
              for (const s of [-1, 1]) box(b + s * (w / 2 + 0.116), 1.04, 0.111, 0.168, 2.08, 0.246, 'stone', pierre);
              box(b, 2.087, 0.13, w + 0.488, 0.181, 0.355, 'stone', pierre);
              box(b, 2.091, 0.319, 0.364, 0.088, 0.028, 'iron', bronze);
            }
          } else poserPorte(riche ? 'panneaux' : (['linteau', 'cintree', 'coupee'] as const)[id % 3], { x: b, z: -0.021, largeur: 1.13, hauteur: 2.1, pierre, bois: teinte });
        } else if ((quai || nain) && pas > 1.87) {
          const largeur = Math.min(1.71, pas - 0.67);
          box(b, 1.61, 0.043, largeur, 0.872, 0.128, 'oak', 0x2d251e);
          for (let t = -3; t <= 3; t++) {
            if (nain) box(b + (t * largeur) / 8, 1.61, 0.137, 0.041, 0.818, 0.046, 'iron', fer);
            else box(b, 1.61 + t * 0.107, 0.119, largeur - 0.081, 0.068, 0.109, 'ash', chene);
          }
          for (const s of [-1, 1]) box(b, 1.61 + s * 0.458, 0.119, largeur + 0.179, 0.118, 0.218, mat, nain ? pierre : bois);
        } else if (pas > 1.4) windowAt(b, 1.59, 0, Math.min(pas - 0.79, 1.29), riche ? 1.36 : 0.97, teinte, id + k, undefined, fenetreDuRez(maison.fenetres));
      }
      if (maison.sansFenetres || maison.fenetresManuelles) continue;
      for (let f = 1; f < floors; f++) {
        const y = story * f + 0.35;
        if (y < bas || y >= haut) continue;
        if (pas > 1.43) {
          const w = Math.min(pas - 0.84, riche ? 1.41 : 1.14);
          windowAt(b, y + 1.29, 0, w, riche ? 1.59 : 1.17, teinte, id + j + k + f, pas > 2 * w + 0.42 && !quai ? 'ouverts' : undefined, maison.fenetres);
        }
      }
    }
  }
}
