/**
 * DEUX VENTS DE FIXTURE pour la réserve de Focalisation : deux Domaines à deux Vents distincts et leurs Sorts d'Arcane,
 * plus un Sort d'Arcane commun, déclarés dans un livre de test étendu du catalogue `fond` (`catalogueDeTest`).
 * VDM 02 l.131
 */
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue, Composition } from '../data/schemas/catalogue/catalogue';

type Domaine = NonNullable<LivreDeTest['domains.json']>[number];
type Sort = NonNullable<LivreDeTest['spells.json']>[number];

const SOURCE = { book: 'livre-de-base', page: 1 } as const;

const domaine = (id: string, wind: string): Domaine => ({ id, type: 'domains', label: `Domaine ${wind}`, ventDeMagie: wind, desc: 'Domaine de test.', source: SOURCE });

/** Un Sort d'Arcane de NI 2 qui inflige 1 Blessure à sa cible, du Domaine `domaineId` ; sans Domaine, commun. */
const sort = (id: string, domaineId?: string): Sort => ({
  id, type: 'spells', label: `Sort ${id}`, famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 2,
  range: { kind: 'distance', value: 20, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' },
  desc: 'Sort de test.', source: SOURCE,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }] } },
  // `as never` : un id de Domaine de fixture n'est pas au registre des ids générés (`_ids.generated.ts`).
  ...(domaineId ? { domain: { id: domaineId } as never } : { commun: true }),
});

export const DOMAINE_A = domaine('domaine-a-de-test', 'Vent A');
export const DOMAINE_B = domaine('domaine-b-de-test', 'Vent B');
/** Le Sort que la réserve sert (Domaine A). */
export const SORT_A = sort('sort-a-de-test', DOMAINE_A.id);
/** Un autre Sort du Vent de la réserve (Domaine A). */
export const SORT_A_BIS = sort('sort-a-bis-de-test', DOMAINE_A.id);
/** Un Sort d'un autre Vent (Domaine B). */
export const SORT_B = sort('sort-b-de-test', DOMAINE_B.id);
/** Un Sort d'Arcane commun, qu'alimente tout Vent. */
export const SORT_COMMUN = sort('sort-commun-de-test');

/** Le contrecoup de la Sorcellerie, sous sa règle optionnelle. LDB 49 l.5 */
export const CONTRECOUP_DE_SORCELLERIE = { gatedByRule: { id: 'magie-sorcellerie' }, sansComposant: 'mineure', composantSansEffet: true, corruptionParTirage: 1 } as const satisfies Domaine['contrecoup'];
/** Le contrecoup de Dhar à la 4e. EDOC 13 l.230-232 */
export const CONTRECOUP_DE_DHAR = {
  toutSortCanalise: true, pasDeSurincantation: 1,
  chiffres: [
    { resultat: { value: 88 }, zone: { radiusM: { charOf: 'force-mentale' }, onlyGroups: ['vivant'] }, ops: [{ op: 'corruptionExposure', niveau: 'majeure', nature: 'physique' }], imparfaite: 'majeure' },
    { resultat: { contient: 8 }, zone: { radiusM: { charOf: 'force-mentale' }, onlyGroups: ['vivant'] }, ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }], imparfaite: 'mineure' },
    { resultat: { double: true }, ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] },
  ],
} satisfies Domaine['contrecoup'];

/** Le catalogue `fond` sous les règles `regles`, ses Domaines et Sorts étendus des fixtures des deux Vents et de `sorts`. */
export function catalogueDesVents(fond: Catalogue, regles: Composition['regles'], ...sorts: readonly Sort[]): Catalogue {
  const livre = livreDe(fond);
  return catalogueDeTest({
    ...livre,
    regles: { ...livre.regles, ...regles },
    'domains.json': [...(livre['domains.json'] ?? []), DOMAINE_A, DOMAINE_B],
    'spells.json': [...(livre['spells.json'] ?? []), SORT_A, SORT_A_BIS, SORT_B, SORT_COMMUN, ...sorts],
  });
}
