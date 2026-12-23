/**
 * La magie du lieu dans tout Test de magie du noyau (`magieDuLieu`) : chaque voie du jet d'Incantation, la Focalisation, le
 * Contre-sort, la Dissipation étendue, le NI et les chances que lit l'IA. EER 040 l.15 ; EER 084 l.7-423 ; VDM 14 l.353 ;
 * LDB 46 l.22-24, l.130-132, l.156-162 ; LDB 17 l.23-24, l.68
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpellData } from '../data';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { MagicEnvironment } from '../engine/magicEnvironment';
import { castLandProbability } from '../engine/magic';
import { estJete, isDoubleRoll } from '../engine/tests';
import { sommeDesModificateursDR, type Combatant, type LigneDeDR } from '../engine/types';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { sortirDeLHote } from './cascade';
import { buildAiInput, castSpell, etapeDeDissipation, openCastCascade, pousserLeContreSort } from './combatFlow';
import { applyEffects } from './combatEffects';
import type { BattleState } from './etat';
import { fenetreDIncantation } from './fenetreDIncantation';
import { jetsEnVue } from './jetsEnVue';
import { magieDuLieu } from './magieDuLieu';
import { roundsDeFocalisationAttendus } from './progresEtendu';
import { emptyScene } from './monde/scene';
import type { CascadeStep } from './pendings';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';

const EFFET = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'force', mod: 10 }] } } as SpellData['effects'];
const ROUNDS = { kind: 'rounds', value: 3 } as const;
const BETE = sortDeTest('sort-de-la-bete', { cn: 2, domainId: { id: 'bete' }, duration: ROUNDS, effects: EFFET });
const MORTS = sortDeTest('sort-de-necromancie', { cn: 1, domainId: { id: 'necromancie' }, duration: ROUNDS, effects: EFFET });
const PRIERE = sortDeTest('priere-du-lieu', { family: 'beni', cn: undefined, duration: ROUNDS, effects: EFFET });
const TRAIT = sortDeTest('trait-de-la-bete', { cn: 2, domainId: { id: 'bete' }, missile: true, damage: 4, range: { kind: 'distance', value: 30, unit: 'm' }, target: { kind: 'count', n: 1 } });
const CIEUX = sortDeTest('sort-des-cieux', { cn: 2, domainId: { id: 'cieux' }, duration: ROUNDS, effects: EFFET });
poserLesSorts(BETE, MORTS, PRIERE, TRAIT, CIEUX);

const NUE: MagicEnvironment = {};
const EMPREINT: MagicEnvironment = { phenomena: [{ id: 'empreint-de-ghur' }] };
const CHATEAU: MagicEnvironment = { phenomena: [{ id: 'chateau-reiksguard' }] };
/** Le NI de tout sort y monte de `HAUSSE`, au-delà du DR de tout dé. */
const HAUSSE = 20;
const PUITS: MagicEnvironment = { phenomena: [{ id: 'puits-de-test' }] };
/** Le NI de tout sort y baisse d'un point. */
const SOURCE_VIVE: MagicEnvironment = { phenomena: [{ id: 'source-vive-de-test' }] };
/** Tout Test de Dissipation réussi y gagne `ELAN_DE_DISSIPATION`. */
const ELAN_DE_DISSIPATION = 2;
const ETEIGNOIR: MagicEnvironment = { phenomena: [{ id: 'eteignoir-de-test' }] };

/** Le catalogue vivant, plus trois lieux de fixture aux clauses qu'aucun lieu livré ne porte seules. */
function catalogueDuLieu(coeur: '4e' | '5e' = '4e'): Catalogue {
  const source = { book: 'empire-en-ruine', page: 69 };
  const lieu = (id: string, champs: object) => ({ id, label: id, kind: 'site', source, testMods: [], ...champs });
  const document = BIBLIOTHEQUE['arcane-phenomena.json'] as { phenomena: readonly unknown[] };
  return composer({
    ...BIBLIOTHEQUE,
    'arcane-phenomena.json': { ...document, phenomena: [
      ...document.phenomena,
      lieu('puits-de-test', { niMods: [{ delta: HAUSSE, source, desc: '' }] }),
      lieu('source-vive-de-test', { niMods: [{ delta: -1, source, desc: '' }] }),
      lieu('eteignoir-de-test', { testMods: [{ tests: ['dissipation'], dr: ELAN_DE_DISSIPATION, surReussite: true, source, desc: '' }] }),
    ] },
  }, { regles: {}, coeur });
}

