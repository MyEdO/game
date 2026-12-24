/** Le contact des Sorts en combat : le Test qui précède l'application d'une incantation réussie, cible après cible.
 *  LDB 46 l.105 ; VDM 02 l.99-103 ; CRB 070 l.35-37 ; #2669 */
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  attackTestOf,
  baseTestModLines,
  defaultParryWeapon,
  defenseTestOf,
  lignesDuRound,
  weaponReachPenalty,
  weaponSkillId,
  type ModLine,
} from '../engine/combat';
import { isOutOfAction } from '../engine/conditions';
import { armesDuContact, testDuContact } from '../engine/sortDeContact';
import { reachTiles } from '../engine/engagement';
import { unarmedWeapon } from '../engine/items';
import { castAfterCrit } from '../engine/magic';
import { talentTestSLBonus } from '../engine/talentsPossedes';
import { nomDe } from '../engine/nom';
import { incomingAttackLines } from '../engine/ops';
import { overcastDurationParts, overcastSourceOf } from '../engine/overcast';
import { ligneDeRegle, testDeRegle } from '../engine/reglesChiffrees';
import { cibleSansVue } from '../engine/sequellesDuTest';
import { sizeGap } from '../engine/size';
import { effectiveSkillCharKey, peutTenter, type SujetContextualise, type TestDesigne } from '../engine/skills';
import { getTestPolicy } from '../engine/testPolicy';
import { bumpSL, cibleDe, estJete, verdictNaturel, type TestResult } from '../engine/tests';
import { verser, type Combatant, type Difficulty, type ModificateursDuTest, type Weapon } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { garanti } from '../lib/garanti';
import { figerLeJet } from './combat/triggeredTest';
import {
  applyCast,
  armeDeLaParade,
  attackEnv,
  castExtraTargets,
  defenseEnv,
  departagerLElan,
  ecrireLaMaladresse,
  effectiveSpellOf,
  incantationContre,
  ligneDeDefense,
  testMaladroit,
} from './combatFlow';
import { bestDefenseMode } from './combatManeuvers';
import type { Get, Set } from './flowTypes';
import { designeGaranti, rollLine, type RollLineParts } from './ligneDeJet';
import { actorIn } from './monde/combatants';
import { distanceDeCombat } from './monde/footprint';
import type { CascadeStepMeta, OpposedFreeze, PendingCast } from './pendings';
import { pushMono, type BandLigne, type MonoSpec } from './rollSeam';
import { tenuParUnHumain } from './sieges';
import { chancesDuJet, conditionsTenues } from './soldeDuJet';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

type SortEffectif = NonNullable<ReturnType<typeof effectiveSpellOf>>;

/** Une façon d'établir le contact : ce qu'elle teste, l'arme tenue qui l'établit (absente : la main) et sa ligne montée. */
interface VoieDuContact { sujet: SujetContextualise; arme?: Weapon; montee: RollLineParts }

/** Ce qui pèse sur le contact que `lanceur` établit de `arme` sur `cible`, outre ses lignes `propres`. Ce n'est pas une
 *  attaque : ni Atout ni Défaut d'arme. VDM 02 l.103 ; LDB 14 l.48 ; LDB 85 l.366 */
function modificateursDuContact(get: Get, lanceur: Combatant, cible: Combatant, arme: Weapon, propres: readonly ModLine[]) {
  const cat = get().catalogue;
  const m: ModificateursDuTest = { mods: [...propres], modsDR: [], sources: [] };
  const { env, flankRear } = attackEnv(get, lanceur, cible, arme);
  verser(m, ...env, ...incomingAttackLines(cible, 'melee', { attaquant: lanceur, flankRear, deja: env }, cat), weaponReachPenalty(arme, cible.weapons.find((w) => w.type === 'melee'), cat), ...cibleSansVue(cible)); // LDB 62 l.172 ; CRB 038 l.268
  if (!lanceur.swarm && !cible.swarm && sizeGap(lanceur.size, cible.size, cat) < 0) verser(m, ligneDeRegle('taille-modificateurs-en-combat', 'plus-petit', undefined, cat));
  return { surLaCible: m.mods, surLeDR: m.modsDR, sources: m.sources, plafond: 'difficultes' as const };
}

