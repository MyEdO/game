/**
 * COMMANDANT D'ÉQUIPE (Talent, AA 86 l.29-35) — couche STATE pure (dépend de la GÉOMÉTRIE de combat comme
 * `shipPostes`/`fireArc` ; le moteur reste pur). Un Personnage doté du Talent peut, par un Test de Commandement,
 * AIDER une équipe servant une Arme d'équipe « à portée de voix » : sur réussite, l'équipe
 * tire ENSUITE au score de Projectiles DU COMMANDANT.
 *
 * « À portée de voix » n'est chiffrée NULLE PART (AA 86 l.35, LDB 09 l.128) : la portée est une RÈGLE
 * ÉDITABLE (`combat-portee-voix-m`, `engine/policy.ts`), lue à chaque mesure, jamais une constante
 * enterrée. Mesurée par le MÊME mécanisme d'aura que les Traits (Chebyshev × échelle de la scène, cf.
 * `noyau/monde/auras.ts`).
 */
import { campOf } from '../../engine/relations';
import { combatValue } from '../../engine/modeDeCombat';
import { type ModLine } from '../../engine/combat';
import { RULE_REF } from '../../engine/ruleRefs';
import { hasCommandTeam } from '../../engine/combatFeatures/dispatch';
import { cibleDuTesteur } from '../../engine/porteeDUnTest';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { stacks } from '../../engine/pionsDEtat';
import { effetActif } from '../../engine/conditions';
import { opSansObjet } from '../../engine/ops/sansObjet';
import { isInanimate } from '../../engine/structures';
import { sansVoix, sonParvient } from '../../engine/voix';
import { distanceEntre } from '../../engine/grid';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { opsDuPorteur } from '../../engine/trauma';
import { effectiveTalents } from '../../engine/talentsPossedes';
import { skillBaseValue, type SujetContextualise, type TestDesigne } from '../../engine/skills';
import { maxBy } from '../../engine/pick';
import { getTestPolicy } from '../../engine/testPolicy';
import { probabiliteDeReussite } from '../../engine/probabilitesDeTest';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty, type LigneDeDR, type Weapon } from '../../engine/types';
import type { BattleState } from '../etatDeBataille';
import { sourcesEnVue } from './porteurs';
import { cibleDegagee, makeLosMemo, pointDeVueDe, type VoileDeVue } from './lineOfSight';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { garanti } from '../../lib/garanti';
import { entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { combatConditionCtx } from '../combat/flowEval';
import { rollLine } from '../ligneDeJet';
import { type Scene } from './scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { crewedTeamIndice } from '../../engine/qualities/dispatch';

/** Portée de voix de commandement EFFECTIVE, en mètres (règle `combat-portee-voix-m`). */
export function voiceCommandRangeM(cat: Catalogue = catalogueDuProcessus()): number {
  return regle('combat-portee-voix-m', cat);
}

/** La voix de `a` parvient-elle à `b` : à portée, que l'op `porteeDeVoix` multiplie, et qu'aucune aura n'étouffe (`sonParvient`), sauf
 *  sous cette op dès 1 ? (géométrie d'aura : `distanceEntre` × `sceneMetresPerTile`). HEPG 37 l.115 ; VDM 43 l.23 */
export function withinVoice(scene: Scene | null, a: Combatant, b: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!a.pos || !b.pos) return false;
  const facteurs = opsDuPorteur(a, 'porteeDeVoix', cat).map((o) => o.facteur);
  return distanceEntre(echelleDe(scene), a.pos, b.pos) * sceneMetresPerTile(scene) <= voiceCommandRangeM(cat) * Math.max(1, ...facteurs) * Math.min(1, ...facteurs) && (facteurs.some((f) => f >= 1) || sonParvient(a, b));
}

/** Le combattant SERT-il une Arme d'équipe (chef de pièce d'une arme au Défaut `crewedTeam`) ? On lit la
 *  pièce SERVIE (`mannedPoste.item`), source de vérité de l'équipement — pas l'arme déjà dégradée au tir. */
export function servesTeamWeapon(c: Combatant, cat: Catalogue): boolean {
  return crewedTeamIndice(c.mannedPoste?.item, cat) > 0;
}

/** Les alliés que `chef` commande MAINTENANT : un autre combattant de SON camp, pas un objet inanimé (`isInanimate`), encore en
 *  action, À PORTÉE de voix, ou en Ligne de Vue sous l'effet `ordre-a-vue`. SOURCE UNIQUE de l'éligibilité d'un commandement en combat. AA 86 l.29-35 ; CRB 037 l.29 ;
 *  LDB 09 l.124-126 ; AA 40 l.15 ; #6163 (Q5). PURE. */
export function alliesAPorteeDeVoix(scene: Scene | null, chef: Combatant, combatants: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  if (!chef.pos) return [];
  const { voit, oeil } = scene && effetActif(chef, 'ordre-a-vue') ? { voit: makeLosMemo(scene, undefined, cat).clear, oeil: pointDeVueDe(chef, chef.pos) } : {};
  if (!voit && sansVoix(chef, cat)) return []; // ZI 49 l.43
  const atteint = (c: Combatant): boolean => (scene && voit && oeil ? !!c.pos && cibleDegagee(scene, oeil, c, voit, cat) : withinVoice(scene, chef, c, cat));
  return combatants.filter((c) => c.id !== chef.id && campOf(c) === campOf(chef) && !isInanimate(c) && !isOutOfAction(c, cat) && atteint(c));
}

