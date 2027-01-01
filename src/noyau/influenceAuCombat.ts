/** L’influence au combat : intimider, commander, charmer, dresser, donner un ordre à qui a peur. LDB 09 l.103-108, l.204-219, l.273, l.287 ; CRB 037 l.31-37 */
import { campOf, type Camp } from '../engine/relations';
import type { Get, Set as SetFn } from './flowTypes';
import { Combatant, DIFFICULTE_PAR_DEFAUT, type Difficulty } from '../engine/types';
import { regleDElanJoue } from '../engine/elan';
import { nomDe } from '../engine/nom';
import { contexteDeQuiSOppose } from '../engine/decisionDuTest';
import { rollFrozenOpposedAttacker } from './combat/jetDuTestDeclenche';
import { conditionsTenues } from './soldeDuJet';
import { entiteDAction } from './combatLog';
import { armeADesarmer } from '../engine/combat';
import { estJete, type TestResult } from '../engine/tests';
import { effectiveChar, bonusDe } from '../engine/characteristics';
import { hasSkillAdvance, membreAuTest, possesses, peutTenter, type TestDesigne } from '../engine/skills';
import { groupesDe } from '../engine/groups';
import { PSY } from '../engine/psych/registry';
import { entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { derivedStake, stakeRef, type DerivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import type { StakeRef } from '../data';
import { dataLabel } from '../data/schemas/dataLabel';
import { tenuParUnHumain } from './sieges';
import { idDansLaSequence, monoStep, openChoice, ouvrirLEtape } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { garanti } from '../lib/garanti';
import { ceuxQuiEntendent } from './combat/voixDansLeBruit';
import { inBattleId } from './monde/combatants';
import { sourcesEnVue } from './monde/porteurs';
import { membresDe } from './blocs';
import { chefDe } from './deroute';
import { type Scene } from './monde/scene';
import type { IdDIntimidation } from './designations';
import type { PlayerText } from '../i18n/playerText';
import { profilDuPorteur } from '../engine/statblock';
import { combatSubstitute, fearsBy } from '../engine/skillCombatApps';
import { valeurDuChefDeGuerre, withinVoice } from './monde/commandTeam';
import { enReprise, FUITE_DE_QUI_OBEIT, influenceOuverte, perdueCeRound, seFaitEntendre, sensibleAuCharme } from '../engine/influence';
import { auditoireGagne } from '../engine/persuasion';
import { echelleDe } from '../geometry/grid';
import { distanceEntre } from '../engine/grid';
import { voileDuLieu } from './meteoDuLieu';
import { type VoileDeVue } from './monde/lineOfSight';
import { detourneDe } from '../engine/engagement';
import { estUnAnimal } from '../engine/healing';
import { opSansObjet } from '../engine/ops/sansObjet';
import { t } from '../i18n';
import { type FragmentDeTables, type PartDeTable } from './tablesPosees';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { BattleState } from './etatDeBataille';
import { isOutOfAction } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { COND } from '../engine/etatsNommes';
import { jetDeLOpposition } from './jetDeLEtape';

const INTIMIDATION: TestDesigne = { skill: { id: 'intimidation' } };
const CALME: TestDesigne = { skill: { id: 'calme' } };
const COMMANDEMENT: TestDesigne = { skill: { id: 'commandement' } };
const FORCE_MENTALE: TestDesigne = { characteristic: 'force-mentale' };
const DRESSAGE = 'dressage';
/** La clé de choix d'Intimider qui désigne la bande `camp` en entier. */
const CLE_DE_BANDE = 'bande:';

/** Les adversaires de `mover` en vue qui peuvent s'opposer à son Intimidation. LDB 09 l.273 ; CRB 037 l.33 */
export function adversairesIntimidables(battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] {
  if (!scene) return [];
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== campOf(mover) && campOf(s) !== 'neutre' && peutTenter(s, CALME, cat), cat)];
}

