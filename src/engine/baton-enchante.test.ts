/** Le NI que réduit un objet tenu (op passive `castingNumberMod`), et le Domaine d'un objet lié à la magie.
 *  VDM 73 l.9-13 ; CRB 099 l.20 ; ADE II 21 l.428-430 ; MyEdO/game#741 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { argumentDeLObjet } from './argumentDeLObjet';
import { combattantDeTest } from './combattantDeTest.testkit';
import { recomputeLoadout } from './items/armesDuPorteur';
import { objetDeTest } from './objetsDeTest.testkit';
import { castingNumberOf, niSansFocalisation } from './magic';
import { politiqueDIncantation } from './politiqueDIncantation';
import { avecLArgument } from './marcheDuFlux';
import { type Flow } from './flowCore';
import { DOMAINE_A, DOMAINE_B, SORT_A, SORT_B, SORT_COMMUN } from './ventsDeTest.testkit';
import type { Combatant, ItemInstance } from './types';
import { poserLInventaire } from './items/pose';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const BATON = 'baton-de-test';
const LISTE = { ...SORT_COMMUN, id: 'sort-liste-de-test', commun: undefined };
const DU_CHAOS = { ...LISTE, id: 'sort-du-chaos-de-test', famille: 'chaos' };
const MINEUR = { ...LISTE, id: 'sort-mineur-de-test', famille: 'mineure' };
const passive = [{ op: 'castingNumberMod', modificateur: { delta: -1, min: 0, scope: { domains: ['$arg'], commun: true }, source: SOURCE } }];
const CAT = catalogueAvec({
  'domains.json': [{ ...DOMAINE_A, extraSpells: [LISTE.id] as never }, DOMAINE_B],
  'spells.json': [SORT_A, SORT_B, SORT_COMMUN, LISTE, DU_CHAOS, MINEUR].map((s) => ({ ...s, cn: 4 })) as never,
  'trappings.json': [{ id: BATON, type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Bâton de test', categorie: 'melee', subType: null, specsSource: 'arcaneDomains', passive: passive as never, qualities: [], source: SOURCE }],
});
const DHAR = collectionDuCatalogue('domains', CAT).find((d) => d.famille === 'chaos')!.id;

const lanceur = (talentId: string, domaine: string, spec?: string, tenu = true): Combatant => {
  const baton = { uid: 'b', trappingId: BATON, label: 'Bâton', kind: 'melee', hands: 2, enc: 2, qualities: [], damage: { plusBF: true, flat: 4 }, subType: 'base', passive, ...(spec ? { spec } : {}) } as unknown as ItemInstance;
  const c = combattantDeTest({ id: 'l', camp: 'groupe', talents: [{ id: talentId, spec: domaine, times: 1 }], items: [baton], loadouts: [tenu ? { main: 'b' } : {}] as Combatant['loadouts'] });
  recomputeLoadout(c, CAT);
  return c;
};
const sort = (id: string) => entreeDe('spells', id, CAT)!;
const ni = (c: Combatant, id: string) => castingNumberOf(sort(id), {}, [], c, CAT);

describe('bâton enchanté : le NI du Domaine associé', () => {
  const duDomaine = () => lanceur('magie-des-arcanes', DOMAINE_A.id, DOMAINE_A.id);
  it('réduit de 1 les Sorts du Domaine et les Sorts d’Arcane communs, pas ceux d’un autre Domaine', () => {
    expect([ni(duDomaine(), SORT_A.id), ni(duDomaine(), SORT_COMMUN.id), ni(duDomaine(), SORT_B.id), ni(duDomaine(), MINEUR.id)]).toEqual([3, 3, 4, 4]);
  });
  it('réduit le Sort que le Domaine liste (LRCC 23 l.105)', () => {
    expect(ni(duDomaine(), LISTE.id)).toBe(3);
  });
  it('rangé, il ne réduit rien', () => {
    expect(ni(lanceur('magie-des-arcanes', DOMAINE_A.id, DOMAINE_A.id, false), SORT_A.id)).toBe(4);
  });
  it('sans Domaine nommé, il suit celui de son porteur', () => {
    expect(ni(lanceur('magie-des-arcanes', DOMAINE_B.id), SORT_B.id)).toBe(3);
  });
  it('attirant Dhar, il sert la Magie du Chaos', () => {
    expect([ni(lanceur('magie-du-chaos', 'tzeentch', DHAR), DU_CHAOS.id), ni(lanceur('magie-du-chaos', 'tzeentch'), DU_CHAOS.id)]).toEqual([3, 3]);
  });
  it('s’applique après le doublement du grimoire (LDB 47 l.21) et au NI à dissiper', () => {
    expect(castingNumberOf(sort(SORT_A.id), {}, politiqueDIncantation('niDuGrimoire', CAT), duDomaine(), CAT)).toBe(7);
    expect(niSansFocalisation(sort(SORT_COMMUN.id), duDomaine(), {}, CAT)).toBe(3);
  });
  it('le NI à dissiper double au grimoire, jamais pour un Sort lu sur son parchemin (LDB 47 l.21 ; LDB 46 l.161)', () => {
    const c = lanceur('magie-des-arcanes', DOMAINE_A.id, undefined, false);
    poserLInventaire(c, [...c.items!, objetDeTest('grimoire', { uid: 'g', sortsEcrits: [SORT_A.id] })]);
    const lu = { ...sort(SORT_A.id), lecture: { uid: 'p', langue: 'magick', difficulty: 'intermediaire' as const } };
    expect([niSansFocalisation(sort(SORT_A.id), c, {}, CAT), niSansFocalisation(lu, c, {}, CAT)]).toEqual([8, 4]);
  });
});

describe('Condition `domaineDeLObjet`', () => {
  const flow = (parmi: string[]): Flow => ({ kind: 'si', condition: { kind: 'not', of: { kind: 'domaineDeLObjet', parmi } }, alors: { kind: 'sequence', etapes: [] } } as never);
  const tranchee = (item: { spec?: string }, specsSource: 'arcaneDomains' | 'sorts', parmi: string[]) =>
    (avecLArgument(flow(parmi), argumentDeLObjet(item, { id: 'objet-lie', specsSource }, CAT)) as { condition: { of: { kind: string } } }).condition.of.kind === 'always';
  it('lit le Domaine de l’objet, ou celui du Sort auquel il est lié', () => {
    expect(tranchee({ spec: DHAR }, 'arcaneDomains', [DHAR])).toBe(true);
    expect(tranchee({ spec: DOMAINE_A.id }, 'arcaneDomains', [DHAR])).toBe(false);
    expect(tranchee({ spec: SORT_A.id }, 'sorts', [DOMAINE_A.id])).toBe(true);
    expect(tranchee({ spec: DU_CHAOS.id }, 'sorts', [DHAR])).toBe(true);
    expect(tranchee({ spec: MINEUR.id }, 'sorts', [DOMAINE_A.id, DHAR])).toBe(false);
    expect(tranchee({}, 'arcaneDomains', [DHAR])).toBe(false);
  });
});
