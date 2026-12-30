/** Les cibles qu'un Sort peut encore prendre : à sa Portée, en vue, et celles que sa Surincantation ajoute. LDB 47 l.15-31 */
import type { Get } from '../flowTypes';
import type { IncantationEnCours } from '../pendings/incantation';
import type { SortJoue } from '../pendings/coup';
import type { Combatant } from '../../engine/types';
import { detourneDe } from '../../engine/engagement';
import { distanceDeContact } from '../monde/footprint';
import { toucheParLIncantation, spellTargetCount, effectiveSpellRangeTiles } from '../../engine/magic';
import { overcastSourceOf, extraTargetCapacity } from '../../engine/overcast';
import { acteursEnJeu } from '../monde/combatants';
import { campOf } from '../../engine/relations';
import { peutPrendrePourCible } from '../../engine/conditions';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Scene } from '../monde/scene';
import { echelleDe } from '../../geometry/grid';
import { distanceDeCombat } from '../monde/lineOfSight';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { sortSansVoirSaCible, castTargetSightBlocked } from './deplacement';
import type { JeuAvecCatalogue } from './arme';
import { resteDuBatiment } from './lancer';
import { isStructure } from '../../engine/structures';

/** Contexte de visibilité OPTIONNEL pour filtrer des cibles de sort par Ligne de Vue
 *  (LDB 46 l.124) : l'état du combat. Absent/null (hors combat, tests purs) : pas de filtre. */
export type SpellSight = JeuAvecCatalogue | null;
const spellSightBlocked = (sight: SpellSight | undefined, caster: Combatant, t: Combatant): boolean =>
  !!sight && !!caster.pos && !!t.pos && (sortSansVoirSaCible(sight, caster, t) || castTargetSightBlocked(() => sight, caster, t));
/** SpellSight depuis l'état courant, null hors combat. */
export const spellSightOf = (get: Get<JeuAvecCatalogue>): SpellSight =>
  get().scene && get().battle ? get() : null;

/** Une option prise tourne-t-elle vers autrui un Sort qui ne vise que son lanceur ? Ses cibles se désignent alors toutes après
 *  le jet. VDM 69 l.229 */
export const viseAutrui = (spell: SortJoue): boolean =>
  spell.initiales?.target?.kind === 'self' && spell.target?.kind !== 'self' && spell.target?.kind !== 'area';

/** Les cibles à désigner après le jet : celles de la Cible de `spell` sous ses options, sans la première, visée avant le jet, sauf
 *  Sort tourné vers autrui (`viseAutrui`), et celles que `pas` pas de Cible ouvrent. LDB 47 l.15-17 */
export function capaciteDeCibles(spell: SortJoue, pas: number, caster: Combatant, cat: Catalogue): number {
  const imprimee = spellTargetCount(spell, caster, cat);
  const sousOptions = spellTargetCount({ target: spell.target }, caster, cat);
  return extraTargetCapacity(overcastSourceOf(spell), pas, imprimee, cat) + sousOptions - (viseAutrui(spell) ? 0 : 1);
}

/** Cibles SUPPLÉMENTAIRES proposables pour la Surincantation « Cible », hors cible principale, à portée quand les
 *  positions existent, en état d'être ciblées : un sort offensif (`spellIsOffensive`) vise un adversaire encore en
 *  combat, un sort bénéfique un allié de la cible principale non mort ni évacué ; tourné vers autrui (`viseAutrui`), les deux camps ; un
 *  Sort qui ouvre le sol entre ses cibles (`entreLesCibles`), les `capacite` autres bâtiments les plus proches de la première (Lustria 53 l.162).
 *  LDB 47 l.28-31 ; LDB 18 l.42-46 ; VDM 69 l.229 */
export function overcastTargetCandidates(
  scene: Scene | null,
  pool: readonly Combatant[],
  caster: Combatant,
  targetId: string,
  spell: SortJoue,
  // `rangeSteps` 0 = portée de base ; étendre la Portée élargit l'ensemble des cibles atteignables. LDB 47 ; LDB 41 ; LDB 42
  rangeSteps: number,
  sight: SpellSight | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  capacite = Infinity,
): Combatant[] {
  const offensif = spellIsOffensive(spell, cat);
  const premiere = pool.find((m) => m.id === targetId);
  const camp = campOf(premiere ?? caster);
  const candidats = pool.filter((m) => {
    if (m.id === targetId || (toucheParLIncantation(spell) && detourneDe(caster, m, pool, cat))) return false;
    if (viseAutrui(spell) ? m.dead || m.outOfRencontre
      : offensif ? !peutPrendrePourCible(caster, m, cat) : campOf(m) !== camp || m.dead || m.outOfRencontre) return false;
    return aPorteeEnVue(scene, caster, m, spell, rangeSteps, sight, cat);
  });
  if (!premiere || spell.target?.kind !== 'decor' || !spell.target.entreLesCibles) return candidats;
  const batiment = (c: Combatant): string[] => [c, ...resteDuBatiment({ battle: { combatants: pool }, scene, catalogue: cat }, spell, c)].map((x) => x.id);
  const ecart = (c: Combatant): number => distanceDeCombat(scene, premiere, c, cat);
  const pris = new Set(batiment(premiere)), retenues: Combatant[] = [];
  for (const c of candidats.filter(isStructure).sort((a, b) => ecart(a) - ecart(b))) {
    if (retenues.length >= capacite || pris.has(c.id)) continue;
    retenues.push(c);
    for (const id of batiment(c)) pris.add(id);
  }
  return retenues;
}

/** Les cibles supplémentaires (`overcastTargetCandidates`) que l'incantation `pc` peut désigner, à ses pas de Surincantation. */
export const candidatesDeLIncantation = (s: JeuAvecCatalogue, pc: IncantationEnCours, caster: Combatant, spell: SortJoue, sight?: SpellSight): Combatant[] =>
  overcastTargetCandidates(s.scene, acteursEnJeu(s), caster, pc.targetId, spell, pc.overcast?.range ?? 0, sight, catalogueDu(s), capaciteDeCibles(spell, pc.overcast?.targets ?? 0, caster, catalogueDu(s)));

/** `m` est-il à la Portée du Sort `spell` de `caster`, étendue de `pasDePortee` pas, quand les positions existent, et visible de
 *  lui ? Au contact, un Sort de Toucher. LDB 46 l.124 */
export function aPorteeEnVue(scene: Scene | null, caster: Combatant, m: Combatant, spell: SortJoue, pasDePortee: number, sight: SpellSight | undefined, cat: Catalogue): boolean {
  const range = effectiveSpellRangeTiles(spell, caster, pasDePortee, echelleDe(scene), cat);
  const mesure = spell.range?.kind === 'touch' && pasDePortee <= 0 ? distanceDeContact : distanceDeCombat;
  return !(range != null && caster.pos && m.pos && mesure(scene, caster, m, cat) > range) && !spellSightBlocked(sight, caster, m);
}