let banc: Banc;
const g = () => banc.getState();

/** Un lanceur de Langue (Magick) 70 et de Focalisation (Bête) 70, du Domaine `domaine`. */
const mage = (id: string, kind: Combatant['kind'] = 'heros', domaine = 'bete'): Combatant => combattantDeTest({
  id, label: id, kind, characteristics: { intelligence: 60, 'force-mentale': 60, sociabilite: 60 }, resilience: 3, fortune: 5,
  skills: [
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 },
    { id: 'focalisation', spec: domaine, characteristic: 'force-mentale', advances: 10 },
    { id: 'priere', characteristic: 'sociabilite', advances: 10 },
  ],
  talents: [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }, { talentId: 'beni', spec: 'sigmar', times: 1 }],
  spells: [BETE.id, MORTS.id, PRIERE.id, TRAIT.id, CIEUX.id], pos: { x: 5, y: 5 },
});

/** Le groupe `party` entre dans une scène d'état magique `magie`, par le chargement d'un projet. */
function entrer(magie: MagicEnvironment, ...party: Combatant[]): void { entrerAuCoeur('4e', magie, ...party); }

/** `entrer`, sous le cœur de règles `coeur`. */
function entrerAuCoeur(coeur: '4e' | '5e', magie: MagicEnvironment, ...party: Combatant[]): void {
  banc = ouvrirLeBanc({ desFixes: true, catalogue: catalogueDuLieu(coeur), etat: { party } });
  g().chargerLeProjet({ scenes: [{ ...emptyScene('lieu', 20, 20), ...(magie === NUE ? {} : { magie }) }], entryId: 'lieu', projet: null });
  expect(magieDuLieu(g()), 'prémisse : l’état du lieu vaut là où se tient le groupe').toEqual(magie);
}

/** Le combat de `combattants`, à la scène où se tient le groupe. */
function combattre(...combattants: Combatant[]): void {
  const ids = combattants.map((c) => c.id);
  banc.setState({ mode: 'battle', battle: { combatants: combattants, order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState });
}

const incantation = () => garanti(garanti(g().pendingCast, 'pendingCast', 'incantation').result, 'result', 'jet d’incantation');
const vivant = (id: string): Combatant => garanti([...(g().battle?.combatants ?? []), ...g().party].find((c) => c.id === id), id, 'combattant');
const courante = (): CascadeStep => { const p = garanti(g().pendingCascade, 'pendingCascade', 'cascade'); return p.participants[p.cursor]; };

/** Ouvre l'incantation de `sort` par le mage sur lui-même, hors combat, et jette le dé `de`. */
function lancer(magie: MagicEnvironment, sort: string, de: number): void {
  entrer(magie, mage('m'));
  g().incanterLeSort('m', sort);
  imposerLesD100(de);
  g().jetLancer('incantation');
}

/** Le Projectile du mage sur un ennemi, au dé `de`, le Contre-sort hors de portée de l'ennemi. */
function projeter(magie: MagicEnvironment, de: number): void {
  const m = mage('m');
  entrer(magie, m);
  combattre(m, combattantDeTest({ id: 'e', label: 'e', kind: 'ennemi', pos: { x: 7, y: 5 } }));
  castSpell(g, banc.setState, vivant('m'), vivant('e'), TRAIT.id);
  imposerLesD100(de);
  g().jetLancer('incantation');
}

/** Chaque voie du jet d'Incantation du sort `sort` dans le lieu `magie`, au dé `de` : son DR et le NI qu'il oppose. */
const voies = (magie: MagicEnvironment, sort: string, de: number) => {
  const lu = () => ({ de: incantation().roll, dr: incantation().sl, ni: incantation().niRequired });
  const apres = (geste: () => void) => { lancer(magie, sort, 99); geste(); return lu(); };
  lancer(magie, sort, de);
  return {
    naturel: lu(),
    saisi: apres(() => g().jetImposerLeResultat('incantation', de)),
    relance: apres(() => { imposerLesD100(de); g().jetRelancer('incantation'); }),
    resilience: apres(() => { g().jetForcerLaReussite('incantation'); }),
    resilienceAuDe: apres(() => { g().jetForcerLaReussite('incantation'); g().jetImposerLeResultat('incantation', de); }),
  };
};
const DE = 1;
const DES_VOIES = ['naturel', 'saisi', 'relance', 'resilience', 'resilienceAuDe'] as const;
const surChaqueVoie = <T,>(v: T) => tableTotale(DES_VOIES, () => v);
const drDesVoies = (v: ReturnType<typeof voies>) => tableTotale(DES_VOIES, (voie) => v[voie].dr);

beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });

