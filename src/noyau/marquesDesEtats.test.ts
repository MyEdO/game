import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { marqueDeLEntite, marquesDuCombattant, TEINTE_DE_LA_MARQUE } from './marquesDesEtats';

const SOURCE = { book: 'livre-de-test', page: 1 };
const action = (id: string, run: string, plus: Record<string, unknown> = {}) =>
  ({ id, type: 'actions', label: `Action ${id}`, icon: 'action/viser', surface: 'action', run, coutAction: 'action', rendu: null, ...plus }) as never;

const CATALOGUE = catalogueDeTest({
  'etats.json': [
    { id: 'en-flammes', type: 'etats', label: 'En flammes', marqueCouleur: '#ff7a2a', marqueVisuel: 'feu', marqueSon: { id: 'crepitement' }, source: SOURCE },
    { id: 'hemorragique', type: 'etats', label: 'Hémorragique', marqueCouleur: '#d02828', marqueVisuel: 'saignement', source: SOURCE },
    { id: 'a-terre', type: 'etats', label: 'À terre', couche: true, marqueCouleur: '#b08a5a', source: SOURCE },
  ],
  'psychology.json': [
    { id: 'frenesie', type: 'psychology', label: 'Frénésie', marqueCouleur: '#c0301e', marqueVisuel: 'rage', rendu: null, source: SOURCE },
    { id: 'peur', type: 'psychology', label: 'Peur', resolution: 'etendu', marqueCouleur: '#8a70c0', marqueVisuel: 'effroi', rendu: null, source: SOURCE },
    { id: 'haine', type: 'psychology', label: 'Haine', marqueCouleur: '#a02020', targets: ['groupe'], rendu: null, source: SOURCE },
  ],
  'actions.json': [
    action('visee', 'prendreLaVisee', { marqueCouleur: '#d8c060', marqueVisuel: 'mire' }),
    action('defensive', 'prendreLaDefensive', { marqueCouleur: '#7090b0', marqueVisuel: 'garde' }),
    action('repousse', 'basculerLeModeDeTouche', { modeDeTouche: 'repousse' }),
    action('battement-de-lame', 'basculerLeModeDeTouche', { modeDeTouche: 'battement' }),
    action('posture-tir', 'basculerLaPosture', { stance: 'tirImmobile', coutAction: 'aucun' }),
    action('posture-tas', 'basculerLaPosture', { stance: 'dansLeTas', coutAction: 'aucun' }),
    action('focalisation', 'focaliserLeSort', { marqueVisuel: 'concentration' }),
    action('dissipation-sort', 'dissiperLeSort', { marqueVisuel: 'concentration' }),
  ],
  'talents.json': [{ id: 'distraire', type: 'talents', label: 'Distraire', max: null, test: null, marqueCouleur: '#e8b830', marqueVisuel: 'sursaut', source: SOURCE }],
  'rendus.json': [
    { id: 'sort-arcane', type: 'rendus', label: 'Arcane', couleur: '#9b7bff' },
    { id: 'sort-de-feu', type: 'rendus', label: 'Feu', couleur: '#ff6a2a' },
  ],
  'domains.json': [{ id: 'feu', type: 'domains', label: 'Feu', couleur: '#ff5a2a', rendu: { id: 'sort-de-feu' } }],
  'spells.json': [{
    id: 'cauteriser', type: 'spells', label: 'Cautériser', famille: 'arcane', domain: { id: 'feu' },
    ecole: '', subType: null, cn: null, range: null, target: null, duration: null, desc: '', source: SOURCE,
  }],
});

/** Aucun lanceur en jeu : un sort se teint de son propre Domaine. */
const personne = () => undefined;

/** Les entités des marques de `c`, chacune avec sa perte. */
const entites = (...args: Parameters<typeof marquesDuCombattant>) => marquesDuCombattant(...args).map((m) => [m.id.kind, m.id.id, m.perte]);