/** Ce que l'encouragement donne aux Tests de Psychologie, et ses Rounds. LDB 09 l.126 */
export const encouragementDuMeneur = (cat: Catalogue) => garanti(entreeDe('actions', 'encourager', cat)?.encouragement, 'encourager', 'bonus de l’encouragement');

/** La chance de plus que l'encouragement donne à `c` au Test de Calme. */
export function gainAuCalme(c: Combatant, cat: Catalogue): number {
  const chance = (points: number): number => probabiliteDeReussite(cibleDuTesteur(c, { skill: { id: 'calme' } }, DIFFICULTE_PAR_DEFAUT, cat, { points }), getTestPolicy(cat), cat);
  return chance(encouragementDuMeneur(cat).bonus) - chance(0);
}

/** Les alliés à portée de voix de `chef` à qui le retrait de l'État `etat` ôte un État (`opSansObjet`), le plus proche en
 *  tête, que `chef` peut encourager s'il ne le porte pas : SOURCE UNIQUE du verbe et de l'IA. CRB 037 l.27 ; EER 084 l.77-85. PURE. */
export function alliesAEncourager(scene: Scene | null, chef: Combatant, combatants: readonly Combatant[], etat: string, cat: Catalogue): Combatant[] {
  if (!chef.pos || stacks(chef, etat, cat)) return [];
  const depuis = chef.pos;
  return alliesAPorteeDeVoix(scene, chef, combatants, cat).filter((c) => !opSansObjet(c, { op: 'removeCondition', id: { id: etat } }, { catalogue: cat })).sort((a, b) => distanceEntre(echelleDe(scene), depuis, a.pos!) - distanceEntre(echelleDe(scene), depuis, b.pos!));
}

/** Chefs de pièce QUE `commander` peut diriger MAINTENANT : un allié à portée de voix (`alliesAPorteeDeVoix`) servant une
 *  Arme d'équipe. SOURCE UNIQUE de l'éligibilité de l'affordance du joueur. PURE. */
export function teamCommandTargets(scene: Scene | null, commander: Combatant, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return alliesAPorteeDeVoix(scene, commander, combatants, cat).filter((c) => servesTeamWeapon(c, cat));
}

