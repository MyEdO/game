import type { IconId } from '../../data/schemas/icons';
import type { BatchParticipant } from '../pendings/cascade';
import { crewTestContributors, drPlatsDEquipage, shipUndercrew, navigationDuNavire } from '../shipCrew';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { refLabel as refLabelDuCatalogue } from '../../data/schemas/catalogue/libelles';
import type { StakeRef, VoyageStakeId } from '../../data';
import type { PairedSense } from '../../engine/ops';
import { visibilityTestDRMods } from '../../engine/seaWeather';
import { vapeursPercees } from '../../engine/perception';
import { sommeDesModificateurs } from '../../engine/seaVoyage';
import { navalNavTestModLines, hullNavalTraits } from '../../engine/navalTraits';
import { crewRoleValue, crewTestModParts, SUCCES_MINIME_CAP } from '../../engine/crewMorale';
import { drDuCritiqueAuTestDEquipage, drDuCritiqueDeNavire, navigationSousSesEtats } from '../../engine/shipCritical';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import type { Difficulty, LigneDeDR, ContexteDeTest } from '../../engine/types';
import type { Get } from '../flowTypes';
import { rollStep, displayStep, bandStep, idDansLaSequence } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { dataLabel } from '../../data/schemas/dataLabel';
import { equipageApte } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import type { GenreDEtape } from '../tablesPosees';
import { conditionsTenues } from '../soldeDuJet';
import { activeSeaPrecipitation } from './journal';
import { drDuDetroit } from './detroit';
import { CREW_TEST_SUCCESS_RULE } from './etat';

// ── Test d'équipage de VOYAGE (MDG 14 l.39) ────────────────────────────────

/** Étape À PARTICIPANTS (batch, seam de jet #275 Décision 4 cran 1/2) d'un Test d'équipage de VOYAGE
 *  (MDG 14 l.39) — construit les contributeurs
 *  (`crewTestContributors`) et pose les DR plats du navire (`drPlatsDEquipage`) en `meta` (agrégés à la validation par
 *  `cascade.aggregateBatchStep`, MÊME formule que `maneuverCrewTotal`). `null` = aucun PJ n'a de rôle
 *  utile (aucun jet à jouer ce Test-là, l'appelant applique son chemin sans-jet). `kind` = la clé du
 *  table `appliers` (#275 Ronde 2 cran 2/3) — les 10 Tests canoniques partagent leur
 *  `testTypeId`, un ÉVÉNEMENT peut réutiliser un `testTypeId` sous un AUTRE `kind` (le `test` d'équipage
 *  d'un Flow → `testDEquipage`) pour ne jamais retomber dans la routine auto-résolue (`KINDS_SOUS_ORDRES`
 *  est indexée par `kind`, pas `testTypeId`). L'enjeu est celui que le `kind` nomme (`buildVoyageCrewStep`),
 *  ou celui que le Test de Flow porte. */
