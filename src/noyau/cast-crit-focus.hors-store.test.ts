/**
 * Risques d'incantation — câblage du noyau (LDB 46) : Incantation Critique (choix +
 * contrecoup), Focalisation Critique (NI atteint + Imparfaite), Test `interruption-de-focalisation`,
 * convergence de Domaine (+1 Avantage). Diction instinctive et Harmonisation aethyrique :
 * `deroule-d-incantation.hors-store.test.ts`.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtLit, avanceEtapeCascade } from './cascade.testkit';
import { applyCast } from './combat/enchainement';
import { checkFocusInterruption } from './combat/focalisation';
import { openCastCascade } from './combat/incantation';
import { refLabel } from '../data';
import { testDeRegle } from '../engine/reglesChiffrees';
import { imposerLesD100 } from './battleRng.testkit';
import { garanti } from '../lib/garanti';
import type { Combatant } from '../engine/types';
import type { CastResult } from '../engine/magic';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { catalogueDesVents, DOMAINE_A, SORT_A, SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { reluDans } from './combatDeTest.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';

/** Un Sort de NI 8 du Domaine A, et une Prière. */
const GRAND = { ...SORT_A, id: 'grand-sort-de-critique', label: 'Grand sort de critique', cn: 8 };
const PRIERE = { ...SORT_COMMUN, id: 'priere-de-critique', label: 'Prière de critique', famille: 'beni' as const };

let banc: Banc;
let fond: Catalogue;
beforeEach(() => {
  banc = ouvrirLeBanc();
  fond = banc.getState().catalogue;
  banc.recomposer(catalogueDesVents(fond, {}, GRAND, PRIERE));
});

/** Le Sort de fixture `id`, lu au catalogue de la partie. */
const sortDe = (id: string) => garanti(entreeDe('spells', id, banc.getState().catalogue), id, 'sort de fixture');

function wiz(): Combatant {
  return combattantDeTest({
    id: 'w', label: 'W', kind: 'heros', characteristics: { intelligence: 40, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 } as never],
  });
}

/** Sait focaliser le Vent du Domaine A. */
const focaliseur = (...spells: string[]): Combatant => {
  const w = wiz();
  w.spells = spells;
  w.skills.push({ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 8 } as never);
  return w;
};

const critRes = (cast: boolean, sl: number): CastResult => ({
  cast, roll: 44, target: 60, sl: drFixe(sl), isCritical: true, isFumble: false,
});

beforeEach(() => {
  banc.getState().ensemencerLeTirage(21);
});

