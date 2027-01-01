/**
 * LE CONTEXTE UNIQUE DU JET DE MAGIE : l'aperçu (`previewCast`), le jet (`lancerLIncantation`) et l'estimation de l'IA
 * (`buildAiInput`) lisent `jetNaturelDIncantation` ; la valeur testée est celle de tout Test (`testValue`).
 * LDB 43 l.145 ; LDB 40 l.13, l.42 ; LDB 46 l.24, l.128, l.131-135, l.182-192 ; LDB 47 l.28 ; LDB 18 l.198-200 ;
 * MDG 11 l.9-15 ; VDM 10 l.163-165 ; CRB 028 l.220
 */
import type { Camp } from '../engine/relations';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, catalogueDuJeu5e, type Banc } from './banc.testkit';
import { buildAiInput } from './combat/vueIA';
import { castSpell, refusDuLancer } from './combat/incantation';
import { etapeDeDissipation, etapeDeFocalisation } from './combat/etapesDuMage';
import { jetNaturelDeFocalisation } from './combat/etapes';
import { previewCast } from './combat/apercu';
import { imposerLesD100 } from './battleRng.testkit';
import { refusDeFocalisation } from './refusDeFocalisation';
import { progresDeFocalisation, roundsDeFocalisationAttendus } from './progresEtendu';
import type { BattleState } from './etatDeBataille';
import type { CascadeStep } from './pendings/cascade';
import type { IncantationEnCours } from './pendings/incantation';
import { jetsEnVue } from './jetsEnVue';
import { fixtureText } from '../i18n/fixtureText';
import { MELEE } from './combatDeTest.testkit';
import { castingValue, focalisationValue, incantationArcane } from '../engine/canauxDeMagie';
import { castLandProbability, drDuJetDeFocalisation, resolveCasting } from '../engine/testDeMagie';
import { consumeMalepierre, focusCriticalDR, niSansFocalisation } from '../engine/magic';
import { resolveFocus } from '../engine/focalisation.testkit';
import { testValue } from '../engine/skills';
import { avecSequelles } from '../engine/trauma';
import { traumaById } from '../engine/evolutionDesTraumas';
import { deFixe } from '../engine/dice.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { catalogueDesVents, DOMAINE_A, SORT_A, SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActiveEffect, Combatant, ItemInstance } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { projeterLesEtats } from '../engine/conditions';
import { garanti } from '../lib/garanti';
import { d100 } from '../engine/dice';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

const PRIERE = { ...SORT_COMMUN, id: 'priere-du-contexte', label: 'Prière de test', famille: 'beni' as const };
const PROJECTILE = { ...SORT_COMMUN, id: 'projectile-du-contexte', label: 'Projectile de test', missile: true, damage: 4, effects: undefined };
/** Un Rituel et une Prière sans NI chiffré. */
const SANS_NI = { ...SORT_COMMUN, id: 'sans-ni-du-contexte', label: 'Rituel sans NI de test', cn: null };
const PRIERE_SANS_NI = { ...PRIERE, id: 'priere-sans-ni-du-contexte', label: 'Prière sans NI de test', cn: null };
/** Un Sort du Domaine A à longue Focalisation. */
const GRAND = { ...SORT_A, id: 'grand-sort-du-contexte', label: 'Grand sort de test', cn: 24 };
/** Les fixtures, le Domaine A modifié par la mer, les flammes et le lieu (LDB 48 l.201, l.686), les Prières murmurées à Difficulté accrue. MDG 11 l.9-15 ; LDB 40 l.42 */
const catalogueDuContexte = (fond: Catalogue, regles: Catalogue['composition']['regles'] = {}): Catalogue => {
  const livre = livreDe(catalogueDesVents(fond, { 'priere-conviction': true, ...regles }, PRIERE, PROJECTILE, GRAND, SANS_NI, PRIERE_SANS_NI));
  return catalogueDeTest({ ...livre, coeur: fond.composition.coeur, 'domains.json': (livre['domains.json'] ?? []).map((d) => d.id === DOMAINE_A.id ? { ...d, seaModifier: { incantationStormDR: -1, focalisationDR: -1, critFumbleOnTens: true }, castBonus: { compte: { etat: 'en-flammes' }, radiusM: { bonusOf: 'force-mentale' as const }, mod: 10 }, environmentBonus: { environments: ['rural'], mod: 5 } } : d) });
};

