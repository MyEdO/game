/** Le combat d'une page restée à l'ancien kit (`HabitDuCombat`) : ses panneaux sur la scène fixe. MyEdO/game#7875 */
import { recitDeLIssue } from '../../src/hote/combat';
import { dessinDeLIcone } from '../../src/hote/icones';
import { avisDeLaScene, place } from './ecran';
import type { Rect } from '../pions/surfaceDEdition';
import { monterEnPanneaux } from './gabarits';
import { esc, reposerLesRondsDuZoom, rondsDuZoom } from '../kit/kit';
import { ruban } from './primitives';
import { chromeDuCombat, tourDeCombat } from './tour';
import type { HabitDuCombat } from '../pions/habitDuCombat';

const enSceneFixe = (corps: string): string => `<div class="scene-fixe">${corps}</div>`;
const RONDS = { zoomAvant: dessinDeLIcone('interface/zoom-avant'), zoomArriere: dessinDeLIcone('interface/zoom-arriere') };
/** La place des ronds du zoom sur la scène fixe (1280 × 720), au bord droit entre le journal et la fin du tour. */
const PLACE_DU_ZOOM: Rect = [1208, 460, 48, 108];

export const COMBAT_EN_PANNEAUX: HabitDuCombat = {
  tete: (z, d, o) => enSceneFixe(chromeDuCombat(z, d, o)),
  attente: (z, d) => enSceneFixe(tourDeCombat(z, d)),
  main(m, d) {
    const refus = m.refus && avisDeLaScene(esc(m.refus));
    if ('recit' in m) return `${monterEnPanneaux('recit', m.recit, d)}${refus ? enSceneFixe(refus) : ''}`;
    if ('fenetre' in m) return enSceneFixe(monterEnPanneaux('fenetreDeCombat', { 'journal.lignes': [], ...m.fenetre }, d) + (refus ?? ''));
    return enSceneFixe(monterEnPanneaux('combat', { ...m.tour, 'journal.lignes': [] }, d, { pressee: m.pressee, garniture: m.garniture }) + (refus ?? (m.consigne ? avisDeLaScene(esc(m.consigne), { consigne: true }) : '')));
  },
  issue: (issue, suite, d) => monterEnPanneaux('recit', recitDeLIssue(issue, suite), d),
  coupSurUnAllie: (texte) => ruban(esc(texte)),
  zoom: {
    dessin: `<div class="zoom-du-combat">${enSceneFixe(`<div ${place(PLACE_DU_ZOOM)}>${rondsDuZoom(RONDS)}</div>`)}</div>`,
    borner: (champ, reste) => reposerLesRondsDuZoom(champ.parentElement!.querySelector('.ronds-du-zoom')!, rondsDuZoom(RONDS, reste)),
  },
};