/** Ceux d'entre eux qui n'ont pas cessé de le craindre ce Round (`perdueCeRound`). LDB 09 l.287 */
export const adversairesAIntimider = (battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] =>
  adversairesIntimidables(battle, scene, voile, mover, cat).filter((c) => !perdueCeRound(c, mover, 'intimider'));

/** L'opposant du Test d'Intimider le groupe `cibles` de la bande `camp` : son chef s'il la mène bien, debout, ni Brisé ni
 *  Inconscient, avec des Augmentations en Commandement, au Commandement ; sinon le plus faible Calme du groupe. CRB 037 l.35-37 ; A50 de #6165 */
function opposantDuGroupe(get: Get, camp: Camp, cibles: readonly Combatant[]): { opposant: Combatant; test: TestDesigne } {
  const { battle, catalogue: cat } = get();
  const aptes = membresDe(garanti(battle, camp, 'combat d’Intimider'), camp).filter((c) => !isOutOfAction(c, cat) && !stacks(c, COND.brise, cat));
  const chef = chefDe(get(), camp, aptes);
  if (chef && hasSkillAdvance(chef, COMMANDEMENT.skill!, cat)) return { opposant: chef, test: COMMANDEMENT };
  return { opposant: garanti(membreAuTest(cibles, CALME, 'plusFaible', cat), camp, 'groupe d’Intimider'), test: CALME };
}

/** L'intimidation que l'opposant tenu par un siège doit encore opposer (genre `defenseDIntimidation`), portée par son étape : son
 *  meneur, son action, ses cibles, son Test et la Difficulté de celui-ci. */
export interface IntimidationEngagee {
  mover: string;
  action: IdDIntimidation;
  cibles: string[];
  test: TestDesigne;
  difficulty: Difficulty;
  stake: StakeRef;
}

/** L'étape qui ouvre l'intimidation `engagee` de `mover`, opposée par `opposition` : le Test de l'opposant dans sa fenêtre
 *  quand un siège le tient, sinon celui de l'intimidateur contre le jet figé de l'opposant. LDB 09 l.204, l.217, l.273 ;
 *  CRB 037 l.33-37 ; HEPG 17 l.21, l.38 */
function etapeDIntimider(get: Get, mover: Combatant, engagee: Omit<IntimidationEngagee, 'mover'>, opposition: { opposant: Combatant; test: TestDesigne }): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const { opposant } = opposition;
  const regle = garanti(entreeDe('actions', engagee.action, cat)?.rule, engagee.action, 'règle de l’action');
  const oppose = {
    ...opposition.test,
    ...(entreeDe('regles', regle.id, cat)?.peurInfligee ? { contexte: 'psych' as const, psych: PSY.peur } : {}),
    ...contexteDeQuiSOppose(engagee.test, cat, mover, opposant), adversaire: mover, vsGroups: groupesDe(mover, cat),
  };
  // La valeur du Chef de guerre de l'opposant y est fondue : l'effet d'Intimider est la Peur. CRB 021 l.720 ; A55 de #6165
  const ligne = valeurDuChefDeGuerre(get().scene, get().battle?.combatants ?? [], { actor: opposant, test: oppose, difficulty: DIFFICULTE_PAR_DEFAUT }, PSY.peur, cat);
  if (!tenuParUnHumain(get(), opposant.id)) return etapeDeLIntimidateur(get, mover, engagee, opposition, rollFrozenOpposedAttacker(opposant, oppose, DIFFICULTE_PAR_DEFAUT, conditionsTenues(get()), cat, ligne));
  return monoStep({
    id: idDansLaSequence(get, 'defenseDIntimidation'), kind: 'defenseDIntimidation', label: titreDeLIntimidation(engagee.action, cat), actor: opposant,
    ligne: { ...ligne, test: oppose, whenHolds: conditionsTenues(get()) }, difficulty: DIFFICULTE_PAR_DEFAUT, contexte: oppose.contexte,
    stake: engagee.stake,
    meta: { source: entiteDAction(engagee.action), intimidation: { ...engagee, mover: mover.id } },
  }, cat);
}