let banc: Banc;
const g = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.recomposer(catalogueDuContexte(g().catalogue));
  g().ensemencerLeTirage(7);
});

const passif = (label: string, op: GameOp): ActiveEffect => ({ label, bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [op] as never });
const WARD = -20;
const VENTS = 10;
const MER = { travelPlan: { mode: 'mer', sea: { weather: { vent: 'violente-tempete' } } } } as never;

function lanceur(over: Parameters<typeof combattantDeTest>[0] = {}): Combatant {
  return combattantDeTest({
    id: 'w', label: 'W', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, pos: { x: 2, y: 5 }, wounds: blessuresDeBase(20), weapons: [MELEE],
    characteristics: { intelligence: 45, 'force-mentale': 45, sociabilite: 45 },
    skills: [
      { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 },
      { id: 'priere', characteristic: 'sociabilite', advances: 10 },
      { id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 10 },
    ] as never,
    spells: [SORT_A.id, SORT_COMMUN.id, PROJECTILE.id, PRIERE.id],
    ...over,
  });
}

/** `w` face à `h`, que protège l'aura de `p` ; `loin`, hors de l'aura. LDB 43 l.145 */
function auCombat(w: Combatant, etat: { vents?: { connusDe: Camp[] }; enMer?: boolean } = {}) {
  const h = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', pos: { x: 8, y: 5 }, wounds: blessuresDeBase(20), weapons: [MELEE] });
  const p = combattantDeTest({ id: 'p', label: 'P', camp: 'groupe', pos: { x: 9, y: 5 }, wounds: blessuresDeBase(20), weapons: [MELEE],
    activeEffects: [{ label: 'Aura de test', bonus: 0, duration: { scale: 'rounds', left: 9 }, castWard: { radiusM: 4, mod: WARD } }] });
  const loin = combattantDeTest({ id: 'loin', label: 'Loin', camp: 'groupe', pos: { x: 8, y: 15 }, wounds: blessuresDeBase(20), weapons: [MELEE] });
  const order = [w.id, h.id, p.id, loin.id];
  const battle: BattleState = {
    combatants: [w, h, p, loin], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
    ...(etat.vents ? { windsOfMagic: { roll: 8, mod: VENTS, ...etat.vents } } : {}),
  };
  banc.setState({ mode: 'battle', scene: emptyScene('s', 20, 20) as never, battle, party: [h, p, loin], ...(etat.enMer ? MER as object : {}) });
  return { w, h, p, loin };
}

/** La ligne annoncée du jet `p` de `w` sur `h`, avant (`jete` faux) ou après le dé, puis la cible du jet tombé. */
function apercuEtJet(w: Combatant, sort: { id: string }, p: Partial<IncantationEnCours>) {
  const h = g().battle!.combatants.find((c) => c.id === 'h')!;
  const pc: IncantationEnCours = { casterId: w.id, targetId: h.id, spellId: sort.id, missile: false, result: null, ...p };
  const spell = garanti(entreeDe('spells', sort.id, g().catalogue), sort.id, 'sort de fixture');
  const apercu = (jete: boolean) => previewCast(g(), pc, w, h, spell, jete ? { success: true, roll: 1 } : null, g().catalogue);
  const avant = apercu(false), apres = apercu(true);
  banc.setState({ ...incantationPosee(pc) });
  jeterLIncantation(g());
  return { avant, apres, jet: garanti(incantationEnCours(g())?.result, sort.id, 'jet').target };
}
const somme = (l: { base: number; mods: readonly { value: number }[] }) => l.mods.reduce((n, m) => n + m.value, l.base);

