/**
 * La progression achetée, un fait (#4574, #6845) : sur le flux réel, la dépense de PX se dit par le fait `px` que pose
 * sa seule couture (`depenserPx`), le prix du tuteur par le fait `argent` de `payerLePrix` (#6850), et ce qui est acquis
 * par le fait `acquis`, à la place de leur ligne. LDB 46 l.14-20 ; LDB 23 l.64-70 ; CRB 048 l.224-226 ; LDB 73 l.19, l.23
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc } from './banc.testkit';
import { catalogueDeTest, MAINS_NUES_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, objetTenu } from '../engine/items/gabarit';
import { entreeDeFait, faitDAcquis, faitDePx } from '../engine/faits';
import { nomDe } from '../engine/nom';
import { fixtureText } from '../i18n/fixtureText';
import type { Combatant, ItemInstance } from '../engine/types';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { pratiquer } from './interlude.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;
const TALENT_ARCANE = 'talent-arcane-du-banc';
const SORT = 'sort-du-banc';
const PROTHESE = 'prothese-du-banc';

const CATALOGUE = catalogueDeTest({
  'talents.json': [{ id: TALENT_ARCANE, type: 'talents', label: 'Arcanes du banc', source, max: null, specs: [], combat: { castingKind: 'arcane', apprentissage: { offerts: 0, cout: 100, pas: 100, tranche: { bonusOf: 'intelligence' } } } }],
  'spells.json': [{ id: SORT, type: 'spells', label: 'Sort du banc', famille: 'arcane', cn: 5, range: null, target: null, duration: null, desc: 'Sort de test.', source }],
  'trappings.json': [MAINS_NUES_DE_TEST, {
    id: PROTHESE, type: 'trappings', label: 'Prothèse du banc', accord: 'feminin', categorie: 'trapping', subType: null,
    availability: null, qualities: [], price: null, source, prosthesisTraining: [{ px: 100, label: 'Palier du banc', grants: 'all' }],
  }],
  'reglesOptionnelles.json': [{ type: 'reglesOptionnelles', id: 'depense-px-entre-aventures', label: 'PX dépensés entre les aventures seulement', citation: 'LDB 06 l.589', group: 'Avancement', kind: 'flag', default: false }],
} satisfies LivreDeTest);

/** Le héros du banc, ses PX et ses objets. */
const heros = (over: Partial<Combatant> = {}) => combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe', xp: 300, ...over });
const H = { cible: 'h1', camp: 'groupe' } as const;
const prothese = (over: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(PROTHESE, idsDeTest, undefined, undefined, CATALOGUE)!, equipped: true, ...over });

describe('l’achat d’un Sort (LDB 46 l.14-20)', () => {
  /** MUTATION : `depenserPx` n'émet plus son fait `px` (`progressionDuHeros.ts`) — rouge. */
  it('C12 — `acheterLeSort(S)`, 100 PX : `[E(px −100, sous le Sort), E(acquis sort)]`', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
    const h = heros({ talents: [{ talentId: TALENT_ARCANE, times: 1 }] });
    banc.setState({ party: [h], battle: null });
    const entrees = capterLesEntrees(banc);
    banc.getState().acheterLeSort(h.id, SORT);
    expect([banc.getState().party[0].xp, entrees]).toEqual([200, [
      entreeDeFait(h, { genre: 'px', ...H, valeur: -100 }, { entite: { kind: 'sort', id: SORT } }),
      entreeDeFait(h, { genre: 'acquis', ...H, valeur: 1, acquis: { quoi: 'sort', sort: { id: SORT } } }),
    ]]);
  });
});

