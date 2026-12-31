/**
 * Une manœuvre est octroyée par un Trait, quel que soit ce qui le donne (la créature, un Talent, un objet tenu, la station
 * tenue à bord d'un véhicule), s'ouvre par sa Condition, et se compte à son id. Fixtures déclarées au seam des datasets. #7491
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { elanDe, poserLElan } from '../../engine/elan';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { traitsPortes } from '../../engine/talentsPossedes';
import { isFrenzyCapable } from '../../engine/psychology';
import type { Combatant } from '../../engine/types';
import { projeter } from '../../hote/projection';
import { testScene } from '../../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { heroFaceAUnEnnemi, reluDans } from '../combatDeTest.testkit';
import { fileDesGratuites } from './gratuites';
import { availableAttacks } from '../effetsDeManoeuvre';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import { humanizeRefus } from '../codex/refus';
import { attaqueEnCours } from './attaqueEnCours';
import { lancerLAttaque } from '../attaque.testkit';
import { poserLInventaire } from '../../engine/items/pose';

const SOURCE = { book: 'LDB', page: 0 };
const ARME = 'lame-de-test';
const effet = (etat: string) => [{ trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: etat } }] } } }];
const technique = (id: string, label: string, etat: string, plus: object = {}) => ({
  id, type: 'maneuvers', label, kind: 'technique', activation: 'free', coutEnAvantage: 0, ciblage: 'soi', effects: effet(etat), rendu: null, source: SOURCE, ...plus,
});
const attaque = (id: string, label: string, plus: object = {}) => ({
  id, type: 'maneuvers', label, kind: 'morsure', activation: 'free', coutEnAvantage: 1, stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', effects: [], rendu: null, source: SOURCE, ...plus,
});
const nuee = (id: string, label: string, plus: object = {}) => attaque(id, label, { kind: 'vomi', stat: 'capacite-de-tir', defense: 'esquive', ciblage: 'zone', range: { plus: 20 }, blast: { plus: 2 }, ...plus });
const trait = (id: string, manoeuvres: string[], plus: object = {}) => ({ id, type: 'traits', label: id, grantsManeuvers: manoeuvres.map((m) => ({ id: m })), source: SOURCE, ...plus });

poserLeDataset('maneuvers', (livre) => [...livre, ...[
  technique('garde-de-test', 'Garde', 'empoisonne'),
  technique('feinte-de-test', 'Feinte', 'assourdi'),
  technique('coup-de-test', 'Coup de lame', 'empoisonne', { ouverte: { kind: 'has', who: 'caster', what: 'arme', ref: { id: ARME } } }),
  attaque('croc-de-test', 'Croc'),
  attaque('griffe-de-test', 'Griffe'),
  attaque('taille-de-test', 'Taille', { ouverte: { kind: 'has', who: 'caster', what: 'arme', ref: { id: ARME } } }),
  nuee('nuee-facile-de-test', 'Nuée facile', { difficulty: 'facile' }),
  nuee('nuee-de-test', 'Nuée'),
  attaque('cri-de-test', 'Cri', { kind: 'hurlement', stat: undefined, defense: 'resist', ciblage: 'adversairesAutour', range: { plus: 20 } }),
]] as never);
poserLeDataset('traits', (livre) => [...livre, ...[
  trait('figure-de-test', ['garde-de-test', 'croc-de-test']),
  trait('seconde-figure-de-test', ['feinte-de-test', 'griffe-de-test']),
  trait('escrime-de-test', ['coup-de-test', 'taille-de-test']),
  trait('nuees-de-test', ['nuee-facile-de-test', 'nuee-de-test']),
  trait('cri-de-test', ['cri-de-test']),
  trait('fureur-de-test', [], { capabilities: { frenzyCapable: true } }),
]] as never);
poserLeDataset('talents', (livre) => [...livre, { id: 'ecole-de-test', type: 'talents', label: 'École', max: 1, test: null, confereTrait: { id: 'figure-de-test' }, source: SOURCE }] as never);
poserLeDataset('trappings', (livre) => {
  const modele = livre.find((x) => x.categorie === 'melee' && x.damage)!;
  const lame = (id: string, label: string, traits: string[]) => ({ ...modele, id, label, passive: traits.map((t) => ({ op: 'grantTrait', trait: { id: t } })) });
  return [...livre, lame(ARME, 'Lame', ['figure-de-test', 'fureur-de-test']), lame('baton-de-test', 'Bâton', [])] as never;
});
poserLeDataset('stations', (livre) => [...livre, { id: 'banc-de-test', type: 'stations', label: 'Banc', desc: 'Fixture.', passive: [{ op: 'grantTrait', trait: { id: 'figure-de-test' } }], source: SOURCE }] as never);
poserLeDataset('vehicles', (livre) => livre.map((v) => (v.id === 'diligence' ? { ...v, stations: [{ station: { id: 'banc-de-test' } }] } : v)) as never);

let banc: Banc;
let H: Combatant;
let E: Combatant;
const g = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  ({ H, E } = heroFaceAUnEnnemi(banc, testScene()));
  H.traits = [];
  poserLElan(H, 5);
});

/** Donne à `c` la lame et le bâton de fixture, chacun dans son set, la lame en main. */
function armer(c: Combatant): void {
  const [lame, baton] = [ARME, 'baton-de-test'].map((id) => itemFromTrappingById(id, idsDeTest)!);
  poserLInventaire(c, [lame, baton]);
  c.loadouts = [{ id: 'lame', main: lame.uid }, { id: 'baton', main: baton.uid }] as never;
  c.activeLoadoutId = 'lame';
  recomputeLoadout(c);
}
/** Fait prendre à `c`, l'actif, la station du char de fixture. */
const embarquer = (c: Combatant): void => {
  g().battle!.combatants.push(combattantDeTest({ id: 'char', camp: 'groupe', creatureId: 'diligence', bodyShape: 'vehicule', pos: { ...c.pos! } }));
  poser();
  g().prendreLaStation('char', 'banc-de-test');
};
const poser = () => banc.setState({ battle: { ...g().battle! } });
/** Les cases de l'offre `id` de la barre, `[nom, refus]`. */
const cases = (id: string): [string, string | null][] =>
  (projeter(g(), 0, 0, { autres: 0, offres: 100, cibles: 0, gestes: 0, entites: 0 }).combat?.offres?.liste.find((o) => o.id === id)?.candidats ?? []).map((k) => [k.nom, humanizeRefus(k.refus, g().catalogue)]);
