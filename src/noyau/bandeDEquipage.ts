/**
 * LES RANGÉES D'UN TEST D'ÉQUIPAGE, en voyage comme en combat : un jet par rôle tenu, dont la bande somme les DR, le rôle
 * essentiel compté double, aux DR plats et au Manque de bras du navire. MDG 14 l.7-19, l.39-55
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { SUCCES_MINIME_CAP, crewRoleValue, crewTestModParts, type CrewAssignment } from '../engine/crewMorale';
import type { ModLine } from '../engine/combat';
import type { PairedSense } from '../engine/ops/contexte';
import { drDuCritiqueDeNavire } from '../engine/shipCritical';
import type { Combatant, Difficulty } from '../engine/types';
import { garanti } from '../lib/garanti';
import type { Get } from './flowTypes';
import { estAuMonde, type BatchParticipant } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import { rollStep } from './rollSeam';
import { drPlatsDEquipage, navigationDuNavire, shipUndercrew } from './shipCrew';
import { conditionsTenues } from './soldeDuJet';
import { CREW_TEST_SUCCESS_RULE } from './voyageEnMer/etat';

/** Ce que la situation dit du Test d'équipage que jouent les `titulaires` d'un navire. */
export interface TestDEquipage {
  type: string;
  titulaires: readonly CrewAssignment[];
  /** Ceux du bord, que compte le Manque de bras. MDG 14 l.55 */
  aBord: Combatant[];
  difficulte: (marin: Combatant) => Difficulty;
  /** Les précipitations sur le pont du marin. MDG 13 l.185 */
  pont: (marin: Combatant) => string | undefined;
  /** Le navire dont les Critiques et les États pèsent sur chaque jet. MDG 13 l.754 */
  avaries: Pick<Combatant, 'critEntriesSuffered' | 'conditions'>;
  sense?: PairedSense;
  /** Les lignes posées sur la cible de qui jette la Compétence de propulsion. */
  surLaBarre?: ModLine[];
  /** Les DR que la situation ajoute à ceux du navire (`drPlatsDEquipage`). */
  drEnPlus?: number;
}

/** Les rangées du Test d'équipage `test` à bord de `ship`, et ce que leur bande agrège (`aggregate: 'summed-dr'`). Un titulaire
 *  qui ne peut pas tenter son rôle naît refusé. MDG 14 l.13-19, l.55 ; LDB 09 l.30 */
export function rangeesDEquipage(get: Get, ship: Combatant, test: TestDEquipage): { rows: Omit<BatchParticipant, 'interactive'>[]; meta: CascadeStepMeta } {
  const { catalogue } = get();
  const { type, sense, surLaBarre = [] } = test;
  const navigation = navigationDuNavire(get, ship);
  const essentiel = entreeDe('crewTestTypes', type, catalogue)?.essential.id;
  const whenHolds = conditionsTenues(get());
  const rows = test.titulaires.map(({ crew, roleId }): Omit<BatchParticipant, 'interactive'> => {
    const role = garanti(entreeDe('crewRoles', roleId, catalogue), roleId, 'rôle d’équipage');
    const { value, used, refus } = structuredClone(crewRoleValue(crew, role, navigation, sense, catalogue)); // #2097
    const skill = garanti(used, roleId, 'Compétence du rôle');
    const difficulty = test.difficulte(crew);
    const jet = { actor: crew, test: { skill, sense, contexte: 'equipage' as const }, difficulty }; // MDG 09 l.54
    const modificateurDR = drDuCritiqueDeNavire(test.avaries, skill, catalogue);
    const chanson = crewTestModParts(crew); // MDG 09 l.224
    return {
      id: crew.id, label: role.label, roleId, teste: { skill }, ...(estAuMonde(crew.id) ? { porteurDuMonde: role.label } : {}),
      essential: roleId === essentiel, difficulty, contexte: 'equipage',
      ...(modificateurDR ? { meta: { modificateurDR } } : {}),
      result: null,
      ...rollStep(refus != null ? { ...jet, refus } : {
        ...jet, valeur: value, ...(chanson.length ? { dansLaValeur: chanson } : {}),
        ...(surLaBarre.length && skill.id === navigation.id ? { surLaCible: surLaBarre } : {}), pont: test.pont(crew), whenHolds,
      }, catalogue),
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