/** L'étape du Test de l'intimidateur `mover` contre le jet posé `aT` de l'opposant. */
function etapeDeLIntimidateur(get: Get, mover: Combatant, { action, cibles, test, difficulty, stake }: Omit<IntimidationEngagee, 'mover'>, { opposant, test: oppose }: { opposant: Combatant; test: TestDesigne }, aT: TestResult): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  return monoStep({
    id: idDansLaSequence(get, 'intimider'), kind: 'intimider', label: titreDeLIntimidation(action, cat), actor: mover,
    ligne: { test: { ...test, adversaire: opposant } }, difficulty,
    stake,
    meta: {
      source: entiteDAction(action), cibles,
      opposed: { aT, attackerId: opposant.id, attackerName: nomDe(opposant), test: oppose, difficulty: DIFFICULTE_PAR_DEFAUT, defenderMustWin: true, issueDuFige: true },
    },
    ...(tenuParUnHumain(get(), opposant.id) ? {} : { annulable: {} }),
  }, cat);
}

/** Ce que déclare chaque action d'intimidation : les clés de ses cibles offertes, et l'étape de la clé choisie. */
interface Intimidation {
  options: (get: Get, mover: Combatant) => { key: string; label: PlayerText }[];
  etape: (get: Get, mover: Combatant, cle: string) => BuiltCascadeStep | undefined;
  /** Combien de ses cibles, dans leur ordre, une réussite de `dr` DR touche au plus ; absent, toutes. */
  plafond?: (mover: Combatant, dr: number, cat: Catalogue) => number;
}

/** Le titre des fenêtres de l'action d'intimidation `action` : son libellé. */
const titreDeLIntimidation = (action: IdDIntimidation, cat: Catalogue): PlayerText => dataLabel(garanti(entreeDe('actions', action, cat), action, 'action d’intimidation').label);

/** L'enjeu du Test de l'action d'intimidation `action` : la règle qu'elle joue (`rule`). */
const enjeuDeLaRegle = (action: IdDIntimidation, cat: Catalogue): DerivedStake => derivedStake({ kind: 'regle', id: garanti(entreeDe('actions', action, cat)?.rule, action, 'règle de l’action').id }, cat);

/** `foe` d'abord, puis les autres `foes` du plus proche au plus loin de `mover` : l'ordre où un Test à plusieurs cibles les
 *  touche (maison de l'action). LDB 09 l.217, l.273 */
function leChoisiPuisLesPlusProches(get: Get, mover: Combatant, foe: Combatant, foes: readonly Combatant[]): Combatant[] {
  const echelle = echelleDe(get().scene), depuis = garanti(mover.pos, mover.id, 'case de l’auteur');
  return [foe, ...foes.filter((c) => c !== foe && c.pos).sort((a, b) => distanceEntre(echelle, depuis, a.pos!) - distanceEntre(echelle, depuis, b.pos!))];
}

/** La Difficulté d'Intimider `cibles`, celle de la reprise si l'une d'elles a cessé de craindre `mover` (`enReprise`). LDB 09 l.287 */
export const difficulteDIntimider = (mover: Combatant, cibles: readonly Combatant[], cat: Catalogue): Difficulty =>
  (cibles.some((c) => enReprise(c, mover, 'intimider')) && entreeDe('regles', 'intimider-en-combat', cat)?.difficulteDeReprise) || DIFFICULTE_PAR_DEFAUT;

/** L'étape de l'Intimidation que désigne la clé `cle` : sous `commandementDuLDB`, l'adversaire en vue `cle`, puis les autres
 *  du plus proche au plus loin, contre le meilleur Calme d'entre eux (LDB 09 l.273 ; maison de l'action) ; sinon cet
 *  adversaire seul, contre son Calme, ou la bande `bande:<camp>` en vue, Difficile (CRB 037 l.33-37). */
