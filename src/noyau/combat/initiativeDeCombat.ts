/**
 * L'Initiative de combat, par la porte, à l'ouverture d'un combat comme à sa relance : le dé ou le Test de chaque combattant
 * (`initiativeDue`), puis le départage des égalités exactes (`comparerLInitiative`) par un Test opposé. Au cœur 4e, chaque
 * membre d'un groupe à égalité jette son Agilité et les DR le classent. Au cœur 5e, deux par deux, un Test d'Initiative dont
 * le vainqueur choisit qui agit avant ; plus de deux à égalité : tri par insertion dans l'ordre d'entrée (M2 de #6968).
 * LDB 13 l.31, l.35-43 ; LDB 12 l.160 ; CRB 033 l.29 ; CRB 021 l.141 ; CRB 086 l.224
 */
import type { PlayerText } from '../../i18n/playerText';
import { asTest, buildBand, choiceStep, dieStep, gardeDeDeuxJets, jouerLaSequence, pousseSi, type BandPorteur, type DieStepSpec } from '../rollSeam';
import { confierLaBorne, franchirLeTirageDOuverture } from '../cascade';
import { comptePorteursDeSuite } from '../effets/suites';
import type { BuiltCascadeStep } from '../stepBrand';
import type { BatchParticipant, PendingCascade } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/etape';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import type { Get, Set as SetFn } from '../flowTypes';
import { inBattleId } from '../monde/combatants';
import { touchActors } from '../combatOrParty';
import { aSonTour, comparerLesRangs, initiativeDue } from '../combatSetup';
import { isMerScene } from '../monde/scene';
import { batailleEnCours } from '../objectifDeBataille';
import { siegeDuCombattant } from '../sieges';
import { rentrerDansLOrdre } from './tour';
import { lanceDeuxFois } from '../../engine/combatFeatures/dispatch';
import { estJete, resolveOpposed } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import { RULE_REF } from '../../engine/ruleRefs';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../../engine/types';
import { coeurDeLaPartie, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { TestDesigne } from '../../engine/skills';
import { nomDe } from '../../engine/nom';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';

const DE_D_INITIATIVE = 'initiativeDeCombat';
const DR_D_INITIATIVE = 'drDInitiative';
const DEPARTAGE_PAR_AGILITE = 'departageDAgilite';
const TEST_D_INITIATIVE = 'testDInitiative';
const AVANT_OU_APRES = 'initiativeAvantApres';
const INITIATIVE: TestDesigne = { characteristic: 'initiative' };
const AGILITE: TestDesigne = { characteristic: 'agilite' };
const ICONE = 'navigation/des';

/** Ce qui reprend à la clôture de la phase d'Initiative : l'ouverture du combat, le Round qui la relance, ou le rang des
 *  renforts. */
type SuiteDeLInitiative = Pick<PendingCascade, 'ouvertureDuCombat'> | Pick<PendingCascade, 'relanceDInitiative'> | Pick<PendingCascade, 'apresSequence'>;

/** Joue `step` et ce qui la suit sous `suite`, qui la reprend à sa clôture ; rend `false` quand aucune étape n'a pris la
 *  main : l'appelant poursuit sur place. L'étape d'ouverture qu'aucun siège ne tient se franchit (`franchirLeTirageDOuverture`). */
function jouerSousSaSuite(get: Get, set: SetFn, steps: readonly BuiltCascadeStep[], title: PlayerText, suite: SuiteDeLInitiative): boolean {
  const avant = comptePorteursDeSuite(get());
  jouerLaSequence(get, set, { title, icon: ICONE, purpose: 'combat', steps });
  if (comptePorteursDeSuite(get()) <= avant || !confierLaBorne(get, set, suite)) return false;
  if (get().pendingCascade?.participants[0]?.id === steps[0].id) franchirLeTirageDOuverture(get, set);
  return true;
}

const enCombat = (get: Get, id: string): Combatant =>
  garanti(inBattleId(garanti(get().battle, 'initiative', 'combat de la phase d’Initiative'), id), id, 'combattant de la phase d’Initiative');

/** L'état d'un départage en cours, porté par le `meta` de ses étapes : le classement des membres déjà placés du groupe
 *  à égalité (`places`), ses entrants restants dans l'ordre d'entrée (`attente`, le premier affronte), le rang du membre
 *  affronté (`membre`), les membres des groupes suivants (`suivants`), le compteur des étapes (`rang`) et les renforts qu'il range parmi les autres
 *  (`renforts`), tous à l'ouverture. M2 de #6968 */
interface Departage { places: string[]; attente: string[]; membre: number; suivants: string[]; rang: number; renforts?: string[] }

const departageDe = (meta: CascadeStepMeta | undefined): Departage => ({
  places: meta?.places as string[], attente: meta?.attente as string[], membre: Number(meta?.membre),
  suivants: meta?.suivants as string[], rang: Number(meta?.rang), renforts: meta?.renforts as string[] | undefined,
});

/** L'étape du d10 d'Initiative de combat de `c`, de modificateur `mod`, doublée en garde de deux jets sous Combat Reflexes.
 *  LDB 13 l.40-41 ; CRB 033 l.29 ; CRB 021 l.141 */
function etapeDuDe(get: Get, c: Combatant, mod: number): BuiltCascadeStep | undefined {
  const spec: DieStepSpec = {
    id: `${DE_D_INITIATIVE}-${c.id}`, kind: DE_D_INITIATIVE, label: t('step.initiativeDeCombat'), icon: ICONE,
    spec: { n: 1, sides: 10 }, actorId: c.id, mod, meta: { differeLaSuite: true },
  };
  return lanceDeuxFois(c, 'initiative', get().catalogue) ? gardeDeDeuxJets(get, spec, c.id) : dieStep(spec);
}

/** Détermine l'Initiative de combat de `porteurs` : la valeur sans dé se pose, les dés et les Tests se jouent sous `suite`
 *  (`jouerSousSaSuite`). LDB 13 l.29, l.35-43 ; CRB 033 l.29 ; M4 de #6968 */
export function ouvrirLaPhaseDInitiative(get: Get, set: SetFn, porteurs: readonly Combatant[], suite: SuiteDeLInitiative): boolean {
  const { battle, catalogue } = get();
  const { combatants } = garanti(battle, 'initiative', 'combat de la phase d’Initiative');
  const steps: BuiltCascadeStep[] = [];
  const tests: BandPorteur[] = [];
  for (const c of porteurs) {
    const due = initiativeDue(c, combatants, catalogue);
    if (due.par === 'valeur') c.initiative = due.valeur;
    else if (due.par === 'de') pousseSi(steps, etapeDuDe(get, c, due.mod));
    else tests.push({ actor: c, ligne: { test: INITIATIVE, ...(due.ajout ? { surLaCible: [{ label: t('step.initiativeDeCombat'), value: due.ajout, famille: 'circonstance', ref: RULE_REF.initiative }] } : {}) } });
  }
  pousseSi(steps, buildBand(get, {
    id: DR_D_INITIATIVE, kind: DR_D_INITIATIVE, icon: ICONE, label: t('step.initiativeDeCombat'), porteurs: tests, difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: combatStakeRef('initiative-test-dr', undefined, catalogue), meta: { differeLaSuite: true },
  }));
  return steps.length > 0 && jouerSousSaSuite(get, set, steps, t('step.initiativeDeCombat'), suite);
}

/** Les groupes à égalité exacte (`comparerLesRangs`) de `ids`, chacun dans l'ordre de `ids`. LDB 13 l.31 ; LDB 62 l.329 ; CRB 033 l.29 */
function groupesAEgalite(get: Get, ids: readonly string[]): string[][] {
  const { battle, catalogue } = get();
  const { combatants } = garanti(battle, 'départage', 'combat du départage d’Initiative');
  const groupes: Combatant[][] = [];
  for (const id of ids) {
    const c = enCombat(get, id);
    const groupe = groupes.find(([g]) => comparerLesRangs(g, c, combatants, catalogue) === 0);
    if (groupe) groupe.push(c);
    else groupes.push([c]);
  }
  return groupes.filter((g) => g.length > 1).map((g) => g.map((c) => c.id));
}

/** Range les membres de `classe`, dans cet ordre, aux places qu'ils tiennent dans l'ordre du combat. */
function poserLeClassement(get: Get, set: SetFn, classe: readonly string[]): void {
  const battle = garanti(get().battle, 'départage', 'combat du départage d’Initiative');
  const ranger = (ordre: readonly string[]): string[] => {
    let k = 0;
    return ordre.map((id) => (classe.includes(id) ? classe[k++] : id));
  };
  set({ battle: { ...battle, order: ranger(battle.order), baseOrder: ranger(battle.baseOrder ?? battle.order) } });
}

/** Départage les égalités exactes de l'ordre posé, sous `suite` (`jouerSousSaSuite`) ; avec `renforts`, les seules où l'un d'eux
 *  est pris, sans reclasser les autres entre eux. LDB 13 l.31 ; CRB 033 l.29 */
export function ouvrirLeDepartage(get: Get, set: SetFn, suite: SuiteDeLInitiative, renforts?: readonly string[]): boolean {
  const groupes = groupesAEgalite(get, get().battle?.order ?? []).filter((g) => !renforts || g.some((id) => renforts.includes(id)));
  const depart = premierDepartage(groupes, 0, renforts);
  if (!depart) return false;
  const en5e = coeurDeLaPartie(get().catalogue) === '5e';
  const step = en5e ? etapeDAffrontement(get, depart) : bandeDAgilite(get, groupes, 0, renforts);
  return !!step && jouerSousSaSuite(get, set, [step], t('step.departageDInitiative'), suite);
}

/** Range les renforts `ids` dans l'ordre, chacun à son rang (`rentrerDansLOrdre`), puis départage leurs égalités exactes. Un rang
 *  déjà passé ce Round n'agit qu'au suivant. LDB 13 l.21-31 ; CRB 033 l.21-29 ; MyEdO/game#5211 */
export function rangerLesRenforts(get: Get, set: SetFn, ids: readonly string[]): void {
  const { scene, catalogue } = get();
  const battle = batailleEnCours(get());
  if (!battle) return;
  const ranges = { ...battle };
  for (const c of battle.combatants) if (ids.includes(c.id) && aSonTour(c, battle.combatants, isMerScene(scene), catalogue)) rentrerDansLOrdre(ranges, c.id, catalogue);
  set({ battle: ranges });
  ouvrirLeDepartage(get, set, {}, ids);
}

/** Le Test d'Agilité opposé des groupes `groupes`, une rangée par membre, `rang` le compteur des reprises. LDB 13 l.31 */
function bandeDAgilite(get: Get, groupes: readonly string[][], rang: number, renforts?: readonly string[]): BuiltCascadeStep | undefined {
  return buildBand(get, {
    id: `${DEPARTAGE_PAR_AGILITE}-${rang}`, kind: DEPARTAGE_PAR_AGILITE, icon: ICONE, label: t('step.departageDInitiative'), difficulty: DIFFICULTE_PAR_DEFAUT,
    porteurs: groupes.flat().map((id) => ({ actor: enCombat(get, id), ligne: { test: AGILITE } })),
    stake: combatStakeRef('initiative-test-agilite', undefined, get().catalogue), meta: { groupes, rang, ...(renforts && { renforts: [...renforts] }), differeLaSuite: true },
  });
}

/** Le vainqueur du Test opposé que `a` et `b` ont jeté chacun, sans initiateur (M5 de #6968) : négatif pour `a`, positif
 *  pour `b`, `0` pour une égalité parfaite. Qui n'a pas pu jeter perd. LDB 12 l.160 ; CRB 033 l.29 */
function comparerLesRangees(a: BatchParticipant, b: BatchParticipant, cat: Catalogue): number {
  if (!estJete(a.result) || !estJete(b.result)) return Number(!estJete(a.result)) - Number(!estJete(b.result));
  const { winner } = resolveOpposed(asTest(a.result, a.base), asTest(b.result, b.base), getTestPolicy(cat), null);
  return winner === 'egalite' ? 0 : winner === 'attaquant' ? -1 : 1;
}

/** Le premier départage des groupes `groupes`, `rang` son compteur d'étapes : ses entrants sont ses `renforts`, sinon tous après
 *  le premier ; `undefined` sans groupe. */
function premierDepartage(groupes: readonly string[][], rang: number, renforts?: readonly string[]): Departage | undefined {
  const [groupe, ...reste] = groupes;
  if (!groupe) return undefined;
  const ranges = groupe.filter((id) => renforts && !renforts.includes(id));
  const places = ranges.length ? ranges : [groupe[0]];
  return { places, attente: groupe.filter((id) => !places.includes(id)), membre: 0, suivants: reste.flat(), rang, ...(renforts && { renforts: [...renforts] }) };
}

/** Le Test d'Initiative opposé du premier entrant et du membre placé au rang `membre`, une rangée chacun. CRB 033 l.29 */
function etapeOpposee(get: Get, d: Departage): BuiltCascadeStep | undefined {
  return buildBand(get, {
    id: `${TEST_D_INITIATIVE}-${d.rang}`, kind: TEST_D_INITIATIVE, icon: ICONE, label: t('step.departageDInitiative'), difficulty: DIFFICULTE_PAR_DEFAUT,
    porteurs: [d.places[d.membre], d.attente[0]].map((id) => ({ actor: enCombat(get, id), ligne: { test: INITIATIVE } })),
    stake: combatStakeRef('initiative-test-oppose', undefined, get().catalogue), meta: { ...d, differeLaSuite: true },
  });
}

/** Le choix de `vainqueur` : agir avant ou après `vaincu`. CRB 033 l.29 */
const etapeAvantOuApres = (get: Get, d: Departage, vainqueur: string, vaincu: string): BuiltCascadeStep | undefined => choiceStep({
  id: `${AVANT_OU_APRES}-${d.rang}`, kind: AVANT_OU_APRES, icon: ICONE, actorId: vainqueur,
  label: t('step.initiativeAvantApres', { autre: nomDe(enCombat(get, vaincu)) }),
  options: [{ key: 'avant', label: t('opt.agirAvant') }, { key: 'apres', label: t('opt.agirApres') }],
  defaultChoice: 'avant',
  meta: { ...d, vainqueur, differeLaSuite: true },
});

/** L'affrontement du premier entrant et du membre placé au rang `membre` : un même siège mène les deux, quel que soit le
 *  vainqueur il choisit, et le Test est sans objet. CRB 033 l.29 */
function etapeDAffrontement(get: Get, d: Departage): BuiltCascadeStep | undefined {
  const [membre, entrant] = [d.places[d.membre], d.attente[0]];
  const siege = siegeDuCombattant(get(), enCombat(get, membre));
  return siege !== null && siege === siegeDuCombattant(get(), enCombat(get, entrant)) ? etapeAvantOuApres(get, d, membre, entrant) : etapeOpposee(get, d);
}

/** Le départage `d` dont l'entrant est placé au rang `at` de `places`. M2 de #6968 */
const place = (d: Departage, at: number): Departage =>
  ({ ...d, places: [...d.places.slice(0, at), d.attente[0], ...d.places.slice(at)], attente: d.attente.slice(1), membre: 0 });

/** La suite d'un départage dont l'entrant vient d'être placé : l'entrant suivant, sinon le classement du groupe posé dans
 *  l'ordre et le groupe suivant. M2 de #6968 */
function suiteDuDepartage(get: Get, set: SetFn, d: Departage): BuiltCascadeStep | undefined {
  if (d.attente.length) return etapeDAffrontement(get, { ...d, rang: d.rang + 1 });
  poserLeClassement(get, set, d.places);
  const suivant = premierDepartage(groupesAEgalite(get, d.suivants), d.rang + 1, d.renforts);
  return suivant && etapeDAffrontement(get, suivant);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DE_D_INITIATIVE, DR_D_INITIATIVE, DEPARTAGE_PAR_AGILITE, TEST_D_INITIATIVE, AVANT_OU_APRES] as const;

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
    /** Le DR de chacun est son Initiative de combat ; qui n'a pas pu jeter agit après ceux qui ont jeté. LDB 13 l.39 */
    [DR_D_INITIATIVE]: (get, set, step) => {
      for (const r of step.participants ?? []) enCombat(get, r.id).initiative = estJete(r.result) ? r.result.sl : -Infinity;
      set(touchActors(get()));
    },
    /** Les membres de chaque groupe se classent (`comparerLesRangees`), les renforts parmi les autres, qui gardent leur ordre ; ceux
     *  qu'une égalité parfaite laisse ensemble rejettent. LDB 13 l.31 ; LDB 12 l.160 */
    [DEPARTAGE_PAR_AGILITE]: (get, set, step) => {
      const { catalogue } = get();
      const rangees = new Map((step.participants ?? []).map((r) => [r.id, r]));
      const rangee = (id: string) => garanti(rangees.get(id), id, 'rangée du départage d’Agilité');
      const renforts = step.meta?.renforts as string[] | undefined;
      const entre = (id: string) => !renforts || renforts.includes(id);
      const encoreEgaux: string[][] = [];
      for (const groupe of garanti(step.meta?.groupes, step.id, 'groupes à départager') as string[][]) {
        const classe = groupe.filter(entre).reduce((rang, id) => {
          const at = rang.findIndex((x) => comparerLesRangees(rangee(id), rangee(x), catalogue) < 0);
          return at < 0 ? [...rang, id] : [...rang.slice(0, at), id, ...rang.slice(at)];
        }, groupe.filter((id) => !entre(id)));
        poserLeClassement(get, set, classe);
        const tranches: string[][] = [];
        for (const id of classe.filter((x) => estJete(rangee(x).result))) {
          const derniere = tranches[tranches.length - 1];
          if (derniere && comparerLesRangees(rangee(derniere[0]), rangee(id), catalogue) === 0) derniere.push(id);
          else tranches.push([id]);
        }
        encoreEgaux.push(...tranches.filter((g) => g.length > 1 && g.some(entre)));
      }
      const reprise = bandeDAgilite(get, encoreEgaux, Number(step.meta?.rang) + 1, renforts);
      return reprise ? { insert: [reprise] } : undefined;
    },
    /** Égalité de DR et d'issue : le Test se rejoue (M5 de #6968) ; sinon le vainqueur choisit d'agir avant ou après le
     *  vaincu. CRB 033 l.29 */
    [TEST_D_INITIATIVE]: (get, _set, step) => {
      const [duMembre, deLEntrant] = step.participants ?? [];
      if (!duMembre || !deLEntrant) return;
      const d = departageDe(step.meta);
      const ordre = comparerLesRangees(duMembre, deLEntrant, get().catalogue);
      if (ordre === 0 && estJete(duMembre.result)) {
        const rejoue = etapeOpposee(get, { ...d, rang: d.rang + 1 });
        return rejoue ? { insert: [rejoue] } : undefined;
      }
      const [vainqueur, vaincu] = ordre > 0 ? [deLEntrant.id, duMembre.id] : [duMembre.id, deLEntrant.id];
      const choix = etapeAvantOuApres(get, d, vainqueur, vaincu);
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
          ? etapeDAffrontement(get, { ...d, membre: d.membre + 1, rang: d.rang + 1 })
          : suiteDuDepartage(get, set, place(d, d.places.length));
      return suite ? { insert: [suite] } : undefined;
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: { rangerLesRenforts: (get, set, { ids }) => rangerLesRenforts(get, set, ids) },
} satisfies FragmentDeTables;