describe('Incantation CRITIQUE (LDB 46 l.26-32)', () => {
  it('double réussi sur un SORT → Imparfaite Mineure automatique (le prix de la puissance)', () => {
    const w = wiz();
    banc.setState({ party: [w] as Combatant[] });
    applyCast(banc.getState, banc.setState, PASSE, w, [w], sortDe(SORT_COMMUN.id), critRes(true, 4), false);
    // Le contrecoup est une ÉTAPE : il se dit quand elle se joue, sur elle autant qu'au journal.
    expect(draineEtLit(banc.getState, texteRedige).join('\n')).toMatch(/Incantation Imparfaite/);
  });

  it('« Puissance totale » repêche un Critique dont le DR < NI (sort lancé quand même)', () => {
    const w = wiz();
    banc.setState({ party: [w] as Combatant[] });
    applyCast(banc.getState, banc.setState, PASSE, w, [w], sortDe(SORT_COMMUN.id), critRes(false, 0), false, 'puissance');
    const incantations = banc.getState().journal.filter((e) => e.sorte === 'incantation');
    expect(incantations.map((e) => texteRedige(e)), 'la ligne du Sort dit la Puissance totale').toEqual([expect.stringMatching(/Puissance totale — Critique/)]);
  });

  it('une PRIÈRE critique ne déclenche pas la mécanique (règle du ch.46, Tests de Langue)', () => {
    const priest = combattantDeTest({ id: 'p', label: 'P', kind: 'heros', skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 10 } as never] });
    banc.setState({ party: [priest] as Combatant[] });
    applyCast(banc.getState, banc.setState, PASSE, priest, [priest], sortDe(PRIERE.id), critRes(true, 2), false);
    expect(draineEtLit(banc.getState, texteRedige).join('\n')).not.toMatch(/Incantation Imparfaite/);
  });

  // FOLD : le Critique de Sort ET l'Imparfaite/Colère sont des ÉTAPES de la cascade d'incantation
  // ACTIVE (comme l'attaque enchaîne Critique/Déviation), jamais une cascade séparée.
  it('FOLD : une Imparfaite via jetValider@incantation APPEND à la cascade d\'incantation (pas de cascade séparée)', () => {
    const w = wiz();
    w.spells = [SORT_COMMUN.id];
    banc.setState({ party: [w] as Combatant[], pendingCast: null, pendingCascade: null });
    // Jet figé : Maladresse d'un Sort → Imparfaite Mineure (LDB 46) — appendue par applyMiscast. Posé
    // AVANT l'ouverture, comme sur le chemin de prod (`castSpell` pose `pendingCast` puis hôte).
    banc.setState({
      pendingCast: {
        casterId: w.id, targetId: w.id, spellId: SORT_COMMUN.id, missile: false,
        result: { cast: false, roll: 99, target: 40, sl: drFixe(-3), isCritical: false, isFumble: true },
      },
    });
    // Situation d'incantation HÔTÉE par la cascade (comme l'aurait ouverte castSpell → openCastCascade).
    openCastCascade(banc.getState, banc.setState, w);
    expect(banc.getState().pendingCascade?.title).toBe('Incantation'); // étape jet:'incantation' au curseur 0
    banc.getState().jetValider('incantation');
    const c = banc.getState().pendingCascade;
    expect(banc.getState().pendingCast).toBeNull(); // le JET est clos (sa fenêtre disparaît)
    expect(c).toBeTruthy(); // la cascade reste OUVERTE : la conséquence s'y joue
    expect(c!.title).toBe('Incantation'); // MÊME cascade (pas une « Conséquences » neuve) = le fold
    expect(c!.cursor).toBe(1); // curseur avancé au-delà de l'étape cast (cursor 0)
    expect(c!.participants[1]?.kind).toBe('tableDIncantationImparfaite'); // le dé du Tableau est l'étape appendue
    avanceEtapeCascade(banc.getState); // le dé tombe à son rang → la révélation rejoint la MÊME cascade
    expect(banc.getState().pendingCascade!.title, 'la révélation a ouvert une cascade neuve').toBe('Incantation');
    expect(banc.getState().pendingCascade!.participants.some((s) => s.kind === 'incantationImparfaite')).toBe(true);
  });

  it('FOLD : un Sort SANS conséquence ferme la cascade d\'incantation (rien à enchaîner)', () => {
    const w = wiz();
    w.spells = [SORT_COMMUN.id];
    banc.setState({ party: [w] as Combatant[], pendingCast: null, pendingCascade: null });
    banc.setState({
      pendingCast: {
        casterId: w.id, targetId: w.id, spellId: SORT_COMMUN.id, missile: false,
        result: { cast: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false },
      },
    });
    openCastCascade(banc.getState, banc.setState, w);
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCast).toBeNull();
    expect(banc.getState().pendingCascade).toBeNull(); // aucune conséquence → la situation se clôt
  });
});