function etapeDeLaCle(get: Get, mover: Combatant, cle: string): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const enjeu = stakeRef('flux', 'intimider-test', undefined, cat);
  const foes = get().battle ? adversairesAIntimider(get().battle!, get().scene, voileDuLieu(get(), mover), mover, cat) : [];
  if (!cle.startsWith(CLE_DE_BANDE)) {
    const foe = foes.find((c) => c.id === cle);
    if (!foe) return undefined;
    const cibles = regleDElanJoue('commandementDuLDB', cat) ? leChoisiPuisLesPlusProches(get, mover, foe, foes) : [foe];
    return etapeDIntimider(get, mover, { action: 'intimider', cibles: cibles.map((c) => c.id), test: INTIMIDATION, difficulty: difficulteDIntimider(mover, cibles, cat), stake: enjeu },
      { opposant: garanti(membreAuTest(cibles, CALME, 'meilleur', cat), mover.id, 'cibles d’Intimider'), test: CALME });
  }
  const camp = cle.slice(CLE_DE_BANDE.length) as Camp;
  const bande = foes.filter((c) => campOf(c) === camp);
  return etapeDIntimider(get, mover, { action: 'intimider', cibles: bande.map((c) => c.id), test: INTIMIDATION, difficulty: 'difficile', stake: enjeu }, opposantDuGroupe(get, camp, bande));
}

/** La Spécialisation de Dressage de l'animal `c` que `mover` possède, absente sinon. LDB 09 l.200-204 */
export function dressageContre(mover: Combatant, c: Combatant, cat: Catalogue): string | undefined {
  const spec = profilDuPorteur(c.porteurDeFiche, cat)?.specialisationDeDressage;
  return spec !== undefined && possesses(mover, { id: DRESSAGE, spec }, cat) ? spec : undefined;
}

/** Les adversaires de `mover` en vue qu'il peut dresser : un animal d'une Spécialisation de Dressage qu'il possède, que la
 *  Peur de son Dresser ne tient pas déjà. LDB 09 l.204 ; maison de l'action */
export function animauxADresser(battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] {
  if (!scene) return [];
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== campOf(mover) && campOf(s) !== 'neutre' && !fearsBy(s, mover, 'dresser') && dressageContre(mover, s, cat) !== undefined, cat)];
}

/** Les animaux (`estUnAnimal`) adverses de `mover` en vue, qui peuvent opposer leur Force Mentale (`peutTenter`).
 *  LDB 09 l.217-219 */
export function animauxAdversesEnVue(battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] {
  if (!scene) return [];
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== campOf(mover) && campOf(s) !== 'neutre' && estUnAnimal(s, cat) && peutTenter(s, FORCE_MENTALE, cat), cat)];
}

/** Ceux d'entre eux que `mover` peut influencer : ceux qu'il n'a pas déjà détournés de lui (`detourneDe`). LDB 09 l.217-219 */
export const animauxAInfluencer = (battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] =>
  animauxAdversesEnVue(battle, scene, voile, mover, cat).filter((c) => !detourneDe(c, mover, battle.combatants, cat));

/** Les adversaires de `mover` en vue et à portée de sa voix, sensibles à son Charme (`sensibleAuCharme`), de la plus faible
 *  Force Mentale à la plus forte, le plus proche d'abord à égalité. LDB 09 l.91, l.101-105 */
export function adversairesSensibles(battle: BattleState | null, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] {
  if (!battle || !scene) return [];
  const distance = (c: Combatant) => distanceEntre(echelleDe(scene), mover.pos!, c.pos!); // `withinVoice` : l'un et l'autre placés
  const fm = (c: Combatant) => effectiveChar(c, 'force-mentale', cat);
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== 'neutre' && withinVoice(scene, mover, s) && sensibleAuCharme(mover, s, cat), cat)]
    .sort((a, b) => fm(a) - fm(b) || distance(a) - distance(b));
}

/** Ceux d'entre eux qu'il n'a pas déjà détournés de lui (`detourneDe`). LDB 09 l.108 */
export const sensiblesACharmer = (battle: BattleState | null, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] =>
  adversairesSensibles(battle, scene, voile, mover, cat).filter((c) => !detourneDe(c, mover, battle!.combatants, cat));

