/**
 * Bâtisseur unique d'un objet inanimé comme `Combatant` : une structure de siège (`structureCombatant`), une coque de
 * véhicule (`vehicleCombatant`), un engin de siège (`carcasse`), un décor. ADE II 29 ; MDG 12 ; AA 78 l.3-61
 */
import { ELAN_NUL } from './elan';
import type { Combatant, Characteristics, BodyShape, CharKey } from './types';
import type { TraitList } from './statEntry';
import { emptyArmour } from './items/charge';
import { parsePsychTraits } from './psych/registry';
import { blessuresPosees } from './characteristics';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** La seule Caractéristique au profil d'un objet inanimé, celle de ses Tests. MDG 54 l.86 ; MDG 62 l.15, MDG 69 l.15 ; MDG 91 l.50 */
export const CARACTERISTIQUE_D_OBJET = 'endurance' satisfies CharKey;

const ZERO_CHARS: Characteristics = { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 };

/** Profil à PV d'un objet DESTRUCTIBLE (structure, véhicule, engin de siège). `e` = Endurance PLEINE (la structure passe
 *  `BE × 10` — sa table ADE II donne le Bonus ; le véhicule passe `hull.char.E`). Absent ⇒ décor visé,
 *  que nul coup n'abîme. */
export interface HullProfile {
  e: number;
  woundsB: number;
}

/** Ce dont un combattant inanimé se construit : structure, véhicule ou décor. */
export interface InanimateSpec {
  id: string;
  label: string;
  /** Clé de catalogue (id structure/véhicule) → posée sur `creatureId` (lue par `structureKind`, etc.). */
  refId: string;
  bodyShape: BodyShape;
  /** PRÉSENT ⇒ destructible (encaisse les Dégâts) ; ABSENT ⇒ décor visé (Blessures 0). */
  hull?: HullProfile;
  /** Atouts d'une structure, Traits d'une coque (`hull.traits`), dont la Peur et la Terreur se lisent comme d'un corps. EW 19 l.114 */
  traits?: TraitList;
  /** Empreinte de grille (`footprintN`) : coque (`hull.footprint`), engin qui en déclare une (`siegeFootprint`). Posée
   *  seulement si fournie. */
  footprint?: number;
  /** La Taille que la coque déclare (`hull.size`). DPG 28 l.23 ; EW 19 l.118 */
  size?: Combatant['size'];
  /** Pièce SERVIE explicitement inerte (affût d'artillerie) : pas de tour propre. */
  inert?: boolean;
}

/** Construit le `Combatant` transitoire d'un objet inanimé : `camp: 'neutre'`, caractéristiques nulles sauf
 *  l'Endurance de coque, Blessures = pool de coque (0 si inerte), inerte (`psychImmune`, `movement:0`, pas
 *  d'arme). C'est la SOURCE UNIQUE du squelette — `structureCombatant`/`vehicleCombatant` le paramètrent. */
export function inanimateCombatant(s: InanimateSpec, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const sansBlessures: Omit<Combatant, 'wounds'> = {
    id: s.id,
    label: s.label,
    camp: 'neutre',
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
