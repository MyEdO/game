/**
 * LES RANGÉES D'UN TEST D'ÉQUIPAGE, en voyage comme en combat : un jet par rôle tenu, dont la bande somme les DR, le rôle
 * essentiel compté double, aux DR plats et au Manque de bras du navire. MDG 72 l.3-15, l.34-50
 */
import type { Ciel } from '../engine/ciel';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { SUCCES_MINIME_CAP, competencesDuRole, crewTestModParts, type CrewAssignment } from '../engine/crewMorale';
import type { VoieDuTest } from '../engine/skills';
import type { ModLine } from '../engine/combat';
import type { PairedSense } from '../engine/ops/contexte';
import { drDuCritiqueDeNavire } from '../engine/shipCritical';
import type { Combatant, Difficulty } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { Get } from './flowTypes';
import { estAuMonde, type BatchParticipant } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import { rangeeDuPorteur } from './rollSeam';
import { drPlatsDEquipage, navigationDuNavire, shipUndercrew } from './shipCrew';
import { conditionsTenues } from './soldeDuJet';
import { CREW_TEST_SUCCESS_RULE } from './voyageEnMer/etat';

/** Ce que la situation dit du Test d'équipage que jouent les `titulaires` d'un navire. */
export interface TestDEquipage {
  type: string;
  titulaires: readonly CrewAssignment[];
  /** Ceux du bord, que compte le Manque de bras. MDG 72 l.50 */
  aBord: Combatant[];
  difficulte: (marin: Combatant) => Difficulty;
  /** Le ciel que subit le marin. MDG 63 l.26 */
  ciel: (marin: Combatant) => Ciel | undefined;
  /** Le navire dont les Critiques et les États pèsent sur chaque jet. MDG 70 l.100 */
  avaries: Pick<Combatant, 'critEntriesSuffered' | 'conditions'>;
  sense?: PairedSense;
  /** Les lignes posées sur la cible de qui jette la Compétence de propulsion. */
  surLaBarre?: ModLine[];
  /** Les DR que la situation ajoute à ceux du navire (`drPlatsDEquipage`). */
  drEnPlus?: number;
}

/** Les voies du Test du rôle `role` à bord de `ship`, une par Compétence du rôle (`competencesDuRole`) : la propulsion prend les lignes de la barre
 *  (`surLaBarre`), chacune le DR que les `avaries` lui retirent. MDG 72 l.20-28 ; MDG 70 l.100 */
export const voiesDuRole = (
  role: EntreeDuDataset<'crewRoles'>, navigation: RefDesignee, ship: Combatant, { avaries, surLaBarre = [] }: Pick<TestDEquipage, 'avaries' | 'surLaBarre'>, cat: Catalogue,
): VoieDuTest[] => competencesDuRole(role, navigation, cat).map((skill) => {
  const dr = drDuCritiqueDeNavire(avaries, skill, cat);
  return {
    test: { skill: structuredClone(skill) }, // #2097
    ...(surLaBarre.length && skill.id === navigation.id ? { surLaCible: surLaBarre } : {}),
    ...(dr ? { surLeDR: () => [{ label: t('step.critiqueNavire'), famille: 'circonstance' as const, dr, ref: { category: 'vehicles' as const, id: garanti(ship.creatureId, ship.id, 'véhicule avarié') } }] } : {}),
  };
});

/** Les rangées du Test d'équipage `test` à bord de `ship`, et ce que leur bande agrège (`aggregate: 'summed-dr'`). Un titulaire
 *  qui ne peut pas tenter son rôle naît refusé. MDG 72 l.9-15, l.50 ; LDB 09 l.30 */
export function rangeesDEquipage(get: Get, ship: Combatant, test: TestDEquipage): { rows: Omit<BatchParticipant, 'interactive'>[]; meta: CascadeStepMeta } {
  const { catalogue } = get();
  const { type, sense, surLaBarre = [] } = test;
  const navigation = navigationDuNavire(get, ship);
  const essentiel = entreeDe('crewTestTypes', type, catalogue)?.essential.id;
  const whenHolds = conditionsTenues(get());
  const rows = test.titulaires.map(({ crew, roleId }): Omit<BatchParticipant, 'interactive'> => {
    const role = garanti(entreeDe('crewRoles', roleId, catalogue), roleId, 'rôle d’équipage');
    return {
      ...garanti(rangeeDuPorteur({
        actor: crew, essential: roleId === essentiel, voies: voiesDuRole(role, navigation, ship, { avaries: test.avaries, surLaBarre }, catalogue),
        ligne: { sense, contexte: 'equipage', ciel: test.ciel, whenHolds }, groupe: { sansSoutien: true, dansLaValeur: crewTestModParts }, // MDG 39 l.54, MDG 41 l.77
      }, test.difficulte(crew), catalogue), roleId, 'rangée du rôle'),
      roleId, ...(estAuMonde(crew.id) ? { porteurDuMonde: role.label } : {}),
    };
  });
  const undercrew = shipUndercrew(get, ship, test.aBord);
  const flatDR = drPlatsDEquipage(get, ship, type) + (test.drEnPlus ?? 0) + undercrew.dr;
  return {
    rows,
    meta: {
      hullId: ship.id, crewTestType: type, aggregateSuccessRule: CREW_TEST_SUCCESS_RULE,
      ...(flatDR ? { aggregateFlatDR: flatDR } : {}),
      ...(undercrew.capSuccesMinime ? { aggregateCapTo: SUCCES_MINIME_CAP } : {}),
    },
  };
}