/** L'ordre que dicte l'action `action` de sa règle (`rule`), absent quand la règle optionnelle l'écarte. LDB 09 l.207, l.287 */
const ordreEnCombat = (action: IdDIntimidation, cat: Catalogue) => (regleActive('combat-ordres-aux-effrayes', cat) ? entreeDe('regles', entreeDe('actions', action, cat)?.rule?.id, cat)?.ordre : undefined);

/** Les adversaires de `mover` en vue qui ont peur de lui dans la Compétence dont l'action `action` dicte l'ordre
 *  (`combatSubstitute`), qui l'entendent et qui peuvent s'y opposer. LDB 09 l.207, l.287 */
export function effrayesEnVue(battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, action: IdDIntimidation, cat: Catalogue): Combatant[] {
  const ordre = ordreEnCombat(action, cat);
  if (!scene || !ordre) return [];
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== campOf(mover) && campOf(s) !== 'neutre' && seFaitEntendre(mover, s, cat)
    && combatSubstitute(mover, s, 'attaque', cat).some(({ skillId }) => skillId === ordre.skill.id)
    && (ordre.aUnAnimal ? dressageContre(mover, s, cat) !== undefined : peutTenter(s, CALME, cat)), cat)];
}

/** Ceux d'entre eux que l'ordre trouve encore à faire obéir : une arme à lâcher (`armeADesarmer`), ou pas déjà Brisés.
 *  LDB 09 l.207, l.287 */
export function adversairesAuxOrdres(battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, action: IdDIntimidation, resolveTrapping: TrappingResolver, cat: Catalogue): Combatant[] {
  const effet = ordreEnCombat(action, cat)?.effet;
  return effrayesEnVue(battle, scene, voile, mover, action, cat)
    .filter((c) => (effet === 'lacherLArme' ? !!armeADesarmer(c, resolveTrapping, cat) : !stacks(c, FUITE_DE_QUI_OBEIT.id.id, cat) && !opSansObjet(c, FUITE_DE_QUI_OBEIT, { catalogue: cat })));
}

/** L'action d'intimidation qui dicte un ordre (`ordreEnCombat`), dans l'ordre des touchés d'Intimider contre des effrayés, à un
 *  seul animal pour Dressage. LDB 09 l.207, l.273, l.287 */
function ordonner(action: IdDIntimidation): Intimidation {
  const auxOrdres = (get: Get, mover: Combatant) => (get().battle ? adversairesAuxOrdres(get().battle!, get().scene, voileDuLieu(get(), mover), mover, action, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue) : []);
  return {
    options: (get, mover) => auxOrdres(get, mover).map((c) => ({ key: c.id, label: nomDe(c) })),
    etape: (get, mover, cle) => {
      const cat = get().catalogue;
      const effrayes = auxOrdres(get, mover);
      const choisi = effrayes.find((c) => c.id === cle);
      if (!choisi) return undefined;
      const animal = garanti(ordreEnCombat(action, cat), action, 'ordre de l’action').aUnAnimal;
      const cibles = animal ? [choisi] : leChoisiPuisLesPlusProches(get, mover, choisi, effrayes);
      const contre = animal ? FORCE_MENTALE : CALME;
      return etapeDIntimider(get, mover, {
        action, cibles: cibles.map((c) => c.id), test: animal ? { skill: { id: DRESSAGE, spec: dressageContre(mover, choisi, cat) } } : INTIMIDATION,
        difficulty: DIFFICULTE_PAR_DEFAUT, stake: enjeuDeLaRegle(action, cat),
      }, { opposant: garanti(membreAuTest(cibles, contre, 'meilleur', cat), mover.id, 'cibles de l’ordre'), test: contre });
    },
    plafond: touchesDIntimider,
  };
}

/** Les adversaires que touche au plus une Intimidation réussie de `dr` DR. LDB 09 l.273 */
const touchesDIntimider = (mover: Combatant, dr: number, cat: Catalogue): number => bonusDe(mover, 'force', undefined, cat) + dr;

