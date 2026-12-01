/**
 * LA FACTION DU MONDE (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.2, § 3.4) : une entrée du
 * catalogue (`factions.json`, `ref('faction')`). Ce module porte les nœuds que composent la def `factions`, la carte
 * (`MapPlace`, `PlaceService`), les ops du monde et les Conditions de campagne : ce qu'une faction pense d'une autre
 * (`relationSchema`) et le tenant qu'un auteur écrit (`tenantDeFactionSchema`) ; et le tenant JOUÉ, que l'état pose
 * (`Tenant`, `EtatDeJeu.tenants`).
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { enumNomme } from './valeurs';
import { ref } from './ref';

/** Ce qu'une faction pense d'une autre. */
export const attitudeSchema = enumNomme({ allie: 'Allié', neutre: 'Neutre', hostile: 'Hostile' });
export type Attitude = z.output<typeof attitudeSchema>;

/** Ce que pense une faction de la faction `faction`. */
export const relationSchema = nommerChamps(z.strictObject({ faction: ref('faction'), attitude: attitudeSchema }), { faction: { label: 'envers' }, attitude: { label: 'attitude' } });
export type Relation = z.output<typeof relationSchema>;

/** Le tenant qu'un auteur écrit sur un lieu ou un établissement : une faction du catalogue. MSRC 13 l.185 ; MDG 15 l.479 */
export const tenantDeFactionSchema = nommerChamps(z.strictObject({ faction: ref('faction') }), { faction: { label: 'faction' } });
export type TenantDAuteur = z.output<typeof tenantDeFactionSchema>;

/** Le tenant JOUÉ d'un lieu ou d'un établissement : une faction, une compagnie, un PNJ ou un héros. */
export type Tenant =
  | TenantDAuteur
  | { compagnie: { id: string } }
  | { pnj: { id: string } }
  | { heros: { id: string } };