describe('l’aperçu annonce la cible du jet (#6825)', () => {
  const nue = 55;
  for (const [nom, sort, p, cible] of [
    ['cible désignée sous l’aura', SORT_A, {}, nue + WARD],
    ['Zone d’Effet non posée : aucune aura', SORT_A, { zone: { center: null } }, nue],
    ['Zone d’Effet posée : l’aura de la cible', SORT_A, { zone: { center: { x: 8, y: 5 } } }, nue + WARD],
    ['Projectile sous l’aura', PROJECTILE, { missile: true }, nue + WARD],
    ['Projectile en Zone d’Effet non posée', PROJECTILE, { missile: true, zone: { center: null } }, nue],
    ['Prière à voix haute', PRIERE, {}, nue],
    ['Prière murmurée', PRIERE, { discreet: true }, nue - 10],
  ] as const) {
    it(nom, () => {
      const { w } = auCombat(lanceur());
      const { avant, jet } = apercuEtJet(w, sort, p as Partial<IncantationEnCours>);
      expect(jet).toBe(cible);
      expect(avant.target).toBe(jet);
    });
  }

  it('contrecoups, Avantage, passif et aura : les lignes somment à la cible du jet', () => {
    const { w } = auCombat(lanceur({ advantage: elanFixe(2), activeEffects: [passif('Fracture de test', { op: 'skillMod', skill: { id: 'langue' }, mod: -5 } as GameOp)] }));
    const { avant, jet } = apercuEtJet(w, SORT_A, {});
    expect(avant.base).toBe(nue);
    expect(avant.mods).toContainEqual(expect.objectContaining({ value: -5 }));
    expect(somme(avant)).toBe(jet);
    expect(avant.target).toBe(jet);
  });

  it('cible bornée : l’aperçu l’est comme le jet', () => {
    const { w } = auCombat(lanceur({ characteristics: { intelligence: 1 } }));
    const { avant, jet } = apercuEtJet(w, SORT_A, {});
    expect(somme(avant)).toBeLessThan(0);
    expect(avant.target).toBe(jet);
  });

  it('Vents Tourbillonnants tus : annoncés une fois le dé tombé seulement (LDB 46 l.182-192)', () => {
    const { w } = auCombat(lanceur(), { vents: { connusDe: [] } });
    const { avant, apres, jet } = apercuEtJet(w, SORT_A, {});
    expect(avant.target).toBe(nue + WARD);
    expect(jet).toBe(nue + WARD + VENTS);
    expect(apres.target).toBe(jet);
  });

  it('Vents Tourbillonnants révélés : annoncés avant le dé', () => {
    const { w } = auCombat(lanceur(), { vents: { connusDe: ['groupe', 'ennemis'] } });
    const { avant, jet } = apercuEtJet(w, SORT_A, {});
    expect(avant.target).toBe(jet);
    expect(somme(avant)).toBe(jet);
  });
});

describe('la valeur testée est celle de tout Test (#6648)', () => {
  it('un modificateur de Langue entre dans l’Incantation, un modificateur de Focalisation dans la Focalisation (LDB 18 l.198-200)', () => {
    const cat = g().catalogue;
    const foc = { id: 'focalisation' as const, spec: DOMAINE_A.id };
    const nu = lanceur();
    const atteint = lanceur({ activeEffects: [
      passif('Mâchoire de test', { op: 'skillMod', skill: { id: 'langue' }, mod: -30 } as GameOp),
      passif('Trouble de test', { op: 'skillMod', skill: { id: 'focalisation' }, mod: -15 } as GameOp),
    ] });
    expect(castingValue(atteint, incantationArcane(), cat) - castingValue(nu, incantationArcane(), cat)).toBe(-30);
    expect(focalisationValue(atteint, foc, cat) - focalisationValue(nu, foc, cat)).toBe(-15);
    expect(focalisationValue(atteint, foc, cat)).toBe(testValue(atteint, { skill: foc }, undefined, cat));
  });
});

