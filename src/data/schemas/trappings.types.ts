/**
 * Contrats NEUTRES d'un objet du catalogue (`trappings.json`) : l'entrée `TrappingData` et les types qu'elle
 * compose. Vivent hors de `src/data/index.ts` pour rester importables sans traverser le chargeur app-owned.
 */
import type { z } from 'zod';
import type { EntreeDe, EntreeVivante } from './datasets';
import type * as siegeEnginesDef from './defs/combat/siege-engines';
import type * as trappingsDef from './defs/objets/trappings';
import type { consequenceDeManiementSchema, manieAussiSchema, QualiteDObjetRef } from './grammaire/reference';
import type { OpPassive } from './grammaire/mecanique/typesDesOps';
import type { TriggeredEffect } from '../../engine/flowCore';
import type { Weapon } from '../../engine/types';

type Possession = Omit<EntreeVivante<EntreeDe<typeof trappingsDef>>, 'type' | 'accord'>;
type EnginDeSiege = Omit<EntreeDe<typeof siegeEnginesDef>, 'type' | 'accord'>;
/** Une référence, ouverte à l'entrée d'une campagne. */
type ReferenceOuverte<V> = V extends { readonly id: string } ? (keyof V extends 'id' ? { id: string } : V) : V;
/** Les champs que le moteur lit plus largement que l'entrée ne les déclare : effets d'un enchantement, ids d'une campagne,
 *  union que le schéma ferme par catégorie. */
interface ChampsDuMoteur {
  categorie: Possession['categorie'];
  qualities: QualiteDObjetRef[];
  effects?: TriggeredEffect[];
  onHitEffects?: TriggeredEffect[];
  passive?: OpPassive[];
  passifDArme?: OpPassive[];
  perteSansEquipe?: ConsequenceDeManiement;
  manieAussi?: Record<string, ManiementAlternatif>;
  gatedByRule?: Possession['gatedByRule'];
  munitions?: string[];
  formChoices?: string[];
  formesALame?: string[];
  typesDeDegats?: readonly string[];
  removedQualities?: string[];
}
type ChampsDeLEntree = Omit<Possession, keyof ChampsDuMoteur> & Partial<Pick<EnginDeSiege, Exclude<keyof EnginDeSiege, keyof Possession>>>;
/** Une possession du catalogue ou d'une campagne, ou un engin de siège. */
export type TrappingData = ChampsDuMoteur & { [K in keyof ChampsDeLEntree]: ReferenceOuverte<ChampsDeLEntree[K]> };
/** La catégorie d'une possession. */
export type TrappingTypeId = TrappingData['categorie'];
/** L'objet `id` résolu (catalogue ou campagne), `undefined` s'il est inconnu. */
export type TrappingResolver = (id: string) => TrappingData | undefined;
/** Profil d'arme d'une DONNÉE (`TrappingData.derivedWeapon`) : la `Weapon` du moteur, ses Groupes désignés
 *  par `ref('weaponGroup')`. Le moteur l'arme par `armeDeLaDonnee` (`engine/items/arme.ts`). */
export type ArmeDerivee = Omit<Weapon, 'subType' | 'weaponGroup'> & { subType?: { id: string }; weaponGroup?: { id: string } };
/** Ce que subit une arme maniée hors de sa Spécialisation ou tirée sans équipe. LDB 62 l.137 ; CRB 086 l.19 ; CRB 086 l.98 ; AA 78 l.15 */
export type ConsequenceDeManiement = Omit<z.infer<typeof consequenceDeManiementSchema>, 'removeQualities'> & { removeQualities?: string[] };
/** Maniement d'une arme par la Spécialisation d'un autre Groupe que le sien, et sa conséquence. AA 53 l.9 ; LDB 62 l.186-190 */
export type ManiementAlternatif = ConsequenceDeManiement & NonNullable<z.infer<typeof manieAussiSchema>[keyof z.infer<typeof manieAussiSchema>]>;
