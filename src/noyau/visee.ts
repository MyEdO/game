/**
 * LA VISÉE — qui la perd (`gacherLaVisee`, `estUneDefense`) et qui elle vise (`ciblesDeLaVisee`), selon la fiche `viser`
 * (`regles.json`) de l'édition de la partie. Le bonus qu'elle donne est au moteur (`viseLaCible`).
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { ESQUIVE } from '../engine/modeDeCombat';
import { peutPrendrePourCible } from '../engine/conditions';
import { buildActorView } from '../engine/actorView';
import { evalCondition } from '../engine/conditionsDuFlux';
import {
  walkFlow,
  type Flow,
  refusDAcces,
} from '../engine/flowCore';
import { valeurSansTirage } from '../engine/formule';
import {
  gestesDesEffets,
  type GesteOffertPorte,
  dejaInspecte,
} from '../engine/gesteOffert';
import { shipOfCrew } from './monde/shipPostes';
import { gestesDesProdiges } from '../engine/petitsProdiges';
import { elanAuPlafond, skillAdvantageCap } from '../engine/skillCombatApps';
import type { JetDeTest } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import type { BattleState } from './etatDeBataille';
import { inBattleId } from './monde/combatants';
import { cibleDegagee, distanceDeCombat, makeLosMemo, pointDeVueDe, type VoileDeVue } from './monde/lineOfSight';
import { flammesNuesDe } from './monde/vision';
import { discTiles } from './monde/zones';
import { feuxDuDecor } from './feuDuDecor';
import { sourcesEnVue } from './monde/porteurs';
import { decorVise, largeurDeLaFlammeM } from './monde/decorVise';
import { faitsDuLieu, type EtatDuLieu } from './faitsDuLieu';
import { auContact } from './monde/footprint';
import { structuresDressees } from './monde/structuresDeLaScene';
import { gesteDeReparation } from '../engine/reparationDesStructures';
import { gestesDesPieges } from './pieges';
import type { Scene } from './monde/scene';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { gestesDuChant } from './chantDuVent';

/** Ce que fait un combattant qui vise : une Action, un Mouvement de son tour, que l'annulation défait, ou tout autre geste
 *  (gratuit, défense jetée). */
type GesteDuTireur = 'action' | 'mouvement' | 'autre';

/** `c` fait un geste : sa visée est perdue par une Action, comme la tâche de plusieurs Rounds qu'il menait (`tache`), et sous `perdueATout` par tout autre geste. L'annulation du
 *  Mouvement ne la rend que perdue par lui (`MoveSnapshot.visee`). Mute `c` et l'instantané de `battle`.
 *  LDB 14 l.61 ; CRB 036 l.175 ; MDG 70 l.25 */
export function gacherLaVisee(battle: Pick<BattleState, 'moveSnapshot'> | null | undefined, c: Combatant | null | undefined, geste: GesteDuTireur, cat: Catalogue): void {
  if (geste === 'action') delete c?.tache;
  if (!c || (geste !== 'action' && !entreeDe('regles', 'viser', cat)?.perdueATout)) return;
  if (geste !== 'mouvement') delete battle?.moveSnapshot?.visee[c.id];
  if (c.aiming) c.aiming = false;
}

/** Le jet `jet` défend-il son porteur : il s'oppose à ce qui le vise (`JetDeTest.enDefense`), ou c'est une Esquive.
 *  CRB 036 l.175 */
export const estUneDefense = (jet: JetDeTest): boolean =>
  !!jet.enDefense || ('skill' in jet.teste && jet.teste.skill?.id === ESQUIVE.id);

/** Les adversaires en vue que `tireur` peut prendre en joue, hors celui qu'il vise déjà ; `null` quand la visée ne retient
 *  pas sa cible (`cibleRetenue`). CRB 036 l.175 */
export function ciblesDeLaVisee(battle: BattleState, scene: Scene | null, voile: VoileDeVue, tireur: Combatant, cat: Catalogue): Combatant[] | null {
  if (!entreeDe('regles', 'viser', cat)?.cibleRetenue) return null;
  if (!scene) return [];
  const visee = typeof tireur.aiming === 'object' ? tireur.aiming.cible : undefined;
  return adversairesEnVue(battle, scene, voile, tireur, cat).filter((c) => c.id !== visee);
}

/** Les adversaires en vue que `c` peut prendre pour cible (`peutPrendrePourCible`). CRB 036 l.175 ; VDM 63 l.149 */
export const adversairesEnVue = (battle: BattleState, scene: Scene, voile: VoileDeVue, c: Combatant, cat: Catalogue): Combatant[] =>
  [...sourcesEnVue(battle, scene, voile, c, (e) => peutPrendrePourCible(c, e, cat), cat)];

