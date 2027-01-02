/** L'écran d'un choix important (`src/hote/presentation.ts`) : ce qu'un dieu, un Domaine, une Entreprise y disent d'eux. MyEdO/game#6587 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { presentationDeLEntree, presenteeDeLaRef, sortPresente, type EntreePresentee } from '../noyau/index';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { COUCHES_DE_PAYSAGE } from '../data/schemas/paysages';
import { achatPresente, enRang, presentationDuChoix, presentationDuProdige, presentationDuSort } from './presentation';
import { boutonDeGeste, puce, type Bouton } from './elements';

const cat = catalogueDuProcessus();
const vue = (collection: EntreePresentee['collection'], id: string) => presentationDuChoix({ collection, id }, cat)!;
const ids = (e: ReturnType<typeof vue>) => e.elements.map((x) => x.id);

describe('ce qu’un choix important montre', () => {
  it.each(['gods', 'domains', 'lieuxServices'] as const)('%s : chaque entrée présentée a sa gravure, sa question, son propos et son geste, à un rang à elle', (collection) => {
    const presentees = collectionDuCatalogue(collection, cat).filter((x) => 'presentation' in x && x.presentation);
    expect(presentees.length).toBeGreaterThan(5);
    const rangs = presentees.map((x) => x.presentation!.rang);
    expect(new Set(rangs).size).toBe(rangs.length);
    for (const x of presentees) {
      expect(ids(vue(collection, x.id)), x.id).toEqual(expect.arrayContaining(['gravure', 'question', 'propos', 'engager']));
      expect(Object.keys(COUCHES_DE_PAYSAGE), x.id).toContain(x.presentation!.gravure);
    }
  });

  it('aucun dieu qu’un Talent de Prière fait servir, aucun Domaine qu’un Talent fait étudier n’est sans écran', () => {
    const sans = (['gods', 'domains'] as const).flatMap((c) => collectionDuCatalogue(c, cat).filter((x) => !x.presentation && (c === 'domains' || ('miracles' in x && x.miracles.length > 0))).map((x) => x.id));
    expect(sans).toEqual([]);
  });

  it('un dieu dit ses Bénédictions, ses Miracles et ce qu’il punit ; un aspect, de quel dieu il est un visage, à son écu', () => {
    expect(ids(vue('gods', 'sigmar'))).toEqual(expect.arrayContaining(['sous', 'prodiges/blessings', 'prodiges/miracles', 'interdits']));
    const miracles = vue('gods', 'sigmar').elements.find((x) => x.id === 'prodiges/miracles');
    expect(miracles?.type === 'entite' && [miracles.nom, miracles.elements.length, miracles.elements[6]]).toEqual(['Ses 7 Miracles', 7, puce('reste', 'et 1 autre', null)]);
    const aspect = vue('gods', 'ranald-le-joueur');
    expect(aspect.elements.find((x) => x.id === 'sous')).toMatchObject({ texte: 'Un visage de Ranald' });
    expect(aspect.blason).toEqual(vue('gods', 'ranald').blason);
  });

  it('une Entreprise dit ce qu’elle coûte, ce qu’elle rapporte et de quoi l’on y vit', () => {
    const taverne = collectionDuCatalogue('lieuxServices', cat).find((x) => x.presentation?.rang === 1)!;
    expect(ids(vue('lieuxServices', taverne.id))).toEqual(expect.arrayContaining(['fait/cout', 'fait/depart', 'fait/sommet', 'metiers']));
  });
});

describe('la race, la carrière et le signe se présentent', () => {
  const peuples = new Set<string>(collectionDuCatalogue('races', cat).map((r) => r.id));
  it.each([
    ['species', collectionDuCatalogue('species', cat).filter((s) => peuples.has(s.refChar.id))], ['careers', collectionDuCatalogue('careers', cat)], ['stars', collectionDuCatalogue('stars', cat)],
  ] as const)('%s : chaque entrée a sa gravure et son geste', (collection, entrees) => {
    for (const { id } of entrees) {
      expect(ids(vue(collection, id)), id).toEqual(expect.arrayContaining(['gravure', 'question', 'engager']));
      expect(COUCHES_DE_PAYSAGE, id).toHaveProperty(presentationDeLEntree({ collection, id }, cat)!.gravure);
    }
  });
});

describe('un sort ou une Prière à apprendre', () => {
  const lanceur = (talentId: string, spec: string) => combattantDeTest({ talents: [{ talentId, spec, times: 1 }] });
  const apprendre = (id: string, h: ReturnType<typeof lanceur>) => presentationDuSort(sortPresente(entreeDe('spells', id, cat)!, h, cat), cat);
  const de = (e: ReturnType<typeof apprendre>, id: string) => e.elements.find((x) => x.id === id);
  it('dit son nom, sa portée, sa cible, sa durée et son effet, devant la gravure de qui l’accorde', () => {
    const benediction = apprendre('benediction-de-bataille', lanceur('beni', 'sigmar'));
    expect([benediction.id, benediction.nom]).toEqual(['presentation/prieres', 'Bénédiction de Bataille']);
    expect(benediction.elements.filter((x) => x.type === 'puce').map((x) => [x.libelle, x.valeur])).toEqual([['Portée', '6 mètres'], ['Cible', '1 cible'], ['Durée', '6 Rounds']]);
    expect(de(benediction, 'texte/0')).toBeDefined();
    expect(de(benediction, 'gravure')).toMatchObject({ paysage: [entreeDe('gods', 'sigmar', cat)!.presentation!.gravure] });
  });
  it('un sort de Magie mineure, que nul Domaine n’accorde, s’étudie', () => {
    const alerte = apprendre('alerte', lanceur('magie-mineure', ''));
    expect([alerte.id, de(alerte, 'gravure')]).toEqual(['presentation/sorts', expect.objectContaining({ paysage: ['classe-etude'] })]);
  });
});

describe('ce que l’avancement y ajoute', () => {
  const achat: Bouton = { ...boutonDeGeste('acheter', 'Apprendre', { verbe: 'fixture', args: [] } as never, null), detail: '100 PX' };
  it('le Talent et la Compétence qui engagent un dieu ou un Domaine ouvrent son écran, à leur prix', () => {
    expect(achatPresente(achat, 'talents', { id: 'beni', spec: 'sigmar' }, cat).presentation).toMatchObject({ id: 'presentation/gods/beni', nom: 'Sigmar', elements: expect.arrayContaining([puce('fait/prix', entreeDe('talents', 'beni', cat)!.label, '100 PX')]) });
    const vent = entreeDe('domains', 'feu', cat)!;
    expect(presenteeDeLaRef('talents', { id: 'magie-des-arcanes', spec: 'feu' }, cat)).toEqual({ presentee: { collection: 'domains', id: 'feu' } });
    expect(achatPresente(achat, 'skills', { id: 'focalisation', spec: 'feu' }, cat).presentation?.nom).toBe(vent.label);
  });

  it('un achat qui n’engage rien reste une ligne', () => {
    expect(achatPresente(achat, 'talents', { id: 'affable' }, cat)).toBe(achat);
    expect(achatPresente(achat, 'skills', { id: 'langue', spec: 'bataille' }, cat)).toBe(achat);
  });

  it('le dieu déjà prié vient devant, puis le rang de la donnée, puis ce qui n’a pas d’écran', () => {
    const o = (id?: string) => ({ presentee: id ? { collection: 'gods' as const, id } : undefined, id });
    expect(enRang([o(), o('morr'), o('sigmar'), o('shallya')], cat, [{ collection: 'gods', id: 'shallya' }]).map((x) => x.id)).toEqual(['shallya', 'sigmar', 'morr', undefined]);
  });
});

describe('l’écran d’un petit prodige à apprendre (ADE3 79 l.13)', () => {
  const ecrans = collectionDuCatalogue('petitsProdiges', cat).map((p) => ({ p, elements: presentationDuProdige(p, cat).elements }));
  it('chacun montre un dessin et une gravure, et dit ce qu’il fait sans identifiant ni trou', () => {
    const textes = ecrans.map(({ p, elements }) => {
      const de = (type: string) => elements.filter((e) => e.type === type);
      expect([de('paysage').length, de('icone').length], p.id).toEqual([1, 1]);
      const dit = JSON.stringify(elements.filter((e) => e.id !== 'question' && e.id !== 'engager' && e.type !== 'paysage' && e.type !== 'icone'));
      expect(dit, p.id).not.toMatch(/undefined|NaN|[{]\w+[}]/);
      return dit;
    });
    expect(textes.length).toBeGreaterThan(0);
    expect(new Set(textes).size).toBe(textes.length);
  });
});
