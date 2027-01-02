import type { Object3D } from 'three';
import type { Ecart } from '../ecart.ts';
import type { AppuisDuClip, PoseDuPied } from './appuis.ts';
import { SOL_TOLERANCE_M as marge } from './piedsAuSol.ts';
import { raccordDeSurface, trajectoire } from './trajectoire.ts';

/** Les trois sections ventrales centrales évitent la tête levée et la pointe de la queue. */
export function sectionsVentrales(chaine: readonly string[], scene: Object3D, ecarts: Ecart[], fixe = false): string[] {
  verifierContinuite(chaine, scene, ecarts);
  if (fixe) return [chaine[0], chaine[chaine.length - 1]];
  return [1, 2, 3].map(i => chaine[Math.floor(i * (chaine.length - 1) / 4)]);
}

export function verifierContinuite(chaine: readonly string[], scene: Object3D, ecarts: Ecart[]) {
  for (let i = 1; i < chaine.length; ++i) {
    const parent = scene.getObjectByName(chaine[i])?.parent?.name;
    if (parent !== chaine[i - 1]) ecarts.push({ garde: 'appuis', code: 'colonne-interrompue',
      valeur: parent ?? '', seuil: chaine[i - 1], detail: 'parent de ' + chaine[i] });
  }
}

/** Aire balayée dans le plan des déplacements latéraux de deux vertèbres adjacentes parmi les trois
 *  suivies. Si elles oscillent en bloc, même en opposition ou à amplitudes différentes, elle est nulle.
 *  Diviser par la plus grande course donne une excursion transverse en mètres. */
function onde(sections: PoseDuPied[][], direction: readonly [number, number], points: (p: PoseDuPied) => PoseDuPied['sommets']): number {
  const centres = sections.map(section => section.map(p => {
    const liste = points(p);
    const x = liste.reduce((s, a) => s + a[0], 0) / liste.length - p.racine[0];
    const z = liste.reduce((s, a) => s + a[2], 0) / liste.length - p.racine[2];
    return { x, z };
  }));
  // Un balancier rigide mêlant translation latérale et lacet balaie aussi une aire. Le déport
  // du milieu par rapport à la corde des extrémités, lui, ne change que si le corps se plie.
  const deport = centres[1].map((milieu, i) => {
    const a = centres[0][i], b = centres[2][i];
    const dx = b.x - a.x, dz = b.z - a.z;
    return ((milieu.x - a.x) * dz - (milieu.z - a.z) * dx) / Math.hypot(dx, dz);
  });
  const flexion = Math.max(...deport) - Math.min(...deport);
  const signaux = centres.map(section => section.map(p => p.x * direction[1] - p.z * direction[0]));
  const courses = signaux.map(s => Math.max(...s) - Math.min(...s));
  const dephasage = Math.max(...signaux.slice(1).map((b, i) => {
    const a = signaux[i];
    let double = 0;
    for (let j = 1; j < a.length; j++) {
      double += (a[j - 1] - a[0]) * (b[j] - b[0]) - (a[j] - a[0]) * (b[j - 1] - b[0]);
    }
    return Math.abs(double) / (2 * Math.max(marge, courses[i], courses[i + 1]));
  }));
  return Math.min(flexion, dephasage);
}

export function mesurerReptation(poses: readonly PoseDuPied[], vitesseDeclaree: number): { mesures: AppuisDuClip[]; ecarts: Ecart[] } {
  const ecarts: Ecart[] = [];
  if (!poses.length) return { mesures: [], ecarts };
  const { clip } = poses[0];
  const refuser = (code: string, valeur: number, seuil: number, detail: string) =>
    ecarts.push({ garde: 'appuis', clip, code, valeur, seuil, detail });
  const vertebres = [...new Set(poses.map(p => p.pied))];
  const sections = vertebres.map(os => poses.filter(p => p.pied === os));
  if (sections.length !== 3 || sections.some(s => s.length !== sections[0].length ||
      s.some((p, i) => p.t !== sections[0][i].t || !p.sommets.length || p.sommets.length !== s[0].sommets.length))) {
    refuser('reptation-sans-surface', sections.length, 3, 'trois sections complètes de la peau abdominale attendues');
    return { mesures: [], ecarts };
  }
  const trajet = trajectoire(sections[0], vitesseDeclaree, 'reptation', refuser);
  if (!trajet) return { mesures: [], ecarts };
  const { direction, derive, vitesseAuSol, dx, dz } = trajet;
  const contactMax = Math.max(...poses.map(p => Math.abs(Math.min(...p.sommets.map(point => point[1])))));
  const raccord = Math.max(...sections.map(s => raccordDeSurface(s[0], s[s.length - 1], dx, dz)));
  const ondeOs = onde(sections, direction, p => [p.os]);
  const ondePeau = onde(sections, direction, p => p.sommets);
  if (!(contactMax <= marge)) refuser('ventre-hors-sol', contactMax, marge, 'écart maximal des trois appuis ventraux, en m');
  if (!(raccord <= marge)) refuser('reptation-discontinue', raccord, marge, 'écart abdominal au bouclage, en m');
  if (!(ondeOs > marge)) refuser('colonne-sans-onde', ondeOs, marge, 'ondulation latérale des vertèbres, en m');
  if (!(ondePeau > marge)) refuser('abdomen-sans-onde', ondePeau, marge, 'ondulation latérale des surfaces, en m');
  return {
    mesures: [{ clip, vitesseDeclaree, vitesseAuSol, direction, pieds: [],
      reptation: { vertebres, contactMax, derive, raccord, ondeOs, ondePeau } }],
    ecarts,
  };
}