/** `commander` peut-il lancer l'action « Diriger l'équipe » ? (porte le Talent ET ≥ 1 chef dirigeable à portée). */
export function canAidTeam(scene: Scene | null, commander: Combatant, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean {
  return hasCommandTeam(commander, cat) && teamCommandTargets(scene, commander, combatants, cat).length > 0;
}

/** Une capacité de chef que lit le lien `commandePar` : qui la porte, et si le chef la tient encore pour `commande`. */
interface CapaciteDeChef {
  porte(c: Combatant, cat: Catalogue): boolean;
  tient(chef: Combatant, commande: Combatant, scene: Scene | null, cat: Catalogue): boolean;
}

/** Le Commandant d'équipe se tient à portée de voix de la pièce. AA 86 l.29-35 */
const COMMANDANT_D_EQUIPE: CapaciteDeChef = {
  porte: (c, cat) => hasCommandTeam(c, cat),
  tient: (chef, commande, scene, cat) => withinVoice(scene, chef, commande, cat),
};

type ChefDeGuerre = NonNullable<EntreeDuDataset<'talents'>['chefDeGuerre']>;

/** Le Chef de guerre de la forme `forme` que porte un Talent de `c`, ce Talent et son Niveau. CRB 021 l.720 ; LDB 10 l.1081 */
export function chefDeGuerreDe<K extends 'resiste' | 'niveauAuDR'>(c: Combatant, cat: Catalogue, forme: K) {
  for (const t of effectiveTalents(c, cat)) {
    const talent = entreeDe('talents', t.id, cat);
    const def = talent?.chefDeGuerre;
    if (talent && def?.kind === forme) return { def: def as Extract<ChefDeGuerre, { kind: K }>, talent, niveau: t.times };
  }
  return undefined;
}

/** Le Chef de guerre se tient tant qu'il vérifie la Condition de son Talent, sans portée. CRB 021 l.720 */
const CHEF_DE_GUERRE: CapaciteDeChef = {
  porte: (c, cat) => chefDeGuerreDe(c, cat, 'resiste') !== undefined,
  tient: (chef, _commande, _scene, cat) => {
    const porte = chefDeGuerreDe(chef, cat, 'resiste');
    return !!porte && evalCondition(porte.def.valideSi, combatConditionCtx(chef, { catalogue: cat }), cat);
  },
};

/** Le DR que prête à `allie` le plus haut Chef de guerre de son camp qu'il voit, en action, au Test de la seule
 *  Caractéristique `niveauAuDR` de sa forme : son Niveau, au nom de son Talent, tant que `allie` ne l'a pas pris ce Round
 *  (`chefDeGuerreRound`) ; `undefined` sinon. LDB 10 l.1081 ; maison de Seigneur de guerre. PURE. */
export function drDuChefDeGuerreEnVue(battle: BattleState, scene: Scene | null, voile: VoileDeVue, allie: Combatant, test: SujetContextualise, cat: Catalogue): LigneDeDR | undefined {
  if (!scene || test.skill || !test.characteristic || allie.chefDeGuerreRound === battle.round) return undefined;
  const prets = [...sourcesEnVue(battle, scene, voile, allie, (s) => campOf(s) === campOf(allie) && !isOutOfAction(s, cat), cat)]
    .flatMap((s): LigneDeDR[] => {
      const porte = chefDeGuerreDe(s, cat, 'niveauAuDR');
      return porte?.niveau && porte.def.niveauAuDR === test.characteristic
        ? [{ label: porte.talent.label, dr: porte.niveau, famille: 'jet', ref: { category: 'talents', id: porte.talent.id } }] : [];
    });
  return maxBy(prets, (l) => l.dr)?.item;
}

/** Le chef de `commande` pour la `capacite` : le plus récent de `commandePar` qui la porte, s'il est en action et la
 *  tient encore, sinon aucun (sans repli sur un plus ancien). Re-validé à CHAQUE lecture : le bonus lapse de lui-même.
 *  AA 86 l.29-35 ; CRB 021 l.720 ; #6165. PURE. */
export function effectiveCommander(
  scene: Scene | null, commande: Combatant, combatants: readonly Combatant[], capacite: CapaciteDeChef, cat: Catalogue = catalogueDuProcessus(),
): Combatant | undefined {
  const chef = (commande.commandePar ?? []).flatMap((id) => combatants.find((c) => c.id === id) ?? []).filter((c) => capacite.porte(c, cat)).pop();
  return chef && !isOutOfAction(chef, cat) && capacite.tient(chef, commande, scene, cat) ? chef : undefined;
}

export const COMMANDEMENT: TestDesigne = { skill: { id: 'commandement' } };

/** Ce que `spec` fond dans sa valeur quand son acteur résiste à la Psychologie `psych` : sa valeur relevée à la valeur
 *  NUE de Commandement de son Chef de guerre apte, l'écart nommé au Talent, ses propres modificateurs gardés ; rien
 *  si son Chef de guerre ne la résiste pas ou n'a pas mieux. CRB 021 l.720 ; A52, A55 de #6165. PURE. */
export function valeurDuChefDeGuerre(
  scene: Scene | null, combatants: readonly Combatant[], spec: { actor: Combatant; test: TestDesigne; difficulty: Difficulty; combat?: { kind: 'test'; weapon?: never } }, psych: string, cat: Catalogue,
): { valeur: number; dansLaValeur: ModLine[] } | Record<string, never> {
  const chef = effectiveCommander(scene, spec.actor, combatants, CHEF_DE_GUERRE, cat);
  const porte = chef && chefDeGuerreDe(chef, cat, 'resiste');
  if (!chef || !porte || porte.def.resiste.id !== psych) return {};
  const ecart = skillBaseValue(chef, COMMANDEMENT, cat) - skillBaseValue(spec.actor, spec.test, cat);
  if (ecart <= 0) return {};
  const nue = rollLine(spec.combat ? { ...spec, combat: spec.combat } : { actor: spec.actor, test: spec.test, difficulty: spec.difficulty }, cat);
  const valeur = nue.base + nue.mods.reduce((s, m) => s + m.value, 0);
  return { valeur: valeur + ecart, dansLaValeur: [{ label: porte.talent.label, value: ecart, famille: 'jet', ref: { category: 'talents', id: porte.talent.id } }] };
}

/** Substitution « Commandant d'équipe » (AA) en `ModLine` pour `attackEnv` : le `base` du jet est le score
 *  du CHEF → on pousse le DELTA (score du commandant − score du chef), si bien que `base + delta` = score du
 *  commandant. `null` si le chef ne tire pas la pièce servie, n'a pas de commandant lié, ou que le commandant
 *  a lapsé (mort / hors portée). Substitution de SCORE : `famille: 'jet'` — hors du plafond « Combiner
 *  les Difficultés » (`LDB 14 l.48/93`). PURE — couvre l'aperçu ET la résolution (même `env`). */
export function teamCommandMod(scene: Scene | null, chief: Combatant, weapon: Weapon, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): ModLine | null {
  // Seulement quand le chef tire l'ARME D'ÉQUIPE servie (« quand ils tirent avec l'arme », AA 86 l.35).
  if (!chief.mannedPoste || weapon.uid !== chief.mannedPoste.item.uid) return null;
  const cmd = effectiveCommander(scene, chief, combatants, COMMANDANT_D_EQUIPE, cat);
  if (!cmd) return null;
  const delta = combatValue(cmd, 'distance', weapon, cat) - combatValue(chief, 'distance', weapon, cat);
  if (delta === 0) return null; // aucune substitution à montrer
  return { label: 'Commandant d’équipe', value: delta, famille: 'jet', ref: RULE_REF['commandant-d-equipe'] };
}
