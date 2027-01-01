/**
 * IDENTITÉ d'un état `heros` à l'affichage (EDO 16 l.37-52, #686) : le couple espèce × sexe du héros
 * se FIGE à sa désignation (EDO 16 l.39, choix `designationHeros.heros`) ; `identitesResolues` y lit la ligne,
 * `nommer` substitue ses repères dans une prose de paquet. Chemin réel : Effet `designerHeros`, puis le
 * choix du héros au noyau.
 */
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { createHero } from '../../engine/character';
import { emptyNarratif } from './campaignNarratif';
import { coupleDIdentite, identitesDe, identitesResolues, nommer } from './identites';
import { narratifSchema, type NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { runFlow } from '../effets/effets';
import { newDraft, withSpecies } from '../creation/tiragesDuBrouillon';
import { brouillonAuxJets } from '../creation/remplir.testkit';
import type { RemplacantEngage } from '../creation/engagement';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { emptyScene } from './sceneNeuve';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

const P27 = { book: 'ennemi-dans-l-ombre', page: 27, note: 'EDO 16 l.39-50' } as const;
const L127 = { book: 'ennemi-dans-l-ombre', page: 27, note: 'EDO 16 l.52' } as const;

const narratif = (): NarratifBlock => ({
  ...emptyNarratif(),
  etats: [{
    id: 'sosie', label: 'Le sosie', source: { book: 'ennemi-dans-l-ombre', page: 26, note: 'EDO 16 l.17' },
    forme: {
      kind: 'membre',
      identite: {
        ancres: ['Kastor', 'Lieberung'],
        reperes: [{ id: 'nom', fragment: 'Lieberung' }, { id: 'salutation', fragment: 'Cher Herr Lieberung' }, { id: 'complet', fragment: 'Kastor Lieberung' }],
        lignes: [
          { race: 'humain', sex: 'M', valeurs: [{ repere: 'nom', value: 'Lieberung', source: P27 }, { repere: 'salutation', value: 'Cher Herr Lieberung', adapteDe: L127 }, { repere: 'complet', value: 'Kastor Lieberung', source: P27 }] },
          { race: 'nain', sex: 'F', valeurs: [{ repere: 'nom', value: 'Linkassniz', adapteDe: L127 }, { repere: 'salutation', value: 'Chère Frau Linkassniz', adapteDe: L127 }, { repere: 'complet', value: 'Kallar Linkassniz', source: P27 }] },
        ],
      },
    },
  }],
});

const heros = (id: string, speciesId: string, sex?: 'M' | 'F') =>
  ({ ...createHero({ idNeuf: idsDeTest, speciesId, careerId: 'soldat', label: id, seed: 7, ...(sex ? { apparence: { sex } } : {}) }, cat), id });
/** L'engagement d'un brouillon complet de l'espèce `speciesId` et du sexe `sex`, sous l'id `id`. */
const engageDe = (id: string, speciesId: string, sex: 'M' | 'F'): RemplacantEngage => {
  const d = brouillonAuxJets(withSpecies(newDraft(7, cat), speciesId), 'presentation', cat);
  return { brouillon: { ...d, label: id, apparence: { ...d.apparence, sex } }, id };
};

const get = () => banc.getState();
const enVigueur = () => identitesResolues(get());

/** Charge le paquet, pose le groupe, puis désigne `heroId` par l'Effet `designerHeros`. */
function designer(party: ReturnType<typeof heros>[], heroId?: string) {
  const s = emptyScene('scene-test', 4, 4); s.id = 'sc'; s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  banc.setState({ campaignNarratif: null, scene: null, etats: {}, identitesFigees: {}, pendingDesignationHeros: null, net: { ...get().net, mode: 'local' } });
  get().chargerLeProjet({ scenes: [s], entryId: 'sc', narratif: narratif(), projet: null });
  banc.setState({ party });
  if (heroId === undefined) return;
  runFlow(get, banc.setState, { kind: 'effet', effet: { type: 'designerHeros', etat: 'sosie' } });
  get().fenetreChoisir('designationHeros', 'heros', heroId);
}

const LETTRE = '*Cher Herr Lieberung,*\n\nKastor Lieberung, dernier des Lieberung. Mon cher Herr Kuftsos.';

describe('identitesResolues + nommer — le paquet suit le héros désigné', () => {
  it('le narratif de ce test PARSE', () => {
    expect(parserSousCatalogue(narratifSchema, narratif(), cat).success).toBe(true);
  });

  it('naine désignée : « Kastor Lieberung » devient « Kallar Linkassniz », le reste de la lettre suit', () => {
    designer([heros('h1', 'humains-reiklander', 'M'), heros('h2', 'nains', 'F')], 'h2');
    expect(get().identitesFigees.sosie).toEqual({ espece: 'nain', sexe: 'F' });
    expect(nommer(LETTRE, enVigueur())).toBe('*Chère Frau Linkassniz,*\n\nKallar Linkassniz, dernier des Linkassniz. Mon cher Herr Kuftsos.');
  });

  it('humain désigné : le texte est identique à l’octet', () => {
    designer([heros('h1', 'humains-reiklander', 'M')], 'h1');
    expect(nommer(LETTRE, enVigueur())).toBe(LETTRE);
  });

  it('non désigné : verbatim', () => {
    designer([heros('h2', 'nains', 'F')]);
    expect(enVigueur().table.size).toBe(0);
    expect(nommer(LETTRE, enVigueur())).toBe(LETTRE);
  });

  it('héros sans sexe d’apparence : aucun couple figé, verbatim', () => {
    designer([heros('h2', 'nains')], 'h2');
    expect(get().etats.sosie).toBe('h2');
    expect(get().identitesFigees.sosie).toBeUndefined();
    expect(nommer(LETTRE, enVigueur())).toBe(LETTRE);
  });

  it('« Mon cher Herr Kuftsos » reste intact : seul un repère se substitue', () => {
    designer([heros('h2', 'nains', 'F')], 'h2');
    expect(nommer('Mon cher Herr Kuftsos', enVigueur())).toBe('Mon cher Herr Kuftsos');
  });

  it('un sosie MORT garde son identité', () => {
    designer([heros('h2', 'nains', 'F')], 'h2');
    banc.setState({ party: get().party.map((h) => ({ ...h, dead: true })) });
    expect(nommer('Kastor Lieberung', enVigueur())).toBe('Kallar Linkassniz');
  });

  it('le désigné REMPLACÉ dans le groupe : le nom reste celui figé à la désignation', () => {
    designer([heros('h1', 'humains-reiklander', 'M'), heros('h2', 'nains', 'F')], 'h2');
    get().remplacerLeHeros('h2', engageDe('h3', 'humains-reiklander', 'M'));
    expect(nommer('Kastor Lieberung', enVigueur())).toBe('Kallar Linkassniz');
  });

  it('le désigné renvoyé puis RECRUTÉ réédité (même id, autre espèce et sexe) : le nom reste celui figé à la désignation', () => {
    designer([heros('h2', 'nains', 'F')], 'h2');
    get().renvoyerLeHeros('h2');
    get().recruterLeHeros(engageDe('h2', 'humains-reiklander', 'M'));
    expect(get().party.map((h) => [h.id, h.species]), 'témoin : recruté réédité').toEqual([['h2', 'humains-reiklander']]);
    expect(nommer('Kastor Lieberung', enVigueur())).toBe('Kallar Linkassniz');
  });

  it('aucune ligne pour le couple figé : verbatim', () => {
    designer([heros('h3', 'ogres', 'M')], 'h3');
    expect(nommer(LETTRE, enVigueur())).toBe(LETTRE);
  });
});

describe('nommer — le motif', () => {
  it('le repère le plus long l’emporte, quel que soit l’ordre de déclaration', () => {
    const ids = identitesDe(new Map([['Herr Lieberung', 'Frau Linkassniz'], ['Herr Lieberung von Middenheim', 'Frau Linkassniz de Karak Hirn']]));
    expect(nommer('Herr Lieberung von Middenheim', ids)).toBe('Frau Linkassniz de Karak Hirn');
  });

  it('un repère ne se substitue qu’en mot entier (bornes Unicode)', () => {
    const ids = identitesDe(new Map([['Lieberung', 'Linkassniz']]));
    expect(nommer('Lieberungs Lieberungé ÉLieberung Lieberung.', ids)).toBe('Lieberungs Lieberungé ÉLieberung Linkassniz.');
  });

  it('une seule passe : une valeur insérée n’est jamais relue', () => {
    const ids = identitesDe(new Map([['Kastor Lieberung', 'Kastelle Lieberung'], ['Lieberung', 'Lieberung de Middenheim']]));
    expect(nommer('Kastor Lieberung', ids)).toBe('Kastelle Lieberung');
  });
});

it('lit la race de la même identité dans chaque catalogue privé', () => {
  const espece = entreeDe('species', 'humains-reiklander', cat)!;
  const humain = catalogueDeTest({ 'species.json': [{ ...espece, refChar: { id: 'humain' } }] });
  const nain = catalogueDeTest({ 'species.json': [{ ...espece, refChar: { id: 'nain' } }] });
  const porteur = { species: espece.id, appearance: { sex: 'F' } } as const;
  expect(coupleDIdentite(porteur, humain)).toEqual({ espece: 'humain', sexe: 'F' });
  expect(coupleDIdentite(porteur, nain)).toEqual({ espece: 'nain', sexe: 'F' });
  expect(coupleDIdentite(porteur, humain)).toEqual({ espece: 'humain', sexe: 'F' });
});
