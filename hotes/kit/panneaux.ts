/** Les zones d'un écran en panneaux, l'un sous l'autre dans l'ordre de leur table : ce qui tient la main quand aucun
 *  autre gabarit ne le montre. MyEdO/game#5205, MyEdO/game#7160 */
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import { decisionDuGroupe } from './decision';
import { dessinerLesElements, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, esc, plaque } from './kit';

/** Les panneaux en table, chacun ses zones dans l'ordre. */
export const PANNEAUX = {
  cadres: [
    { role: 'fenetre', ruban: '', zones: ['fenetre.titre', 'fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'] },
    { role: 'fenetre', ruban: '', zones: ['combat.tour', 'combat.avis', 'combat.actif', 'combat.apercu', 'combat.offres', 'combat.rapides'] },
    { role: 'fenetre', ruban: '', zones: ['dialogue.orateur', 'dialogue.replique', 'dialogue.reponses'] },
    { role: 'gestes-du-groupe', ruban: '', zones: ['exploration.gestes'] },
    { role: 'socle', ruban: '', zones: ['groupe.heros', 'groupe.gestes'] },
    { role: 'cartouche', ruban: '', zones: ['carnet.titre'] },
    { role: 'journal', ruban: '', zones: ['journal.titre', 'journal.lignes'] },
  ],
  socle: [],
} as const satisfies Gabarit;

/** Les zones qui se lisent au ruban de leur panneau, pas dans son corps. */
const AU_RUBAN: ReadonlySet<string> = new Set(['fenetre.titre', 'journal.titre']);

type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;

/** Les zones `z`, chaque panneau qui montre quelque chose dans un cadre, son titre au ruban ; la fenêtre, en décision du
 *  groupe quand sa `disposition` en est une (`decisionDuGroupe`) ; le carnet d'enquête, sa pastille qui ouvre son
 *  gabarit (`data-a="carnet"`). */
export function panneaux(z: Zones, d: DessinsDeLHote, { disposition = '' }: { disposition?: string } = {}): string {
  return PANNEAUX.cadres.flatMap(({ zones }) => {
    if (zones[0] === 'fenetre.titre') {
      const fenetre = { 'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [], 'fenetre.gestes': [], ...z };
      const decision = decisionDuGroupe(fenetre, d, disposition);
      if (decision) return [decision];
    }
    if (zones[0] === 'carnet.titre') {
      return (z['carnet.titre'] ?? []).map((e) => plaque(`${dessinerLesElements(e.elements, d)}${esc(e.nom)}`, 'data-a="carnet"'));
    }
    const ruban = zones.flatMap((nom) => (AU_RUBAN.has(nom) ? z[nom] ?? [] : []))
      .map((l) => (l.type === 'entite' ? `${dessinerLesElements(l.elements, d)}${esc(l.nom)}` : l.type === 'ligne' ? esc(l.texte) : '')).join('');
    const corps = zones.flatMap((nom) => {
      const els = AU_RUBAN.has(nom) ? [] : z[nom] ?? [];
      return els.length ? [`<div data-zone="${nom}">${dessinerLesElements(els, d)}</div>`] : [];
    });
    return corps.length || ruban ? [cadre(corps.join(''), { ruban, fond: 'parchemin' })] : [];
  }).join('');
}
