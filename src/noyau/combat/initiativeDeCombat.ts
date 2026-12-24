/**
 * L'Initiative de combat du cœur 5e : un d10 + Bonus d'Initiative par combattant à l'ouverture du combat, par la porte,
 * puis le départage des égalités exactes (`comparerEn5e`) par un Test d'Initiative opposé dont le vainqueur choisit qui
 * agit avant. Plus de deux à égalité : tri par insertion dans l'ordre d'entrée (M2 de #6968). CRB 033 l.29 ; CRB 021 l.141 ;
 * CRB 086 l.224
 */
import { choiceStep, dieStep, gardeDeDeuxJets, monoStep, openSequence, pousseSi, type DieStepSpec } from '../rollSeam';
import { franchirLeTirageDOuverture } from '../cascade';
import { conditionsTenues } from '../soldeDuJet';
import type { BuiltCascadeStep } from '../stepBrand';
import type { CascadeStepMeta, PendingCascade } from '../pendings';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import type { Get, Set as SetFn } from '../flowTypes';
import { inBattleId } from '../monde/combatants';
import { touchActors } from '../combatOrParty';
import { comparerEn5e } from '../combatSetup';
import { bonus } from '../../engine/characteristics';
import { lanceDeuxFois } from '../../engine/combatFeatures/dispatch';
import { bonusDInitiativeDeLArme, initiativeEnCombat } from '../../engine/combat';
import { estJete } from '../../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../../engine/types';
import type { TestDesigne } from '../../engine/skills';
import { nomDe } from '../../engine/nom';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { rollFrozenOpposedAttacker } from './triggeredTest';

const DE_D_INITIATIVE = 'initiativeDeCombat';
const TEST_D_INITIATIVE = 'testDInitiative';
const AVANT_OU_APRES = 'initiativeAvantApres';
const INITIATIVE: TestDesigne = { characteristic: 'initiative' };

/** L'état d'un départage en cours, porté par le `meta` de ses étapes : le classement des membres déjà placés du groupe
 *  à égalité (`places`), ses entrants restants dans l'ordre d'entrée (`attente`, le premier affronte), le rang du membre
 *  affronté (`membre`), les membres des groupes suivants (`suivants`) et le compteur des étapes (`rang`). M2 de #6968 */
interface Departage { places: string[]; attente: string[]; membre: number; suivants: string[]; rang: number }

const departageDe = (meta: CascadeStepMeta | undefined): Departage => ({
  places: meta?.places as string[], attente: meta?.attente as string[], membre: Number(meta?.membre),
  suivants: meta?.suivants as string[], rang: Number(meta?.rang),
});

/** L'étape du d10 d'Initiative de combat de `c`, doublée en garde de deux jets sous Combat Reflexes : Bonus d'Initiative
 *  et bonus de l'arme (`bonusDInitiativeDeLArme`) en modificateur. CRB 033 l.29 ; CRB 021 l.141 ; CRB 086 l.224 */
function etapeDuDe(get: Get, c: Combatant, tous: readonly Combatant[]): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const spec: DieStepSpec = {
    id: `${DE_D_INITIATIVE}-${c.id}`, kind: DE_D_INITIATIVE, label: t('step.initiativeDeCombat'), icon: 'navigation/des',
    spec: { n: 1, sides: 10 }, actorId: c.id, mod: bonus(initiativeEnCombat(c, tous, cat)) + bonusDInitiativeDeLArme(c, cat),
  };
  return lanceDeuxFois(c, 'initiative', cat) ? gardeDeDeuxJets(get, spec, c.id) : dieStep(spec);
}

/** OUVRE la phase d'Initiative : le d10 de chaque combattant, la séquence bornée par `ouverture`. Rend `false` quand
 *  aucune étape ne s'est ouverte. CRB 033 l.29 ; M4 de #6968 */