/** Ce qui empêche `c` de gagner l'élan de sa Compétence `skillId` : son plafond ; ou, quand il le renforce, l'attaque reçue depuis son
 *  dernier tour (`Combatant.observation`), ou aucun adversaire à observer. LDB 09 l.306, l.491, l.554 */
export function refusDeLElanDeCompetence(battle: BattleState, scene: Scene | null, voile: () => VoileDeVue, c: Combatant, skillId: string, cat: Catalogue): RaisonDuRefus | null {
  const cap = skillAdvantageCap(c, skillId, cat), renfort = c.observation && entreeDe('skills', skillId, cat)?.combatAdvantage;
  if (cap > 0 && elanAuPlafond(c, cap, cat)) return { motif: 'plafondDElan', n: cap };
  if (!renfort) return null;
  if (renfort.sansInterruption && c.observation === 'interrompue') return { motif: 'observationInterrompue' };
  return renfort.enVue && scene && !adversairesEnVue(battle, scene, voile(), c, cat).length ? { motif: 'noObservedTarget' } : null;
}

/** À combien de mètres `porteur` joue le geste `flow` sur un être : la portée de ce qu'il lui prend (op `prendreEnMain`), celle du
 *  contact, `contact`, pour un morceau de lui (`giveTrapping.provenance`). DSLF 018 l.23 ; EDOC 104 l.102 */
function porteeDuGeste(flow: Flow, porteur: Combatant, contact: number, cat: Catalogue): number {
  let portee = Infinity;
  walkFlow(flow, (n) => {
    if (n.kind === 'effet' && n.effet.type === 'ops') for (const o of n.effet.ops) {
      if (o.op === 'prendreEnMain' && o.rangeM !== undefined) portee = Math.min(portee, valeurSansTirage(o.rangeM, porteur, cat));
      if (o.op === 'giveTrapping' && o.provenance === 'target') portee = Math.min(portee, contact);
    }
    return undefined;
  });
  return portee;
}

/** La tête de l'id du geste qu'une règle offre, suivie du sien (`GesteOffertPorte.id`). */
export const GESTE_D_UNE_REGLE = 'regles/';

/** Les gestes que les règles offrent à tout combattant (`regles.geste`), fermé celui dont la Condition ne tient pas là où se tient `c` (`refusDAcces`). CRB 027 l.31 */
function gestesDesRegles(s: EtatDuLieu, c: Combatant, cat: Catalogue): GesteOffertPorte[] {
  const vue = buildActorView(c, cat);
  return collectionDuCatalogue('regles', cat).flatMap(({ id, label, icon, geste }): GesteOffertPorte[] => {
    if (!geste) return [];
    const { when, refus, rangeDAvance: _rangeDAvance, ...gesteOffert } = geste;
    const ferme = refusDAcces({ when, refus }, { flags: {}, gameTime: s.gameTime, target: vue, caster: vue, faitsDuLieu: () => faitsDuLieu(() => s).duCorps(c) }, cat);
    return [{ id: `${GESTE_D_UNE_REGLE}${id}`, ref: { category: 'regles', id }, effet: { label, source: { kind: 'regle', id }, bonus: 0, duration: { scale: 'permanent' }, gesteOffert }, ...(icon ? { icon } : {}), ...(ferme ? { ferme } : {}) }];
  });
}

/** Les gestes que `c` joue à son gré : ceux que lui offrent ses effets, ceux que les effets de la coque qui le porte offrent à
 *  l'équipage, le chant d'un assistant (`gestesDuChant`), la réparation de chaque Structure à son contact (`gesteDeReparation`), au combat comme hors combat, et, au combat, ceux
 *  des règles (`gestesDesRegles`), des pièges (`gestesDesPieges`) et de ses petits prodiges (`gestesDesProdiges`). MSRC 10 l.113 ; MDG 11 l.31 ; AA 77 l.38-41 ; CRB 027 l.31 ; ADE3 79 l.9 */
export function gestesAuGreDe(s: EtatDuLieu, c: Combatant, cat: Catalogue): GesteOffertPorte[] {
  const { battle, scene, partyPos } = s;
  const coque = shipOfCrew(battle?.combatants ?? [], c.id);
  const pos = battle ? c.pos : partyPos ?? undefined;
  const structures = !pos || !scene ? [] : battle ? battle.combatants : structuresDressees(scene, cat);
  return [
    ...gestesDesEffets(c, cat),
    ...(coque ? gestesDesEffets(coque, cat).map((g) => ({ ...g, coque })) : []),
    ...structures.filter((x) => x.structureEdge && (x.structureEdge.z ?? 0) === (pos?.z ?? 0) && auContact(scene, { ...c, pos }, x, cat)).flatMap((x) => gesteDeReparation(x, c, !!battle, cat)),
    ...gestesDuChant(s, c, cat),
    ...(battle ? [...gestesDesRegles(s, c, cat), ...gestesDesPieges(s, c, cat), ...gestesDesProdiges(c, cat)] : []),
  ];
}

