/**
 * LES GAGES (MyEdO/game#5222) : la semaine d'un membre engagé à gages (`Combatant.gages`), que sa compagnie lui paie
 * sans qu'il cotise (`payerUnHerosDeLaCompagnie`) à chaque semaine franchie de l'entretien, son départ impayé (`laisserPartirLeHeros`) ou,
 * détaché, son retour à sa compagnie (`transfererLeReserviste`), et le Test de Commandement du meneur à l'ouverture d'une
 * rencontre marquée dangereuse (`EncounterDef.dangereuse`), dont l'échec marque la semaine. LDB 75 l.5, l.7 ; CRB 101 l.13 ;
 * MyEdO/game#7018
 */
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDu } from '../engine/catalogueDu';
import { semainesCompletes } from '../engine/clock';
import { contratDe, francTireur } from '../engine/gages';
import { actorStatus } from '../engine/social';
import { entreeDeFait, faitDArgent, faitDeGages } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { fromBrass, toBrass, type Money } from '../engine/money';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { faitsDuMouvement, payerUnHerosDeLaCompagnie } from './bourseFlow';
import { compagnieDeLaPlace, herosPlaces, membresDeLaCompagnieDuGroupe, placeDuHeros } from './compagnies';
import type { CombatHook } from './combatHooks';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { ecrireActeur, meneurDuMonde } from './monde/combatants';
import { laisserPartirLeHeros, transfererLeReserviste } from './partyFlow';
import { openRoll, type RollRequest } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

const PAIE_DOUBLE = 'paieDouble';

/** LDB 75 l.7 */
const COMMANDEMENT = { skill: { id: 'commandement' } } as const satisfies RollRequest['test'];

/** Les vivants à gages parmi `heros`. */
const vivantsAGages = (heros: readonly Combatant[]): Combatant[] => heros.filter((h) => h.gages && !h.dead);

/** Les gages d'une semaine que la compagnie du groupe de `s` doit à ses membres vivants à gages, réserve comprise. PUR.
 *  LDB 75 l.5 */
export function gagesDuGroupe(s: Parameters<typeof membresDeLaCompagnieDuGroupe>[0] & Partial<CatalogueDeLaPartie>): Money {
  const cat = catalogueDu(s);
  return fromBrass(vivantsAGages(membresDeLaCompagnieDuGroupe(s)).reduce((somme, h) => somme + toBrass(contratDe(h, actorStatus(h, cat), cat).semaine), 0));
}

/** Le franc-tireur `h` sans renouvellement (`FrancTireur`) est-il au terme de son service : sa compagnie s'est battue
 *  depuis son engagement (fait `issue`, `engages`). PUR. MyEdO/game#5215 */
const auTermeDeSonService = (s: Pick<JeuDuNoyau, 'faitsDuTour' | 'catalogue'>, h: Combatant): boolean =>
  !!francTireur(h, s.catalogue)?.sansRenouvellement && s.faitsDuTour.some(({ fait }) => fait.genre === 'issue' && !!fait.engages?.some((e) => e.id === h.id));

/** Règle les gages de chaque membre vivant à gages de chaque compagnie, pour les semaines franchies jusqu'au jour `jour`
 *  depuis la dernière payée, plus une semaine pour la semaine marquée dangereuse : sa compagnie les lui paie de la cotisation
 *  qui le paie (`payerUnHerosDeLaCompagnie`), chaque bourse débitée et la sienne créditée dites au journal, ou il part,
 *  impayé, sans succession, comme le franc-tireur au terme de son service (`auTermeDeSonService`). Le détaché impayé (`Combatant.gages`) ne part pas : il rentre à la compagnie d'où il est
 *  détaché (`transfererLeReserviste`), et si elle le refuse, il reste, ses semaines dues. Hors combat seulement : les
 *  semaines franchies en combat se règlent à l'entretien suivant. Rend les faits du journal.
 *  LDB 75 l.5, l.7 ; CRB 101 l.13 ; MyEdO/game#7018 (maison) */
export function reglerLesGages(get: Get, set: Set, jour: number): EntreeDuJournal[] {
  if (get().battle) return [];
  const semaine = semainesCompletes(jour, get().catalogue);
  const faits: EntreeDuJournal[] = [];
  for (const { id } of herosPlaces(get())) {
    const place = placeDuHeros(get(), id);
    const gages = place?.heros.gages;
    if (!place || !gages || place.heros.dead || semaine <= gages.payeeJusqua) continue;
    const semaines = semaine - gages.payeeJusqua + (gages.dangereuse ? 1 : 0);
    const montant = fromBrass(toBrass(contratDe(place.heros, actorStatus(place.heros, get().catalogue), get().catalogue).semaine) * semaines);
    const debits = auTermeDeSonService(get(), place.heros) ? null : payerUnHerosDeLaCompagnie(get, set, compagnieDeLaPlace(get(), place), id, montant, 'gages');
    if (!debits) {
      const origine = gages.detacheDe;
      if (origine === undefined) laisserPartirLeHeros(get, set, id);
      else if (transfererLeReserviste(get, set, id, origine, false) !== null) continue;
      faits.push(entreeDeFait(place.heros, faitDeGages(place.heros, 0, true)));
      continue;
    }
    set((s) => ecrireActeur(s, id, (h) => ({ ...h, gages: { payeeJusqua: semaine, ...(gages.detacheDe !== undefined && { detacheDe: gages.detacheDe }) } })));
    const brass = toBrass(montant);
    faits.push(...faitsDuMouvement(get(), debits, -1, undefined), entreeDeFait(place.heros, faitDArgent(place.heros, brass)), entreeDeFait(place.heros, faitDeGages(place.heros, brass)));
  }
  return faits;
}

/** Marque la semaine dangereuse pour les membres à gages du groupe engagé. LDB 75 l.7 */
const marquerLaSemaine = (get: Get, set: Set): void => {
  const ids = vivantsAGages(get().party).map((h) => h.id);
  set((s) => ecrireActeur(s, ids, (h) => (h.gages ? { ...h, gages: { ...h.gages, dangereuse: true } } : h)));
};

/** Le Test de Commandement de l'employeur, meneur parmi les membres qui ne sont pas à gages, à l'ouverture d'une rencontre
 *  dangereuse où le groupe engagé compte un membre à gages ; sans employeur engagé, la semaine se marque. LDB 75 l.7 */
const testDuDanger: CombatHook = {
  id: 'gages-rencontre-dangereuse',
  phase: 'onCombatStart',
  run: ({ get, set, battle }) => {
    if (!battle.dangereuse || !vivantsAGages(get().party).length) return;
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
