/**
 * Builder UNIQUE d'un OBJET INANIMÉ comme `Combatant`. Source de vérité du squelette npc inerte,
 * partagée par les trois saveurs d'objet inanimé (le modèle « OBJET INANIMÉ généralisé ») :
 *  - **structure** de siège (ADE II 8, porte/mur) — DESTRUCTIBLE : profil à PV {E,B} ;
 *  - **véhicule**-coque (navire/chariot/barge, MDG 12-13) — DESTRUCTIBLE : profil à PV {E,B} ;
 *  - **engin de siège** (affût servi, AA 10 l.136-195) — INERTE NON-DESTRUCTIBLE : aucun profil à PV. Le RAW
 *    ne donne aucune Endurance/Blessures à un engin (c'est une « Arme d'équipe ») → on le neutralise en
 *    tuant son équipage, pas en le détruisant. `hull` ABSENT ⇒ Blessures {0,0,0} (immune via `woundsFromHit`).
 *
 * `structureCombatant` (`engine/structures.ts`) et `vehicleCombatant` (`engine/vehicle.ts`) sont de
 * minces adaptateurs vers ce builder : donnée → `InanimateSpec` → ici.
 */
import { ELAN_NUL } from './elan';
import type { Combatant, Characteristics, BodyShape, CharKey } from './types';
import type { TraitList } from './statEntry';
import { emptyArmour } from './items';
import { parsePsychTraits } from './psych/registry';
import { blessuresPosees } from './characteristics';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** La seule Caractéristique au profil d'un objet inanimé, celle de ses Tests. MDG 12 l.85 ; MDG 13 l.125, l.651 ; MDG 16 l.329 */
export const CARACTERISTIQUE_D_OBJET = 'endurance' satisfies CharKey;

const ZERO_CHARS: Characteristics = { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 };

/** Profil à PV d'un objet DESTRUCTIBLE (structure/véhicule). `e` = Endurance PLEINE (la structure passe
 *  `BE × 10` — sa table ADE II donne le Bonus ; le véhicule passe `hull.char.E`). Absent ⇒ objet inerte
 *  non-destructible (engin de siège, RAW-pur). */
export interface HullProfile {
  e: number;
  woundsB: number;
}

export interface InanimateSpec {
  id: string;
  label: string;
  /** Clé de catalogue (id structure/véhicule) → posée sur `creatureId` (lue par `structureKind`, etc.). */
  refId: string;
  bodyShape: BodyShape;
  /** PRÉSENT ⇒ destructible (encaisse les Dégâts) ; ABSENT ⇒ engin inerte (Blessures 0, immune). */
  hull?: HullProfile;
  /** Atouts d'une structure, Traits d'une coque (`hull.traits`), dont la Peur et la Terreur se lisent comme d'un corps. EW 19 l.114 */
  traits?: TraitList;
  /** Empreinte de grille (`footprintN`) : coque (`hull.footprint`), engin qui en déclare une (`siegeFootprint`). Posée
   *  seulement si fournie. */
  footprint?: number;
  /** La Taille que la coque déclare (`hull.size`). DPG 28 l.23 ; EW 19 l.118 */
  size?: Combatant['size'];
  /** Pièce SERVIE explicitement inerte (affût d'artillerie) : pas de tour propre, pas de PV. */
  inert?: boolean;
}

/** Construit le `Combatant` transitoire d'un objet inanimé : `kind:'pnj'`, caractéristiques nulles sauf
 *  l'Endurance de coque, Blessures = pool de coque (0 si inerte), inerte (`psychImmune`, `movement:0`, pas
 *  d'arme). C'est la SOURCE UNIQUE du squelette — `structureCombatant`/`vehicleCombatant` le paramètrent. */
export function inanimateCombatant(s: InanimateSpec, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const sansBlessures: Omit<Combatant, 'wounds'> = {
    id: s.id,
    label: s.label,
    kind: 'pnj',
    creatureId: s.refId,
    characteristics: { ...ZERO_CHARS, [CARACTERISTIQUE_D_OBJET]: s.hull?.e ?? 0 },
    advantage: ELAN_NUL,
    conditions: [],
    weapons: [],
    armour: emptyArmour(),
    skills: [],
    talents: [],
    bodyShape: s.bodyShape,
    psychImmune: true, // un objet inerte ignore la Psychologie
    movement: 0,
    ...(s.size ? { size: s.size } : {}),
  };
  if (s.traits) Object.assign(sansBlessures, parsePsychTraits(s.traits, cat), { traits: s.traits });
  const c: Combatant = { ...sansBlessures, wounds: blessuresPosees(sansBlessures, s.hull?.woundsB ?? 0, undefined, cat) };
  if (s.footprint != null) c.footprint = s.footprint;
  if (s.inert) c.inert = true;
  return c;
}
