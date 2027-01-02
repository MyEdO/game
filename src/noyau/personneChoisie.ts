/**
 * LA PERSONNE CHOISIE d'un Trait psy accordé `envers: 'personneChoisie'` (VDM 63 l.77-78) : qui peut l'être,
 * qui la désigne quand le décideur n'est pas surfacé, et le Flow qui pose le Trait une fois la personne
 * connue. Le walker d'acteur (`combat/triggeredTest.runCombatFlow`) l'appelle avant `applyOps`, en combat
 * comme hors combat. #1463 #3045
 */
import type { Combatant } from '../engine/types';
import { nomDe } from '../engine/nom';
import { isInanimate } from '../engine/structures';
import type { PlayerText } from '../i18n/playerText';
import { t } from '../i18n';
import { EMPTY_FLOW, type EffectOp } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { campOf, relationBetween, type Camp } from '../engine/relations';
import { distanceEntre, type GridPt } from '../engine/grid';
import { echelleDe } from '../geometry/grid';
import { isOutOfAction } from '../engine/poseDesEtats';
import { groupesDe } from '../engine/groups';
import { ciblePsy, refDeCible } from '../engine/psych/ciblage';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { inBattleId } from './monde/combatants';
import { estLaSceneDuBord } from './registresDuBord';
import { coqueDuNavireDeCampagne } from './voyageEnMer/coque';
import type { EtatDeJeu } from './etat';
import type { SourceDOptions } from '../data/schemas/grammaire/mecanique/fabrique';
import { buildActorView } from '../engine/actorView';
import { valeurSansTirage } from '../engine/formule';
import { conditionCtxDe, type EtatDesConditions } from './bourseFlow';
import { lieuxALaRonde } from './milieuxDeLaCarte';
import { sceneOuLOnEntre } from './monde/registreDesScenes';
import { lieuDeLaScene, lieuDuGroupe } from './worldMap';
import { catalogueDu } from '../engine/catalogueDu';
import type { Scene, SceneEntity } from './monde/scene';
import { combattantEnVue, enEmbuscade, entiteConnue, nomDejaVu, nomObserve, personneDejaVue, type EntreesDeLaConnaissance } from './visionDuGroupe';

/** Une personne désignable : son id de combattant (`Combatant.id`, celui d'une entité de scène hors combat),
 *  son nom, son camp et sa case. */
export interface Personne {
  readonly id: string;
  readonly label: PlayerText;
  readonly camp: Camp;
  readonly pos?: GridPt;
}

const personneDe = (c: Combatant, label: PlayerText, pos?: GridPt): Personne =>
  ({ id: c.id, label, camp: campOf(c), ...(pos ? { pos } : {}) });

type EtatDesPersonnes = EntreesDeLaConnaissance & Pick<EtatDeJeu, 'battle' | 'party' | 'campaignNarratif' | 'personnesVues' | 'pnjsHeberges' | 'fichesDesPnj' | 'vessel' | 'compagnies' | 'compagnieDuGroupe'>;
type Perception = (c: Combatant, enVue: boolean) => Personne | undefined;

function personnesRetenues(s: EtatDesPersonnes, cible: Combatant, percevoir: Perception, retenirEntite: (e: SceneEntity, enVue: boolean) => boolean): Personne[] {
  const retenues: Personne[] = [];
  const retenir = (c: Combatant, enVue: boolean) => {
    if (c.id === cible.id) return;
    const p = percevoir(c, enVue);
    if (p) retenues.push(p);
  };
  if (s.battle && inBattleId(s.battle, cible.id)) {
    for (const c of s.battle.combatants) if (!isOutOfAction(c, catalogueDu(s))) retenir(c, combattantEnVue(s, c));
    return retenues;
  }
  for (const c of s.party) if (!c.dead) retenir(c, true);
  for (const e of s.scene?.entities ?? []) {
    if (e.kind !== 'personnage') continue;
    const enVue = entiteConnue(s, e);
    if (!retenirEntite(e, enVue)) continue;
    const c = ficheDuPnjDeScene(s, e.id, null);
    if (c) retenir(c, enVue);
  }
  return retenues;
}

/** Les personnes que le décideur d'office peut désigner pour `cible` (VDM 63 l.75/78, #3045). */
export function personnesCandidates(s: EtatDesPersonnes, cible: Combatant): Personne[] {
  return personnesRetenues(s, cible, (c, enVue) => personneDe(c, enVue ? nomDe(c) : t('vision.horsDeVue'), c.pos), () => true);
}

