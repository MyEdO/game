/**
 * LES GAGES (MyEdO/game#5222) : la semaine d'un membre engagé à gages (`Combatant.gages`), que sa compagnie paie sans
 * lui (`payerLesGages`) à chaque semaine franchie de l'entretien, son départ impayé (`laisserPartirLeHeros`), et le Test
 * de Commandement du meneur à l'ouverture d'une rencontre marquée dangereuse (`EncounterDef.dangereuse`), dont l'échec
 * marque la semaine. LDB 75 l.5, l.7 ; CRB 101 l.13
 */
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { semainesCompletes } from '../engine/clock';
import { gagesHebdo } from '../engine/gages';
import { entreeDeFait, faitDeGages } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { fromBrass, toBrass } from '../engine/money';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { payerLesGages } from './bourseFlow';
import { compagnieDeLaPlace, herosPlaces, placeDuHeros } from './compagnies';
import type { CombatHook } from './combatHooks';
import type { Get, Set } from './flowTypes';
import { ecrireActeur, meneurDuMonde } from './monde/combatants';
import { laisserPartirLeHeros } from './partyFlow';
import { openRoll, type RollRequest } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

const PAIE_DOUBLE = 'paieDouble';

/** LDB 75 l.7 */
const COMMANDEMENT = { skill: { id: 'commandement' } } as const satisfies RollRequest['test'];

/** Les membres vivants du groupe engagé qui sont à gages. */
const aGagesEngages = (party: readonly Combatant[]): Combatant[] => party.filter((h) => h.gages && !h.dead);

/** Règle les gages de chaque membre vivant à gages de chaque compagnie, pour les semaines franchies jusqu'au jour `jour`
 *  depuis la dernière payée, plus une semaine pour la semaine marquée dangereuse : sa compagnie les paie sans lui, ou il
 *  part, impayé, sans succession. Hors combat seulement : les semaines franchies en combat se règlent à l'entretien
 *  suivant. Rend les faits du journal. LDB 75 l.5, l.7 ; CRB 101 l.13 */
export function reglerLesGages(get: Get, set: Set, jour: number): EntreeDuJournal[] {
  if (get().battle) return [];
  const semaine = semainesCompletes(jour, get().catalogue);
  const faits: EntreeDuJournal[] = [];
  for (const { id } of herosPlaces(get())) {
    const place = placeDuHeros(get(), id);
    const gages = place?.heros.gages;
    if (!place || !gages || place.heros.dead || semaine <= gages.payeeJusqua) continue;
    const semaines = semaine - gages.payeeJusqua + (gages.dangereuse ? 1 : 0);
    const montant = fromBrass(toBrass(gagesHebdo(place.heros, get().catalogue)) * semaines);
    if (payerLesGages(get, set, montant, { compagnie: compagnieDeLaPlace(get(), place), sauf: id })) {
      laisserPartirLeHeros(get, set, id);
      faits.push(entreeDeFait(place.heros, faitDeGages(place.heros, 0, true)));
      continue;
    }
    set((s) => ecrireActeur(s, id, (h) => ({ ...h, gages: { payeeJusqua: semaine } })));
    faits.push(entreeDeFait(place.heros, faitDeGages(place.heros, toBrass(montant))));
  }
  return faits;
}

/** Marque la semaine dangereuse pour les membres à gages du groupe engagé. LDB 75 l.7 */
const marquerLaSemaine = (get: Get, set: Set): void => {
  const ids = aGagesEngages(get().party).map((h) => h.id);
  set((s) => ecrireActeur(s, ids, (h) => (h.gages ? { ...h, gages: { ...h.gages, dangereuse: true } } : h)));
};

/** Le Test de Commandement de l'employeur, meneur parmi les membres qui ne sont pas à gages, à l'ouverture d'une rencontre
 *  dangereuse où le groupe engagé compte un membre à gages ; sans employeur engagé, la semaine se marque. LDB 75 l.7 */
const testDuDanger: CombatHook = {
  id: 'gages-rencontre-dangereuse',
  phase: 'onCombatStart',
  run: ({ get, set, battle }) => {
    if (!battle.dangereuse || !aGagesEngages(get().party).length) return;
    const meneur = meneurDuMonde({ party: get().party.filter((h) => !h.gages), meneurChoisi: get().meneurChoisi });
    if (!meneur) return marquerLaSemaine(get, set);
    openRoll(get, set, { side: { actorId: meneur.id }, actionLabel: t('gages.danger'), test: COMMANDEMENT, difficulty: 'intermediaire', stake: combatStakeRef('combat-gages-danger', undefined, get().catalogue) }, PAIE_DOUBLE);
  },
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [PAIE_DOUBLE] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test raté marque la semaine en cours dangereuse pour les membres à gages du groupe engagé. LDB 75 l.7 */
    [PAIE_DOUBLE]: (get, set, step) => {
      if (step.result && !step.result.success) marquerLaSemaine(get, set);
      return {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  crochetsDeCombat: [testDuDanger],
} satisfies FragmentDeTables;
