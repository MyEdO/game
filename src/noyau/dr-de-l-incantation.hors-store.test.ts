/**
 * Le modificateur de DR borné à l'Incantation d'un Domaine (`testMod.domains`) ou à tout autre Test (`saufContexte`) : une
 * fois par jet, la même à dé égal sur chaque voie, dans l'estimation et dans la ligne annoncée, aux deux cœurs.
 * HEPG 16 l.42 ; LDB 17 l.68 ; CRB 024 l.58-63
 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { flowStakeRef } from '../data/index';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deFixe } from '../engine/dice.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { drDesEffets } from '../engine/conditions';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import {
  castLandProbability,
  castTestDRModsSurReussite,
  focalisationTestee,
  focalisationValue,
  focusDROf,
  lignesDuTestDeMagie,
  resolveCasting,
} from '../engine/magic';
import type { Coeur } from '../engine/modeleDeProgression';
import { applyOps, type GameOp } from '../engine/ops';
import { getTestPolicy } from '../engine/testPolicy';
import { cibleDuTest, jeterLeDe, type JetDeTest } from '../engine/tests';
import { sommeDesModificateursDR, type Combatant, type LigneDeDR } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { cascadeDeTest } from './cascade.testkit';
import { fenetreDIncantation } from './fenetreDIncantation';
import { jetsEnVue } from './jetsEnVue';
import { cleDeFixture } from './noyau.testkit';
import { monoStep, openSequence } from './rollSeam';
import { roundsDeFocalisationAttendus } from './progresEtendu';
import { FLOWS } from './rollFlowSpecs';

const MALUS = 2;
const AILLEURS = 1;
const NI = 2;
const FEU = 'epreuve-du-feu';
const OMBRES = 'epreuve-des-ombres';
const COMMUN = 'epreuve-commune';
const PRIERE = 'epreuve-de-priere';
const duFeu: GameOp = { op: 'testMod', amount: -MALUS, unite: 'dr', contexte: 'incantation', domains: ['feu'] };
const horsIncantation: GameOp = { op: 'testMod', amount: -AILLEURS, unite: 'dr', saufContexte: 'incantation' };

const catalogue = (coeur: Coeur): Catalogue => {
  const source = sourceDuCoeur(coeur);
  const sort = (id: string, champs: object) => ({
    id, label: id, type: 'spells', ecole: 'Magie des Arcanes', family: 'arcane', subType: null, cn: 0, desc: '', source,
    range: { kind: 'distance', value: 30, unit: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, ...champs,
  });
  const talent = (id: string, passive: GameOp[]) => ({ id, label: id, type: 'talents', max: 1, desc: '', source, passive });
  return catalogueAvec({
    'talents.json': [talent('malus-du-feu', [duFeu]), talent('malus-hors-incantation', [horsIncantation])],
    'spells.json': [
      sort(FEU, { domainId: { id: 'feu' }, cn: NI }), sort(OMBRES, { domainId: { id: 'ombres' } }), sort(COMMUN, { commun: true }),
      sort(PRIERE, { family: 'beni', ecole: 'Bénédiction' }),
    ],
  } as never, { regles: {}, coeur });
};

let banc: Banc;
afterEach(() => setDesFixes(false));

describe.each(['4e', '5e'] as const)('DR du porteur à l’Incantation, cœur %s', (coeur) => {
  const cat = catalogue(coeur);
  const mage = (talents: string[], domaines: string[] = ['feu']): Combatant => {
    const c = combattantDeTest({
      id: 'A', kind: 'heros', wounds: blessuresDeBase(30), advantage: elanFixe(0),
      skills: [
        { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 },
        ...['feu', 'ombres'].map((spec) => ({ id: 'focalisation' as const, spec, characteristic: 'force-mentale' as const, advances: 30 })),
        { id: 'priere', characteristic: 'sociabilite', advances: 30 },
      ],
      talents: [...domaines.map((spec) => ({ talentId: 'magie-des-arcanes', spec, times: 1 })), ...talents.map((talentId) => ({ talentId, times: 1 }))],
    } as never);
    c.resilience = 3; c.fate = 3; c.fortune = 3;
    return c;
  };
  /** Le banc où `c` est de la partie : la porte des jets y lit son porteur. */
  const poser = (c: Combatant): Combatant => {
    banc = ouvrirLeBanc({ catalogue: cat });
    banc.setState({
      party: [c], battle: { combatants: [c, combattantDeTest({ id: 'E', kind: 'ennemi' })], log: [], order: ['A', 'E'], turn: 0, round: 1 },
    } as never);
    return garanti(banc.getState().party[0], 'A', 'mage du banc');
  };
  const sort = (id: string) => garanti(entreeDe('spells', id, cat), id, 'sort de fixture');
  const incanter = (c: Combatant, id: string, de: number) => resolveCasting(c, sort(id), deFixe(de), 'intermediaire', 0, {}, {}, {}, [], cat);
  const focaliser = (c: Combatant, id: string, de: number) => {
    const skill = garanti(focalisationTestee(c, sort(id)), id, 'Focalisation du mage');
    const cible = cibleDuTest(focalisationValue(c, skill, cat), 'intermediaire', 0, getTestPolicy(cat), sommeDesModificateursDR(drDesEffets(c, {}, cat)));
    return focusDROf(c, sort(id), jeterLeDe({ porteur: c.id, teste: { skill } }, de, cible, undefined, getTestPolicy(cat), cat), false, {}, {}, cat).adj;
  };
  /** Le DR que `talents` ajoutent à la mesure `f`. */
  const apport = (talents: string[], f: (c: Combatant) => number, domaines?: string[]) => f(poser(mage(talents, domaines))) - f(poser(mage([], domaines)));
  const simple = (jet: Pick<JetDeTest, 'teste'>) => (c: Combatant) =>
    jeterLeDe({ porteur: c.id, ...jet }, 12, cibleDuTest(50, 'intermediaire', 0, getTestPolicy(cat)), undefined, getTestPolicy(cat), cat).sl;

  describe('portée', () => {
    it('le malus du Domaine pèse une fois sur l’Incantation d’un Sort de ce Domaine, réussie comme ratée', () => {
      for (const de of [12, 73]) expect(apport(['malus-du-feu'], (c) => incanter(c, FEU, de).sl), `dé ${de}`).toBe(-MALUS);
    });
    it('il ne pèse sur aucun autre Domaine, ni la Focalisation, ni une Prière, ni une Dissipation', () => {
      const deux = ['feu', 'ombres'];
      expect(apport(['malus-du-feu'], (c) => incanter(c, OMBRES, 12).sl, deux), 'Sort des Ombres').toBe(0);
      expect(apport(['malus-du-feu'], (c) => focaliser(c, FEU, 12).sl, deux), 'Focalisation').toBe(0);
      expect(apport(['malus-du-feu'], (c) => incanter(c, PRIERE, 12).sl), 'Prière').toBe(0);
      expect(apport(['malus-du-feu'], simple({ teste: { skill: { id: 'langue', spec: 'magick' } } })), 'Dissipation').toBe(0);
    });
    it('le malus de tout autre Test est absent de l’Incantation d’un Sort, présent ailleurs', () => {
      expect(apport(['malus-hors-incantation'], (c) => incanter(c, FEU, 12).sl), 'Incantation').toBe(0);
      expect(apport(['malus-hors-incantation'], (c) => focaliser(c, FEU, 12).sl), 'Focalisation').toBe(-AILLEURS);
      expect(apport(['malus-hors-incantation'], (c) => incanter(c, PRIERE, 12).sl), 'Prière').toBe(-AILLEURS);
      expect(apport(['malus-hors-incantation'], simple({ teste: { characteristic: 'endurance' } })), 'Test simple').toBe(-AILLEURS);
    });
    it('un Sort commun se lance dans le Domaine d’Arcane du lanceur', () => {
      expect(apport(['malus-du-feu'], (c) => incanter(c, COMMUN, 12).sl), 'mage du Feu').toBe(-MALUS);
      expect(apport(['malus-du-feu'], (c) => incanter(c, COMMUN, 12).sl, ['ombres']), 'mage des Ombres').toBe(0);
    });
    it('l’effet actif posé par l’op porte la même portée que le passif', () => {
      const sous = (op: GameOp) => (f: (c: Combatant) => number) => {
        const c = poser(mage([]));
        const avant = f(c);
        applyOps(c, [{ ...op, durationRounds: 3 } as GameOp], { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), label: 'Voile', catalogue: cat });
        return f(c) - avant;
      };
      for (const de of [12, 73]) expect(sous(duFeu)((c) => incanter(c, FEU, de).sl), `Feu, dé ${de}`).toBe(-MALUS);
      expect(sous(duFeu)((c) => incanter(c, OMBRES, 12).sl), 'Sort des Ombres').toBe(0);
      expect(sous(duFeu)((c) => focaliser(c, FEU, 12).sl), 'Focalisation').toBe(0);
      expect(sous(horsIncantation)((c) => incanter(c, FEU, 12).sl), 'hors Incantation : Sort').toBe(0);
      expect(sous(horsIncantation)((c) => focaliser(c, FEU, 12).sl), 'hors Incantation : Focalisation').toBe(-AILLEURS);
    });
    it('un bonus de Domaine pour la prochaine aventure suit le Domaine du lancement d’un Sort commun', () => {
      const c = poser(mage([]));
      const nu = castTestDRModsSurReussite(c, 'incantation', { spell: sort(COMMUN), env: {} }, cat);
      applyOps(c, [{ op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, domaine: { id: 'feu' }, bonus: 1, pourLaProchaineAventure: 'pendant' }],
        { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), label: 'Augures', catalogue: cat });
      expect(castTestDRModsSurReussite(c, 'incantation', { spell: sort(COMMUN), env: {} }, cat) - nu).toBe(1);
    });
  });

  describe('à dé égal, chaque voie rend le DR du jet naturel', () => {
    const DE = 12;
    const issue = () => garanti(banc.getState().pendingCast?.result, 'A', 'jet d’incantation');
    /** L'incantation en attente du mage sous malus, après le dé `de` jeté avant ce malus, ou sans dé. */
    const ouvrir = (de: number | null) => {
      const result = de && incanter(poser(mage([])), FEU, de);
      const c = poser(mage(['malus-du-feu']));
      setDesFixes(true);
      banc.setState({ pendingCast: { casterId: 'A', targetId: 'E', spellId: FEU, missile: false, result } } as never);
      return c;
    };
    it('dé fixé', () => {
      const c = ouvrir(73);
      banc.getState().jetImposerLeResultat('incantation', DE);
      expect(issue().roll).toBe(DE);
      expect(issue().sl).toBe(incanter(c, FEU, DE).sl);
    });
    it('Résilience, dé par défaut puis dé choisi', () => {
      const c = ouvrir(null);
      banc.getState().jetForcerLaReussite('incantation');
      expect(banc.getState().pendingCast, 'prémisse : la dépense est faite').toMatchObject({ forcee: true });
      expect(issue().sl, `dé par défaut ${issue().roll}`).toBe(incanter(c, FEU, issue().roll).sl);
      banc.getState().jetImposerLeResultat('incantation', DE);
      expect(issue().roll).toBe(DE);
      expect(issue().sl, 'dé choisi').toBe(incanter(c, FEU, DE).sl);
    });
    it('relance', () => {
      const c = ouvrir(73);
      banc.getState().jetRelancer('incantation');
      expect(issue().sl, `dé relancé ${issue().roll}`).toBe(incanter(c, FEU, issue().roll).sl);
    });
  });

  it('l’estimation de l’Incantation compte les cent jets naturels', () => {
    const des = Array.from({ length: 100 }, (_, i) => i + 1);
    for (const talents of [[], ['malus-du-feu'], ['malus-hors-incantation']]) {
      const c = poser(mage(talents));
      expect(castLandProbability(c, sort(FEU), { env: {} }, cat), `${talents}`).toBe(des.filter((de) => incanter(c, FEU, de).cast).length / 100);
    }
  });

  it('l’estimation de la Focalisation compte le DR du porteur, passif ou effet actif, comme celui d’une armure égale', () => {
    const rounds = (c: Combatant) => garanti(roundsDeFocalisationAttendus(c, sort(FEU), { env: {} }, cat), FEU, 'estimation');
    const enArmure = { ...mage([]), items: [{ id: 'a1', kind: 'armor', label: 'Plastron', equipped: true, pa: AILLEURS, locs: ['corps'] }] } as unknown as Combatant;
    const sousEffet = mage([]);
    applyOps(sousEffet, [{ ...horsIncantation, durationRounds: 3 } as GameOp], { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), label: 'Voile', catalogue: cat });
    expect(rounds(enArmure), 'prémisse : un DR de moins allonge la Focalisation').toBeGreaterThan(rounds(mage([])));
    expect(rounds(mage(['malus-hors-incantation'])), 'passif').toBeCloseTo(rounds(enArmure), 10);
    expect(rounds(sousEffet), 'effet actif').toBeCloseTo(rounds(enArmure), 10);
  });

  it('la fenêtre et la vue des jets nomment chaque DR une fois, armure comprise', () => {
    const c = mage(['malus-du-feu', 'malus-hors-incantation']);
    applyOps(c, [{ ...duFeu, amount: -1, durationRounds: 3 } as GameOp], { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), label: 'Voile', catalogue: cat });
    c.items = [{ id: 'a1', kind: 'armor', label: 'Plastron', equipped: true, pa: 2, locs: ['corps'] }] as never;
    poser(c);
    banc.setState({
      battle: null,
      pendingCascade: cascadeDeTest([{ id: 'incantation-du-banc', kind: cleDeFixture('castJet'), jet: 'incantation', actorId: 'A' }]),
      pendingCast: { casterId: 'A', targetId: 'A', spellId: FEU, missile: false, result: null },
    } as never);
    const nommees = (l: readonly LigneDeDR[] | undefined) => l?.map(({ label, dr }) => ({ label, dr }));
    const armure = lignesDuTestDeMagie(c, 'incantation', 'toujours', { spell: sort(FEU), env: {} }, cat);
    expect(nommees(armure)).toEqual([{ label: 'Armure', dr: armure[0].dr }]);
    const attendu = [{ label: 'Voile', dr: -1 }, { label: 'malus-du-feu', dr: -MALUS }, ...nommees(armure)!];
    expect(nommees(fenetreDIncantation(banc.getState())?.ligne?.modsDR), 'fenêtre').toEqual(attendu);
    expect(jetsEnVue(banc.getState()).find((j) => j.flux === 'incantation')?.lignes[0], 'vue des jets').toMatchObject({ modsDR: attendu });
  });

  it('la ligne d’un Test simple nomme le DR du porteur, avant comme après le dé', () => {
    const c = poser(mage(['malus-du-feu', 'malus-hors-incantation']));
    banc.setState({ battle: null } as never);
    const etape = garanti(monoStep({
      id: 'guet', kind: 'fouilleDuSite', actor: c, label: 'guet', rollLabel: 'guet', difficulty: 'intermediaire', stake: flowStakeRef('site-decouverte'),
      ligne: { test: { characteristic: 'endurance' } },
    } as never, cat), 'guet', 'étape');
    openSequence(banc.getState, banc.setState, { title: 'guet', purpose: 'test', steps: [etape] } as never);
    const ligne = () => jetsEnVue(banc.getState())[0].lignes[0];
    expect(ligne(), 'avant le dé').toMatchObject({ modsDR: [{ label: 'malus-hors-incantation', dr: -AILLEURS }] });
    banc.getState().jetLancer('cascade', 'guet');
    expect(ligne(), 'après le dé').toMatchObject({ modsDR: [{ label: 'malus-hors-incantation', dr: -AILLEURS }] });
  });
});