/** Les personnes que le décideur surfacé peut désigner pour `cible` (#4017). Leur case sert au défaut quand elle est vue. */
export function personnesConnues(s: EtatDesPersonnes, cible: Combatant): Personne[] {
  return personnesRetenues(s, cible, (c, enVue) => {
    if (isInanimate(c)) return undefined;
    const nom = enVue ? nomObserve(c) : nomDejaVu(s, c.id);
    return nom === undefined ? undefined : personneDe(c, nom, enVue ? c.pos : undefined);
  }, (e, enVue) => enVue || personneDejaVue(s, e.id));
}

/** Une personne que le groupe a rencontrée : sa scène, son entité et l'id de celle-ci, et le nom qu'il lui connaît. */
export interface PersonneRencontree { readonly id: string; readonly label: PlayerText; readonly scene: Scene; readonly entite: SceneEntity; readonly fiche: Combatant }

/** Les personnes que le groupe a déjà vues (`personnesVues`), où qu'elles soient, hors les siens : les vivantes, ou les mortes (`morts`),
 *  que retient `parmi`, à `rangeKm` km au plus de `lanceur` sur la carte, et que la victime du Sort `dejaVuesDe` a côtoyées. VDM 57 l.31 ; VDM 45 l.147 ; EDOC 103 l.119 ; ADE I 23 l.48 */
export function personnesRencontrees(
  s: EtatDesConditions & EtatDesPersonnes & Pick<EtatDeJeu, 'sceneInstances' | 'worldMap'>, { rangeKm, parmi, morts, dejaVuesDe }: Omit<Extract<SourceDOptions, { de: 'personnesConnues' }>, 'de'>, lanceur?: Combatant,
): PersonneRencontree[] {
  const cat = catalogueDu(s), ici = lieuDuGroupe(s)?.id, cc = conditionCtxDe(s);
  const km = rangeKm === undefined || !lanceur ? undefined : valeurSansTirage(rangeKm, lanceur, cat);
  const alentour = km !== undefined && s.worldMap && ici ? new Set(lieuxALaRonde(s.worldMap, ici, km).map((p) => p.id)) : undefined;
  const victimes = dejaVuesDe && lanceur?.activeEffects?.flatMap((e) => (e.sourceSpellId === dejaVuesDe.id ? e.gesteOffert?.cibles ?? [] : []));
  const duGroupe = victimes?.some((id) => s.party.some((h) => h.id === id));
  return Object.entries(s.personnesVues).flatMap(([sceneId, noms]) => {
    const jouee = s.scene?.id === sceneId, scene = jouee ? s.scene : sceneOuLOnEntre(s, sceneId);
    const lieu = lieuDeLaScene(s.worldMap, sceneId)?.id;
    if (!scene || (km !== undefined && !jouee && !(lieu !== undefined && alentour?.has(lieu)))) return [];
    if (victimes && !duGroupe && !scene.entities.some((e) => victimes.includes(e.id))) return [];
    return scene.entities.flatMap((entite) => {
      const label = entite.kind === 'personnage' ? noms[entite.id] : undefined;
      const fiche = label === undefined ? undefined : ficheDuPnjDeScene({ ...s, scene }, entite.id, null);
      if (label === undefined || !fiche || s.party.some((h) => h.id === fiche.id) || !!fiche.dead !== !!morts) return [];
      const retenue = !parmi || evalCondition(parmi, { ...cc, target: buildActorView(fiche, cat), caster: buildActorView(lanceur, cat) }, cat);
      return retenue ? [{ id: entite.id, label, scene, entite, fiche }] : [];
    });
  });
}

/** Le choix connu par défaut quand un joueur délègue sa désignation (#4017). */
export function personneConnueParDefaut(s: EtatDesPersonnes, cible: Combatant, personnes: readonly Personne[]): Personne | undefined {
  const cibleEnVue = !inBattleId(s.battle, cible.id) || combattantEnVue(s, cible);
  return (cibleEnVue ? personneDuDecideurAuto(s.scene, cible, personnes) : undefined) ?? personnes[0];
}

