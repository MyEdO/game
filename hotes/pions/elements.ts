/**
 * LES ZONES D'UN ÉCRAN DANS LES PIONS (#5205) : les zones d'un écran (`ZonesDeLEcran`) dans l'ordre où elles se
 * disposent, chacune dessinée par les éléments du kit (`dessinerLesElements`, `hotes/kit/elements.ts`).
 */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import { dessinerLesElements, type DessinsDeLHote } from '../kit/elements';
import { decisionDuGroupe } from '../kit/decision';
import { cadre, esc, plaque } from '../kit/kit';

/** Les zones d'un écran dans l'ordre de leur disposition : un panneau par surface, ses zones dans l'ordre. */
const PANNEAUX: readonly (readonly (keyof ZonesDeLEcran | keyof ZonesDeLaSuite)[])[] = [
  ['fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'],
  ['combat.tour', 'combat.avis', 'combat.actif', 'combat.apercu', 'combat.offres', 'combat.rapides'],
  ['dialogue.orateur', 'dialogue.replique', 'dialogue.reponses'],
  ['exploration.gestes'],
  ['groupe.heros', 'groupe.gestes'],
  ['carnet.titre'],
  ['journal.lignes'],
];

/** Le titre de chaque panneau qui en a un, par sa première zone : la zone qui le porte. */
const TITRES: Partial<Record<string, 'fenetre.titre' | 'journal.titre'>> = {
  'fenetre.etape': 'fenetre.titre', 'journal.lignes': 'journal.titre',
};

/** Les zones `zones` d'un écran, chaque panneau qui montre quelque chose dans un cadre du kit, son titre au ruban ; le
 *  carnet d'enquête, sa pastille (`carnet.titre`, son nom et son icône) qui ouvre son gabarit (`data-a="carnet"`,
 *  `pageDeGestion.ts`). */
export function dessinerLesZones(zones: ZonesDeLEcran & Partial<ZonesDeLaSuite>, d: DessinsDeLHote, disposition = ''): string {
  return PANNEAUX.flatMap((panneau) => {
    if (panneau[0] === 'fenetre.etape') {
      const decision = decisionDuGroupe(zones, d, disposition);
      if (decision) return [decision];
    }
    if (panneau[0] === 'carnet.titre') {
      return zones['carnet.titre'].map((e) => plaque(`${dessinerLesElements(e.elements, d)}${esc(e.nom)}`, 'data-a="carnet"'));
    }
    const titre = TITRES[panneau[0]];
    const ruban = titre ? zones[titre].map((l) => (l.type === 'entite' ? `${dessinerLesElements(l.elements, d)}${esc(l.nom)}` : esc(l.texte))).join('') : '';
    const corps = panneau.flatMap((z) => {
      const els = zones[z] ?? [];
      return els.length ? [`<div data-zone="${z}">${dessinerLesElements(els, d)}</div>`] : [];
    });
    return corps.length || ruban ? [cadre(corps.join(''), { ruban, fond: 'parchemin' })] : [];
  }).join('');
}
