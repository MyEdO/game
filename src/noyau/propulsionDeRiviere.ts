/** LA PROPULSION D'UNE COQUE DE RIVIÈRE : celle en vigueur sur sa voie, ce qu'une réparation lui rend, et la rame que l'équipage
 *  force. MSRC 28 l.22, MSRC 29 l.35-43 ; MSRC 39 l.248-257 ; CRB 032 l.69 */
import { aUneDuree } from '../engine/dureeDesEtats';
import { entreeDe, entreeOfferteDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { testDeRegle } from '../engine/reglesChiffrees';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { Combatant } from '../engine/types';
import type { CombatantEnVoie } from '../engine/vehicle';
import { garanti } from '../lib/garanti';
import { competenceCouverte } from '../data/schemas/catalogue/ids';
import { possesses } from '../engine/skills';
import { avarieDeLaPropulsion, malusDeBarreDesEtats, propulsionAvarieeDuNavire, type PropulsionEnVigueur } from '../engine/shipCritical';
import { COQUE_PERCEE } from './voyageEnMer/coque';

/** Propulsion en vigueur de la coque `hull` sur sa voie, que le schéma de véhicule garantit. MSRC 39 l.248 ; MDG 70 l.63-66, l.97-102. PUR. */
export function riverPropulsion(hull: CombatantEnVoie | undefined, cat: Catalogue): PropulsionEnVigueur {
  return garanti(propulsionAvarieeDuNavire(hull?.creatureId, hull?.upgrades, hull?.voie, hull, undefined, cat), hull?.creatureId, 'propulsion de l’embarcation');
}

/** Compétence de Navigation de la coque `hull`, celle de sa propulsion en vigueur (MSRC 27 l.5-7 ; MDG 55 l.26). PUR. */
export function riverNavSkill(hull: CombatantEnVoie | undefined, cat: Catalogue): RefDesignee {
  return riverPropulsion(hull, cat).competence;
}

/** `c` a-t-il augmenté `competence` (LDB 09 l.30, l.569) ? PUR. */
export function aAugmente(c: Combatant, competence: RefDesignee, cat: Catalogue): boolean {
  return possesses(c, competence, cat) && (c.skills ?? []).some((s) => (competenceCouverte(competence, s, cat) || competenceCouverte({ id: competence.id }, s, cat)) && s.advances > 0);
}

/** `coque` une fois sa brèche calfatée : le jour de descente ne se barre qu'après. MSRC 29 l.61 */
export const calfatee = <C extends Pick<Combatant, 'conditions'>>(coque: C): C => ({ ...coque, conditions: coque.conditions.filter(({ id }) => id !== COQUE_PERCEE) });

/** Les États de `coque` qui bloquent à eux seuls sa propulsion en vigueur ou gênent sa barre (`malusDeBarreDesEtats`), sans échéance ni Test propre, hors la brèche et ceux du
 *  harnachement de ses bêtes (`propulsions.json › station`), qu'aucune réparation ne rend. MSRC 28 l.22, MSRC 29 l.35-43 ; MSRC 39 l.253-257 */
export function etatsAReparer(coque: Combatant, cat: Catalogue): string[] {
  const { propulsion } = riverPropulsion(coque, cat);
  const tientAuxBetes = ({ id }: { id: string }): boolean => propulsion.station !== undefined && propulsion.localisations.some((l) => l === entreeDe('etats', id, cat)?.localisation?.id);
  return coque.conditions.filter((etat) => !tientAuxBetes(etat) && !aUneDuree(etat) && etat.id !== COQUE_PERCEE && !entreeDe('etats', etat.id, cat)?.recover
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