/** Les options de Colérique et la correspondance privée des clés pour la résolution (#4017). */
export function choixDesPersonnesConnues(s: EtatDesPersonnes, cible: Combatant) {
  const personnes = personnesConnues(s, cible);
  const defaut = personneConnueParDefaut(s, cible, personnes);
  if (!defaut) return undefined;
  const options = personnes.map((p, rang) => ({ key: `personne/${rang}`, label: p.label }));
  return {
    options,
    defaultChoice: options[personnes.indexOf(defaut)].key,
    personnesEnOption: { sceneId: s.scene?.id ?? null, ids: personnes.map((p) => p.id) },
  };
}

/** Les Groupes de chaque autre personne présente auprès de `porteur` : au combat, les combattants en état ; sinon les
 *  membres vivants du groupe et, hors d'un interlude et d'un voyage ailleurs qu'à son bord (`estLaSceneDuBord`), les personnages de la scène, embusqués exceptés.
 *  ADE II 21 l.168 */
export function groupesDesPresents(s: EtatDesPersonnes & Pick<EtatDeJeu, 'interlude' | 'travelPlan'>, porteur: Combatant): string[][] {
  const cat = catalogueDu(s);
  const auCombat = s.battle && inBattleId(s.battle, porteur.id) ? s.battle.combatants.filter((c) => !isOutOfAction(c, cat)) : undefined;
  const presents = auCombat ?? [
    ...s.party.filter((c) => !c.dead),
    ...(s.interlude || (s.travelPlan && !(estLaSceneDuBord(s, s.scene?.id) && coqueDuNavireDeCampagne(s.travelPlan, s.vessel))) ? [] : s.scene?.entities ?? []).flatMap((e) =>
      (e.kind === 'personnage' && !enEmbuscade(e) ? ficheDuPnjDeScene(s, e.id, null) ?? [] : [])),
  ];
  return presents.filter((c) => c.id !== porteur.id && !isInanimate(c)).map((c) => groupesDe(c, cat));
}

/** La cible et la personne sont-elles amies (VDM 63 l.78) ? Même camp (`relationBetween`). #3045 */
export function sontAmis(cible: Combatant, p: Personne): boolean {
  return relationBetween({ id: cible.id, camp: campOf(cible) }, p) === 'allie';
}

/** La personne que désigne un décideur NON surfacé (VDM 63 l.78, « nommer ou désigner ») : la plus proche
 *  de la cible dans son camp, la première à distance égale ; aucune s'il n'y en a pas. #3045 */
export function personneDuDecideurAuto(scene: Scene | null, cible: Combatant, candidates: readonly Personne[]): Personne | undefined {
  const distance = (p: Personne): number => (cible.pos && p.pos ? distanceEntre(echelleDe(scene), cible.pos, p.pos) : Infinity);
  let retenue: Personne | undefined;
  for (const p of candidates) if (sontAmis(cible, p) && (retenue === undefined || distance(p) < distance(retenue))) retenue = p;
  return retenue;
}

/** L'op vise-t-elle la personne que choisit le décideur ? */
export function visePersonneChoisie(o: GameOp): boolean {
  return o.op === 'grantPsychTrait' && o.envers === 'personneChoisie';
}

/** Le Flow qui joue la feuille `effet` une fois la personne connue : ses autres ops, puis chaque Trait
 *  envers `personne`, derrière son Test de résistance quand la cible et la personne sont amies
 *  (`resistanceSiAmis`, VDM 63 l.78). Sans personne, ces Traits restent sans effet. */
export function fluxDEnvers(effet: EffectOp, personne: Personne | undefined, amis: boolean): Flow {
  const autres = effet.ops.filter((o) => !visePersonneChoisie(o));
  const steps: Flow[] = autres.length ? [{ kind: 'effet', effet: { ...effet, ops: autres } }] : [];
  if (personne) {
    for (const o of effet.ops) {
      if (o.op !== 'grantPsychTrait' || o.envers !== 'personneChoisie') continue;
      const { envers: _envers, resistanceSiAmis, ...trait } = o;
      const pose: Flow = { kind: 'effet', effet: { ...effet, ops: [{ ...trait, target: refDeCible(ciblePsy.individu(personne.id)) }] } };
      steps.push(amis && resistanceSiAmis ? { kind: 'test', test: resistanceSiAmis, reussite: EMPTY_FLOW, echec: pose } : pose);
    }
  }
  return { kind: 'sequence', etapes: steps };
}