describe('Focalisation CRITIQUE (l.185-186)', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  /** Ouvre le Round de Focalisation de `spellId` par `w` (`focaliserLeSort`), les d100 à venir imposés à `des` : le
   *  premier est celui de l'étape. Rend la cible de l'étape. */
  const focaliserAuxDes = (w: Combatant, spellId: string, ...des: number[]): number => {
    banc.getState().focaliserLeSort(w.id, spellId);
    imposerLesD100(...des);
    const etape = banc.getState().pendingCascade?.participants.find((e) => e.kind === 'focalisation');
    return garanti(etape?.target, w.id, 'cible de la Focalisation');
  };

  it('double réussi → le sort est lançable au prochain Round (focus.dr = NI) + Imparfaite Mineure', () => {
    const w = focaliseur(SORT_A.id);
    banc.setState({ party: [w] as Combatant[] });
    focaliserAuxDes(w, SORT_A.id, 33); // double réussi (LDB 46 l.136)
    const rendu = draineEtLit(banc.getState, texteRedige).join('\n');
    const after = banc.getState().party.find((h) => h.id === w.id)!;
    expect(after.focus?.dr).toBeGreaterThanOrEqual(SORT_A.cn ?? 0);
    expect(rendu).toMatch(/Focalisation CRITIQUE/);
    expect(rendu).toMatch(/Incantation Imparfaite/);
  });

  // Sous `VDM 02 l.145` (`focusCriticalDR`) : un DR bonus = BFM s'ajoute, SANS compléter au NI —
  // mesuré ici sur un Sort de NI 8 pour distinguer le delta du comportement LDB par défaut (ci-dessus).
  it('option VDM : DR bonus = Bonus de Force Mentale, sort NON complété au NI', () => {
    banc.recomposer(catalogueDesVents(fond, { 'magie-vdm-incantation': true }, GRAND));
    const w = focaliseur(GRAND.id);
    w.characteristics['force-mentale'] = 35; // BFM 3
    w.focus = { spell: GRAND.id, dr: 1 };
    banc.setState({ party: [w] as Combatant[] });
    const cible = focaliserAuxDes(w, GRAND.id, 33); // double réussi (LDB 46 l.136)
    avanceEtapeCascade(banc.getState);
    const after = banc.getState().party.find((h) => h.id === w.id)!;
    expect(after.focus?.dr).toBe(1 + (Math.floor(cible / 10) - 3) + 3); // 1 (DR déjà accumulé) + DR du dé 33 + 3 (BFM), sous le NI 8
    expect(after.focus!.dr).toBeLessThan(GRAND.cn);
    expect(banc.getState().journal.find((e) => e.sorte === 'focalisation'), 'VDM 02 l.145').toMatchObject({ issue: { id: 'reussie', critique: 'bonus' } });
  });

  // VDM 02 l.145, l.238
  it('option VDM : la Focalisation Critique d’un Sort marque le lanceur aux Marques de son Domaine', () => {
    const source = SORT_A.source;
    const marques: NonNullable<LivreDeTest['tables.json']>[number] = {
      id: 'marques-de-test' as never, type: 'tables', kind: 'tiree', label: 'Marques de test', die: { n: 1, sides: 10 }, source,
      entries: [{ min: 1, max: 10, label: 'Marque de test', ops: [{ op: 'narrative', texte: 'Marque du Vent A.' }] }],
    };
    const livre = livreDe(catalogueDesVents(fond, { 'magie-vdm-incantation': true }));
    banc.recomposer(catalogueDeTest({
      ...livre,
      'tables.json': [...(livre['tables.json'] ?? []), marques],
      'domains.json': (livre['domains.json'] ?? []).map((d) => d.id === DOMAINE_A.id ? { ...d, tables: { arcaneMark: marques.id as never } } : d),
      'miscast.json': (livre['miscast.json'] ?? []).map((t) => t.id === 'miscast-mineure-vdm'
        ? { ...t, entries: [{ id: 'marque-de-test', min: 1, max: 100, label: 'Rangée de marque', domainTable: 'arcaneMark', source }] } : t),
    }));
    const w = focaliseur(SORT_A.id);
    banc.setState({ party: [w] as Combatant[] });
    focaliserAuxDes(w, SORT_A.id, 33, 88);
    const j = draineEtLit(banc.getState, texteRedige).join('\n');
    expect(j).toMatch(/Rangée de marque/);
    expect(j).toMatch(/Marque du Vent A\./);
  });
});

/**
 * Interruption de Focalisation (LDB 46 l.142-144) : le Test `interruption-de-focalisation` du focaliseur est routé
 * CADENCE-AWARE (comme tout jet héros). Héros MANUEL → étape de cascade `testDeclenche` INFLUENÇABLE
 * (le joueur PEUT dépenser sa Chance pour garder son sort) ; ennemi / cadence auto → jet INLINE. La
 * conséquence d'échec (perte des DR + Imparfaite Mineure, op `interruptFocus`) s'exécute APRÈS le Test.
 */
