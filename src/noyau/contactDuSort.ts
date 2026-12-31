/** Ce qu'une incantation réussie tranche encore sur ses cibles avant de s'appliquer : le Test de contact, puis le choix de
 *  la Localisation ou de l'objet visé. LDB 46 l.108 ; VDM 10 l.99-103 ; CRB 070 l.35-37 ; CRB 071 l.65, l.444 ; #2669 */
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { attackTestOf, defaultParryWeapon, defenseTestOf, weaponSkillId } from '../engine/modeDeCombat';
import { baseTestModLines, lignesDuRound, weaponReachPenalty } from '../engine/modificateursDAttaque';
import { type ModLine } from '../engine/combat';
import { bypassedAP } from '../engine/armourBypass';
import { effectiveArmourAt } from '../engine/characteristics';
import { isOutOfAction } from '../engine/poseDesEtats';
import { armesDuContact, testDuContact } from '../engine/sortDeContact';
import { reachTiles } from '../engine/engagement';
import { objetViseDOffice } from '../engine/items/usure';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { issueDeLaCible, issueDeMarge } from '../engine/issueDeTest';
import { localisationsDeLaForme } from '../engine/localisationDuCoup';
import { LOCALISATIONS_DE_COUP } from '../engine/localisations';
import { castAfterCrit, castTestOf, sousLaResistance, evaluateMissile } from '../engine/testDeMagie';
import { castInfo } from '../engine/canauxDeMagie';
import { type CastResult } from '../engine/magic';
import { nomDe } from '../engine/nom';
import { incomingAttackLines } from '../engine/ops/passifs';
import { overcastDurationParts, overcastSourceOf } from '../engine/overcast';
import { ligneDeRegle, testDeRegle } from '../engine/reglesChiffrees';
import { ancreDeLaZdE } from '../engine/spellRange';
import { cibleSansVue } from '../engine/sequellesDuTest';
import { sizeGap } from '../engine/size';
import { effectiveSkillCharKey, peutTenter, type SujetContextualise, type TestDesigne } from '../engine/skills';
import { evalCondition } from '../engine/conditionsDuFlux';
import { peutLancerLeTest } from '../engine/structures';
import { getTestPolicy } from '../engine/testPolicy';
import { cibleDe, estJete, verdictNaturel } from '../engine/tests';
import { locationLabel, verser, type Combatant, type Difficulty, type ModificateursDuTest, type Weapon } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { garanti } from '../lib/garanti';
import { t as tr } from '../i18n';
import { pushStep } from './cascade';
import { revealPurpose } from './effets/journal';
import { dansUnEvenement } from './combat/triggeredTest';
import { figerLeJet } from './combat/jetDuTestDeclenche';
import { applyCast } from './combat/resolutionDuSort';
import { armeDeLaParade } from './combat/oups';
import { testMaladroit } from '../engine/oups';
import { attackEnv, defenseEnv } from './combat/environnement';
import { ciblesDeLIncantation, objetsQueViseLeSort } from './combat/incantation';
import { departagerLElan } from './combat/crochets';
import { ecrireLaMaladresse } from './combat/passive';
import { effectiveSpellOf, drDeSurincantation } from './combat/surincantation';
import { ligneDeDefense } from './combat/apercu';
import { combatConditionCtx, projectileFrappe } from './combat/flowEval';
import { faitsDuLieu } from './faitsDuLieu';
import { defenseDeMelee, substitutionDe } from './combatManeuvers';
import type { Get, Set } from './flowTypes';
import { designeGaranti, rollLine, type RollLineParts } from './ligneDeJet';
import { actorIn } from './monde/combatants';
import { distanceDeCombat } from './monde/lineOfSight';
import type { CascadeStepMeta } from './pendings/etape';
import type { LancerRetenu, OpposedFreeze } from './pendings/gels';
import { choiceStep, idDansLaSequence, pushBand, pushMono, type MonoSpec } from './rollSeam';
import { type BandLigne } from './jetMonte';
import { type BandRowsSpec } from './bandes';
import { tenuParUnHumain } from './sieges';
import { chancesDuJet, conditionsTenues } from './soldeDuJet';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

type SortEffectif = NonNullable<ReturnType<typeof effectiveSpellOf>>;

/** Une façon d'établir le contact : ce qu'elle teste, l'arme tenue qui l'établit (absente : la main) et sa ligne montée. */
interface VoieDuContact { sujet: SujetContextualise; arme?: Weapon; montee: RollLineParts }