/** Les voies par lesquelles `lanceur` peut toucher `cible` de `spell` d'où il est : sa main, à la Compétence du Test de la
 *  règle ou à celles qu'elle admet (`contactPar`), et chaque arme qui prolonge son contact, à la sienne.
 *  LDB 46 l.105 ; VDM 02 l.103 ; CRB 070 l.35 */
function voiesDuContact(get: Get, lanceur: Combatant, cible: Combatant, spell: SortEffectif, difficulty: Difficulty): VoieDuContact[] {
  const { catalogue: cat, scene } = get();
  const whenHolds = conditionsTenues(get());
  const distance = lanceur.pos && cible.pos ? distanceDeCombat(scene, lanceur, cible, cat) : 0;
  const aPortee = (arme: Weapon | null): boolean => distance <= reachTiles(arme, echelleDe(scene));
  const voie = (sujet: SujetContextualise, ligne: BandLigne, arme?: Weapon): VoieDuContact =>
    ({ sujet, montee: rollLine({ ...ligne, actor: lanceur, test: sujet, difficulty, whenHolds }, cat), ...(arme ? { arme } : {}) });
  const main = unarmedWeapon(undefined, cat);
  const sujetsDeLaMain: SujetContextualise[] = [
    { skill: testDeRegle('sort-de-contact', 'toucher', cat).skill, contexte: 'contact' },
    ...(entreeDe('regles', 'sort-de-contact', cat)?.contactPar ?? []).map((id) => ({ skill: { id } })),
  ];
  return [
    ...(aPortee(null) ? sujetsDeLaMain : []).filter((sujet) => peutTenter(lanceur, sujet, cat)).map((sujet) => voie(sujet, {
      combat: { kind: 'test' },
      ...modificateursDuContact(get, lanceur, cible, main, lignesDuRound(lanceur, effectiveSkillCharKey(lanceur, sujet, undefined, cat), sujet.skill?.id, cat)),
    })),
    ...armesDuContact(lanceur, spell).filter(aPortee).map((arme) => voie(attackTestOf(lanceur, arme, 'melee', { cat }), {
      combat: { kind: 'melee', weapon: arme },
      ...modificateursDuContact(get, lanceur, cible, arme, baseTestModLines(lanceur, 'capacite-de-combat', { skill: weaponSkillId('melee') }, cat)),
    }, arme)),
  ];
}

/** Le Test de contact que `lanceur` doit encore passer sur `cible` pour l'incantation `pc`, à déclarer ; `undefined` quand
 *  le contact est acquis, y compris hors de portée de toutes ses voies : le Sort dont la Portée est étendue atteint sa
 *  cible sans la toucher (LDB 41 l.27). La voie est celle qui a le plus de chances de réussir. Opposé, le lanceur le jette
 *  contre la défense figée de la cible ; tenue par un joueur contre un lanceur qui ne l'est pas, elle le jette contre le
 *  contact figé du lanceur. LDB 46 l.105 ; LDB 12 l.160 ; CRB 070 l.35-37 */