describe('la Focalisation lit le Domaine et le lieu, comme l’Incantation (LDB 48 l.201, l.686)', () => {
  /** `w` En flammes sous sa propre aura, au milieu rural : +10 du Domaine, +5 du lieu, aucune aura (aucune cible). */
  function auFeu(vents?: { connusDe: Camp[] }) {
    const w = lanceur({ spells: [GRAND.id], activeEffects: [{ label: 'Aura de test', bonus: 0, duration: { scale: 'rounds', left: 9 }, castWard: { radiusM: 4, mod: WARD } }] });
    projeterLesEtats(w, [{ id: COND.enFlammes, value: 1 }]);
    auCombat(w, { vents });
    banc.setState({ scene: { ...g().scene!, environment: 'rural' } as never, enSceneDepuis: 0 });
    return { w, sort: garanti(entreeDe('spells', GRAND.id, g().catalogue), GRAND.id, 'sort de fixture') };
  }
  const nue = 55;

  it('l’étape annonce une ligne par bonus, à la cible du jet', () => {
    const { w, sort } = auFeu();
    const etape = etapeDeFocalisation(g, w, sort)!;
    expect(etape.base).toBe(nue);
    expect(etape.mods!.map((m) => m.value)).toEqual([10, 5]);
    expect(etape.target).toBe(nue + 15);
  });

  /** L'étape de Focalisation de `w`, lue à l'écran avant le dé puis une fois le dé tombé. MUTATION : `etapeAnnoncee` rend
   *  `step` (`jetsEnVue.ts`) — rouge. */
  it('les Vents se disent avant le dé au seul lanceur dont le camp les connaît, et comptent au jet de tous (LDB 46 l.182-192)', () => {
    const lue = (connusDe: Camp[]) => {
      const { w, sort } = auFeu({ connusDe });
      const etape = etapeDeFocalisation(g, w, sort)!;
      const vue = (result: CascadeStep['result']) => {
        banc.setState({ pendingCascade: { title: fixtureText('Focalisation'), icon: 'objet/arme', purpose: 'combat', cursor: 0, seq: 1, participants: [{ ...etape, result }] } });
        const l = garanti(jetsEnVue(g())[0], 'focalisation', 'jet en vue').lignes[0];
        if (l.genre !== 'test') throw new Error(`ligne de Test attendue, lu ${l.genre}`);
        return { cible: l.cible, vents: !!l.mods?.some((m) => m.ref?.category === 'ventsTourbillonnants') };
      };
      return { jet: etape.target, avant: vue(null), apres: vue({ roll: 20, target: etape.target!, sl: drFixe(5), success: verdictFixe(true) }) };
    };
    const jet = nue + 15 + VENTS;
    expect(lue(['ennemis'])).toEqual({ jet, avant: { cible: jet, vents: true }, apres: { cible: jet, vents: true } });
    expect(lue(['groupe'])).toEqual({ jet, avant: { cible: nue + 15, vents: false }, apres: { cible: jet, vents: true } });
  });

  it('l’IA estime ses Rounds au même contexte, les Vents tus exceptés', () => {
    const { w, sort } = auFeu({ connusDe: [] });
    const rounds = (extraMod: number) => roundsDeFocalisationAttendus(w, sort, { extraMod, env: {} }, g().catalogue)!;
    expect(rounds(15), 'prémisse : le Domaine et le lieu changent l’estimation').not.toBe(rounds(0));
    expect(rounds(15), 'prémisse : les Vents tus la changeraient').not.toBe(rounds(15 + VENTS));
    expect(buildAiInput(w, g).spells.find((x) => x.id === GRAND.id)!.focusState).toMatchObject({ rounds: rounds(15) });
  });
});

describe('le terrain du dernier lieu ne pèse pas sur l’intermède (LDB 23 l.5)', () => {
  it('le bonus d’environnement du Domaine vaut en scène, et ni en intermède ni en route', () => {
    const w = lanceur();
    const extra = () => jetNaturelDeFocalisation(g(), w, garanti(entreeDe('spells', SORT_A.id, g().catalogue), SORT_A.id, 'sort de fixture'), g().catalogue).extraMod;
    banc.setState({ battle: null, party: [w], scene: { ...emptyScene('s'), environment: 'rural' } as never, enSceneDepuis: 0, interlude: null });
    expect(extra()).toBe(5);
    banc.setState({ enSceneDepuis: null });
    expect(extra()).toBe(0);
    banc.setState({ enSceneDepuis: 0, interlude: { perHero: {} } as never });
    expect(extra()).toBe(0);
  });
});