/** Ce qui pèse sur le contact que `lanceur` établit de `arme` sur `cible`, outre ses lignes `propres`. Ce n'est pas une
 *  attaque : ni Atout ni Défaut d'arme. VDM 10 l.103 ; LDB 14 l.48 ; LDB 85 l.366 */
function modificateursDuContact(get: Get, lanceur: Combatant, cible: Combatant, arme: Weapon, propres: readonly ModLine[]) {
  const cat = get().catalogue;
  const m: ModificateursDuTest = { mods: [...propres], modsDR: [], sources: [] };
  const { env, flankRear } = attackEnv(get, lanceur, cible, arme);
  verser(m, ...env, ...incomingAttackLines(cible, 'melee', { attaquant: lanceur, flankRear, deja: env }, cat), weaponReachPenalty(arme, cible.weapons.find((w) => w.type === 'melee'), cat), ...cibleSansVue(cible)); // LDB 62 l.170 ; CRB 038 l.268
  if (!lanceur.swarm && !cible.swarm && sizeGap(lanceur.size, cible.size, cat) < 0) verser(m, ligneDeRegle('taille-modificateurs-en-combat', 'plus-petit', undefined, cat));
  return { surLaCible: m.mods, surLeDR: m.modsDR, sources: m.sources, plafond: 'difficultes' as const };
}

/** Les voies par lesquelles `lanceur` peut toucher `cible` de `spell` d'où il est : sa main, à la Compétence du Test de la
 *  règle ou à celles qu'elle admet (`contactPar`), et chaque arme qui prolonge son contact, à la sienne.
 *  LDB 46 l.108 ; VDM 10 l.103 ; CRB 070 l.35 */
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
      ...modificateursDuContact(get, lanceur, cible, main, lignesDuRound(lanceur, effectiveSkillCharKey(lanceur, sujet, undefined, cat), sujet.skill, cat)),
    })),
    ...armesDuContact(lanceur, spell).filter(aPortee).map((arme) => voie(attackTestOf(lanceur, arme, 'melee', { cat }), {
      combat: { kind: 'melee', weapon: arme },
      ...modificateursDuContact(get, lanceur, cible, arme, baseTestModLines(lanceur, 'capacite-de-combat', { skill: { id: weaponSkillId('melee') } }, cat)),
    }, arme)),
  ];
}

/** Le Test de contact que `lanceur` doit encore passer sur `cible` pour l'incantation `pc`, à déclarer ; `undefined` quand
 *  le contact est acquis, y compris hors de portée de toutes ses voies : le Sort dont la Portée est étendue atteint sa
 *  cible sans la toucher (LDB 41 l.27). La voie est celle qui a le plus de chances de réussir. Opposé, le lanceur le jette
 *  contre la défense figée de la cible ; tenue par un joueur contre un lanceur qui ne l'est pas, elle le jette contre le
 *  contact figé du lanceur. LDB 46 l.108 ; LDB 12 l.160 ; CRB 070 l.35-37 */
function contactDu(get: Get, pc: LancerRetenu, lanceur: Combatant, cible: Combatant, spell: SortEffectif): ((index: number) => MonoSpec) | undefined {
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
  const etape = (index: number, jeteur: Pick<MonoSpec & { actor: Combatant }, 'actor'>, ce: TestDesigne, opposed?: OpposedFreeze) => ({
    id: `contact-${lanceur.id}-${cible.id}-${index}`, kind: 'contactDuSort' as const, label: dataLabel(label), rollLabel: testSkillLabel(ce, cat), difficulty,
    stake: stakeRef('flux', 'sort-de-contact-test', undefined, cat), ...jeteur, teste: ce,
    meta: { lancerRetenu: pc, cibleDuSort: cible.id, ...(arme?.uid ? { armeDuContact: arme.uid } : {}), ...(opposed ? { opposed } : {}) } satisfies CascadeStepMeta,
  });
  const duLanceur = (opposed?: OpposedFreeze) => (index: number): MonoSpec => ({
    ...etape(index, { actor: lanceur }, teste, opposed), montee, ...(sujet.contexte ? { contexte: sujet.contexte } : {}),
  });
  if (genre === 'simple') return duLanceur();
  const choisie = defenseDeMelee(cible, undefined, cat, get().battle?.combatants ?? []), { mode } = choisie, sub = substitutionDe(cible, choisie, cat); // EDOC 047 l.5
  const parryWeapon = defaultParryWeapon(cible, cat);
  const vsWeapon = arme ?? unarmedWeapon(undefined, cat);
  const defense = designeGaranti(defenseTestOf(cible, mode, parryWeapon, sub?.competence, cat), 'défense contre le contact');
  const enDefense = ligneDeDefense(cible, { mode, parryWeapon, vsWeapon, defenseEnv: defenseEnv(get(), cible, lanceur, parryWeapon), sub }, cat);
  if (tenuParUnHumain(get(), lanceur.id) || !tenuParUnHumain(get(), cible.id)) return duLanceur({
    aT: figerLeJet(cible, defense, enDefense, cat), attackerId: cible.id, attackerName: nomDe(cible), test: defense, difficulty, defenderMustWin: true,
  });
  const aT = figerLeJet(lanceur, sujet, montee, cat);
  return (index) => ({
    ...etape(index, { actor: cible }, defense, { aT, attackerId: lanceur.id, attackerName: nomDe(lanceur), test: teste, difficulty }), montee: enDefense,
  });
}