export function etapeDEquipage(get: Get, testTypeId: string, kind: GenreDEtape, stake: StakeRef, opts: CrewStepOpts = {}): BuiltCascadeStep | undefined {
  const { travelPlan: plan, party: membres, catalogue } = get();
  const ship = plan?.vehicle;
  if (!ship) return undefined;
  const party = equipageApte(membres);
  if (!party.length) return undefined;
  ship.crewIds = party.map((h) => h.id); // MDG 14 l.39
  const navigation = navigationDuNavire(get, ship);
  const contributors = titulairesDuTest(get, testTypeId, opts.sense);
  if (!contributors.length) return undefined;
  const testType = entreeDe('crewTestTypes', testTypeId, catalogue);
  const essentialRoleId = testType?.essential.id;
  const pont = activeSeaPrecipitation(get); // MDG 13 l.185
  const difficulty = opts.difficulty ?? DIFFICULTE_PAR_DEFAUT; // MDG 14 l.13
  // « Bouteur »/« Gréement de course » : MSRC 12 l.66/140 ; Test de Navigation = Compétence de propulsion, MDG 13 l.17-19, l.119.
  const navDir = testType?.steering ? navalNavTestModLines(hullNavalTraits(ship, catalogue), catalogue) : [];
  // Le flux propriétaire (naval) RÉSOUT la présentation (rôle tenu) et DÉCLARE le jet de chaque
  // contributeur au MONTEUR CANONIQUE (`rollStep`) — le séquenceur/modale génériques n'y liront QUE
  // des champs neutres (`BatchParticipant`), base NUE et composantes NOMMÉES comprises.
  const participants: BatchParticipant[] = contributors.map((a) => {
    const role = entreeDe('crewRoles', a.roleId, catalogue);
    const rv = role ? crewRoleValue(a.crew, role, navigation, opts.sense, catalogue) : undefined;
    const modificateurDR = rv?.used ? drDuCritiqueDeNavire({ ...ship, conditions: [] }, rv.used, catalogue) : 0;
    return {
      id: a.crew.id,
      label: role?.label ?? a.roleId, // PROVENANCE affichée (rôle tenu) — jamais le libellé de LIGNE
      roleId: a.roleId,
      teste: { skill: structuredClone(garanti(rv?.used, a.roleId, 'Compétence du rôle')) }, // #2097
      interactive: true,
      essential: a.roleId === essentialRoleId,
      difficulty,
      contexte: 'equipage', // MDG 09 l.54
      ...(modificateurDR ? { meta: { modificateurDR } } : {}),
      result: null,
      // La Compétence RÉELLEMENT tenue par le rôle (`crewRoleValue().used`) est celle qui se décompose ;
      // le modificateur de Test d'équipage des effets actifs (chanson de marin, `MDG 09 l.224`) est
      // DÉJÀ fondu dans `rv.value` : il se déclare en `dansLaValeur` et sort en chip NOMMÉE par son
      // effet émetteur. Un membre qui ne peut pas tenter son rôle DÉCLARE son refus : la ligne naît
      // résolue (`rollStep`, LDB 09 l.30 ; #2588 Q1). Sans rôle résolu, la valeur vient d'une autre
      // formule : elle se DÉCLARE comme telle.
      ...rollStep(rv?.refus != null
        ? { actor: a.crew, test: { skill: rv.used, sense: opts.sense, contexte: 'equipage' }, difficulty, refus: rv.refus }
        : rv?.used
          ? {
            actor: a.crew, test: { skill: rv.used, sense: opts.sense, contexte: 'equipage' },
            valeur: rv.value, difficulty,
            ...(crewTestModParts(a.crew).length ? { dansLaValeur: crewTestModParts(a.crew) } : {}),
            ...(navDir.length && rv.used.id === navigation.id ? { surLaCible: navDir } : {}),
            pont, whenHolds: conditionsTenues(get()),
          }
          : { valeur: rv?.value ?? 0, valeurEtrangere: true, difficulty, pont }, catalogue),
    };
  });
  const drPlats = drPlatsDEquipage(get, ship, testTypeId)
    + drDuCritiqueAuTestDEquipage(ship, testTypeId, catalogue); // MDG 13 l.754
  // Modificateurs d'événement posés sur le navire (op `navireMod`) : MDG 15 l.152
  const navDirDR = testType?.steering ? sommeDesModificateurs(get().vessel?.modificateurs, get().gameTime, 'manDR') : 0;
  // MDG 14 l.55
  const undercrew = shipUndercrew(get, ship, party);
  // Le naval verse ses paramètres de formule DÉJÀ chiffrés en `meta` NEUTRE (DR plats du navire
  // + Manque de bras, et son plafond) et l'ID de son prédicat de succès (`crew-test` →
  // `crewTestSuccess`, MDG 14 l.13) : l'agrégat générique ne connaît aucun seuil naval.
  const flatDR = drPlats + navDirDR + undercrew.dr;
  const modsDR = [...(opts.surLeDR ?? []), ...(participants.some((p) => p.teste?.skill?.id === navigation.id) ? [...navigationSousSesEtats(ship, navigation, catalogue), ...drDuDetroit(get)] : []), ...(opts.distanceVueM === undefined || contributors.every((a) => vapeursPercees(a.crew, catalogue)) ? [] : visibilityTestDRMods(plan.sea?.weather?.visibilite, opts.distanceVueM, catalogue))];
  // La POSSESSION de la bande est posée par le socle (`bandStep`) : N contributeurs ⇒ `groupOwner`, un
  // seul ⇒ son porteur. Déclarée nulle part ici — c'est ce qui laissait la fenêtre à l'hôte seul (#1268).
  const st = bandStep({
    id: idDansLaSequence(get, kind), kind, label: dataLabel(testType?.label, testTypeId), icon: opts.icon ?? 'voyage/ancre', // id = ADRESSE : le `kind` seul collisionne dès qu'un jour en pousse deux (#1852)
    aggregate: 'summed-dr',
    stake,
    ...(opts.contexte ? { contexte: opts.contexte } : {}),
    meta: {
      hullId: ship.id,
      crewTestType: testTypeId,
      aggregateSuccessRule: CREW_TEST_SUCCESS_RULE,
      ...(flatDR ? { aggregateFlatDR: flatDR } : {}),
      ...(modsDR.length ? { aggregateDRMods: modsDR } : {}),
      ...(undercrew.capSuccesMinime ? { aggregateCapTo: SUCCES_MINIME_CAP } : {}), // l.55
    },
  }, participants);
  return st && opts.extendedDrTarget != null ? { ...st, extendedDrTarget: opts.extendedDrTarget } : st;
}

