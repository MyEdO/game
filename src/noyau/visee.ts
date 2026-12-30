/**
 * LA VISÉE — qui la perd (`gacherLaVisee`, `estUneDefense`) et qui elle vise (`ciblesDeLaVisee`), selon la fiche `viser`
 * (`regles.json`) de l'édition de la partie. Le bonus qu'elle donne est au moteur (`viseLaCible`).
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { ESQUIVE } from '../engine/combat';
import { peutPrendrePourCible } from '../engine/conditions';
import { buildActorView } from '../engine/actorView';
import { evalCondition, walkFlow, type Flow } from '../engine/flowCore';
import { valeurSansTirage } from '../engine/formule';
import {
  gestesDesEffets,
  type GesteOffertPorte,
  dejaInspecte,
} from '../engine/gesteOffert';
import { shipOfCrew } from './monde/shipPostes';
import type { JetDeTest } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { sceneMetresPerTile } from '../geometry/grid';
import type { BattleState } from './etat';
import { inBattleId } from './monde/combatants';
import { distanceDeCombat, type VoileDeVue } from './monde/lineOfSight';
import { sourcesEnVue } from './monde/porteurs';
import { decorVise } from './monde/decorVise';
import { faitsDuLieu, type EtatDuLieu } from './faitsDuLieu';
import type { Scene } from './monde/scene';

/** Ce que fait un combattant qui vise : une Action, un Mouvement de son tour, que l'annulation défait, ou tout autre geste
 *  (gratuit, défense jetée). */
type GesteDuTireur = 'action' | 'mouvement' | 'autre';

/** `c` fait un geste : sa visée est perdue par une Action, comme la tâche de plusieurs Rounds qu'il menait (`tache`), et sous `perdueATout` par tout autre geste. L'annulation du
 *  Mouvement ne la rend que perdue par lui (`MoveSnapshot.visee`). Mute `c` et l'instantané de `battle`.
 *  LDB 14 l.61 ; CRB 036 l.175 ; MDG 13 l.674 */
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

/** Les adversaires en vue que `c` peut prendre pour cible (`peutPrendrePourCible`). CRB 036 l.175 ; VDM 10 l.397 */
export const adversairesEnVue = (battle: BattleState, scene: Scene, voile: VoileDeVue, c: Combatant, cat: Catalogue): Combatant[] =>
  [...sourcesEnVue(battle, scene, voile, c, (e) => peutPrendrePourCible(c, e, cat), cat)];

/** À combien de mètres `porteur` joue le geste `flow` sur un être : la portée de ce qu'il lui prend (op `prendreEnMain`), celle du
 *  contact, `contact`, pour un morceau de lui (`giveTrapping.provenance`). DSLF 018 l.23 ; EDOC 13 l.493 */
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

/** Les gestes que les règles offrent à tout combattant (`regles.geste`), dont la Condition tient là où se tient `c`. CRB 027 l.31 */
function gestesDesRegles(s: EtatDuLieu, c: Combatant, cat: Catalogue): GesteOffertPorte[] {
  const vue = buildActorView(c, cat);
  return collectionDuCatalogue('regles', cat).flatMap(({ id, label, geste }): GesteOffertPorte[] => {
    if (!geste) return [];
    const { quand, ...gesteOffert } = geste;
    if (!evalCondition(quand, { flags: {}, gameTime: s.gameTime, target: vue, caster: vue, faitsDuLieu: () => faitsDuLieu(() => s).duCorps(c) }, cat)) return [];
    return [{ id: `regles/${id}`, ref: { category: 'regles', id }, effet: { label, source: { kind: 'regle', id }, bonus: 0, duration: { scale: 'permanent' }, gesteOffert } }];
  });
}

/** Les gestes que `c` joue à son gré : ceux que lui offrent ses effets, ceux que les effets de la coque qui le porte offrent à
 *  l'équipage, et, au combat, ceux des règles (`gestesDesRegles`). MSRC 04 l.211 ; MDG 02 l.204 ; CRB 027 l.31 */
export function gestesAuGreDe(s: EtatDuLieu, c: Combatant, cat: Catalogue): GesteOffertPorte[] {
  const coque = shipOfCrew(s.battle?.combatants ?? [], c.id);
  return [...gestesDesEffets(c, cat), ...(coque ? gestesDesEffets(coque, cat).map((g) => ({ ...g, coque })) : []), ...(s.battle ? gestesDesRegles(s, c, cat) : [])];
}

/** Le corps est-il à portée du geste `offert` de `porteur` (`porteeDuGeste`) ? DSLF 018 l.23 */
const aPortee = (scene: Scene, porteur: Combatant, offert: GesteOffertPorte, cat: Catalogue) => {
  const metres = sceneMetresPerTile(scene), portee = porteeDuGeste(offert.effet.gesteOffert.flow, porteur, metres, cat);
  return (c: Combatant): boolean => distanceDeCombat(scene, porteur, c, cat) * metres <= portee;
};

/** Les cibles entre lesquelles `porteur` choisit pour le geste `offert` : celles du Sort qui l'offre, ni mortes ni sorties,
 *  au combat ou hors combat parmi `groupe`, quand il les vise (`cibles`), les adversaires en vue à sa portée (`porteeDuGeste`) quand il en vise un, aucune hors combat ; lui seul
 *  (`undefined`) sinon ; un être en vue, de l'un ou l'autre camp ou de `groupe`, sur qui il ne l'a pas joué dans l'heure (`viseUnEtre`) ; ceux seuls que retient `parmi`. LDB 46 l.5-15 ; VDM 10 l.397 ; LDB 49 l.43 ; LDB 42 l.94 */
export const ciblesDuGesteOffert = (battle: BattleState | null, scene: Scene | null, voile: VoileDeVue, porteur: Combatant, offert: GesteOffertPorte, cat: Catalogue, gameTime: number, groupe: readonly Combatant[] = []): readonly (Combatant | undefined)[] =>
  (offert.effet.gesteOffert.viseUnEtre ? (battle && scene ? [...sourcesEnVue(battle, scene, voile, porteur, (c) => !c.dead, cat)].filter(aPortee(scene, porteur, offert, cat)) : battle ? [] : groupe.filter((c) => c.id !== porteur.id && !c.dead))
    .filter((c) => !dejaInspecte(porteur, c.id))
    : offert.effet.gesteOffert.cibles ? offert.effet.gesteOffert.cibles.flatMap((id) => { const c = (battle ? inBattleId(battle, id) : groupe.find((h) => h.id === id)) ?? decorVise(scene, id, cat); return c && !c.dead && !c.exitReason ? [c] : []; })
    : !offert.effet.gesteOffert.viseUnAdversaire ? [undefined] : battle && scene ? adversairesEnVue(battle, scene, voile, porteur, cat).filter(aPortee(scene, porteur, offert, cat)) : [])
    .filter((c) => !c || !offert.effet.gesteOffert.parmi || evalCondition(offert.effet.gesteOffert.parmi, { flags: {}, gameTime, target: buildActorView(c, cat), caster: buildActorView(porteur, cat) }, cat));