/** La bande où les `cibles` opposent leur Test au jet d'Incantation figé `lance` de `lanceur`, à déclarer : celles qui peuvent le jeter
 *  (`peutLancerLeTest`) et dont la garde du Sort est tenue ; `undefined` : aucune ne s'oppose. LDB 12 l.160 ; #6035 */
function oppositionDue(get: Get, pc: LancerRetenu, lanceur: Combatant, cibles: readonly Combatant[], spell: SortEffectif, lance: CastResult): ((index: number) => BandRowsSpec) | undefined {
  const { catalogue: cat, gameTime: now } = get();
  const { opposed } = spell;
  if (!opposed || pc.opposedOutcome) return undefined;
  const test: TestDesigne = opposed.skill ? { skill: structuredClone(opposed.skill) } : { characteristic: garanti(opposed.characteristic, spell.id, 'opposition au Sort') }; // #2097
  const opposants = cibles
    .filter((c) => !isOutOfAction(c, cat) && peutLancerLeTest(c, test))
    .filter((c) => !opposed.garde || evalCondition(opposed.garde, combatConditionCtx(c, { caster: lanceur, now }, faitsDuLieu(get))));
  if (!opposants.length) return undefined;
  const { skill } = castInfo(spell);
  return (index) => ({
    id: `opposition-${lanceur.id}-${index}`, kind: 'oppositionAuSort', label: dataLabel(spell.label), difficulty: 'intermediaire', stake: stakeRef('flux', 'opposition-au-sort', undefined, cat),
    meta: { lancerRetenu: pc, opposed: { aT: castTestOf(lance, cat), attackerId: lanceur.id, attackerName: nomDe(lanceur), test: { skill } } },
    porteurs: opposants.map((actor) => ({ actor, enDefense: true, ligne: { test: { ...test, menace: 'magie', adversaire: lanceur } } })),
  });
}

/** L'étape où `caster` choisit la Localisation que frappe son sort, la moins protégée d'abord. CRB 071 l.65 */
function etapeDeLocalisation(get: Get, pc: LancerRetenu, caster: Combatant, cible: Combatant, spell: SortEffectif): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const lieux = localisationsDeLaForme(cible, cat).map((loc) => {
    const pa = effectiveArmourAt(cible, loc, cat);
    return { loc, pa: Math.max(0, pa - bypassedAP(cible, loc, spell.bypass, pa, cat)) };
  }).sort((a, b) => a.pa - b.pa);
  return choiceStep({
    id: idDansLaSequence(get, 'localisationDuSort'), kind: 'localisationDuSort', label: tr('step.localisationDuSort', { name: nomDe(cible) }), actorId: caster.id,
    options: lieux.map(({ loc, pa }) => ({ key: loc, label: tr('step.localisationDuSort.option', { loc: locationLabel(loc, cible.bodyShape), pa }) })),
    defaultChoice: lieux[0].loc,
    meta: { source: { kind: 'sort', id: spell.id }, lancerRetenu: pc, cibleDuSort: cible.id },
  });
}

/** L'étape où `caster` choisit l'objet de `cible` que vise son sort : d'office l'armure dont la frappe abat la cible, sinon le
 *  premier (`objetsDuSort`). `undefined` sans objet. CRB 071 l.444 */