/** Qui tient les rôles du Test d'équipage `testTypeId` à bord du navire du trajet. MDG 14 l.9, l.39-41 */
export function titulairesDuTest(get: Get, testTypeId: string, sense?: PairedSense) {
  const { travelPlan: plan, party: membres, catalogue } = get();
  const party = equipageApte(membres);
  if (!plan?.vehicle || !party.length) return [];
  return crewTestContributors(plan.vehicle, party, testTypeId, new Set(party.map((h) => h.id)), navigationDuNavire(get, plan.vehicle), sense, catalogue);
}

/** Options d'une étape de Test d'équipage (`etapeDEquipage`). */
export type CrewStepOpts = { sense?: PairedSense; distanceVueM?: number; surLeDR?: readonly LigneDeDR[]; difficulty?: Difficulty; icon?: IconId; contexte?: ContexteDeTest; extendedDrTarget?: number };

/** Test d'équipage d'une étape de voyage dont le `kind` est l'id de son enjeu : ce que CE jet change, jamais
 *  la règle-cadre du remplacement par un Test d'équipage (MDG 14 l.63). */
export function buildVoyageCrewStep(get: Get, testTypeId: string, kind: Extract<GenreDEtape, VoyageStakeId>, opts: CrewStepOpts = {}): BuiltCascadeStep | undefined {
  return etapeDEquipage(get, testTypeId, kind, stakeRef('voyage', kind, undefined, get().catalogue), opts);
}

/** Étape du jour qui se joue même sans titulaire : le Test d'équipage, ou à défaut la même étape (même id,
 *  même `kind`) portée par le monde, sans jet ni issue, titrée par son enjeu ; son applier joue alors le
 *  repli sans résultat (`issueDeCrise`, applier `equipage-embuscade`). MDG 14 l.55 */
export function etapeDEquipageOuDuMonde(get: Get, testTypeId: string, kind: Extract<GenreDEtape, VoyageStakeId>, opts: CrewStepOpts = {}): BuiltCascadeStep {
  return buildVoyageCrewStep(get, testTypeId, kind, opts) ?? displayStep({
    id: idDansLaSequence(get, kind), kind, worldOwner: true, icon: opts.icon ?? 'voyage/ancre',
    label: refLabelDuCatalogue('stakes', { id: kind }, undefined, get().catalogue),
  });
}