describe('Incantation : chaque voie du jet lit le lieu', () => {
  it('empreint de Ghur, un sort de la Bête réussi gagne 1 DR sur chaque voie (EER 084 l.7)', () => {
    const nu = voies(NUE, BETE.id, DE).naturel.dr;
    expect(drDesVoies(voies(NUE, BETE.id, DE))).toEqual(surChaqueVoie(nu));
    expect(drDesVoies(voies(EMPREINT, BETE.id, DE))).toEqual(surChaqueVoie(nu + 1));
  });

  it('empreint de Ghur, un Test raté garde le DR d’une scène nue', () => {
    const rate = (magie: MagicEnvironment) => { lancer(magie, BETE.id, 85); return incantation().sl; };
    expect(rate(NUE)).toBeLessThan(0);
    expect(rate(EMPREINT)).toBe(rate(NUE));
  });

  it('au château, chaque voie perd 3 DR, 6 pour la Nécromancie ; une Prière n’en perd aucun (EER 040 l.15)', () => {
    for (const [sort, perte] of [[BETE.id, 3], [MORTS.id, 6], [PRIERE.id, 0]] as const) {
      const nu = voies(NUE, sort, DE).naturel.dr;
      expect(drDesVoies(voies(CHATEAU, sort, DE)), sort).toEqual(surChaqueVoie(nu - perte));
    }
  });

  it('un Projectile lit le lieu, au jet comme à la relance', () => {
    const dr = (magie: MagicEnvironment) => {
      projeter(magie, 99);
      const jet = incantation().sl;
      imposerLesD100(DE);
      g().jetRelancer('incantation');
      expect(incantation().roll, 'prémisse : le dé est rejeté').toBe(DE);
      return [jet, incantation().sl];
    };
    const [jet, relance] = dr(NUE);
    expect(dr(CHATEAU)).toEqual([jet - 3, relance - 3]);
  });

  it('en route, le château quitté reste en état et un sort ne perd rien', () => {
    const enRoute = (magie: MagicEnvironment) => {
      entrer(magie, mage('m'));
      const pa = lieuDeTest('pa'), pb = lieuDeTest('pb');
      g().chargerLeProjet({ scenes: [{ ...emptyScene('lieu', 20, 20), magie }, emptyScene('ailleurs', 20, 20)], entryId: 'lieu', projet: null, worldMap: {
        id: 'carte-test', label: 'Carte de test',
        places: [{ id: pa, label: 'Départ', pos: { x: 20, y: 50 }, scene: { id: 'lieu' } }, { id: pb, label: 'Arrivée', pos: { x: 70, y: 40 }, scene: { id: 'ailleurs' } }],
        routes: [{ id: 'r1', a: { id: pa }, b: { id: pb }, km: 60, modes: ['pied'], perilDie: 0 }],
      } });
      g().partirEnVoyage('r1', 'pied');
      draineCascade(g);
      expect([g().scene?.id, g().scene?.magie], 'prémisse : la scène quittée est encore en état').toEqual(['lieu', magie]);
      g().incanterLeSort('m', BETE.id);
      imposerLesD100(DE);
      g().jetLancer('incantation');
      return incantation().sl;
    };
    expect(enRoute(CHATEAU)).toBe(enRoute(NUE));
  });
});

/** Un mage en armure (2 PA au corps), au Talent de Langue (Magick) pris une fois. */
const mageEnArmure = (id = 'm', kind: Combatant['kind'] = 'heros'): Combatant => {
  const nu = mage(id, kind);
  return { ...nu, talents: [...nu.talents, { talentId: 'diction-instinctive', times: 1 }],
    items: [{ id: 'plastron', kind: 'armor', label: 'Plastron', equipped: true, pa: 2, locs: ['corps'] }] as unknown as Combatant['items'] };
};
const CHATEAU_DE_GHUR: MagicEnvironment = { phenomena: [{ id: 'chateau-reiksguard' }, { id: 'empreint-de-ghur' }] };
const lues = (lignes: readonly LigneDeDR[] | undefined) => (lignes ?? []).map((l) => [l.label, l.dr]);
const jetEnVue = () => {
  const l = garanti(jetsEnVue(g()).find((j) => j.flux === 'incantation'), 'incantation', 'jet en vue').lignes[0];
  if (l.genre !== 'test') throw new Error('la ligne d’incantation n’est pas un Test');
  return l;
};