describe('marquesDuCombattant — chaque entité qui dure sur un combattant, sa marque en donnée (#3834, #5876)', () => {
  it('ses États : sa valeur, sa teinte, son visuel, la famille de son visuel et son son en boucle, et s’il couche son porteur (#5808)', () => {
    const c = combattantDeTest({ conditions: [{ id: 'en-flammes', value: 1 }, { id: 'hemorragique', value: 3 }, { id: 'a-terre', value: 1 }] });
    expect(marquesDuCombattant(c, null, personne, CATALOGUE)).toEqual([
      { id: { kind: 'etat', id: 'en-flammes' }, valeur: 1, perte: null, couleur: '#ff7a2a', visuel: 'feu', famille: 'flammes', son: expect.objectContaining({ id: 'crepitement' }), couche: false },
      { id: { kind: 'etat', id: 'hemorragique' }, valeur: 3, perte: null, couleur: '#d02828', visuel: 'saignement', famille: 'marques', son: null, couche: false },
      { id: { kind: 'etat', id: 'a-terre' }, valeur: 1, perte: null, couleur: '#b08a5a', visuel: null, famille: null, son: null, couche: true },
    ]);
  });

  it('ses Psychologies actives, une par type, Frénésie comprise : ni la Peur surmontée, ni le Trait ciblé résisté', () => {
    const c = combattantDeTest({ psychState: [
      { type: 'frenesie' }, { type: 'peur', indice: 1 }, { type: 'peur', indice: 2 }, { type: 'haine', active: false },
    ] });
    expect(marquesDuCombattant(c, null, personne, CATALOGUE).map((m) => [m.id.id, m.couleur, m.visuel])).toEqual([['frenesie', '#c0301e', 'rage'], ['peur', '#8a70c0', 'effroi']]);
    expect(entites(combattantDeTest({ psychState: [{ type: 'peur', surmontee: true }, { type: 'haine', active: true }] }), null, personne, CATALOGUE)).toEqual([['psychologie', 'haine', null]]);
  });

  it('ses effets actifs, nommés par leur source, une marque par source, teinte et visuel du Talent qui en déclare (Distrait) ; un effet sans source n’en porte aucune', () => {
    const effet = { label: 'Effet', bonus: 10, duration: { scale: 'rounds' as const, left: 2 } };
    const c = combattantDeTest({ activeEffects: [
      { ...effet, source: { kind: 'sort', id: 'cauteriser' } }, { ...effet, source: { kind: 'sort', id: 'cauteriser' } },
      { ...effet, source: { kind: 'talent', id: 'tir-rapide' } }, { ...effet, source: { kind: 'talent', id: 'distraire' } }, effet,
    ] });
    expect(marquesDuCombattant(c, null, personne, CATALOGUE).map((m) => [m.id.kind, m.id.id, m.couleur, m.visuel])).toEqual([
      ['sort', 'cauteriser', '#ff5a2a', null],
      ['talent', 'tir-rapide', TEINTE_DE_LA_MARQUE, null],
      ['talent', 'distraire', '#e8b830', 'sursaut'],
    ]);
  });

  it('ses postures et concentrations, chacune par l’action qui la prend : Viser, la Défensive, Repousser, les postures de tir, Focaliser et Dissiper teints du Domaine de leur sort', () => {
    const c = combattantDeTest({
      id: 'c', aiming: true, defensiveStance: 'esquive', modeDeTouche: 'repousse',
      focus: { spell: 'cauteriser', dr: 2 }, dispel: { spellId: 'cauteriser', spellCasterId: 'x', total: 1 },
    });
    const marques = marquesDuCombattant(c, { stances: { c: { dansLeTas: true } } }, personne, CATALOGUE);
    expect(marques.map((m) => [m.id.id, m.couleur, m.visuel])).toEqual([
      ['visee', '#d8c060', 'mire'],
      ['defensive', '#7090b0', 'garde'],
      ['repousse', TEINTE_DE_LA_MARQUE, null],
      ['posture-tas', TEINTE_DE_LA_MARQUE, null],
      ['focalisation', '#ff5a2a', 'concentration'],
      ['dissipation-sort', '#ff5a2a', 'concentration'],
    ]);
    expect(marquesDuCombattant(combattantDeTest(), { stances: {} }, personne, CATALOGUE)).toEqual([]);
  });

  it('les pertes de son prochain tour, nommées par leur cause : le tour entier d’une même cause, sinon l’Action et le Mouvement chacun la sienne, sans visuel', () => {
    const stupide = { kind: 'trait' as const, id: 'stupide' };
    expect(marquesDuCombattant(combattantDeTest({ loseNextAction: { ...stupide, cause: 'perdue' }, loseNextMovement: { ...stupide } }), null, personne, CATALOGUE)).toEqual([
      { id: stupide, valeur: 1, perte: 'tour', couleur: TEINTE_DE_LA_MARQUE, visuel: null, famille: null, son: null, couche: false },
    ]);
    const oups = { kind: 'regle' as const, id: 'maladresse-tableau-des-oups' };
    expect(entites(combattantDeTest({ loseNextAction: { ...oups, cause: 'perdue' }, loseNextMovement: stupide }), null, personne, CATALOGUE)).toEqual([['regle', oups.id, 'action'], ['trait', 'stupide', 'mouvement']]);
    expect(entites(combattantDeTest({ loseNextMovement: { kind: 'etat', id: 'a-terre' } }), null, personne, CATALOGUE)).toEqual([['etat', 'a-terre', 'mouvement']]);
    expect(marqueDeLEntite({ kind: 'etat', id: 'a-terre' }, CATALOGUE, { perte: 'mouvement' }).couche, 'une perte ne couche pas son porteur').toBe(false);
  });

  it('un mort ne porte aucune marque ; un combattant Hors de combat garde les siennes', () => {
    const porteur = { conditions: [{ id: 'hemorragique', value: 1 }], psychState: [{ type: 'frenesie' }], aiming: true, loseNextAction: { kind: 'trait' as const, id: 'stupide', cause: 'perdue' as const } };
    expect(marquesDuCombattant(combattantDeTest({ ...porteur, dead: true }), null, personne, CATALOGUE)).toEqual([]);
    expect(entites(combattantDeTest({ ...porteur, conditions: [...porteur.conditions, { id: 'inconscient', value: 1 }] }), null, personne, CATALOGUE)).toEqual([
      ['etat', 'hemorragique', null], ['etat', 'inconscient', null], ['psychologie', 'frenesie', null], ['action', 'visee', null], ['trait', 'stupide', 'action'],
    ]);
  });
});