const surSoi = () => cases('manoeuvre-sur-soi-gratuite');
const attaques = () => cases('attaque-trait');
const comptes = () => reluDans(g, H).freeAttacksThisTurn ?? {};

describe('la même manœuvre, d’où que vienne son Trait', () => {
  const SOURCES: [string, () => void][] = [
    ['un Trait', () => { H.traits = [{ id: 'figure-de-test' }]; }],
    ['un Talent', () => { H.talents = [...H.talents, { talentId: 'ecole-de-test', times: 1 }]; }],
    ['une arme tenue', () => armer(H)],
    ['une station à bord', () => embarquer(H)],
  ];
  it.each(SOURCES)('%s : la technique se joue et se compte, l’attaque s’offre', (_nom, donner) => {
    expect([surSoi(), attaques()], 'témoin').toEqual([[], []]);
    donner();
    poser();
    expect(surSoi()).toEqual([['Garde', null]]);
    expect(attaques()).toEqual([['Croc', null]]);
    g().manoeuvrerSurSoi('garde-de-test');
    expect(reluDans(g, H).conditions.map((c) => c.id)).toContain('empoisonne');
    expect(comptes()).toEqual({ 'garde-de-test': 1 });
  });

  it.each(SOURCES)('%s : l’attaque gratuite se frappe, au prix de sa manœuvre, comptée à son id', (_nom, donner) => {
    donner();
    poser();
    g().armerLAttaque('croc-de-test');
    cliquerSurLeCombattant(g, E.id, { confirm: true });
    expect(attaqueEnCours(g())?.freeManeuverId).toBe('croc-de-test');
    lancerLAttaque(g());
    g().jetValider('cascade');
    expect(comptes()).toMatchObject({ 'croc-de-test': 1 });
    expect(comptes()).not.toHaveProperty('morsure');
  });

  it('l’arme rengainée ne donne plus rien, ni la Frénésie de son Trait', () => {
    armer(H);
    poser();
    expect([surSoi(), isFrenzyCapable(H, g().catalogue)]).toEqual([[['Garde', null]], true]);
    g().prendreLaPanoplie(H.id, 'baton');
    expect([surSoi(), attaques(), isFrenzyCapable(reluDans(g, H), g().catalogue)]).toEqual([[], [], false]);
  });

  it('le même Trait reçu d’un Talent et d’une arme ne se répète pas ; la gratuite se joue une fois', () => {
    H.talents = [...H.talents, { talentId: 'ecole-de-test', times: 1 }];
    armer(H);
    poser();
    expect(traitsPortes(H, g().catalogue).filter((t) => t.id === 'figure-de-test')).toHaveLength(1);
    expect(surSoi()).toEqual([['Garde', null]]);
    g().manoeuvrerSurSoi('garde-de-test');
    expect(surSoi()).toEqual([]);
  });

  it('deux instances du même Trait ne donnent qu’une attaque gratuite par tour', () => {
    H.traits = [{ id: 'figure-de-test', value: 5 }, { id: 'figure-de-test', value: 8 }];
    poser();
    expect(attaques()).toHaveLength(2);
    expect(surSoi()).toHaveLength(1);
    g().armerLAttaque('croc-de-test');
    cliquerSurLeCombattant(g, E.id, { confirm: true });
    lancerLAttaque(g());
    g().jetValider('cascade');
    expect(attaques()).toEqual([]);
  });
});