describe('les DR propres au Test se lisent à l’écran', () => {
  /** CRB 024 l.43-48 */
  const STUPEFIANT = 5;
  const DU_LIEU = [['Armure', -2], ['Château Reiksguard', -3]];

  it.each(['4e', '5e'] as const)('%s : en armure au Château, une ligne chacun, et le DR affiché est celui du dé plus ses lignes, à chaque dé', (coeur) => {
    /** Le jet affiché du mage à chaque dé, dans le lieu `magie`. */
    const aChaqueDe = (magie: MagicEnvironment, m: Combatant) => {
      entrerAuCoeur(coeur, magie, m);
      return Array.from({ length: 100 }, (_, i) => {
        banc.setState({ pendingCast: null, pendingCascade: null });
        g().incanterLeSort('m', BETE.id);
        const avant = lues(jetEnVue().modsDR);
        imposerLesD100(i + 1);
        g().jetLancer('incantation');
        const { jet, modsDR } = jetEnVue();
        return { avant, apres: lues(modsDR), somme: sommeDesModificateursDR(modsDR), jet: garanti(jet, 'm', 'jet affiché') };
      });
    };
    const nus = aChaqueDe(NUE, mage('m'));
    const jets = aChaqueDe(CHATEAU_DE_GHUR, mageEnArmure());
    /** Au 5e, le DR d'un Talent entre dans la cible, à la réussite comme à l'échec. CRB 024 l.61 */
    const DU_PORTEUR = coeur === '5e' ? [['Diction instinctive', 1]] : [];
    const A_LA_REUSSITE: [string, number][] = [...(coeur === '4e' ? [['Diction instinctive', 1] as [string, number]] : []), ['Empreint de *Ghur*', 1]];
    expect(jets[0].avant).toEqual([...DU_LIEU, ...A_LA_REUSSITE.map(([nom, dr]) => [`${nom}, si le Test réussit`, dr]), ...DU_PORTEUR]);
    expect(nus.every((n) => n.avant.length === 0 && n.apres.length === 0), 'prémisse : sans armure ni lieu, aucune ligne').toBe(true);
    for (const [i, { apres, somme, jet }] of jets.entries()) {
      // Au 5e, un double borne le DR au palier Stupéfiant, lignes comptées. CRB 024 l.43-48
      if (coeur === '4e' || !isDoubleRoll(i + 1)) expect(jet.dr, `dé ${i + 1}`).toBe(garanti(nus[i].jet.dr, 'm', 'DR du dé') + somme);
      else expect(Math.abs(garanti(jet.dr, 'm', 'DR affiché')), `double ${i + 1}`).toBeGreaterThanOrEqual(STUPEFIANT);
      expect(apres, `dé ${i + 1}`).toEqual([...DU_LIEU, ...(jet.reussi ? A_LA_REUSSITE : []), ...DU_PORTEUR]);
    }
    expect(new Set(jets.map(({ jet }) => jet.reussi)), 'prémisse : réussites et échecs').toEqual(new Set([true, false]));
  }, 60_000);

  it('une Prière au Château ne montre pas le lieu (LDB 40 l.13)', () => {
    entrer(CHATEAU, mage('m'));
    g().incanterLeSort('m', PRIERE.id);
    expect(jetEnVue().modsDR).toBeUndefined();
  });

  it('en mer, la ligne de la mer nomme le Vent du Domaine (MDG 02 l.184)', () => {
    entrer(NUE, mage('m', 'heros', 'cieux'));
    banc.setState({ travelPlan: { mode: 'mer', sea: { weather: { vent: 'violente-tempete' } } } as never });
    g().incanterLeSort('m', CIEUX.id);
    expect(jetEnVue().modsDR).toEqual([expect.objectContaining({ label: 'Azyr en mer', dr: 1, ref: { category: 'domains', id: 'cieux' } })]);
  });

  it('le jet d’un ennemi, caché à qui peut le contrer, ne révèle aucune ligne ; révélé, il les montre', () => {
    const m = mage('m');
    entrer(CHATEAU_DE_GHUR, m);
    combattre(m, mageEnArmure('e', 'ennemi'));
    banc.setState({ pendingCast: { casterId: 'e', targetId: 'm', spellId: BETE.id, missile: false, result: null } });
    openCastCascade(g, banc.setState, vivant('e'));
    imposerLesD100(DE);
    g().jetLancer('incantation');
    const cache = jetEnVue();
    expect([cache.jet, cache.mods, cache.modsDR, cache.cible]).toEqual([null, undefined, undefined, null]);
    vivant('m').dispelledThisRound = true;
    banc.setState({ battle: { ...g().battle! } });
    expect(lues(jetEnVue().modsDR)).toEqual([...DU_LIEU, ['Diction instinctive', 1], ['Empreint de *Ghur*', 1]]);
  });
});