describe('l’estimation est la fréquence des cent dés du jet (#6820)', () => {
  const spellDe = (id: string) => garanti(entreeDe('spells', id, g().catalogue), id, 'sort de fixture');
  /** Fréquence des Sorts partis sur les cent dés du jet réel. */
  const frequence = (w: Combatant, extraMod: number, sea = {}) => {
    let partis = 0;
    for (let r = 1; r <= 100; r++) if (resolveCasting(w, spellDe(SORT_A.id), d100(deFixe(r)), undefined, extraMod, sea as never, undefined, {}, undefined, g().catalogue).cast) partis++;
    return partis / 100;
  };
  const TEMPETE = { atSea: true, wind: 'violente-tempete' };

  it('`castLandProbability` : à terre, sous l’aura, en mer, et les deux', () => {
    const w = lanceur();
    const vues = new Set<number>();
    for (const extraMod of [0, WARD]) for (const sea of [undefined, TEMPETE]) {
      const f = frequence(w, extraMod, sea);
      expect(castLandProbability(w, spellDe(SORT_A.id), { extraMod, sea, env: {} }, g().catalogue)).toBe(f);
      vues.add(f);
    }
    expect(vues.size, 'chaque contexte change l’estimation').toBe(4);
  });

  const auTour = (w: Combatant, etat: Parameters<typeof auCombat>[1] = {}) => {
    const { h, loin } = auCombat(w, etat);
    const input = buildAiInput(w, g).spells.find((s) => s.id === SORT_A.id)!;
    return { h, loin, sort: input };
  };

  it('`buildAiInput` : la chance suit la cible, l’aura et la mer du jet', () => {
    const w = lanceur();
    const { h, loin, sort } = auTour(w, { enMer: true });
    expect(sort.landProb(h)).toBe(frequence(w, WARD, TEMPETE));
    expect(sort.landProb(loin)).toBe(frequence(w, 0, TEMPETE));
    expect(sort.landProb(null), 'Zone d’Effet : aucune aura').toBe(frequence(w, 0, TEMPETE));
  });

  it('`buildAiInput` : les Vents tus restent inconnus, les Vents révélés comptent (LDB 46 l.182-192)', () => {
    const w = lanceur();
    const tus = auTour(w, { vents: { connusDe: [] } });
    expect(tus.sort.landProb(tus.loin)).toBe(frequence(w, 0));
    const dits = auTour(w, { vents: { connusDe: ['groupe', 'ennemis'] } });
    expect(dits.sort.landProb(dits.loin)).toBe(frequence(w, VENTS));
    expect(frequence(w, VENTS)).not.toBe(frequence(w, 0));
  });

  /** Moyenne des Rounds du pas joué, depuis la réserve et la malepierre de `w` : la chance que chaque Round en demande un
   *  autre, sommée, la pierre entamée à chaque Round (`consumeMalepierre`). VDM 10 l.163-165 */
  function moyenneJouee(w: Combatant, sort: ReturnType<typeof spellDe>, atSea: boolean, cat: Catalogue): number {
    const ni = garanti(niSansFocalisation(sort, w, {}, cat), sort.id, 'NI du sort');
    const cle = (c: Combatant) => JSON.stringify([c.focus?.dr ?? 0, (c.items ?? []).map((it) => it.niReserve)]);
    const pas = new Map<string, { apres: Combatant; cle: string }[]>();
    const jets = Array.from({ length: 100 }, (_, i) => resolveFocus(w, sort, deFixe(i + 1), undefined, atSea, 0, {}, {}, cat));
    const depuis = (c: Combatant) => jets.map((jet) => {
      const { dr, malepierreConsumed } = drDuJetDeFocalisation(c, sort, { success: jet.success, sl: jet.sl ?? 0 }, atSea, {}, cat);
      const { total } = progresDeFocalisation(sort, { ...jet, dr }, c, ni, cat);
      const apres = { ...c, items: c.items?.map((it) => ({ ...it })), focus: { spell: sort.id, dr: jet.isCritical ? focusCriticalDR(c, total, ni, cat) : total } };
      consumeMalepierre(apres, malepierreConsumed, cat);
      return { apres, cle: cle(apres) };
    });
    let enCours = new Map([[cle(w), { c: w, chance: 1 }]]);
    let rounds = 0;
    for (;;) {
      const reste = [...enCours.values()].reduce((a, b) => a + b.chance, 0);
      if (reste < 1e-4) return rounds;
      rounds += reste;
      const suite = new Map<string, { c: Combatant; chance: number }>();
      for (const [k, { c, chance }] of enCours) {
        if (!pas.has(k)) pas.set(k, depuis(c));
        for (const { apres, cle: vers } of pas.get(k)!) {
          if (apres.focus!.dr >= ni) continue;
          suite.set(vers, { c: apres, chance: (suite.get(vers)?.chance ?? 0) + chance / 100 });
        }
      }
      enCours = suite;
    }
  }

  for (const [edition, fond, regles] of [
    ['4e', undefined, {}], ['4e, magie-vdm-incantation', undefined, { 'magie-vdm-incantation': true }], ['5e', catalogueDuJeu5e, {}],
  ] as const) {
    it(`les Rounds de Focalisation attendus (${edition}) : la moyenne du pas joué, réserve nulle et entamée, à terre et en mer`, () => {
      banc = ouvrirLeBanc(fond ? { catalogue: fond() } : {});
      banc.recomposer(catalogueDuContexte(g().catalogue, regles));
      const cat = g().catalogue;
      const sort = spellDe(GRAND.id);
      const vues = [0, 9].flatMap((dr) => [false, true].map((atSea) => {
        const w = lanceur(dr ? { focus: { spell: sort.id, dr } } : {});
        const attendus = roundsDeFocalisationAttendus(w, sort, { sea: { atSea }, env: {} }, cat)!;
        expect(attendus, `réserve ${dr}, en mer ${atSea}`).toBeCloseTo(moyenneJouee(w, sort, atSea, cat), 1);
        return attendus;
      }));
      expect(new Set(vues.map((v) => v.toFixed(1))).size, 'la réserve et la mer changent l’estimation').toBe(4);
    });
  }

  it('les Rounds attendus comptent la malepierre jusqu’à son épuisement (VDM 10 l.163-165)', () => {
    banc.recomposer(catalogueDuContexte(ouvrirLeBanc().getState().catalogue, { 'magie-vdm-incantation': true }));
    const cat = g().catalogue;
    const sort = spellDe(GRAND.id);
    const vues = [0, 3, 12].map((niReserve) => {
      const w = lanceur({ items: [{ uid: 'pierre', label: 'Pierre de test', kind: 'misc', qualities: [], enc: 0, equipped: false, niReserve } as unknown as ItemInstance] });
      const attendus = roundsDeFocalisationAttendus(w, sort, { env: {} }, cat)!;
      expect(attendus, `pierre de ${niReserve} NI`).toBeCloseTo(moyenneJouee(w, sort, false, cat), 2);
      expect(w.items![0].niReserve, 'estimer n’entame pas la pierre').toBe(niReserve);
      return attendus;
    });
    expect(vues, 'chaque réserve change l’estimation').toEqual([...new Set(vues)].sort((a, b) => b - a));
    expect(vues).toHaveLength(3);
  });

  it('un NI que les cent dés n’atteignent jamais : aucune Focalisation offerte à l’IA', () => {
    const w = lanceur({ characteristics: { 'force-mentale': 1 }, skills: [{ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 1 }] as never, spells: [GRAND.id] });
    auCombat(w);
    expect(roundsDeFocalisationAttendus(w, spellDe(GRAND.id), { env: {} }, g().catalogue)).toBeNull();
    expect(buildAiInput(w, g).spells.find((s) => s.id === GRAND.id)!.focusState).toBe('none');
  });
});