describe('Interruption de Focalisation (l.142-144) — cadence-aware', () => {
  /** Place le focaliseur dans un combat minimal (un ennemi figurant) → le routage cadence s'applique. */
  function inCombat(w: Combatant, foe?: Combatant): Combatant {
    const enemy = foe ?? ({ ...wiz(), id: 'foe', label: 'Brute', kind: 'ennemi' } as Combatant);
    const battle = {
      combatants: [w, enemy], order: [w.id, enemy.id], turn: 0, round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
      acted: false, log: [], over: null,
    } as never;
    banc.setState({ battle, party: [], pendingCascade: null, pendingLogQueue: [] });
    return enemy;
  }

  it('héros MANUEL frappé en Focalisation → étape de cascade testDeclenche (non lancée, influençable)', () => {
    const w = wiz();
    w.focus = { spell: SORT_COMMUN.id, dr: 3 };
    inCombat(w);
    checkFocusInterruption(banc.getState, banc.setState, w);
    const c = banc.getState().pendingCascade!;
    expect(c).toBeTruthy();
    expect(c.purpose).toBe('combat');
    const step = c.participants.find((s) => s.kind === 'testDeclenche')!;
    expect(step).toBeTruthy();
    expect(step.actorId).toBe(w.id);
    expect(step.rollLabel).toBe(refLabel('skills', testDeRegle('interruption-de-focalisation', 'maintenir').skill)); // le Test RÉEL (≠ le libellé de situation)
    expect(step.result).toBeFalsy(); // pas encore lancé → Chance/Résilience possibles
    expect(w.focus?.dr).toBe(3); // DR encore intacts : la conséquence est différée
  });

  it('héros MANUEL : Test `maintenir` RATÉ (jetLancer@cascade+Next) → DR perdus + Imparfaite Mineure', () => {
    const w = wiz();
    w.characteristics['force-mentale'] = 1; // FM 1 : le Test de la fiche du jeu ~imbattable à rater
    w.focus = { spell: SORT_COMMUN.id, dr: 3 };
    inCombat(w);
    checkFocusInterruption(banc.getState, banc.setState, w);
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade'); // valide l'échec → applier `testDeclenche` → branche fail → hook
    const h = banc.getState().battle!.combatants.find((x) => x.id === w.id)!;
    expect(h.focus).toBeUndefined(); // concentration BRISÉE : DR perdus
    // L'Imparfaite Mineure (conséquence d'échec) est appendue à la MÊME cascade : d'abord son TIRAGE
    // (étape à table), puis sa révélation une fois le dé tombé.
    expect(banc.getState().pendingCascade!.participants.some((s) => s.kind === 'tableDIncantationImparfaite')).toBe(true);
    avanceEtapeCascade(banc.getState);
    expect(banc.getState().pendingCascade!.participants.some((s) => s.kind === 'incantationImparfaite')).toBe(true);
  });

  it('héros MANUEL : Test `maintenir` RÉUSSI → concentration maintenue, DR conservés, aucune Imparfaite', () => {
    const w = wiz();
    w.characteristics['force-mentale'] = 100;
    w.skills.push({ id: 'calme', characteristic: 'force-mentale', advances: 20 } as never);
    w.focus = { spell: SORT_COMMUN.id, dr: 3 };
    inCombat(w);
    checkFocusInterruption(banc.getState, banc.setState, w);
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((x) => x.id === w.id)!;
    expect(h.focus?.dr).toBe(3); // succès : focalisation gardée
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'incantationImparfaite') ?? false).toBe(false);
  });

  it('ENNEMI focaliseur frappé → Test `interruption-de-focalisation` résolu INLINE, et son contrecoup tiré D’OFFICE', () => {
    const foe = { ...wiz(), id: 'caster-foe', label: 'Sorcier ennemi', kind: 'ennemi' } as Combatant;
    foe.characteristics['force-mentale'] = 1; // FM 1 : Test de la fiche du jeu raté → conséquence inline
    foe.focus = { spell: SORT_COMMUN.id, dr: 2 };
    const w = wiz();
    inCombat(w, foe);
    checkFocusInterruption(banc.getState, banc.setState, reluDans(banc.getState, foe));
    // Aucune étape INFLUENÇABLE : le Test `maintenir` est roulé inline. Le contrecoup, lui, DÉCLARE son
    // étape à table comme partout — et le socle la résout d'office, nul siège ne tenant cet ennemi.
    const ouverte = banc.getState().pendingCascade;
    expect(ouverte?.participants.some((s) => s.kind === 'testDeclenche') ?? false).toBe(false);
    for (const s of ouverte?.participants ?? []) {
      if (s.kind === 'tableDIncantationImparfaite') expect(s.table!.result, 'table sans siège restée non tirée').toBeTruthy();
    }
    const e = banc.getState().battle!.combatants.find((x) => x.id === foe.id)!;
    expect(e.focus).toBeUndefined(); // DR perdus inline
    // La ligne de l'effet inline part dans la file différée (drainée par l'appelant).
    expect(banc.getState().pendingLogQueue.length).toBeGreaterThan(0);
  });

  it('sans Focalisation en cours : no-op', () => {
    const w = wiz();
    inCombat(w);
    checkFocusInterruption(banc.getState, banc.setState, w);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().pendingLogQueue).toEqual([]);
  });
});

describe('Convergence de Domaine (+1 Avantage, LDB 46 l.125)', () => {
  it('2ᵉ sort du même Vent sur la même cible dans le Round → +1 Avantage au lanceur', () => {
    const w = wiz();
    const w2 = { ...wiz(), id: 'w2', label: 'Apprentie' } as Combatant;
    const target = { ...wiz(), id: 't', label: 'Cible', kind: 'ennemi' } as Combatant;
    const battle = {
      combatants: [w, w2, target], order: [w.id, w2.id, target.id], turn: 0, round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
      acted: false, log: [], over: null,
    } as never;
    banc.setState({ battle, party: [] });
    const ok: CastResult = { cast: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false };
    applyCast(banc.getState, banc.setState, PASSE, w, [target], sortDe(SORT_A.id), ok, false);
    expect(w.advantage).toBe(0); // premier sort : pas de convergence
    applyCast(banc.getState, banc.setState, PASSE, w2, [target], sortDe(SORT_A.id), ok, false);
    expect(w2.advantage).toBe(1); // le Vent converge
  });
});