describe('le NI du lieu est le même partout (VDM 14 l.353)', () => {
  it('à la fenêtre, à la ligne de jet, sur chaque voie du jet, après « +1 DR » et comme cible de Focalisation', () => {
    const ni = (BETE.cn ?? 0) + HAUSSE;
    entrer(PUITS, mage('m'));
    g().incanterLeSort('m', BETE.id);
    const fenetre = garanti(fenetreDIncantation(g()), 'fenetre', 'fenêtre d’incantation');
    expect([fenetre.ni, fenetre.ligne?.label]).toEqual([ni, `Incantation / NI ${ni}`]);
    expect(jetsEnVue(g()).find((j) => j.flux === 'incantation')?.lignes[0]).toMatchObject({ test: `Incantation / NI ${ni}` });
    const lues = voies(PUITS, BETE.id, DE);
    expect(tableTotale(DES_VOIES, (v) => lues[v].ni)).toEqual(surChaqueVoie(ni));
    expect([lues.resilience.dr, lues.resilienceAuDe.dr], 'la Résilience fait partir le Sort (LDB 17 l.75)').toEqual([ni, ni]);
    lancer(PUITS, BETE.id, DE);
    const avant = incantation().sl;
    g().jetAjouterUnDR('incantation');
    expect([incantation().sl, incantation().niRequired, incantation().cast]).toEqual([avant + 1, ni, false]);
    entrer(PUITS, mage('m'));
    g().focaliserLeSort('m', BETE.id);
    expect(courante()).toMatchObject({ kind: 'focalisation', extendedDrTarget: ni });
  });

  it('la réserve de Focalisation qui atteint ce NI sert le lancement et se consume (LDB 46 l.132)', () => {
    entrer(SOURCE_VIVE, { ...mage('m'), focus: { spell: BETE.id, dr: (BETE.cn ?? 0) - 1 } });
    g().incanterLeSort('m', BETE.id);
    imposerLesD100(DE);
    g().jetLancer('incantation');
    expect(incantation(), 'le Sort part au NI 0').toMatchObject({ cast: true, niRequired: 0 });
    g().jetValider('incantation');
    expect(vivant('m').focus).toBeUndefined();
  });

  it('le Sort garanti part à ce DR, et le Sort durable garde ce NI à dissiper (LDB 46 l.158)', () => {
    const ni = (BETE.cn ?? 0) + HAUSSE;
    entrer(PUITS, mage('m'));
    const dits: unknown[] = [];
    const { ecrireAuJournal } = g();
    banc.setState({ ecrireAuJournal: ((e, ...reste) => { dits.push(e); return ecrireAuJournal(e, ...reste); }) as typeof ecrireAuJournal });
    applyEffects(g, banc.setState, [{ type: 'castSpell', casterId: 'm', sort: { id: BETE.id }, targetId: 'm', mode: 'forcerLaReussite' }]);
    expect(dits).toContainEqual(expect.objectContaining({ sorte: 'incantation', issue: { id: 'lance', dr: ni, garanti: true } }));
    expect(vivant('m').activeEffects?.map((e) => e.spell?.ni)).toEqual([ni]);
  });
});