describe('le DR d’un effet du lanceur entre une fois à chaque jet de magie (CRB 028 l.220)', () => {
  const BENEDICTION = { label: 'Effet de test', bonus: 0, duration: { scale: 'rounds', left: 9 }, testModDR: 2 } as ActiveEffect;
  const drDe = (lignes: readonly { label: string; dr: number }[] | undefined) => (lignes ?? []).map((l) => l.dr);
  const spellDe = (id: string) => garanti(entreeDe('spells', id, g().catalogue), id, 'sort de fixture');

  it('l’Incantation : l’aperçu l’annonce, le jet le compte', () => {
    const sl = (activeEffects: ActiveEffect[]) => {
      auCombat(lanceur({ activeEffects }));
      imposerLesD100(23);
      const { avant } = apercuEtJet(g().battle!.combatants[0], SORT_A, {});
      return { dr: incantationEnCours(g())!.result!.sl, lignes: drDe(avant.modsDR) };
    };
    expect(sl([])).toEqual({ dr: 1, lignes: [] });
    expect(sl([BENEDICTION])).toEqual({ dr: 3, lignes: [2] });
  });

  it('l’estimation est la fréquence du jet sous l’effet', () => {
    const chance = (activeEffects: ActiveEffect[]) => {
      const w = lanceur({ activeEffects });
      let partis = 0;
      for (let r = 1; r <= 100; r++) if (resolveCasting(w, spellDe(SORT_A.id), r, undefined, 0, {}, undefined, {}, undefined, g().catalogue).cast) partis++;
      expect(castLandProbability(w, spellDe(SORT_A.id), { env: {} }, g().catalogue)).toBe(partis / 100);
      return partis;
    };
    expect(chance([BENEDICTION])).toBeGreaterThan(chance([]));
  });

  it('la Focalisation et la dissipation : une seule ligne', () => {
    const { w } = auCombat(lanceur({ spells: [GRAND.id], activeEffects: [BENEDICTION] }));
    expect(drDe(etapeDeFocalisation(g, w, spellDe(GRAND.id))!.modsDR)).toEqual([2]);
    expect(drDe(etapeDeDissipation(g, w, { spellId: SORT_A.id, casterId: 'h', label: SORT_A.label, ni: 2 } as never)!.modsDR)).toEqual([2]);
  });
});

