/** LA PROPULSION D'UNE COQUE DE RIVIÈRE : celle en vigueur sur sa voie, ce qu'une réparation lui rend, et la rame que l'équipage
 *  force. MSRC 07 l.38, l.78-86 ; MSRC 12 l.255-264 ; CRB 032 l.69 */
import { aUneDuree } from '../engine/dureeDesEtats';
import { entreeDe, entreeOfferteDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { testDeRegle } from '../engine/reglesChiffrees';
import type { Combatant } from '../engine/types';
import type { CombatantEnVoie } from '../engine/vehicle';
import { garanti } from '../lib/garanti';
import { avarieDeLaPropulsion, malusDeBarreDesEtats, propulsionAvarieeDuNavire, type PropulsionEnVigueur } from '../engine/shipCritical';

/** Propulsion en vigueur de la coque `hull` sur sa voie, que le schéma de véhicule garantit. MSRC 12 l.255 ; MDG 13 l.713-716, l.749-754. PUR. */
export function riverPropulsion(hull: CombatantEnVoie | undefined, cat: Catalogue): PropulsionEnVigueur {
  return garanti(propulsionAvarieeDuNavire(hull?.creatureId, hull?.upgrades, hull?.voie, hull, undefined, cat), hull?.creatureId, 'propulsion de l’embarcation');
}

/** Les États de `coque` qui bloquent à eux seuls sa propulsion en vigueur ou gênent sa barre (`malusDeBarreDesEtats`), sans échéance ni Test propre, hors ceux du
 *  harnachement de ses bêtes (`propulsions.json › station`), qu'aucune réparation ne rend. MSRC 07 l.38, l.78-86 ; MSRC 12 l.260-264 */
export function etatsAReparer(coque: Combatant, cat: Catalogue): string[] {
  const { propulsion } = riverPropulsion(coque, cat);
  const tientAuxBetes = ({ id }: { id: string }): boolean => propulsion.station !== undefined && propulsion.localisations.some((l) => l === entreeDe('etats', id, cat)?.localisation?.id);
  return coque.conditions.filter((etat) => !tientAuxBetes(etat) && !aUneDuree(etat) && !entreeDe('etats', etat.id, cat)?.recover
    && (avarieDeLaPropulsion(propulsion, { conditions: [etat] }, cat).bloque || malusDeBarreDesEtats({ conditions: [etat] }, cat).length > 0)).map(({ id }) => id);
}

/** La règle de la rame forcée, `undefined` quand le cœur n'en offre pas. CRB 032 l.69 */
export const mouvementForceALaRame = (cat: Catalogue) => entreeOfferteDe('regles', 'forcer-la-rame', cat)?.mouvementForce;

/** Le Mouvement qu'une réussite gagne à forcer la rame de `coque`, `undefined` sans la règle ou hors de la propulsion que mène la
 *  Compétence de son Test. CRB 032 l.69 */
export function rameAForcer(coque: CombatantEnVoie | null | undefined, cat: Catalogue): number | undefined {
  const force = mouvementForceALaRame(cat);
  return coque && force && riverPropulsion(coque, cat).propulsion.skill.id === testDeRegle('forcer-la-rame', 'forcer', cat).skill.id ? force.reussite : undefined;
}