describe('Focalisation', () => {
  it.each(['4e', '5e'] as const)('%s : ses lignes de tout jet s’affichent et comptent une fois, à chaque dé (LDB 46 l.150 ; EER 040 l.15)', (coeur) => {
    const focaliser = (magie: MagicEnvironment, m: Combatant, de: number) => {
      entrerAuCoeur(coeur, magie, m);
      g().focaliserLeSort('m', BETE.id);
      const { id, modsDR } = courante();
      g().jetLancer('cascade', id);
      g().jetImposerLeResultat('cascade', de, id);
      const r = courante().result;
      if (!estJete(r)) throw new Error('Focalisation non jetée');
      return { lignes: lues(modsDR), dr: r.sl };
    };
    for (const de of [DE, 40, 95]) {
      const { lignes, dr } = focaliser(CHATEAU, mageEnArmure(), de);
      expect(lignes).toEqual([['Armure', -2], ['Château Reiksguard', -3]]);
      expect(dr, `dé ${de}`).toBe(focaliser(NUE, mage('m'), de).dr - 5);
    }
  });

  it('au château, l’étape perd 3 DR, 6 pour la Nécromancie ; empreint de Ghur, rien (EER 040 l.15 ; EER 084 l.7)', () => {
    const dr = (magie: MagicEnvironment, sort: string, domaine: string) => {
      entrer(magie, mage('m', 'heros', domaine));
      g().focaliserLeSort('m', sort);
      const { id } = courante();
      g().jetLancer('cascade', id);
      g().jetImposerLeResultat('cascade', DE, id);
      const r = courante().result;
      if (!estJete(r)) throw new Error('Focalisation non jetée');
      return r.sl;
    };
    expect(dr(CHATEAU, BETE.id, 'bete')).toBe(dr(NUE, BETE.id, 'bete') - 3);
    expect(dr(CHATEAU, MORTS.id, 'necromancie')).toBe(dr(NUE, MORTS.id, 'necromancie') - 6);
    expect(dr(EMPREINT, BETE.id, 'bete')).toBe(dr(NUE, BETE.id, 'bete'));
  });
});

describe('Contre-sort (LDB 46 l.156)', () => {
  /** Le Contre-sort du mage au dé `de`, contre l'incantation figée d'un ennemi : sa rangée jetée. */
  function contrer(magie: MagicEnvironment, de: number) {
    const m = mage('m');
    entrer(magie, m);
    combattre(m, mage('e', 'ennemi'));
    banc.setState({ pendingCast: { casterId: 'e', targetId: 'm', spellId: BETE.id, missile: false, result: null } });
    openCastCascade(g, banc.setState, vivant('e'));
    imposerLesD100(20);
    g().jetLancer('incantation');
    sortirDeLHote(g, banc.setState, { pendingCast: { ...g().pendingCast! } }, () => pousserLeContreSort(g, banc.setState, [vivant('m')]));
    g().jetRegler('cascade', 'choix', 'solo', courante().id);
    g().jetValider('cascade');
    g().jetLancer('cascadeEnBande', 'm');
    g().jetImposerLeResultat('cascadeEnBande', de, 'm');
    const rangee = garanti(courante().participants, 'participants', 'bande du Contre-sort')[0];
    if (!estJete(rangee.result)) throw new Error('Contre-sort non jeté');
    return { rangee, dr: rangee.result.sl };
  }

  it('au château, il perd 3 DR sur toute issue et sa ligne nomme le lieu (EER 040 l.15)', () => {
    for (const de of [DE, 95]) expect(contrer(CHATEAU, de).dr, `dé ${de}`).toBe(contrer(NUE, de).dr - 3);
    expect(contrer(NUE, DE).rangee.modsDR).toBeUndefined();
    expect(contrer(CHATEAU, DE).rangee.modsDR).toEqual([
      expect.objectContaining({ label: 'Château Reiksguard', dr: -3, ref: { category: 'arcanePhenomena', id: 'chateau-reiksguard' } }),
    ]);
  });

  it('un DR du lieu que la réussite demande ne compte que sur un Contre-sort réussi', () => {
    expect(contrer(ETEIGNOIR, DE).dr).toBe(contrer(NUE, DE).dr + ELAN_DE_DISSIPATION);
    expect(contrer(ETEIGNOIR, 95).dr).toBe(contrer(NUE, 95).dr);
  });

  it('manqué, l’incantation contrée se confronte au NI du lieu', () => {
    contrer(PUITS, 95);
    g().jetValider('cascade');
    expect(incantation()).toMatchObject({ cast: false, niRequired: (BETE.cn ?? 0) + HAUSSE });
    expect(incantation().dispelled).toBeFalsy();
  });
});