describe('la Condition d’ouverture', () => {
  const RAISON = (nom: string) => `${nom} s’ouvre quand le porteur tient l’arme Lame.`;

  it('sans son arme, la manœuvre se montre fermée avec sa raison et ne se joue pas ; l’arme en main l’ouvre', () => {
    H.traits = [{ id: 'escrime-de-test' }];
    armer(H);
    g().prendreLaPanoplie(H.id, 'baton');
    expect(surSoi()).toEqual([['Coup de lame', RAISON('Coup de lame')]]);
    expect(attaques()).toEqual([['Taille', RAISON('Taille')]]);
    g().manoeuvrerSurSoi('coup-de-test');
    expect([comptes(), reluDans(g, H).conditions]).toEqual([{}, []]);
    H = reluDans(g, H);
    H.activeLoadoutId = 'lame';
    recomputeLoadout(H);
    poser();
    expect(surSoi()).toContainEqual(['Coup de lame', null]);
    expect(attaques()).toContainEqual(['Taille', null]);
  });

  it('armée puis fermée, l’attaque se refuse au clic avec sa raison, sans prendre l’Action', () => {
    H.traits = [{ id: 'escrime-de-test' }];
    armer(H);
    poser();
    g().armerLAttaque('taille-de-test');
    g().prendreLaPanoplie(H.id, 'baton');
    const avant = elanDe(reluDans(g, H));
    banc.setState({ battle: { ...g().battle!, action: null, selectedAttack: 'taille-de-test' } });
    cliquerSurLeCombattant(g, E.id, { confirm: true });
    expect([attaqueEnCours(g()) ?? null, g().battle!.acted, elanDe(reluDans(g, H))]).toEqual([null, false, avant]);
  });

  it('l’IA ne met pas à sa file une attaque fermée', () => {
    E.traits = [{ id: 'escrime-de-test' }, { id: 'seconde-figure-de-test' }];
    poserLElan(E, 5);
    const file = () => fileDesGratuites({ scene: g().scene, battle: g().battle! }, E, g().catalogue).melee;
    expect(file()).not.toContain('taille-de-test');
    expect(file()).toContain('griffe-de-test');
    armer(E);
    expect(file()).toContain('taille-de-test');
  });
});

describe('le compteur des gratuites, à l’id de la manœuvre', () => {
  it('deux techniques gratuites différentes se jouent chacune une fois par tour', () => {
    H.traits = [{ id: 'figure-de-test' }, { id: 'seconde-figure-de-test' }];
    poser();
    expect(surSoi().map(([nom]) => nom)).toEqual(['Garde', 'Feinte']);
    g().manoeuvrerSurSoi('garde-de-test');
    expect(surSoi().map(([nom]) => nom)).toEqual(['Feinte']);
    g().manoeuvrerSurSoi('feinte-de-test');
    expect(surSoi()).toEqual([]);
    expect(comptes()).toEqual({ 'garde-de-test': 1, 'feinte-de-test': 1 });
  });

  it('deux attaques de la même sorte se comptent à part', () => {
    H.traits = [{ id: 'figure-de-test' }, { id: 'seconde-figure-de-test' }];
    poser();
    g().armerLAttaque('croc-de-test');
    cliquerSurLeCombattant(g, E.id, { confirm: true });
    lancerLAttaque(g());
    g().jetValider('cascade');
    poserLElan(reluDans(g, H), 5);
    expect(availableAttacks(g().scene, reluDans(g, H), g().battle!, g().catalogue).flatMap((o) => o.freeManeuverId ?? [])).toEqual(['griffe-de-test']);
  });

  it('l’attaque immédiate se lance par sa clé et se compte', () => {
    H.traits = [{ id: 'cri-de-test' }];
    poser();
    expect(cases('attaque-zone')).toEqual([['Cri', null]]);
    g().lancerLAttaqueDeZone('cri-de-test');
    expect(comptes()).toEqual({ 'cri-de-test': 1 });
    poserLElan(reluDans(g, H), 5);
    expect(cases('attaque-zone')).toEqual([]);
  });
});

describe('la Difficulté du Test de l’attaquant, en donnée', () => {
  it.each([['nuee-facile-de-test', 'facile'], ['nuee-de-test', 'intermediaire']])('%s → %s', (id, difficulte) => {
    H.traits = [{ id: 'nuees-de-test' }];
    poser();
    g().armerLAttaque(id);
    cliquerSurLeCombattant(g, E.id, { confirm: true });
    const etape = g().pendingCascade!.participants[0];
    expect([etape.kind, etape.difficulty]).toEqual(['manoeuvre', difficulte]);
  });
});
