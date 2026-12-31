/**
 * Les ops que les Sorts de magie noire demandent, jouées par des Sorts de fixture : le Test avant un acte hostile ou un tour, l'armure
 * détruite, le Vol de vie du maximum, les Traits psychologiques partagés, le Test aux deux bouts d'une téléportation, l'épreuve
 * d'option manquée et le Sort ouvert au choix. TOS 28 ; EDOC 104 l.25 ; #7492
 */
import { describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { drDuJetDeFocalisation } from '../engine/testDeMagie';
import { testAvantLHostilite } from '../engine/ops/contexte';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { enSequence, feuilleDOps, incanterEnCombat, ouvrirLeCombatDeSorts, sortEnCombat } from './incantationEnCombat.testkit';
import { poserLesSorts } from './sortDeTest.testkit';
import { incantationEnCours } from './etapeDIncantation';

const RIEN = enSequence();
const CALME = { id: 'calme' };
const INSTANT = { duration: { kind: 'instant' } };
const surLaCible = (...ops: object[]) => feuilleDOps('target', ...ops);

const CHARME = sortEnCombat('charme', surLaCible({ op: 'testDAgir', tests: [{ skill: CALME, difficulty: 'difficile' }], contre: 'auteur', echec: [{ op: 'condition', id: { id: 'surpris' } }] }));
const LIEN = sortEnCombat('lien', surLaCible({ op: 'testDAgir', tests: [{ skill: CALME, difficulty: 'complexe' }], contre: 'lunLAutre', echec: [{ op: 'condition', id: { id: 'surpris' } }] }));
const TRAIT = sortEnCombat('trait', RIEN, { missile: true, damage: 6, ...INSTANT });
const SOUS_LE_JOUG = { op: 'testDAgir', tests: [{ skill: CALME, difficulty: 'tresDifficile' }], echec: [{ op: 'loseTurn' }] };
const JOUG = sortEnCombat('joug', surLaCible(SOUS_LE_JOUG));
const DOMAINE_DU_JOUG = sortEnCombat('domaine-du-joug', feuilleDOps('caster', { op: 'zone', shape: 'disc', who: { kind: 'relation', who: 'target', is: 'adversaire' }, perRound: feuilleDOps('target', { ...SOUS_LE_JOUG, durationRounds: 1 }) }),
  { target: { kind: 'area', span: 'diameter', metres: 12 } });
const RONGE = sortEnCombat('ronge', surLaCible({ op: 'damageArmour', bypass: 'nonMagic', detruit: true }), INSTANT);
const VOLE = sortEnCombat('vole', surLaCible({ op: 'lifeSteal', num: 1, den: 2, maximum: true }), { missile: true, damage: 6, bypass: 'all', ignoreBE: true, ...INSTANT });
const PARTAGE = sortEnCombat('partage', surLaCible({ op: 'partagerLesTraitsPsy' }));
const VOL = sortEnCombat('vol', feuilleDOps('caster', { op: 'teleport', metres: 20, auxDeuxBouts: { radiusM: 4,
  test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', when: { kind: 'compare', subject: { who: 'target', field: 'size' }, op: '<=', value: 3 } }, echec: [{ op: 'condition', id: { id: 'a-terre' } }] } }),
{ target: { kind: 'self' }, ...INSTANT });
const PAROLE = sortEnCombat('parole', RIEN, { missile: true, damage: 2, ...INSTANT, surincantation: [{ options: [{ id: 'plus', label: 'Plus', dr: 0,
  epreuve: { test: { characteristic: 'intelligence', difficulty: 'intermediaire' }, valeursDuSort: { damage: 12 }, echec: feuilleDOps('caster', { op: 'condition', id: { id: 'aveugle' } }) } }] }] });
const DON = sortEnCombat('don', feuilleDOps('caster', { op: 'sortOuvert', auChoix: true, canal: { id: 'dhar' } }), { target: { kind: 'self' }, duration: { kind: 'rounds', value: 9 } });

const CAPE = sortEnCombat('cape', feuilleDOps('caster', { op: 'drDeFocalisationDouble', domains: ['dhar'] }), { target: { kind: 'self' } });
const [DU_DHAR, DU_FEU] = ['dhar', 'feu'].map((id) => sortEnCombat(`du-${id}`, RIEN, { domain: { id } })) as [EntreeVivante<SpellData>, EntreeVivante<SpellData>];

const SORTS = [CHARME, LIEN, TRAIT, JOUG, DOMAINE_DU_JOUG, RONGE, VOLE, PARTAGE, VOL, PAROLE, DON, CAPE, DU_DHAR, DU_FEU];
const ouvrir = (cible: SurchargeDeCombattant = {}, autres: Combatant[] = [], lanceur: SurchargeDeCombattant = {}) => ouvrirLeCombatDeSorts(SORTS, cible, autres, { lanceur });
const pertes = (c: Combatant) => c.wounds.max - c.wounds.current;
const a = (c: Combatant, etat: string) => c.conditions.some((x) => x.id === etat);

describe('Le Test avant un acte hostile (TOS 28 l.13, l.190)', () => {
  poserLesSorts(...SORTS);
  /** Le lanceur incante TRAIT sur sa cible, le Test d'abord jeté à `de` ; vrai si l'Incantation s'ouvre. */
  function nuire(banc: Banc, de: number): [string[], boolean] {
    const jeu = banc.getState;
    banc.setState((e) => ({ battle: { ...e.battle!, acted: false } }));
    jeu().incanterLeSort('lanceur', TRAIT.id);
    cliquerSurLeCombattant(jeu, 'cible', { confirm: true });
    const vues: string[] = [];
    while (jeu().pendingCascade && !incantationEnCours(jeu())) vues.push(String(avanceEtapeCascade(jeu, () => de)));
    banc.jusquA((e) => !!incantationEnCours(e), 5);
    return [vues, !!incantationEnCours(jeu())];
  }

  it('l’un contre l’autre : l’auteur s’y teste aussi, le Sort part réussi, reste et surprend raté', () => {
    const jouer = (de: number) => {
      const { banc, acteur } = ouvrir();
      incanterEnCombat(banc, LIEN);
      return [...nuire(banc, de), a(acteur('lanceur'), 'surpris')];
    };
    expect([jouer(1), jouer(99)]).toEqual([[['protection'], true, false], [['protection'], false, true]]);
  });

  it('lancé en Action gratuite, il le reste une fois le Test réussi (CRB 021 l.728)', () => {
    const jeu = ouvrir().banc;
    incanterEnCombat(jeu, LIEN);
    jeu.setState((e) => ({ battle: { ...e.battle!, acted: false, action: 'incantation', selectedSpellId: TRAIT.id, sortLibre: true } }));
    cliquerSurLeCombattant(jeu.getState, 'cible', { confirm: true });
    expect(incantationEnCours(jeu.getState())).toBeNull();
    avanceEtapeCascade(jeu.getState, () => 1);
    jeu.jusquA((e) => !!incantationEnCours(e), 5);
    expect(incantationEnCours(jeu.getState())).toMatchObject({ spellId: TRAIT.id, libre: true });
  });

  it('contre l’auteur : son porteur seul se teste, contre lui seul', () => {
    const { banc, acteur } = ouvrir({}, [combattantDeTest({ id: 'tiers', label: 'Tiers', camp: 'groupe', pos: { x: 6, y: 9 } })]);
    incanterEnCombat(banc, CHARME);
    const contre = (de: string, vers: string) => testAvantLHostilite(acteur(de), acteur(vers))?.tests[0].difficulty;
    expect([contre('cible', 'lanceur'), contre('cible', 'tiers'), contre('lanceur', 'cible')]).toEqual(['difficile', undefined, undefined]);
    expect(nuire(banc, 99)).toEqual([[], true]);
  });
});

describe('Le tour sous le joug (TOS 28 l.89)', () => {
  poserLesSorts(...SORTS);
  it('le Test raté prend l’Action et le Mouvement du tour qui s’ouvre', () => {
    const jouer = (de: number) => {
      const { banc } = ouvrir({ camp: 'groupe' }, [combattantDeTest({ id: 'autre', label: 'Autre', camp: 'ennemis', pos: { x: 1, y: 1 } })]);
      incanterEnCombat(banc, JOUG);
      const order = ['lanceur', 'cible'];
      banc.setState((e) => ({ battle: { ...e.battle!, order, baseOrder: order, turn: 0 } }));
      banc.getState().terminerLeTour();
      const poser: PoseDe = (e) => (e.kind === 'testDAgir' ? de : undefined);
      const vues = draineEtapes(banc.getState, 40, poser).map((e) => e.kind);
      const { battle } = banc.getState();
      return [vues.includes('testDAgir'), battle!.order[battle!.turn], battle!.acted, battle!.movementUsed > 0];
    };
    expect([jouer(1), jouer(99)]).toEqual([[true, 'cible', false, false], [true, 'cible', true, true]]);
  });

  it('la zone ne tient, au Round qui s’ouvre, que les adversaires du lanceur qui s’y trouvent', () => {
    const temoin = (id: string, camp: 'groupe' | 'ennemis', x: number) => combattantDeTest({ id, label: id, camp, pos: { x, y: 7 } });
    const { banc, acteur } = ouvrir({}, [temoin('loin', 'ennemis', 20), temoin('allie', 'groupe', 9)]);
    incanterEnCombat(banc, DOMAINE_DU_JOUG);
    const tenus = () => ['lanceur', 'cible', 'loin', 'allie'].filter((id) => acteur(id).activeEffects?.some((e) => e.testDAgir));
    const avant = tenus();
    banc.setState((e) => ({ battle: { ...e.battle!, turn: 3 } }));
    banc.getState().terminerLeTour();
    for (let i = 0; i < 10 && banc.getState().battle!.round === 1; i++) draineEtapes(banc.getState, 40);
    expect([avant, tenus(), banc.getState().battle!.round]).toEqual([[], ['cible'], 2]);
  });
});

describe('Ce que le Sort prend à sa cible', () => {
  poserLesSorts(...SORTS);
  it('l’armure sans magie est détruite, la magique et l’Incassable restent (TOS 28 l.57 ; LDB 62 l.260)', () => {
    const jouer = (...qualities: object[]) => {
      const { banc, acteur } = ouvrir({ items: [{ uid: 'plastron', label: 'Plastron', kind: 'armor', equipped: true, pa: 2, locs: ['corps'], enc: 0, qualities } as never] });
      incanterEnCombat(banc, RONGE);
      return acteur('cible').items![0]!.usure !== undefined;
    };
    expect([jouer(), jouer({ id: 'magique' }), jouer({ id: 'incassable' })]).toEqual([true, false, false]);
  });

  it('par deux Blessures, un point de maximum passe au lanceur avec la Blessure (TOS 28 l.172)', () => {
    const { banc, acteur } = ouvrir({}, [], { wounds: { ...blessuresDeBase(60), current: 20 } });
    const [cibleMax, lanceurMax] = [acteur('cible').wounds.max, acteur('lanceur').wounds.max];
    const vives = acteur('cible').wounds.current;
    incanterEnCombat(banc, VOLE);
    const pris = Math.floor((vives - acteur('cible').wounds.current) / 2);
    expect(pris).toBeGreaterThan(0);
    expect([cibleMax - acteur('cible').wounds.max, acteur('lanceur').wounds.max - lanceurMax, acteur('lanceur').wounds.current - 20]).toEqual([pris, pris, pris]);
  });

  it('chacun prend les Traits psychologiques de l’autre (TOS 28 l.190)', () => {
    const { banc, acteur } = ouvrir({ psychTraits: [{ type: 'frenesie' }] as never }, [], { psychTraits: [{ type: 'camaraderie' }] as never });
    incanterEnCombat(banc, PARTAGE);
    const recus = (id: string) => (acteur(id).activeEffects ?? []).flatMap((e) => (e.grantedPsychTrait ? [e.grantedPsychTrait.type] : []));
    expect([recus('cible'), recus('lanceur')]).toEqual([['camaraderie'], ['frenesie']]);
  });
});

describe('Le lanceur', () => {
  poserLesSorts(...SORTS);
  it('emporté, il éprouve qui se tient aux deux bouts, les grandes Tailles exceptées (TOS 28 l.206)', () => {
    const temoin = (id: string, x: number, champs: SurchargeDeCombattant = {}) => combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y: 6 }, ...champs });
    const { banc, acteur } = ouvrir({ pos: { x: 7, y: 6 } }, [temoin('geant', 5, { size: 'enorme' }), temoin('loin', 11), temoin('arrivee', 15)]);
    const jeu = banc.getState;
    incanterEnCombat(banc, VOL, { poser: (e) => (e.kind === 'testDeclenche' ? 99 : undefined) });
    jeu().cliquerLaCase({ x: 14, y: 6 });
    draineEtapes(jeu, 40, (e) => (e.kind === 'testDeclenche' ? 99 : undefined));
    expect(['cible', 'geant', 'loin', 'arrivee'].map((id) => a(acteur(id), 'a-terre'))).toEqual([true, false, false, true]);
  });

  it('l’épreuve d’option réussie change le Sort, ratée joue son échec (TOS 28 l.97)', () => {
    const jouer = (de: number) => {
      const { banc, acteur } = ouvrir();
      incanterEnCombat(banc, PAROLE, { options: ['plus'], poser: (e) => (e.kind === 'epreuveDOption' ? de : undefined) });
      return { pertes: pertes(acteur('cible')), aveugle: a(acteur('lanceur'), 'aveugle') };
    };
    const [reussie, ratee] = [jouer(1), jouer(99)];
    expect([reussie.pertes - ratee.pertes, reussie.aveugle, ratee.aveugle]).toEqual([10, false, true]);
  });

  it('double les DR de Focalisation du seul Vent nommé (TOS 28 l.65)', () => {
    const { banc, acteur } = ouvrir();
    const focalise = () => [DU_DHAR, DU_FEU].map((s) => drDuJetDeFocalisation(acteur('lanceur'), s, { success: true, sl: 3 }, false, {}, banc.getState().catalogue).dr);
    const avant = focalise();
    incanterEnCombat(banc, CAPE);
    expect([avant, focalise()]).toEqual([[3, 3], [6, 3]]);
  });

  it('reçoit le Sort qu’il choisit, focalisable par Dhar (EDOC 104 l.25)', () => {
    const { banc, acteur } = ouvrir();
    incanterEnCombat(banc, DON, { choisir: (e) => (e.kind === 'choixDOp' ? TRAIT.id : undefined) });
    expect((acteur('lanceur').activeEffects ?? []).flatMap((e) => (e.sortOuvert ? [e.sortOuvert] : []))).toEqual([{ spell: TRAIT.id, canal: 'dhar' }]);
  });
});
