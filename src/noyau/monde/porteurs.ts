/**
 * PORTEURS de Groupes qu'un personnage rencontre : les combattants en Ligne de Vue, la scène et les objets
 * portés en vue. Lecture pure de la scène et du combat, sans store. #1463 #3045
 */
import type { Combatant } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { libelleOuAbsence, refLabel } from '../../data/schemas/catalogue/libelles';
import { nomDe } from '../../engine/nom';
import { apercoit } from '../../engine/perception';
import type { NomDeDonnee } from '../../i18n/playerText';
import { estIdDEtiquetteDObjet, idDEtiquetteDObjet, sortDeLEtiquette } from '../../lib/entityId';
import { ficheDObjetPorte } from '../../engine/items/naissance';
import { isWearable } from '../../engine/items/port';
import { itemLabel } from '../../engine/items/don';
import { type TrappingResolver } from '../../data/schemas/trappings.types';
import { isWeaponActive } from '../../engine/weaponLoad';
import { sourceCombattant, type SourceEnVue } from '../../engine/psychology';
import type { BattleState } from '../etatDeBataille';
import type { Scene } from './scene';
import { memoByRefDeps } from './sceneMemo';
import { cleDuRegard, type CleDuRegard } from './cleDuRegard';
import type { Pt } from './path';
import { etiquetteDeLaZone, milieuDeLaZone } from './zones';
import { cibleDegagee, makeLosMemo, pointDeVueDe, type LosMemo, type VoileDeVue } from './lineOfSight';
import { inBattleId } from './combatants';

/** Les Lignes de Vue d'un lieu (`cleDuRegard`) sous un voile et un catalogue : les passes de Psychologie d'un Round, qui jugent
 *  chaque paire de combattants, lisent le même tracé. */
const lignesDeVue = memoByRefDeps<CleDuRegard, LosMemo>();

/** Les combattants en Ligne de Vue de `porteur` (lui exclu), qu'il aperçoit (`apercoit`), que `retenu` garde, jugé AVANT la Ligne de Vue :
 *  chaque lecteur dit lesquels comptent (un déclencheur écarte les hors d'action, la fin d'une affliction garde
 *  l'Inconscient). Paresseux : un lecteur qui cherche le premier s'arrête au premier. Sans position, rien n'est
 *  en vue. */
export function* sourcesEnVue(
  battle: BattleState, scene: Scene, voile: VoileDeVue, porteur: Combatant, retenu: (s: Combatant) => boolean = () => true,
  cat: Catalogue = catalogueDuProcessus(),
): Generator<Combatant, void, undefined> {
  if (!porteur.pos) return;
  const depuis = pointDeVueDe(porteur, porteur.pos);
  const voit = lignesDeVue(cleDuRegard(scene, cat), [JSON.stringify(voile), cat], () => makeLosMemo(scene, voile, cat)).clear;
  for (const s of battle.combatants) if (s.id !== porteur.id && s.pos && retenu(s) && apercoit(porteur, s, cat) && cibleDegagee(scene, depuis, s, voit, cat)) yield s;
}

/** Les sources psychologiques en vue de `porteur` : les combattants de `sourcesEnVue` que `retenu` garde, puis
 *  l'étiquette de la scène et celles des objets qu'ils portent. #3045 */
export function sourcesPsyEnVue(
  battle: BattleState, scene: Scene, voile: VoileDeVue, porteur: Combatant, retenu: (s: Combatant) => boolean, resolveTrapping: TrappingResolver,
  cat: Catalogue = catalogueDuProcessus(),
): SourceEnVue[] {
  const combattants = [...sourcesEnVue(battle, scene, voile, porteur, retenu, cat)];
  return [
    ...combattants.map(sourceCombattant),
    ...etiquetteDeScene(scene),
    ...combattants.flatMap((c) => etiquettesDesObjetsPortes(c, resolveTrapping, cat)),
  ];
}

/** #3045 Q4 ; EDOC 084 l.119-141 */
export function etiquettesDesObjetsPortes(porteur: Combatant, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): Extract<SourceEnVue, { genre: 'etiquette' }>[] {
  if (porteur.dead || porteur.outOfRencontre) return [];
  return (porteur.items ?? []).flatMap((objet) => {
    if (objet.inside || objet.destroyed) return [];
    const expose = isWeaponActive(porteur, objet.uid) || (!!objet.equipped && isWearable(objet, cat));
    if (!expose) return [];
    const groups = ficheDObjetPorte(objet, resolveTrapping)?.groupes;
    return groups?.length ? [{ genre: 'etiquette', id: idDEtiquetteDObjet(porteur.id, objet.uid), label: itemLabel(objet, cat), groups }] : [];
  });
}

interface SourcePsyAuCombat {
  id: string;
  genre: 'combattant' | 'objet' | 'sort';
  nom: NomDeDonnee;
  ancre?: Combatant;
  /** Où elle se tient : son combattant, son porteur, ou le milieu de chaque zone de son Sort. LDB 21 l.27 */
  pos: readonly Pt[];
}

/** #3045 Q4 ; LDB 21 l.27 ; VDM 51 l.136 */
export function sourcePsyAuCombat(battle: BattleState, id: string, cat: Catalogue = catalogueDuProcessus()): SourcePsyAuCombat {
  if (estIdDEtiquetteDObjet(id)) {
    for (const porteur of battle.combatants) {
      const objet = porteur.items?.find((item) => idDEtiquetteDObjet(porteur.id, item.uid) === id);
      if (objet) return { id, genre: 'objet', nom: libelleOuAbsence({ label: itemLabel(objet, cat) }, 'objet', id), ancre: porteur, pos: porteur.pos ? [porteur.pos] : [] };
    }
    return { id, genre: 'objet', nom: libelleOuAbsence(undefined, 'objet', id), pos: [] };
  }
  const sort = sortDeLEtiquette(id);
  if (sort !== undefined) return { id, genre: 'sort', nom: refLabel('spells', { id: sort }, undefined, cat), pos: (battle.zones ?? []).flatMap((z) => (etiquetteDeLaZone(z) === id ? milieuDeLaZone(z) ?? [] : [])) };
  const ancre = inBattleId(battle, id);
  return { id, genre: 'combattant', nom: ancre ? nomDe(ancre) : libelleOuAbsence(undefined, 'combattant', id), ancre, pos: ancre?.pos ? [ancre.pos] : [] };
}

/** L'étiquette de `scene` : la source psychologique des Groupes qu'elle porte (`Scene.groups`), en vue partout
 *  dans la scène, en combat comme hors combat ; aucune sans Groupe. #3045 */
export function etiquetteDeScene(scene: Scene): SourceEnVue[] {
  return scene.groupes?.length ? [{ genre: 'etiquette', id: 'scene', label: scene.label, groups: scene.groupes }] : [];
}
