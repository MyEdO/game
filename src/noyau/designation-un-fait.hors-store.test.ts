/**
 * La désignation, un fait (#4574, #6952) : sur le flux réel, l'option d'un emplacement de carrière au choix et le Sort
 * d'un composant lié se disent EXACTEMENT par le fait `designation`, à la place de leur ligne ; la personne désignée,
 * par `trait-acquis-un-fait.hors-store.test.ts` (C8f). LDB 09 l.34-44 ; CRB 045 l.25 ; LDB 46 l.116
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, MAINS_NUES_DE_TEST, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { skillSlots, talentSlots } from '../engine/careerSlots';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, objetTenu } from '../engine/items/gabarit';
import { entreeDeFait } from '../engine/faits';
import type { Combatant } from '../engine/types';

const source = { book: 'livre-de-base', page: 1 } as const;
const vide = catalogueDeTest({});
const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-du-banc', undefined, vide);
const COMPOSANT = 'composant-du-banc';
const SORT = 'sort-du-banc';

const CATALOGUE = catalogueDeTest({
  'skills.json': [{ id: 'metier', type: 'skills', label: 'Métier', characteristic: 'dexterite', acces: 'avancee', specs: [{ id: 'forgeron', label: 'Forgeron' }], source }],
  'talents.json': [{ id: 'sens-aiguise', type: 'talents', label: 'Sens aiguisé', source, max: null, test: null, specs: [{ id: 'gout', label: 'Goût' }] }],
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière du banc', class: { id: idDeFixtureSousCatalogue('classe', 'classe-du-banc', undefined, vide) }, source }],
  'careerLevels.json': [{
    id: `${CARRIERE}-1`, type: 'careerLevels', label: 'Niveau 1', carriere: { id: CARRIERE }, niveau: 1,
    skills: [{ id: 'metier', choix: true }], talents: [{ id: 'sens-aiguise', choix: true }], trappings: [],
    characteristics: ['dexterite'], statut: { tier: 'bronze', standing: 1 }, source,
  }],
  'spells.json': [{ id: SORT, type: 'spells', label: 'Sort du banc', famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 5, range: null, target: null, duration: null, desc: 'Sort de test.', source }],
  'trappings.json': [MAINS_NUES_DE_TEST, {
    id: COMPOSANT, type: 'trappings', label: 'Composant du banc', accord: 'masculin', categorie: 'trapping', subType: null,
    availability: null, qualities: [], price: null, source, capabilities: { isSpellComponent: true },
  }],
} satisfies LivreDeTest);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CATALOGUE }); });

/** Le héros du banc, de la carrière du banc au Niveau 1. */
const heros = (over: Partial<Combatant> = {}) => combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe', career: CARRIERE, careerLevel: 1, ...over });

describe('l’emplacement de carrière au choix désigné (LDB 09 l.34-44 ; CRB 045 l.25)', () => {
  const niveaux = () => levelsForCareer(CARRIERE, CATALOGUE);

  /** MUTATION : `competence` et `talent` intervertis dans `designerLeCreneau` (`progressionDuHeros.ts`) — rouge. */
  it('C11a — Compétence : `[E(designation creneau competence)]`', () => {
    const h = heros();
    banc.setState({ party: [h] });
    const creneau = skillSlots(niveaux(), 1, CATALOGUE).find((s) => s.needsChoice)!;
    const entrees = capterLesEntrees(banc);
    banc.getState().designerLeCreneau(h.id, creneau.key, { id: 'metier', spec: 'forgeron' });
    expect(entrees).toEqual([entreeDeFait(h, { genre: 'designation', cible: 'h1', camp: 'groupe', valeur: 0, designe: { quoi: 'creneau', competence: { id: 'metier', spec: 'forgeron' } } })]);
  });

  it('C11b — Talent : `[E(designation creneau talent)]`', () => {
    const h = heros();
    banc.setState({ party: [h] });
    const creneau = talentSlots(niveaux(), 1, CATALOGUE).find((s) => s.needsChoice)!;
    const entrees = capterLesEntrees(banc);
    banc.getState().designerLeCreneau(h.id, creneau.key, { id: 'sens-aiguise', spec: 'gout' });
    expect(entrees).toEqual([entreeDeFait(h, { genre: 'designation', cible: 'h1', camp: 'groupe', valeur: 0, designe: { quoi: 'creneau', talent: { id: 'sens-aiguise', spec: 'gout' } } })]);
  });
});

describe('le composant à lier lié à un Sort (LDB 46 l.116)', () => {
  /** MUTATION : `sort` omis du fait (`designerLObjet`, `partyFlow.ts`) — rouge. */
  it('C11 — `designerLObjet(uid, S)` : `[E(designation composant)]`', () => {
    const objet = itemFromTrappingById(COMPOSANT, idsDeTest, undefined, undefined, CATALOGUE)!;
    const h = heros({ spells: [SORT], items: [objet] });
    banc.setState({ party: [h] });
    const entrees = capterLesEntrees(banc);
    banc.getState().designerLObjet(objet.uid, SORT);
    expect(entrees).toEqual([entreeDeFait(h, { genre: 'designation', cible: 'h1', camp: 'groupe', valeur: 0, designe: { quoi: 'composant', objet: objetTenu(objet), sort: { id: SORT } } })]);
  });
});
