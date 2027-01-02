/** Un métier et un train de vie ajoutés au catalogue agissent sans ligne de code. MyEdO/game#8127 */
import { describe, expect, it } from 'vitest';
import { cat, maison, type Maison, rectangle, rep, sceneDe } from '../../../bati.testkit';
import { catalogueDeTest, livreDe } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { empriseSchema } from '../../../data/schemas/grammaire/bati';
import type { Id } from '../../../data/schemas/grammaire/ref';
import { parserSousCatalogue } from '../../../data/schemas/catalogue/references';
import { habillerLesMaisons } from '../../edition/habillageDesMaisons';
import { releverLeBati } from '../bati/atelierDuMonde';
import type { Emprise } from '../scene';
import { decorsDuBati } from '../volume/passagesDuCorps';
import { mobilierDOffice } from './mobilierDOffice';
import { metierDuNom } from './trainsDeVie';

const LIVRES = { choix: ['caisse-de-livres' as const] }, NOM = 'Astrologue Ottokar';
const livre = livreDe(cat);
const augmente = catalogueDeTest({
  ...livre,
  'metiers-de-maison.json': [{ id: 'astrologue', type: 'metiers-de-maison', label: 'Astrologue', dits: 'astrolog', enseigne: 'metier-livre.svg', devant: ['buis-en-pot'], train: { id: 'observatoire' as Id<'trainDeVie'> }, dallage: true }, ...livre['metiers-de-maison.json']!],
  'trains-de-vie.json': [...livre['trains-de-vie.json']!, { id: 'observatoire', type: 'trains-de-vie', label: 'Observatoire', part: 0.3, decoupe: { aire: 9, relevees: 0, planches: 0, sansPorte: 0 }, besoins: { rez: [LIVRES], etage: [LIVRES], comble: [LIVRES] } }],
});
const porte = { type: 'porteDeFacade' as const, modele: 'cintree' as const, cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' };
const nue = (): Emprise => { const e = maison('a', rectangle(0, 0, 14, 10), [porte]); return { ...e, label: NOM, batisseur: { ...(e.batisseur as Maison), genre: 'artisan' } }; };

describe('un métier et un train de vie ajoutés au catalogue', () => {
  const { emprises: [habillee], decors } = habillerLesMaisons({ emprises: [nue()], decors: [] as Parameters<typeof habillerLesMaisons>[1]['decors'][number][] }, { emprises: [], decors: [] }, new Set(), rep, augmente, (e, prop) => `${e}-${prop}`);

  it('se lisent au nom de la maison, pendent leur enseigne et se tiennent devant sa porte', () => {
    expect([metierDuNom(NOM, cat), metierDuNom(NOM, augmente)]).toEqual(['logis', 'astrologue']);
    expect((habillee.batisseur as Maison).metier).toBe('astrologue');
    expect(habillee.ajouts).toContainEqual(expect.objectContaining({ type: 'enseigneSuspendue', image: 'metier-livre.svg' }));
    expect(decors.map((d) => d.decor?.id)).toContain('buis-en-pot');
  });
  it('meublent, coupent et dallent la maison', () => {
    const nu = sceneDe(40, [nue()]), scene = { ...nu, emprises: nu.emprises!.map((e) => ({ ...e, batisseur: habillee.batisseur })) }, bati = releverLeBati(scene, decorsDuBati(scene, augmente)), [meublee] = mobilierDOffice(scene, bati, augmente);
    expect(new Set(meublee.meubles().map((m) => m.prop))).toEqual(new Set(['caisse-de-livres', 'outils-muraux']));
    expect(bati.batiments[0].dallage).toBe(true);
    expect(bati.batiments[0].pieces!.length).toBeGreaterThan(2);
  });
  it('ne se désignent que sous le catalogue qui les porte', () => {
    expect([cat, augmente].map((c) => parserSousCatalogue(empriseSchema, habillee, c).success)).toEqual([false, true]);
  });
});