/** Les actions d'intimidation, par leur id (`IdDIntimidation`). LDB 09 l.101-108, l.204, l.217-219, l.273 ; CRB 037 l.31-37 */
const INTIMIDATIONS: Readonly<Partial<Record<IdDIntimidation, Intimidation>>> = {
  intimider: {
    // Sous `commandementDuCRB`, les bandes d'au moins deux en vue. CRB 037 l.35
    options: (get, mover) => {
      const cat = get().catalogue;
      const foes = get().battle ? adversairesAIntimider(get().battle!, get().scene, voileDuLieu(get(), mover), mover, cat) : [];
      const bandes = regleDElanJoue('commandementDuCRB', cat) ? [...new Set(foes.map(campOf))].filter((camp) => foes.filter((c) => campOf(c) === camp).length > 1) : [];
      return [
        ...foes.map((c) => ({ key: c.id, label: nomDe(c) })),
        ...bandes.map((camp) => ({ key: `${CLE_DE_BANDE}${camp}`, label: t('fenetre.intimiderLaBande', { n: foes.filter((c) => campOf(c) === camp).length }) })),
      ];
    },
    etape: etapeDeLaCle,
    plafond: (mover, dr, cat) => (regleDElanJoue('commandementDuLDB', cat) ? touchesDIntimider(mover, dr, cat) : Infinity),
  },
  // Un Test opposé de Dressage, à la Spécialisation de l'animal, contre sa Force Mentale. LDB 09 l.204
  dresser: {
    options: (get, mover) => (get().battle ? animauxADresser(get().battle!, get().scene, voileDuLieu(get(), mover), mover, get().catalogue) : []).map((c) => ({ key: c.id, label: nomDe(c) })),
    etape: (get, mover, cle) => {
      const cat = get().catalogue;
      const animal = (get().battle ? animauxADresser(get().battle!, get().scene, voileDuLieu(get(), mover), mover, cat) : []).find((c) => c.id === cle);
      if (!animal) return undefined;
      return etapeDIntimider(get, mover, { action: 'dresser', cibles: [animal.id], test: { skill: { id: DRESSAGE, spec: dressageContre(mover, animal, cat) } }, difficulty: DIFFICULTE_PAR_DEFAUT, stake: enjeuDeLaRegle('dresser', cat) }, { opposant: animal, test: FORCE_MENTALE });
    },
  },
  // Un seul Test opposé, contre la meilleure Force Mentale des animaux en vue. LDB 09 l.217-219
  'emprise-sur-les-animaux': {
    options: (get, mover) => (get().battle ? animauxAInfluencer(get().battle!, get().scene, voileDuLieu(get(), mover), mover, get().catalogue) : []).map((c) => ({ key: c.id, label: nomDe(c) })),
    etape: (get, mover, cle) => {
      const cat = get().catalogue;
      const animaux = get().battle ? animauxAInfluencer(get().battle!, get().scene, voileDuLieu(get(), mover), mover, cat) : [];
      const choisi = animaux.find((c) => c.id === cle);
      if (!choisi) return undefined;
      const cibles = leChoisiPuisLesPlusProches(get, mover, choisi, animaux);
      return etapeDIntimider(get, mover, {
        action: 'emprise-sur-les-animaux', cibles: cibles.map((c) => c.id), test: { skill: { id: 'emprise-sur-les-animaux' } }, difficulty: DIFFICULTE_PAR_DEFAUT,
        stake: enjeuDeLaRegle('emprise-sur-les-animaux', cat),
      }, { opposant: garanti(membreAuTest(cibles, FORCE_MENTALE, 'meilleur', cat), mover.id, 'cibles de l’Emprise'), test: FORCE_MENTALE });
    },
    plafond: (mover, dr, cat) => bonusDe(mover, 'force-mentale', undefined, cat) + dr,
  },
  // Un seul Test opposé, contre le Calme le plus proche de la moyenne des sensibles. LDB 09 l.91-93, l.101-108
  charmer: {
    options: (get, mover) => sensiblesACharmer(get().battle, get().scene, voileDuLieu(get(), mover), mover, get().catalogue).slice(0, 1).map((c) => ({ key: c.id, label: nomDe(c) })),
    etape: (get, mover, cle) => {
      const cat = get().catalogue;
      const cibles = sensiblesACharmer(get().battle, get().scene, voileDuLieu(get(), mover), mover, cat);
      if (!cibles.some((c) => c.id === cle)) return undefined;
      return etapeDIntimider(get, mover, {
        action: 'charmer', cibles: ceuxQuiEntendent(get, mover, cibles).map((c) => c.id), test: { skill: { id: 'charme' } }, difficulty: DIFFICULTE_PAR_DEFAUT, stake: enjeuDeLaRegle('charmer', cat),
      }, { opposant: garanti(membreAuTest(cibles, CALME, 'moyen', cat), mover.id, 'cibles du Charme'), test: CALME });
    },
    plafond: auditoireGagne,
  },
  'ordre-de-lacher': ordonner('ordre-de-lacher'),
  'ordre-de-fuir': ordonner('ordre-de-fuir'),
  'ordre-a-l-animal': ordonner('ordre-a-l-animal'),
};