describe('une incantation réécrite se juge en mer comme son premier jet (MDG 11 l.9)', () => {
  /** L'issue au dé `de` du Sort du Domaine A en mer, puis réécrite par `reecrire`. */
  function reecrite(de: number, reecrire: () => void) {
    const { w } = auCombat(lanceur({ camp: 'groupe', fortune: 1, resolve: 1, resilience: 1, talents: [{ talentId: 'magie-des-arcanes', spec: DOMAINE_A.id as never, times: 1 }] }), { enMer: true });
    imposerLesD100(de);
    apercuEtJet(w, SORT_A, {});
    const premier = incantationEnCours(g())!.result!;
    reecrire();
    const second = incantationEnCours(g())!.result!;
    expect(second, 'prémisse : le jet est réécrit').not.toBe(premier);
    return [premier, second].map((r) => ({ critique: r.isCritical, maladresse: r.isFumble }));
  }

  it('« +1 DR » garde le Critique et la Maladresse d’un dé fini par 0', () => {
    expect(reecrite(20, () => g().jetAjouterUnDR('cascade', idDeLIncantation(g())))).toEqual([{ critique: true, maladresse: false }, { critique: true, maladresse: false }]);
    expect(reecrite(90, () => g().jetAjouterUnDR('cascade', idDeLIncantation(g())))).toEqual([{ critique: false, maladresse: true }, { critique: false, maladresse: true }]);
  });

  it('un dé choisi fini par 0 est Critique', () => {
    expect(reecrite(23, () => g().jetImposerLeResultat('cascade', 20, idDeLIncantation(g())))[1]).toEqual({ critique: true, maladresse: false });
  });
});