export function ouvrirLaPhaseDInitiative(get: Get, set: SetFn, ouverture: NonNullable<PendingCascade['ouvertureDuCombat']>): boolean {
  const steps: BuiltCascadeStep[] = [];
  const tous = get().battle?.combatants ?? [];
  for (const c of tous) pousseSi(steps, etapeDuDe(get, c, tous));
  openSequence(get, set, { title: t('step.initiativeDeCombat'), icon: 'navigation/des', purpose: 'combat', steps, borne: { ouvertureDuCombat: ouverture } });
  return steps.length > 0;
}

/** Les groupes à égalité exacte (`comparerEn5e`) de `ids`, chacun dans l'ordre de `ids`. CRB 033 l.29 */
function groupesAEgalite(get: Get, ids: readonly string[]): string[][] {
  const battle = garanti(get().battle, 'départage', 'combat du départage d’Initiative');
  const groupes: Combatant[][] = [];
  for (const id of ids) {
    const c = garanti(inBattleId(battle, id), id, 'combattant du départage d’Initiative');
    const groupe = groupes.find((g) => comparerEn5e(g[0], c, battle.combatants, get().catalogue) === 0);
    if (groupe) groupe.push(c);
    else groupes.push([c]);
  }
  return groupes.filter((g) => g.length > 1).map((g) => g.map((c) => c.id));
}

/** Le premier départage des groupes `groupes`, `rang` son compteur d'étapes ; `undefined` sans groupe. */
function premierDepartage(groupes: readonly string[][], rang: number): Departage | undefined {
  const [groupe, ...reste] = groupes;
  return groupe && { places: [groupe[0]], attente: groupe.slice(1), membre: 0, suivants: reste.flat(), rang };
}

/** OUVRE le départage des égalités exactes de l'ordre posé, la séquence bornée par `ouverture`, le Test qu'aucun siège ne
 *  tient joué sans fenêtre (`franchirLeTirageDOuverture`). Rend `false` sans égalité.
 *  CRB 033 l.29 */
export function ouvrirLeDepartage(get: Get, set: SetFn, ouverture: NonNullable<PendingCascade['ouvertureDuCombat']>): boolean {
  const depart = premierDepartage(groupesAEgalite(get, get().battle?.order ?? []), 0);
  const step = depart && etapeOpposee(get, depart);
  if (!step) return false;
  openSequence(get, set, { title: t('step.initiativeOpposee'), icon: 'navigation/des', purpose: 'combat', steps: [step], borne: { ouvertureDuCombat: ouverture } });
  franchirLeTirageDOuverture(get, set);
  return true;
}

/** Le Test d'Initiative opposé du premier entrant contre le membre placé au rang `membre` : le jet du membre figé
 *  (`rollFrozenOpposedAttacker`), sans initiateur (M5 de #6968). CRB 033 l.29 */
function etapeOpposee(get: Get, d: Departage): BuiltCascadeStep | undefined {
  const battle = garanti(get().battle, 'départage', 'combat du départage d’Initiative');
  const cat = get().catalogue;
  const entrant = garanti(inBattleId(battle, d.attente[0]), d.attente[0], 'entrant du départage d’Initiative');
  const membre = garanti(inBattleId(battle, d.places[d.membre]), d.places[d.membre], 'membre du départage d’Initiative');
  const aT = rollFrozenOpposedAttacker(membre, INITIATIVE, DIFFICULTE_PAR_DEFAUT, conditionsTenues(get()), cat);
  return monoStep({
    id: `${TEST_D_INITIATIVE}-${entrant.id}-${d.rang}`, kind: TEST_D_INITIATIVE, icon: 'navigation/des', label: t('step.initiativeOpposee'),
    actor: entrant, ligne: { test: INITIATIVE }, difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: combatStakeRef('initiative-test-oppose', undefined, cat),
    meta: {
      ...d,
      opposed: { aT, attackerId: membre.id, attackerName: nomDe(membre), test: INITIATIVE, difficulty: DIFFICULTE_PAR_DEFAUT, sansInitiateur: true },
    },
  }, cat);
}

