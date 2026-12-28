/**
 * L'ÉVASION (MyEdO/game#7420) : le Test étendu qui sort un détenu de sa geôle, joué par lui ou par ceux du groupe qui se
 * tiennent là et lui donnent leur Activité, puis ce qu'il en coûte à chacun, par la table des issues
 * (`ActivityDef.evasion.table`, celle d'un prisonnier de guerre, `captif`, ou celle d'une prison notoire, `PlaceService.evasion`). DSLF 095 ; MyEdO/game#7707
 */
import type { Get } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ActivityDef } from '../engine/activities';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { TestDOption } from '../data/schemas/defs/regles/activities';
import { activityById, designeDe } from '../engine/activities';
import type { VoieDuTest } from '../engine/skills';
import { cibleMesuree, isImpressiveFailure } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { derivedStake, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { depenserDesActivites } from './opsDIntermede';
import { detentionDe } from './compagnies';
import { jugerLeTour, type GesteDeJustice } from './justiceDuTour';
import { candidatsDuTest, participantsDuJet } from './rollSeam';
import { activiteALaPeriode, ligneDeLaPeriode } from './verdictsDInterlude/periode';
import { evadeursPossibles } from './verdictsDInterlude/revenus';
import { tarifDeLEvasion } from './verdictsDInterlude/accueil';
import { placeById } from './worldMap';

const detenuDe = (s: Jeu, heroId: string) => garanti(detentionDe(s, heroId), heroId, 'détenu qui s’évade');

/** Ceux qui peuvent jeter l'évasion du détenu `heroId` par l'Activité `def` (`evadeursPossibles`), le plus sûr proposé. PUR. DSLF 095 l.5-15 */
export function jeteursDeLEvasion(s: Jeu & CatalogueDeLaPartie, heroId: string, def: ActivityDef): NonNullable<ReturnType<typeof candidatsDuTest>> {
  const { surLaCible, surLeDR } = ligneDeLaPeriode(s, heroId, def.id);
  const voies = garanti(activiteALaPeriode(s, heroId, def).tests, def.id, 'Tests de l’évasion').map((o: TestDOption): VoieDuTest => {
    const difficulty = garanti(o.difficulty, def.id, 'Difficulté de l’évasion');
    return { test: designeDe(o), difficulty: () => difficulty, surLaCible };
  });
  return garanti(candidatsDuTest(
    { membres: evadeursPossibles(s, heroId, def), sansAidantPropose: true, etendu: true }, voies, { difficulty: 'intermediaire', surLeDR: () => surLeDR }, s.catalogue,
  ), heroId, 'jeteur de l’évasion');
}

/** Ouvre le Test étendu de l'évasion du détenu `heroId` par l'Activité `def`, entre ses jeteurs (`jeteursDeLEvasion`) : le proposé seul, les autres au réglage des
 *  participants. DSLF 095 l.5-15 */
export function ouvrirLEvasion(get: Get, heroId: string, def: ActivityDef): void {
  const s = get();
  const cat = s.catalogue;
  const { drCible, tentativesMax } = garanti(tarifDeLEvasion(s, heroId, def), heroId, 'geôle du détenu');
  const { propose, candidats } = jeteursDeLEvasion(s, heroId, def);
  const teste = garanti(propose.teste, heroId, 'Compétence de l’évasion');
  s.ouvrirLeTestEtendu({
    actorId: propose.id, label: dataLabel(def.label), skillLabel: testSkillLabel(teste, cat), ...teste, ...cibleMesuree(propose), candidats,
    drCible, tentativesMax, outcome: { kind: 'evasion', meta: { heroId, activite: def.id } }, stake: detentionDe(s, heroId)?.captif ? derivedStake({ kind: 'regle', id: 'prisonniers-de-guerre' }, cat) : stakeRef('activite', def.id, undefined, cat),
  });
}

/** Les genres d'issue de Test étendu que ce module déclare. */
export const ISSUES_DE_TEST_ETENDU = ['evasion'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  issuesDeTestEtendu: {
    /** Chacun de ceux qui l'ont jetée ou soutenue dépense une Activité, à l'interlude, puis chacun subit sa rangée : à la réussite le détenu s'évade, et ses
     *  complices sont reconnus quand un Round a échoué ; manquée, ils sont pris d'un Échec impressionnant ou pire, ou de tout
     *  échec dans une prison notoire. DSLF 095 l.15-19 */
    evasion: (get, set, p, _total, reussie) => {
      const { catalogue } = get();
      const heroId = String(p.outcome?.meta?.heroId);
      const def = garanti(activityById(String(p.outcome?.meta?.activite), catalogue), heroId, 'Activité d’évasion');
      const { lieu, captif } = detenuDe(get(), heroId);
      const notoire = get().worldMap && placeById(get().worldMap!, lieu.lieu)?.services?.find((sv) => sv.id === lieu.etablissement)?.evasion;
      const issues = garanti(def.evasion, def.id, 'issues de l’évasion');
      const table = captif ? issues.captif : notoire ?? issues.table;
      const rates = p.rounds.flatMap((r) => (r.result && !r.result.success ? [r.result] : []));
      const { paliers } = getTestPolicy(catalogue);
      const evadeurs = [...new Set([...p.impliques ?? [], ...participantsDuJet(p)])];
      if (get().interlude) for (const id of evadeurs) depenserDesActivites(get, set, id, def);
      const complices = evadeurs.filter((id) => id !== heroId);
      const geste = (heros: string, valeur: number, detenu?: true): GesteDeJustice => ({ heros, op: { op: 'rangeeDeTable', table, value: valeur }, ...(detenu ? { detenu } : {}) });
      const pris = !!notoire || rates.some((r) => isImpressiveFailure(r.success, r.sl, paliers));
      if (reussie) jugerLeTour(get, set, [geste(heroId, 1, true), ...complices.map((id) => geste(id, rates.length ? 2 : 4))]);
      else if (pris) jugerLeTour(get, set, complices.map((id) => geste(id, 3)));
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;