describe('Dissipation étendue (LDB 46 l.158-162)', () => {
  it('au château, le jeteur perd 3 DR et sa ligne nomme le lieu', () => {
    const dissiper = (magie: MagicEnvironment) => {
      const cible = combattantDeTest({ id: 'c', label: 'c', kind: 'pnj', activeEffects: [{ label: 'Maléfice', bonus: 0, duration: { scale: 'permanent' }, spell: { spellId: BETE.id, ni: 9, casterId: 'x', label: 'Maléfice' } }] });
      entrer(magie, mage('m'), cible);
      const etape = garanti(etapeDeDissipation(g, vivant('m'), { spellId: BETE.id, casterId: 'x', ni: 9, label: 'Maléfice', carriers: ['c'] }), 'dissipation', 'étape');
      g().dissiperLeSort('m', BETE.id, 'x');
      avanceEtapeCascade(g, () => DE);
      return { modsDR: etape.modsDR, dr: vivant('m').dispel?.total };
    };
    const nue = dissiper(NUE), chateau = dissiper(CHATEAU);
    expect(nue.modsDR).toBeUndefined();
    expect(chateau.modsDR).toEqual([expect.objectContaining({ label: 'Château Reiksguard', dr: -3 })]);
    expect(chateau.dr).toBe(garanti(nue.dr, 'm', 'cumul de la dissipation') - 3);
  });
});

describe('l’IA estime ses chances sous le lieu', () => {
  const estimer = (magie: MagicEnvironment, focus?: Combatant['focus']) => {
    const h = combattantDeTest({ id: 'h', label: 'h', kind: 'heros', pos: { x: 7, y: 5 } });
    entrer(magie, h);
    combattre({ ...mage('e', 'ennemi'), ...(focus ? { focus } : {}) }, h);
    const sort = garanti(buildAiInput(vivant('e'), g).spells.find((s) => s.id === BETE.id), BETE.id, 'sort de l’IA');
    const { focusState } = sort;
    return { landProb: sort.landProb(null), focusState: typeof focusState === 'object' ? { ...focusState, landProbNI0: focusState.landProbNI0(null) } : focusState };
  };

  it('la probabilité lue est la part des cent dés dont le jet part, dans la même scène', () => {
    const partis = (magie: MagicEnvironment) => {
      entrer(magie, mage('m'));
      let n = 0;
      for (let de = 1; de <= 100; de++) {
        banc.setState({ pendingCast: null, pendingCascade: null });
        g().incanterLeSort('m', BETE.id);
        imposerLesD100(de);
        g().jetLancer('incantation');
        if (incantation().cast) n++;
      }
      return n / 100;
    };
    for (const magie of [NUE, EMPREINT, CHATEAU, PUITS]) expect(estimer(magie).landProb, JSON.stringify(magie)).toBe(partis(magie));
    expect(estimer(CHATEAU).landProb).toBeLessThan(estimer(NUE).landProb);
    expect(estimer(EMPREINT).landProb).toBeGreaterThan(estimer(NUE).landProb);
  });

  it('le plan de Focalisation compte les Rounds et le lancement au NI 0 du lieu', () => {
    const cat = catalogueDuLieu();
    const e = mage('e', 'ennemi');
    const plan = (magie: MagicEnvironment, ni: number) => ({
      rounds: roundsDeFocalisationAttendus(e, BETE, { env: magie }, cat)!,
      landProbNI0: castLandProbability({ ...e, focus: { spell: BETE.id, dr: ni } }, BETE, { env: magie }, cat),
    });
    const ni = BETE.cn ?? 0;
    expect(estimer(NUE).focusState).toEqual(plan(NUE, ni));
    expect(estimer(CHATEAU).focusState).toEqual(plan(CHATEAU, ni));
    expect(estimer(PUITS).focusState).toEqual(plan(PUITS, ni + HAUSSE));
    expect(plan(CHATEAU, ni).rounds, 'prémisse : le château ralentit la Focalisation').toBeGreaterThan(plan(NUE, ni).rounds);
    expect(plan(CHATEAU, ni).landProbNI0, 'prémisse : le château pèse au NI 0').toBeLessThan(plan(NUE, ni).landProbNI0);
  });

  it('un sort focalisé au NI du lieu est prêt, sous ce NI il ne l’est pas', () => {
    const ni = BETE.cn ?? 0;
    expect(estimer(SOURCE_VIVE, { spell: BETE.id, dr: ni - 1 }).focusState).toBe('ready');
    expect(estimer(PUITS, { spell: BETE.id, dr: ni }).focusState).not.toBe('ready');
  });
});