it('l’inversion garde le DR du porteur (cœur 4e)', () => {
  const cat = catalogue('4e');
  const lire = (talents: string[]) => {
    const jeton = { label: 'Jeton', bonus: 0, duration: { scale: 'adventure' }, reverseToken: {} };
    const c = combattantDeTest({
      id: 'A', kind: 'heros', wounds: blessuresDeBase(30), advantage: elanFixe(0), activeEffects: [jeton],
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }],
      talents: ['magie-des-arcanes', ...talents].map((talentId) => ({ talentId, times: 1, ...(talentId === 'magie-des-arcanes' ? { spec: 'feu' } : {}) })),
    } as never);
    banc = ouvrirLeBanc({ catalogue: cat });
    banc.setState({ party: [c], battle: { combatants: [c, combattantDeTest({ id: 'E', kind: 'ennemi' })], log: [], order: ['A', 'E'], turn: 0, round: 1 } } as never);
    const jeter = (de: number) => resolveCasting(c, garanti(entreeDe('spells', FEU, cat), FEU, 'sort'), deFixe(de), 'intermediaire', 0, {}, {}, {}, [], cat);
    banc.setState({ pendingCast: { casterId: 'A', targetId: 'E', spellId: FEU, missile: false, result: jeter(71) } } as never);
    FLOWS.incantation.inverser(banc.getState, banc.setState);
    const r = garanti(banc.getState().pendingCast?.result, 'A', 'jet inversé');
    expect(r.roll, 'prémisse : le dé est inversé').toBe(17);
    expect(r.sl).toBe(jeter(17).sl);
    return r.sl;
  };
  expect(lire(['malus-du-feu']) - lire([])).toBe(-MALUS);
});
