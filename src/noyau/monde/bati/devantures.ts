/**
 * Devantures du POC d'Ubersreik (`city.js`), portées sur l'atelier injecté (conception V2a-1 § 3.1, rôle `habillage`) :
 * le corps par côté de `dressLanes` au niveau proche (`verge`, `narrow`, `bay`, `streetFront`, garnitures de villa, pans de
 * bois), `streetFront`, `oriel`, `canvasRoof`, `awning` et `shutter`, les bannières murales (`poserBanniere`), les parties de `site(48)` (`guilds.js`)
 * et leur linteau, et `habillerAiles` (`ailes-etroites.js`) pour l'annexe `aile`. Chaque côté lit l'emprise relevée :
 * `cotesAveugles`, `devantsLibres` (`open()` aux rayons de `narrow` et de `bay`), `sansAuvent`, l'annexe, la `graine` et
 * ses `ajouts`, posés au repère du côté (conception V2a-1 E3-D § 3.1, § 3.2, § 3.5). La menuiserie est `joinery`, à qui
 * `canvasRoof` est injecté.
 */
import type { Emprise } from '../scene';
import { poseDesAppliques } from './appliques';
import type { AtelierDeBati } from './atelier';
import { habillerAiles } from './devantures/ailes';
import { habillerTour } from './devantures/ajouts';
import { dressLanes } from './devantures/cotes';
import type { SceneDuReleve } from './devantures/poste';
import { canvasRoof } from './devantures/toiles';
import { joinery, type Menuiserie } from './menuiserie';

export interface Devantures {
  /** Le corps par côté de `dressLanes` pour une maison marchande sans annexe, au niveau proche. */
  dressLanes(emprise: Emprise, scene: SceneDuReleve, entreeTracee: boolean): void;
  /** Les ajouts d'une tour à vis extérieure, posés à l'aplomb du rez : la tour les resserre avec son fût. */
  habillerTour(emprise: Emprise, scene: SceneDuReleve): void;
  /** `habillerAiles` pour une maison marchande d'annexe `aile`. */
  habillerAiles(emprise: Emprise, scene: SceneDuReleve): void;
  readonly menuiserie: Menuiserie;
}

export function devantures(atelier: AtelierDeBati): Devantures {
  const menuiserie = joinery(atelier, { canvasRoof: (...toile) => canvasRoof(atelier, ...toile) });
  const poste = { atelier, menuiserie, appliques: poseDesAppliques(atelier) };
  return {
    dressLanes: (emprise, scene, entreeTracee) => dressLanes(poste, emprise, scene, entreeTracee),
    habillerTour: (emprise, scene) => habillerTour(poste, emprise, scene),
    habillerAiles: (emprise, scene) => habillerAiles(poste, emprise, scene),
    menuiserie,
  };
}