function contactDu(get: Get, pc: PendingCast, lanceur: Combatant, cible: Combatant, spell: SortEffectif): ((index: number) => MonoSpec) | undefined {
  const { catalogue: cat } = get();
  const genre = testDuContact(lanceur, cible, spell, cat);
  if (!genre) return undefined;
  const { difficulty, label } = testDeRegle('sort-de-contact', 'toucher', cat);
  const chances = ({ sujet, montee }: VoieDuContact): number =>
    chancesDuJet(get(), { porteur: lanceur.id, teste: designeGaranti(sujet, 'contact du Sort'), contexte: sujet.contexte }, cibleDe(montee));
  const [premiere, ...autres] = voiesDuContact(get, lanceur, cible, spell, difficulty);
  if (!premiere) return undefined;
  const { sujet, arme, montee } = autres.reduce((m, v) => (chances(v) > chances(m) ? v : m), premiere);
  const teste = designeGaranti(sujet, 'contact du Sort');
  const talents = talentTestSLBonus(lanceur, sujet, conditionsTenues(get()), cat);
  const etape = (index: number, jeteur: Pick<MonoSpec & { actor: Combatant }, 'actor'>, ce: TestDesigne, opposed?: OpposedFreeze) => ({
    id: `contact-${lanceur.id}-${cible.id}-${index}`, kind: 'contactDuSort' as const, label: dataLabel(label), rollLabel: testSkillLabel(ce, cat), difficulty,
    stake: stakeRef('flux', 'sort-de-contact-test', undefined, cat), ...jeteur, teste: ce,
    meta: { lancerRetenu: pc, contactDe: cible.id, ...(arme?.uid ? { armeDuContact: arme.uid } : {}), ...(opposed ? { opposed } : {}) } satisfies CascadeStepMeta,
  });
  const duLanceur = (opposed?: OpposedFreeze) => (index: number): MonoSpec => ({
    ...etape(index, { actor: lanceur }, teste, opposed), montee, ...(sujet.contexte ? { contexte: sujet.contexte } : {}), ...(talents ? { bonusSlOnSuccess: talents } : {}),
  });
  if (genre === 'simple') return duLanceur();
  const mode = bestDefenseMode(cible, cat);
  const parryWeapon = defaultParryWeapon(cible, cat);
  const vsWeapon = arme ?? unarmedWeapon(undefined, cat);
  const defense = designeGaranti(defenseTestOf(cible, mode, parryWeapon, undefined, cat), 'défense contre le contact');
  const enDefense = ligneDeDefense(cible, { mode, parryWeapon, vsWeapon, defenseEnv: defenseEnv(get(), cible, lanceur, parryWeapon) }, cat);
  if (tenuParUnHumain(get(), lanceur.id) || !tenuParUnHumain(get(), cible.id)) return duLanceur({
    aT: figerLeJet(cible, defense, enDefense, cat), attackerId: cible.id, attackerName: nomDe(cible), test: defense, difficulty, defenderMustWin: true,
  });
  const jet = figerLeJet(lanceur, sujet, montee, cat);
  const aT: TestResult = jet.success && talents ? { ...jet, ...bumpSL(jet, talents, getTestPolicy(cat)) } : jet;
  return (index) => ({
    ...etape(index, { actor: cible }, defense, { aT, attackerId: lanceur.id, attackerName: nomDe(lanceur), test: teste, difficulty }), montee: enDefense,
  });
}

/** JOUE l'incantation figée `pc`, son hôte clos : le contact de chaque cible qu'elle doit toucher, l'un après l'autre, puis
 *  son application (`applyCast`). LDB 46 l.105 ; LDB 47 l.28-31 */