/** Le corps est-il à portée du geste `offert` de `porteur` (`porteeDuGeste`) ? DSLF 018 l.23 */
const aPortee = (scene: Scene, porteur: Combatant, offert: GesteOffertPorte, cat: Catalogue) => {
  const metres = sceneMetresPerTile(scene), portee = porteeDuGeste(offert.effet.gesteOffert.flow, porteur, metres, cat);
  return (c: Combatant): boolean => distanceDeCombat(scene, porteur, c, cat) * metres <= portee;
};

/** Les petites flammes que voit `porteur` à `rangeM` mètres, dont la lumière porte à `max` mètres au plus : celles du décor, larges de `feuMaxM` mètres au plus (`largeurDeLaFlammeM`), puis ceux qui en
 *  portent, lanternes comprises, lui aussi, sauf `duDecor`. VDM 49 l.28 ; ADE3 82 l.7 */
function flammesEnVue(battle: BattleState | null, scene: Scene | null, voile: VoileDeVue, porteur: Combatant, { rangeM, max, feuMaxM = Infinity, duDecor }: { rangeM: number; max: number; feuMaxM?: number; duDecor?: true }, cat: Catalogue, groupe: readonly Combatant[]): Combatant[] {
  if (!scene || !porteur.pos) return [];
  const oeil = pointDeVueDe(porteur, porteur.pos), voit = makeLosMemo(scene, voile).clear, metres = sceneMetresPerTile(scene);
  const enVue = (c: Combatant): boolean => c.id === porteur.id || (!!c.pos && distanceDeCombat(scene, porteur, c, cat) * metres <= rangeM && cibleDegagee(scene, oeil, c, voit));
  const cases = discTiles(porteur.pos, Math.ceil(rangeM / metres), porteur.pos.z, echelleDe(scene));
  return [...feuxDuDecor(scene, cases, true, cat, max).filter((e) => largeurDeLaFlammeM(e, cat) <= feuMaxM).flatMap((e) => decorVise(scene, e.id, cat) ?? []), ...(duDecor ? [] : battle?.combatants ?? groupe).filter((c) => !c.dead && !c.exitReason && Object.values(flammesNuesDe(c, cat, max, true)).some((l) => l.length > 0))].filter(enVue);
}

/** Les cibles entre lesquelles `porteur` choisit pour le geste `offert` : celles du Sort qui l'offre, ni mortes ni sorties,
 *  au combat ou hors combat parmi `groupe`, quand il les vise (`cibles`), les adversaires en vue à sa portée (`porteeDuGeste`) quand il en vise un, aucune hors combat ; lui seul
 *  (`undefined`) sinon ; un être en vue, de l'un ou l'autre camp ou de `groupe`, sur qui il ne l'a pas joué dans l'heure (`viseUnEtre`) ; une flamme en vue (`flammesEnVue`) ; ceux seuls que retient `parmi`. LDB 46 l.5-15 ; VDM 63 l.149 ; LDB 49 l.43 ; LDB 42 l.94 */
export const ciblesDuGesteOffert = (battle: BattleState | null, scene: Scene | null, voile: VoileDeVue, porteur: Combatant, offert: GesteOffertPorte, cat: Catalogue, gameTime: number, groupe: readonly Combatant[] = []): readonly (Combatant | undefined)[] =>
  (offert.effet.gesteOffert.viseUnEtre ? (battle && scene ? [...sourcesEnVue(battle, scene, voile, porteur, (c) => !c.dead, cat)].filter(aPortee(scene, porteur, offert, cat)) : battle ? [] : groupe.filter((c) => c.id !== porteur.id && !c.dead))
    .filter((c) => offert.effet.gesteOffert.prix !== undefined || !dejaInspecte(porteur, c.id))
    : offert.effet.gesteOffert.viseUneFlamme ? flammesEnVue(battle, scene, voile, porteur, offert.effet.gesteOffert.viseUneFlamme, cat, groupe)
    : offert.effet.gesteOffert.cibles ? offert.effet.gesteOffert.cibles.flatMap((id) => { const c = (battle ? inBattleId(battle, id) : groupe.find((h) => h.id === id)) ?? decorVise(scene, id, cat); return c && !c.dead && !c.exitReason ? [c] : []; })
    : !offert.effet.gesteOffert.viseUnAdversaire ? [undefined] : battle && scene ? adversairesEnVue(battle, scene, voile, porteur, cat).filter(aPortee(scene, porteur, offert, cat)) : [])
    .filter((c) => !c || !offert.effet.gesteOffert.parmi || evalCondition(offert.effet.gesteOffert.parmi, { flags: {}, gameTime, roundDeCombat: !!battle, target: buildActorView(c, cat), caster: buildActorView(porteur, cat) }, cat));