/** Parmi les `visees` de l'action `action` de `mover`, dans leur ordre, celles que touche sa réussite de `dr` DR
 *  (`Intimidation.plafond`). LDB 09 l.105, l.217, l.273 */
export function ciblesGagnees(action: IdDIntimidation, visees: Combatant[], mover: Combatant, dr: number, cat: Catalogue): Combatant[] {
  const { plafond } = garanti(INTIMIDATIONS[action], action, 'action d’intimidation');
  return plafond ? visees.slice(0, Math.max(0, plafond(mover, dr, cat))) : visees;
}

/** Ouvre l'action d'intimidation `action` de `mover` contre la cible de clé `cle`, sinon le choix parmi les cibles qu'elle
 *  offre, la première par défaut. LDB 09 l.204, l.273 ; CRB 037 l.31-37 */
export function startIntimider(get: Get, set: SetFn, mover: Combatant, action: IdDIntimidation, cle?: string): void {
  if (!influenceOuverte(mover, action)) return; // LDB 09 l.108, l.219
  const intimidation = garanti(INTIMIDATIONS[action], action, 'action d’intimidation');
  const titre = titreDeLIntimidation(action, get().catalogue);
  const options = intimidation.options(get, mover);
  const [premier] = options;
  if (!premier) return;
  if (!cle && options.length > 1) return openChoice(get, set, {
    title: titre, purpose: 'test', id: idDansLaSequence(get, 'cibleDIntimidation'), kind: 'cibleDIntimidation', label: titre, actorId: mover.id,
    options, defaultChoice: premier.key, meta: { source: entiteDAction(action) }, annulable: {},
  });
  const step = intimidation.etape(get, mover, cle ?? premier.key);
  if (step) ouvrirLEtape(get, set, step, titre);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['cibleDIntimidation', 'defenseDIntimidation'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    // CRB 037 l.31-37
    cibleDIntimidation: (get, _set, step, mover) => {
      const action = garanti(entreeDe('actions', garanti(step.meta?.source, step.id, 'action d’intimidation').id, get().catalogue), step.id, 'action d’intimidation').id;
      const test = mover && step.chosen !== undefined && garanti(INTIMIDATIONS[action], action, 'action d’intimidation').etape(get, mover, String(step.chosen));
      if (test) return { insert: [test] };
    },
    // LDB 09 l.204, l.217, l.273 ; CRB 037 l.33-37 ; HEPG 17 l.38
    defenseDIntimidation: (get, _set, step, opposant) => {
      const engagee = garanti(step.meta?.intimidation, step.id, 'intimidation engagée');
      const mover = inBattleId(get().battle, engagee.mover);
      if (!opposant || !mover || !estJete(step.result) || !('teste' in step) || !step.teste || 'puissance' in step.teste) return;
      const test = etapeDeLIntimidateur(get, mover, engagee, { opposant, test: step.teste }, jetDeLOpposition(step, step.result, get().catalogue));
      if (test) return { insert: [test] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