/** Le départage `d` dont l'entrant est placé au rang `at` de `places`. M2 de #6968 */
const place = (d: Departage, at: number): Departage =>
  ({ ...d, places: [...d.places.slice(0, at), d.attente[0], ...d.places.slice(at)], attente: d.attente.slice(1), membre: 0 });

/** La suite d'un départage dont l'entrant vient d'être placé : l'entrant suivant, sinon le classement du groupe posé dans
 *  l'ordre et le groupe suivant. M2 de #6968 */
function suiteDuDepartage(get: Get, set: SetFn, d: Departage): BuiltCascadeStep | undefined {
  if (d.attente.length) return etapeOpposee(get, { ...d, rang: d.rang + 1 });
  const battle = garanti(get().battle, 'départage', 'combat du départage d’Initiative');
  const classe = (ordre: readonly string[]): string[] => {
    let k = 0;
    return ordre.map((id) => (d.places.includes(id) ? d.places[k++] : id));
  };
  set({ battle: { ...battle, order: classe(battle.order), baseOrder: classe(battle.baseOrder ?? battle.order) } });
  const suivant = premierDepartage(groupesAEgalite(get, d.suivants), d.rang + 1);
  return suivant && etapeOpposee(get, suivant);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DE_D_INITIATIVE, TEST_D_INITIATIVE, AVANT_OU_APRES] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le total du d10 est l'Initiative de combat du porteur, que lisent `combatOrder` et `insertByInitiative`. CRB 033 l.29 */
    [DE_D_INITIATIVE]: (get, set, step, porteur) => {
      const total = step.de?.result?.total;
      if (total === undefined || !porteur) return;
      porteur.initiative = total;
      set(touchActors(get()));
    },
    /** Égalité de DR et d'issue : le Test se rejoue (M5 de #6968) ; sinon le vainqueur choisit d'agir avant ou après le
     *  vaincu. CRB 033 l.29 */
    [TEST_D_INITIATIVE]: (get, _set, step) => {
      if (!step.result) return;
      const d = departageDe(step.meta);
      if (estJete(step.result) && step.result.statuQuo) {
        const rejoue = etapeOpposee(get, { ...d, rang: d.rang + 1 });
        return rejoue ? { insert: [rejoue] } : undefined;
      }
      const [vainqueur, vaincu] = estJete(step.result) && step.result.success ? [d.attente[0], d.places[d.membre]] : [d.places[d.membre], d.attente[0]];
      const battle = garanti(get().battle, 'départage', 'combat du départage d’Initiative');
      const autre = garanti(inBattleId(battle, vaincu), vaincu, 'vaincu du départage d’Initiative');
      const choix = choiceStep({
        id: `${AVANT_OU_APRES}-${d.attente[0]}-${d.rang}`, kind: AVANT_OU_APRES, icon: 'navigation/des', actorId: vainqueur,
        label: t('step.initiativeAvantApres', { autre: nomDe(autre) }),
        options: [{ key: 'avant', label: t('opt.agirAvant') }, { key: 'apres', label: t('opt.agirApres') }],
        defaultChoice: 'avant',
        meta: { ...d, vainqueur },
      });
      return choix ? { insert: [choix] } : undefined;
    },
    /** L'entrant passe devant le membre affronté, ou affronte le membre suivant, ou se place après le dernier.
     *  M2 de #6968 */
    [AVANT_OU_APRES]: (get, set, step) => {
      const d = departageDe(step.meta);
      const entrantAvant = (step.meta?.vainqueur === d.attente[0]) === (step.chosen === 'avant');
      const suite = entrantAvant
        ? suiteDuDepartage(get, set, place(d, d.membre))
        : d.membre + 1 < d.places.length
          ? etapeOpposee(get, { ...d, membre: d.membre + 1, rang: d.rang + 1 })
          : suiteDuDepartage(get, set, place(d, d.places.length));
      return suite ? { insert: [suite] } : undefined;
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