function etapeDeLObjet(get: Get, pc: LancerRetenu, caster: Combatant, cible: Combatant, spell: SortEffectif, res: CastResult): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const objets = objetsQueViseLeSort(get(), caster, cible, spell, { issue: issueDeMarge(res.sl), drDIncantation: res.sl, drDOption: pc.overcast?.option ?? 0 });
  if (!objets.length) return undefined;
  const abattue = pc.missile && evaluateMissile(caster, cible, spell, res, undefined, undefined, cat).defenderDefeated === true;
  return choiceStep({
    id: idDansLaSequence(get, 'objetDuSort'), kind: 'objetDuSort', label: tr('step.objetDuSort', { name: nomDe(cible) }), actorId: caster.id,
    options: objets.map((o) => ({ key: o.uid, label: tr(`step.objetDuSort.${o.lieu}`, { objet: o.label }) })),
    defaultChoice: garanti(objetViseDOffice(objets, abattue), spell.id, 'objet visé').uid,
    meta: { source: { kind: 'sort', id: spell.id }, lancerRetenu: pc, cibleDuSort: cible.id },
  });
}

/** Le choix que le lanceur doit encore faire sur `cible`, touchée du sort figé `res` : la Localisation, puis l'objet visé ;
 *  `undefined` sans choix dû. CRB 071 l.65, l.444 */
function choixDu(get: Get, pc: LancerRetenu, caster: Combatant, cible: Combatant, spell: SortEffectif, res: CastResult): BuiltCascadeStep | undefined {
  if (spell.localisationAuChoix && !pc.localisations?.[cible.id]) return etapeDeLocalisation(get, pc, caster, cible, spell);
  return pc.objetsVises?.[cible.id] === undefined && spell.cibleObjet?.count !== 'tous' ? etapeDeLObjet(get, pc, caster, cible, spell, res) : undefined;
}

/** JOUE l'incantation figée `pc`, son étape close : le Test que ses cibles y opposent (`oppositionDue`), le contact de chaque cible qu'elle doit toucher, l'un après l'autre, les
 *  choix du lanceur sur celles qu'elle touche, puis son application (`applyCast`). LDB 46 l.108 ; LDB 47 l.28-31 ;
 *  CRB 071 l.65, l.444 */
export function jouerLeLancer(get: Get, set: Set, pc: LancerRetenu): void {
  const { catalogue: cat, battle } = get();
  const lanceur = garanti(actorIn(get(), pc.casterId), pc.casterId, 'lanceur');
  const spell = garanti(effectiveSpellOf(pc, lanceur, cat), pc.spellId, 'sort'); // LDB 47 l.21
  const cibles = ciblesDeLIncantation(get(), pc, spell);
  if (ancreDeLaZdE(spell) === undefined) garanti(cibles[0], pc.targetId, 'cible du sort');
  const jete = garanti(pc.result, pc.casterId, 'jet d’incantation');
  const frappee = pc.garanti && pc.missile && jete.cast ? cibles.find((c) => projectileFrappe(lanceur, spell, c, get().gameTime, cat)) : undefined;
  const lance = frappee ? evaluateMissile(lanceur, frappee, spell, jete, undefined, undefined, cat) : jete;
  const aboutit = castAfterCrit(sousLaResistance(lance, cibles, spell, cat).res, pc.critChoice);
  const opposition = battle && aboutit ? oppositionDue(get, pc, lanceur, cibles, spell, lance) : undefined;
  if (opposition) return pushBand(get, set, opposition);
  const exposees = aboutit && !isOutOfAction(lanceur, cat) ? cibles.filter((c) => !pc.opposedOutcome?.[c.id]?.reussi) : [];
  for (const cible of battle ? exposees : []) {
    if (pc.contacts?.[cible.id]) continue;
    const contact = contactDu(get, pc, lanceur, cible, spell);
    if (contact) return pushMono(set, contact, cat);
  }
  for (const cible of exposees) {
    const choix = pc.contacts?.[cible.id]?.touche === false ? undefined : choixDu(get, pc, lanceur, cible, spell, lance);
    if (choix) return pushStep(set, choix, revealPurpose('sequence', false));
  }
  const duree = overcastDurationParts(overcastSourceOf(spell), pc.overcast?.duration ?? 0, cat);
  dansUnEvenement(() => applyCast(get, set, pc.passe, lanceur, cibles, spell, lance, pc.missile, pc.critChoice, {
    durationMult: duree.mult,
    durationBonusRounds: duree.bonusRounds,
    overcastDurationSteps: pc.overcast?.duration ?? 0,
    drDOption: pc.overcast?.option ?? 0,
    overcastDamageSteps: pc.overcast?.damage ?? 0,
    overcastZoneSteps: pc.overcast?.zone ?? 0,
    overcastRangeSteps: pc.overcast?.range ?? 0,
    optionsDeSurincantation: pc.optionsDeSurincantation,
    chosenTableRolls: pc.chosenTableRolls,
    formeChoisie: pc.formeChoisie,
    opposedOutcome: pc.opposedOutcome,
    contacts: pc.contacts,
    localisations: pc.localisations,
    objetsVises: pc.objetsVises,
    rituel: pc.rituel,
    libre: pc.libre,
    garanti: pc.garanti,
    aidants: pc.soutien?.ids,
    drDeSurincantation: drDeSurincantation(lanceur, pc, spell, cat),
  }), true);
}