describe('l’entraînement d’une prothèse (LDB 73 l.19, l.23)', () => {
  it('le palier acheté : `[E(px −100), E(acquis palier)]`', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
    const objet = prothese();
    const h = heros({ items: [objet] });
    banc.setState({ party: [h], battle: null });
    const entrees = capterLesEntrees(banc);
    banc.getState().entrainerLaProthese(objet.uid);
    expect(entrees).toEqual([
      entreeDeFait(h, faitDePx(h, -100)),
      entreeDeFait(h, faitDAcquis(h, { quoi: 'palier', objet: objetTenu(objet), palier: fixtureText('Palier du banc') }, false)),
    ]);
  });

  /** MUTATION : `depenserPx` émet son fait `px` à écart nul (`progressionDuHeros.ts`) — rouge. */
  it('C21 — la prothèse déjà entraînée : aucune entrée, le refus posé', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
    const objet = prothese({ prosthesisTrained: true });
    const h = heros({ items: [objet] });
    banc.setState({ party: [h], battle: null });
    const entrees = capterLesEntrees(banc);
    banc.getState().entrainerLaProthese(objet.uid);
    expect([entrees, banc.getState().refus?.raison]).toEqual([[], { motif: 'prosthesisTrained', qui: 'Hardi', objet: 'Prothèse du banc' }]);
  });
});

describe('l’Apprentissage particulier sans Test (CRB 048 l.224-226)', () => {
  const TALENT = 'talent-du-tuteur';
  const APPRENDRE = 'apprendre-du-banc';
  const livre = {
    'talents.json': [{ id: TALENT, type: 'talents', label: 'Talent du tuteur', max: 3, specs: [], source }],
    'activities.json': [{ id: APPRENDRE, type: 'activities', label: 'Apprendre du banc', icon: 'navigation/compendium', contexts: ['interlude'], source: { book: 'core-rulebook-5e', page: 1 }, temps: { activites: 1 }, flow: { kind: 'effet', effet: { type: 'apprendreLeTalent' } } }],
    'calendarPhases.json': [{ id: 'aube', type: 'calendarPhases', seuil: 300, label: 'Aube', icon: 'temps/aube' }],
    'reglesOptionnelles.json': [...REGLES_DES_FLUX,
      { type: 'reglesOptionnelles', id: 'interlude-actif', label: 'Entre deux aventures', citation: 'LDB 21 l.108', group: 'Activités', kind: 'flag', default: true }],
    'trappings.json': [MAINS_NUES_DE_TEST, {
      id: 'bourse', type: 'trappings', label: 'Bourse du banc', accord: 'feminin', categorie: 'trapping', subType: null,
      availability: null, price: null, qualities: [], source,
    }],
  } satisfies LivreDeTest;
  const catalogue = catalogueDeTest(livre);

  /** MUTATION : `payerLePrix` n'émet plus son fait `argent` (`bourseFlow.ts`) — rouge. */
  it('C13 — le Talent appris, le tuteur à 240 sous : `[E(argent −240), geste, E(px Δ), E(acquis talent horsCarriere)]`', () => {
    const banc = ouvrirLeBanc({ catalogue, desFixes: true });
    const h = withBourseMoney(heros({ progression: '5e', xp: 2000 }), fromBrass(5000), idsDeTest, catalogue);
    banc.setState({ party: [h], battle: null, bank: [], pendingOrders: [], pendingCascade: null, journal: [] });
    banc.setState({ interlude: { semaines: 1, phase: 'activities', perHero: { [h.id]: { left: 2, granted: 2, revenueBrass: 0 } } } });
    pratiquer(banc.getState, h.id, APPRENDRE, { talentId: TALENT });
    const entrees = capterLesEntrees(banc);
    avanceEtapeCascade(() => banc.getState(), poseSurDeNonTombe(20));
    const src = { entite: { kind: 'activite', id: APPRENDRE } } as const;
    const dxp = (banc.getState().party[0].xp ?? 0) - 2000;
    // La première entrée est la pose du dé du tuteur (`valeurLieeDe`), qui précède la résolution.
    expect([dxp < 0, toBrass(bourseOf(banc.getState().party[0])), entrees]).toEqual([true, 5000 - 240, [
      { sorte: 'dePose', nom: null, des: { n: 4, sides: 10 }, roll: 20 },
      entreeDeFait(h, { genre: 'argent', ...H, valeur: -240 }, src),
      { sorte: 'geste', acteur: { id: h.id, nom: nomDe(h) }, geste: { verbe: 'accepterLOffre', offre: 'Apprendre du banc' } },
      entreeDeFait(h, { genre: 'px', ...H, valeur: dxp }, src),
      entreeDeFait(h, { genre: 'acquis', ...H, valeur: 1, acquis: { quoi: 'talent', talent: { id: TALENT } }, horsCarriere: true }, src),
    ]]);
  });
});
