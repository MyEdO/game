/**
 * PLUSIEURS DOMAINES DE FIXTURE : aux deux Vents de `ventsDeTest.testkit.ts` s'ajoutent un Domaine qui ignore l'armure de
 * métal, un Domaine sans Vent que canalise celui d'un autre, un Sort à deux Vents, des objets liés à un Domaine et une immunité
 * à un Domaine. HEPG 35 l.23-35 ; HEPG 37 l.5-11 ; HEPG 41 l.13 ; VDM 72 l.3-33, VDM 73 l.3-13 ; VDM 80 l.16 ; LDB 50 l.43
 */
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDesVents, DOMAINE_A, DOMAINE_B, SORT_A, SORT_COMMUN } from './ventsDeTest.testkit';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { itemFromTrappingRef } from './items/gabarit';
import type { Combatant, ItemInstance } from './types';
import { garanti } from '../lib/garanti';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const SOURCE = { book: 'livre-de-base', page: 1 } as const;

export const DOMAINE_DE_METAL = { ...DOMAINE_A, id: 'domaine-de-metal-de-test', label: 'Domaine Vent C', ventDeMagie: 'Vent C', armureIgnoree: ['metal' as const] };
/** Un Domaine sans Vent propre, que canalise le Vent B. */
export const DOMAINE_NOIR = { ...DOMAINE_A, id: 'domaine-noir-de-test', label: 'Domaine noir', ventDeMagie: undefined, focalisation: [DOMAINE_B.id as never] };
/** Un Sort des Vents A et B ; un autre des Vents A et C ; un Sort du Domaine noir. */
export const SORT_A_B = { ...SORT_COMMUN, id: 'sort-a-b-de-test', label: 'Sort A et B', commun: undefined, ventsDeMagie: [DOMAINE_A.id, DOMAINE_B.id] as never };
export const SORT_A_C = { ...SORT_A_B, id: 'sort-a-c-de-test', label: 'Sort A et C', ventsDeMagie: [DOMAINE_A.id, DOMAINE_DE_METAL.id] as never };
export const SORT_NOIR = { ...SORT_A, id: 'sort-noir-de-test', label: 'Sort noir', domain: { id: DOMAINE_NOIR.id } as never };

const objet = (id: string, champs: Partial<Objet>) => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'trapping', subType: { id: 'vetements-et-accessoires' as never }, enc: 1,
  availability: 'commune', qualities: [], price: { gold: 1, silver: 0, brass: 0 }, desc: 'Objet de test.', source: SOURCE, specsSource: 'arcaneDomains', ...champs,
}) as Objet;
/** Une robe liée à un Domaine : +1 DR à la Focalisation. */
export const ROBE = objet('robe-de-test', { passive: [{ op: 'skillDRBonus', skill: { id: 'focalisation' }, bonus: 1 }] as never });
/** Un bâton lié à un Domaine, sur commande : −1 au NI des Sorts de son Domaine et des Sorts communs. */
export const BATON = objet('baton-de-test', {
  categorie: 'melee', subType: { id: 'armes-d-hast' as never }, hands: 2, reach: 'Longue', damage: { plusBF: true, flat: 4 }, availability: 'exotique',
  passive: [{ op: 'castingNumberMod', modificateur: { delta: -1, min: 0, scope: { domains: ['$arg'], commun: true }, source: SOURCE } }] as never,
});
export const IMMUNISE_AU_DOMAINE_A = { id: 'immunise-au-domaine-a-de-test' };

/** Le catalogue `fond` sous les règles `regles`, étendu des fixtures de ce fichier et de `catalogueDesVents` : en mer, la
 *  Focalisation gagne 1 DR au Vent A et en perd 1 au Vent B. */
export function catalogueAPlusieursDomaines(fond: Catalogue, regles: Record<string, boolean> = {}): Catalogue {
  const livre = livreDe(catalogueDesVents(fond, regles));
  const enMer: Record<string, number> = { [DOMAINE_A.id]: 1, [DOMAINE_B.id]: -1 };
  return catalogueDeTest({
    ...livre,
    'domains.json': [...livre['domains.json']!.map((d) => (d.id in enMer ? { ...d, arcane: { id: 'feu' as const }, seaModifier: { focalisationDR: enMer[d.id] } } : d)), DOMAINE_DE_METAL, DOMAINE_NOIR],
    'spells.json': [...livre['spells.json']!, SORT_A_B, SORT_A_C, SORT_NOIR],
    'trappings.json': [...livre['trappings.json']!, ROBE, BATON],
    'traits.json': [...livre['traits.json']!, { id: IMMUNISE_AU_DOMAINE_A.id, type: 'traits', label: 'Immunisé', desc: 'Trait de test.', source: SOURCE, capabilities: { spellDomainImmunity: { id: DOMAINE_A.id as never } } }],
  });
}

export const arcanes = (...domaines: string[]): Combatant['talents'] => domaines.map((spec) => ({ talentId: 'magie-des-arcanes', spec, times: 1 }));
export const focalisation = (spec: string, advances: number): Combatant['skills'][number] => ({ id: 'focalisation', spec, characteristic: 'force-mentale', advances });

/** Un mage haut elfe `w` des Domaines A (Focalisation à 60) et B (à 50), Langue (Magick) à 80. */
export const mageDeDeuxDomaines = (champs: SurchargeDeCombattant = {}): Combatant => combattantDeTest({
  id: 'w', label: 'W', camp: 'groupe', species: 'hauts-elfes', characteristics: { 'force-mentale': 40, intelligence: 40 },
  talents: arcanes(DOMAINE_A.id, DOMAINE_B.id),
  skills: [focalisation(DOMAINE_A.id, 20), focalisation(DOMAINE_B.id, 10), { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }],
  spells: [], ...champs,
});

/** L'objet `trappingId` lié au Vent `spec`, porté. */
export function objetDuVent(trappingId: string, spec: string | undefined, cat: Catalogue): ItemInstance {
  const objetNe = garanti(itemFromTrappingRef({ id: trappingId, ...(spec ? { spec } : {}) } as never, idsDeTest, undefined, undefined, cat), trappingId, 'objet de fixture');
  return { ...objetNe, equipped: true };
}