describe('un Sort sans NI chiffré se refuse, une Prière jamais (LDB 46 l.24 ; LDB 40 l.13)', () => {
  const sort = (id: string) => garanti(entreeDe('spells', id, g().catalogue), id, 'sort de fixture');
  const REFUS = { motif: 'rituelNoFormula', sort: { id: SANS_NI.id } };

  it('connu : ni Incantation, ni Focalisation, ni IA', () => {
    const { w, h } = auCombat(lanceur({ spells: [SANS_NI.id, SORT_COMMUN.id] }));
    expect(refusDuLancer(g(), w, h, sort(SANS_NI.id))).toEqual(REFUS);
    expect(refusDeFocalisation(w, sort(SANS_NI.id), g().catalogue)).toEqual(REFUS);
    castSpell(g, banc.setState, w, h, SANS_NI.id, null);
    expect(incantationEnCours(g())).toBeNull();
    expect(buildAiInput(w, g).spells.map((s) => s.id)).toEqual([SORT_COMMUN.id]);
  });

  it('une Prière sans NI s’incante : lancée sur un Test réussi', () => {
    const { w, h } = auCombat(lanceur({ spells: [PRIERE_SANS_NI.id], talents: [{ talentId: 'beni', times: 1 }] }));
    expect(refusDuLancer(g(), w, h, sort(PRIERE_SANS_NI.id))).toBeNull();
    expect(buildAiInput(w, g).spells.map((s) => s.id)).toEqual([PRIERE_SANS_NI.id]);
    imposerLesD100(23);
    apercuEtJet(w, PRIERE_SANS_NI, {});
    expect(incantationEnCours(g())!.result).toMatchObject({ cast: true });
  });
});

for (const [edition, fond] of [['4e', undefined], ['5e', catalogueDuJeu5e]] as const) {
  describe(`Langue amputée (${edition}) : un Sort se prononce (LDB 18 l.257 ; LDB 46 l.120 ; CRB 038 l.302 ; CRB 070 l.49)`, () => {
    beforeEach(() => {
      banc = ouvrirLeBanc(fond ? { catalogue: fond() } : {});
      banc.recomposer(catalogueDuContexte(g().catalogue));
    });
    const muet = () => lanceur({ talents: [{ talentId: 'beni', times: 1 }], traumas: avecSequelles([], [traumaById('langue-amputee', 'tete', g().catalogue)]) });
    const sortDe = (id: string) => garanti(entreeDe('spells', id, g().catalogue), id, 'sort de fixture');

    it('l’Incantation est refusée avant le dé, dont un 03 lancerait le Sort', () => {
      const facile = { ...sortDe(SORT_A.id), cn: 0 };
      expect(resolveCasting(muet(), facile, d100(deFixe(3)), undefined, 0, undefined, undefined, {}, undefined, g().catalogue).cast, 'prémisse : le 03 réussit').toBe(true);
      const { w, h } = auCombat(muet());
      expect(refusDuLancer(g(), w, h, sortDe(SORT_A.id))).toMatchObject({ motif: 'incantationBloquee', par: 'Langue amputée' });
      castSpell(g, banc.setState, w, h, SORT_A.id, null);
      expect(incantationEnCours(g())).toBeNull();
    });

    it('la Prière se prononce aussi, la Focalisation non (LDB 40 l.17 ; CRB 065 l.17)', () => {
      const { w, h } = auCombat(muet());
      expect(refusDuLancer(g(), w, h, sortDe(PRIERE.id))).toMatchObject({ motif: 'priereBloquee', par: 'Langue amputée' });
      expect(refusDeFocalisation(w, sortDe(SORT_A.id), g().catalogue)).toBeNull();
    });

    it('l’IA n’a que les sorts qu’elle peut lancer', () => {
      const { w } = auCombat(muet());
      expect(buildAiInput(w, g).spells.map((s) => s.id)).toEqual([]);
    });
  });
}