export function jouerLeLancer(get: Get, set: Set, pc: PendingCast): void {
  const { catalogue: cat, battle } = get();
  const enIncantation = { ...get(), pendingCast: pc };
  const lanceur = garanti(actorIn(enIncantation, pc.casterId), pc.casterId, 'lanceur');
  const extras = castExtraTargets(get, pc);
  const cibles = [garanti(actorIn(enIncantation, pc.targetId), pc.targetId, 'cible du sort'), ...extras];
  const spell = garanti(effectiveSpellOf(pc, lanceur, cat), pc.spellId, 'sort'); // LDB 47 l.21
  const lance = incantationContre(enIncantation, pc, lanceur, extras, spell, cat);
  for (const cible of battle && castAfterCrit(lance, pc.critChoice) && !isOutOfAction(lanceur, cat) ? cibles : []) {
    if (pc.contacts?.[cible.id] || pc.opposedOutcome?.[cible.id]?.resisted) continue;
    const contact = contactDu(get, pc, lanceur, cible, spell);
    if (contact) return pushMono(set, contact, cat);
  }
  const duree = overcastDurationParts(overcastSourceOf(spell), pc.overcast?.duration ?? 0, cat);
  applyCast(get, set, lanceur, cibles, spell, lance, pc.missile, pc.critChoice, {
    durationMult: duree.mult,
    durationBonusRounds: duree.bonusRounds,
    overcastDurationSteps: pc.overcast?.duration ?? 0,
    drDOption: pc.overcast?.option ?? 0,
    overcastDamageSteps: pc.overcast?.damage ?? 0,
    overcastZoneSteps: pc.overcast?.zone ?? 0,
    optionsDeSurincantation: pc.optionsDeSurincantation,
    chosenTableRolls: pc.chosenTableRolls,
    conjureForm: pc.conjureForm,
    opposedOutcome: pc.opposedOutcome,
    contacts: pc.contacts,
    rituel: pc.rituel,
    aidants: pc.soutien?.ids,
  });
}

/** Écrit la Maladresse du jet naturel `jet` de `porteur` au Test de contact, `arme` en main : seul un Test de Corps à corps
 *  en cause une. LDB 14 l.13, l.19 */
function maladresseAuContact(get: Get, set: Set, porteur: Combatant, jet: { roll: number; success: boolean }, teste: OpposedFreeze['test'], arme: Weapon | undefined): void {
  const cat = get().catalogue;
  if (!arme || !teste || !('skill' in teste) || teste.skill?.id !== weaponSkillId('melee') || isOutOfAction(porteur, cat)) return;
  if (testMaladroit(jet, arme, porteur, cat)) ecrireLaMaladresse(get, set, porteur, arme, { tableau: 'oups', jetDuTest: jet.roll });
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['contactDuSort'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le verdict du contact : l'élan du Test opposé de Corps à corps, l'incantation retenue qui reprend (`jouerLeLancer`),
     *  puis les Maladresses des deux jets. LDB 46 l.105 ; LDB 12 l.160 ; LDB 14 l.13, l.19, l.208 */
    contactDuSort: (get, set, step) => {
      const { lancerRetenu, contactDe, armeDuContact, opposed } = step.meta ?? {};
      if (!lancerRetenu || !contactDe || !estJete(step.result)) return {};
      const cat = get().catalogue;
      const lanceur = garanti(actorIn(get(), lancerRetenu.casterId), step.id, 'lanceur du Sort de Contact');
      const cible = garanti(actorIn(get(), contactDe), step.id, 'cible du Sort de Contact');
      const cibleJette = step.actorId === cible.id;
      const jete = { roll: step.result.roll, success: verdictNaturel(step.result, getTestPolicy(cat)) };
      const [jetDuLanceur, testeDuLanceur] = cibleJette && opposed ? [opposed.aT, opposed.test] : [jete, step.teste];
      const melee = testeDuLanceur && 'skill' in testeDuLanceur && testeDuLanceur.skill?.id === weaponSkillId('melee');
      const elan = opposed && melee ? departagerLElan(get, cibleJette ? cible : lanceur, cibleJette ? lanceur : cible, step.result) : [];
      const contact = { touche: cibleJette ? !step.result.success : step.result.success, jet: jetDuLanceur.roll };
      jouerLeLancer(get, set, { ...lancerRetenu, contacts: { ...lancerRetenu.contacts, [cible.id]: contact } });
      const arme = armeDuContact ? lanceur.weapons.find((w) => w.uid === armeDuContact) : unarmedWeapon(undefined, cat);
      maladresseAuContact(get, set, lanceur, jetDuLanceur, testeDuLanceur, arme);
      if (opposed) maladresseAuContact(get, set, cible, cibleJette ? jete : opposed.aT, cibleJette ? step.teste : opposed.test, armeDeLaParade(cible, defaultParryWeapon(cible, cat), cat));
      return { applique: elan.map((e) => e.entree) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