/** Écrit la Maladresse du jet naturel `jet` de `porteur` au Test de contact, `arme` en main : seul un Test de Corps à corps
 *  en cause une. LDB 14 l.13, l.19 */
function maladresseAuContact(get: Get, set: Set, porteur: Combatant, jet: { roll: number; success: boolean }, teste: OpposedFreeze['test'], arme: Weapon | undefined): void {
  const cat = get().catalogue;
  if (!arme || !teste || !('skill' in teste) || teste.skill?.id !== weaponSkillId('melee') || isOutOfAction(porteur, cat)) return;
  if (testMaladroit(jet, arme, porteur, cat)) ecrireLaMaladresse(get, set, porteur, arme, { tableau: 'oups', jetDuTest: jet.roll });
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['oppositionAuSort', 'contactDuSort', 'localisationDuSort', 'objetDuSort'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Ce que chaque cible a opposé, qu'emporte l'incantation retenue qui reprend (`jouerLeLancer`). LDB 12 l.160-164 */
    oppositionAuSort: (get, set, step) => {
      const lancerRetenu = garanti(step.meta?.lancerRetenu, step.id, 'incantation opposée');
      const { aT } = garanti(step.meta?.opposed, step.id, 'Test d’Incantation figé');
      const opposedOutcome = Object.fromEntries((step.participants ?? []).flatMap(({ id, result: r }) =>
        (estJete(r) ? [[id, issueDeLaCible(r, { resiste: r.success, marge: Math.max(0, aT.sl - r.sl) }, get().catalogue)] as const] : [])));
      jouerLeLancer(get, set, { ...lancerRetenu, opposedOutcome });
      return {};
    },
    /** Le verdict du contact : l'élan du Test opposé de Corps à corps, l'incantation retenue qui reprend (`jouerLeLancer`),
     *  puis les Maladresses des deux jets. LDB 46 l.108 ; LDB 12 l.160 ; LDB 14 l.13, l.19, l.206 */
    contactDuSort: (get, set, step) => {
      const { lancerRetenu, cibleDuSort, armeDuContact, opposed } = step.meta ?? {};
      if (!lancerRetenu || !cibleDuSort || !estJete(step.result)) return {};
      const cat = get().catalogue;
      const lanceur = garanti(actorIn(get(), lancerRetenu.casterId), step.id, 'lanceur du Sort de Contact');
      const cible = garanti(actorIn(get(), cibleDuSort), step.id, 'cible du Sort de Contact');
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
    // CRB 071 l.65
    localisationDuSort: (get, set, step) => {
      const { lancerRetenu, cibleDuSort } = step.meta ?? {};
      const lieu = LOCALISATIONS_DE_COUP.find((l) => l === step.chosen);
      if (lancerRetenu && cibleDuSort && lieu) jouerLeLancer(get, set, { ...lancerRetenu, localisations: { ...lancerRetenu.localisations, [cibleDuSort]: lieu } });
      return { applique: [] };
    },
    // CRB 071 l.444
    objetDuSort: (get, set, step) => {
      const { lancerRetenu, cibleDuSort } = step.meta ?? {};
      if (lancerRetenu && cibleDuSort && step.chosen !== undefined) jouerLeLancer(get, set, { ...lancerRetenu, objetsVises: { ...lancerRetenu.objetsVises, [cibleDuSort]: String(step.chosen) } });
      return { applique: [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
