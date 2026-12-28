/**
 * LA RENCONTRE EN SCÈNE (MyEdO/game#7945) : son terrain en plein écran sous la page, un camp de chaque côté, au pied ce qui se règle du
 * combat et le geste qui le lance ; ou, camps écartés, le terrain seul à arranger et le même geste ; ou toutes les rencontres, chacune ses deux camps face à
 * face. Chaînes HTML que dessinent `piecesDeScene.css` et `rencontreDeScene.css` ; le terrain et ses pions sont à l'hôte.
 */
import type { DessinsDeLHote } from './elements';
import { esc, moinsPlus } from './kit';
import {
  appelDeScene, gravureDeScene, membreDeScene, modesDeScene, outilsDeScene, pageDeScene, panneauDeScene, reglageDeScene, troupeDeScene,
  type GesteDeScene, type TitreDeScene, type ValeurDeScene,
} from './piecesDeScene';

/** Ceux d'un camp qui partagent une fiche : `attrs` l'ouvre, `moins` et `plus` en règlent le nombre ; `tenue` : l'un d'eux est choisi sur le terrain. */
export interface LigneDuCamp { id: string; nom: string; sousTitre: string; nombre: number; attrs: string; moins: string; plus: string; tenue: boolean }
/** Un camp : sa force dite, qui le dirige, les siens ou ce qu'il est `vide`, la liste où en choisir un de plus (HTML du kit), ses autres gestes et ce qu'ils ont fait. */
export interface CampEnScene {
  cle: string; titre: string; force: string | null; quiDirige: readonly ValeurDeScene[];
  lignes: readonly LigneDuCamp[]; vide: string; ajout: string; gestes: readonly GesteDeScene[]; dit: string | null;
}
/** Un réglage du combat ou ce qui s'en est mesuré : ses valeurs, ses gestes, ce qu'il en dit. */
export interface ReglageDuCombat { nom: string; precision: string; modes?: readonly ValeurDeScene[]; gestes?: readonly GesteDeScene[] }
type Appel = GesteDeScene & { precision?: string };
interface Page { outils: readonly GesteDeScene[]; refus: string | null; dit: string | null }

export type VueDeLaRencontre =
  | Page & { sorte: 'liste'; rencontres: readonly { nom: string; precision: string; attrs: string; camps: readonly [readonly string[], readonly string[]] }[]; vide: string; appel: GesteDeScene }
  | Page & { sorte: 'placement'; nom: string; aide: string; fini: GesteDeScene; appel: Appel }
  | Page & {
    sorte: 'ouverte'; nom: TitreDeScene; camps: readonly [CampEnScene, CampEnScene]; terrain: { nom: string; gestes: readonly GesteDeScene[] };
    reglages: readonly ReglageDuCombat[]; appel: Appel;
  };

/** Ce que montre le fond de la liste : le Reik au couchant. */
const L_EMPIRE = 'accueil-couchant';
/** Le gabarit de la rencontre. */
export const RENCONTRE_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

const ligne = ({ id, nom, sousTitre, nombre, attrs, moins, plus, tenue }: LigneDuCamp, d: DessinsDeLHote): string =>
  `<div class="gs-effectif">${membreDeScene({ id, nom, dits: [sousTitre], attrs, tenu: tenue }, d)}${
    moinsPlus(`<b class="chiffres">${nombre}</b>`, { dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') }, taille: 'petit', attrsMoins: moins, attrsPlus: plus })}</div>`;

const camp = (c: CampEnScene, d: DessinsDeLHote): string => `<div class="gs-camp" data-camp="${esc(c.cle)}">${panneauDeScene({
  titre: c.titre, sousTitre: c.force, cle: c.cle,
  corps: `<div class="gs-dirige"><h3>Dirigés par</h3>${modesDeScene(c.quiDirige)}</div>${c.lignes.length ? c.lignes.map((l) => ligne(l, d)).join('') : `<p>${esc(c.vide)}</p>`}`,
  pied: `<div class="gs-renfort">${c.ajout}${c.dit ? `<small>${esc(c.dit)}</small>` : ''}</div>${outilsDeScene(c.gestes)}`,
}, d)}</div>`;

const reglage = ({ nom, precision, modes, gestes = [] }: ReglageDuCombat): string =>
  reglageDeScene({ nom, precision, reglage: modes ? modesDeScene(modes) : outilsDeScene(gestes) });

export function rencontreDeScene(v: VueDeLaRencontre, d: DessinsDeLHote): string {
  const { outils, refus, dit } = v;
  switch (v.sorte) {
    case 'liste': return pageDeScene({
      classe: 'gs-rencontres', titre: 'Rencontres', outils, refus, dit,
      corps: `${gravureDeScene(L_EMPIRE, d)}<div class="gs-toutes">${v.rencontres.map(({ nom, precision, attrs, camps: [allies, adversaires] }) =>
        `<button type="button" class="gs-face-a-face" ${attrs}><span>${troupeDeScene(allies, d)}${troupeDeScene(adversaires, d, { versLaGauche: true })}</span><b>${esc(nom)}</b><small>${esc(precision)}</small></button>`).join('')
        || `<p>${esc(v.vide)}</p>`}</div><footer>${appelDeScene(v.appel)}</footer>`,
    });
    case 'placement': return pageDeScene({ classe: 'gs-placement', titre: v.nom, sous: `<p>${esc(v.aide)}</p>`, outils, refus, dit, corps: `<div class="gs-libre"></div><footer>${outilsDeScene([v.fini])}${appelDeScene(v.appel)}</footer>` });
    case 'ouverte': return pageDeScene({
      classe: 'gs-rencontre', titre: v.nom, outils, refus, dit,
      corps: `${camp(v.camps[0], d)}<div class="gs-terrain"><div class="gs-libre"></div><div class="gs-du-terrain"><p>${esc(v.terrain.nom)}</p>${outilsDeScene(v.terrain.gestes)}</div></div>${camp(v.camps[1], d)}
        <footer>${v.reglages.map(reglage).join('')}${appelDeScene(v.appel)}</footer>`,
    });
  }
}
