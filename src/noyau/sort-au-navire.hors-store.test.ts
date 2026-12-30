/**
 * #6232 — Un Sort vise un navire et agit sur lui : sa coque porte les effets actifs, que lisent la manœuvre, le voyage et
 * l'horloge, et l'op de navire se joue au navire de campagne. MDG 10 l.262-268, l.284 ; MDG 11 l.215, l.225 ; LDB 42 l.60
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { effetsDeSortSchema, spellTargetSchema } from '../data/schemas/grammaire/sort';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { navalSkillTestDR, navalTestTypeDR } from '../engine/navalTraits';
import { etatDeLaJauge } from '../engine/jauges';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { planEnMer } from './aubeDeVoyage.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { draineEtapes } from './cascade.testkit';
import { applierDe } from './cascade';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock, sortsDissipables } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { faitsDuLieu } from './faitsDuLieu';
import { PASSE } from './laissezPasser.testkit';
import { damageVesselHull } from './voyageEnMer/coque';
import { fixtureText } from '../i18n/fixtureText';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { shipManeuverParams } from './shipManeuver';
import { propulsionEnJeu, ventSurLaCoque } from './shipCrew';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { jeterLIncantation } from './incantation.testkit';

const feuille = (on: string, ...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops } }) as NonNullable<SpellData['effects']>;
const surLaCoque = (nom: string, ...ops: object[]) => sortDeTest(nom, {
  range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'navire' }, duration: { kind: 'clock', value: 30, unite: 'minutes' }, effects: feuille('target', ...ops),
});
const COURANTS = surLaCoque('courants', { op: 'moveMod', mod: -1 }, { op: 'skillDRBonus', crewTestType: { id: 'manoeuvre' }, bonus: -1 });
const VOIE = { ...surLaCoque('voie', { op: 'condition', id: { id: 'voie-d-eau' }, value: { surLaCible: { etat: 'voie-d-eau' } } }), target: { kind: 'navire', affects: { kind: 'compare', subject: { who: 'target', etat: 'voie-d-eau' }, op: '>=', value: 1 } } } as typeof COURANTS;
const HUMEUR = sortDeTest('humeur', { effects: feuille('navire', { op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: 1, dice: { n: 0, sides: 10, plus: 3 } } }) });
/** Un Sort à plusieurs cibles dont la feuille du navire lit le DR, et une avarie tirée au dé. */
const BENIE = sortDeTest('benie', { target: { kind: 'targets', n: 3 }, effects: { kind: 'sequence', etapes: [
  feuille('navire', { op: 'navireMod', m: 1, jusqua: { jours: { sum: [2, { dr: true }] } } }),
  feuille('navire', { op: 'meteoImposee', jours: { sum: [{ dice: { n: 1, sides: 10 } }, { times: { of: { dr: true }, facteur: 100 } }] }, ventInverse: true }),
] } } as never);
const VOILES = { ...surLaCoque('voiles', { op: 'moveMod', mod: 1 }, { op: 'skillDRBonus', skill: { id: 'voile' }, bonus: 1 }), target: { kind: 'navire', affects: { kind: 'navire', who: 'target', voiles: true } } } as typeof COURANTS;
poserLesSorts(COURANTS, VOIE, HUMEUR, BENIE, VOILES);

let banc: Banc;
const g = () => banc.getState();
const mage = (): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 1, careerTalent: { id: 'magie-mineure' } }, g().catalogue);
  return { ...h, characteristics: { ...h.characteristics, intelligence: 60, 'force-mentale': 50 }, spells: [COURANTS.id, VOIE.id, HUMEUR.id, BENIE.id, VOILES.id],
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }] as Combatant['skills'], talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] };
};
/** Le mage au port, puis en mer par la route de fixture ; `vent` d'ouest, cap à l'est. */
const embarquer = (vent = 'legere-brise', vehicleId = 'cogue') => {
  banc.setState({
    party: [mage()], battle: null, worldMap: carteDeMer, travelPlan: null, pendingCascade: null, gameTime: 8 * 60, lastUpkeepDay: 0,
    vessel: { uid: 'navire-1', vehicleId, jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] },
  } as never);
  const plan = planEnMer(g, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
  banc.setState({ travelPlan: { ...plan, sea: { ...plan.sea!, weather: { ...plan.sea!.weather!, vent } } } } as never);
};
const coque = () => g().travelPlan!.vehicle!;
const lancer = (spellId: string, cible?: string) => {
  g().incanterLeSort(g().party[0].id, spellId, cible);
  if (g().refus) return g().refus!.raison;
  imposerLesD100(21);
  jeterLIncantation(g());
  g().jetValider('cascade');
  draineEtapes(g);
  return null;
};
const poserSur = (c: Combatant, ops: GameOp[], minutes = 30) => applyOps(c, ops, { auteurId: null, idNeuf: idsDeTest, label: 'Sort', now: g().gameTime, defaultUntilTime: g().gameTime + minutes, catalogue: g().catalogue });
const allure = (c: Combatant) => {
  const p = propulsionEnJeu(g, c);
  return shipManeuverParams(c, 'maritime', g().catalogue, p.propulsion.id, ventSurLaCoque(g(), c));
};
beforeEach(() => { banc = ouvrirLeBanc(); g().ensemencerLeTirage(7); embarquer(); });

describe('Cible « navire »', () => {
  const batir = (id: string, creatureId: string, x: number): Combatant => combattantDeTest({ id, label: id, camp: 'ennemis', bodyShape: 'vehicule', creatureId, pos: { x, y: 0 }, conditions: [], weapons: [] });
  it('en combat : la coque à portée, jamais un corps, ni une coque hors de portée', () => {
    const lanceur = { ...g().party[0], pos: { x: 0, y: 0 } };
    const corps = combattantDeTest({ id: 'corps', label: 'corps', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const [pres, loin] = [batir('pres', 'cogue', 3), batir('loin', 'cogue', 200)];
    banc.setState({ battle: { combatants: [lanceur, corps, pres, loin], order: [lanceur.id], turn: 0, log: [], zones: [] } as never, scene: null as never });
    const refus = (c: Combatant): { motif: string } | undefined => castTargetBlock(g, lanceur, entreeDe('spells', COURANTS.id, g().catalogue)!, c)?.refus;
    expect([refus(pres), refus(loin)?.motif, refus(corps)]).toEqual([undefined, 'sortHorsDePortee', { motif: 'conditionDeLancement', sort: { id: COURANTS.id }, condition: { kind: 'navire', who: 'target' } }]);
  });

  it('en voyage : la coque du trajet, sans la nommer ; à terre, refus', () => {
    expect(lancer(COURANTS.id)).toBeNull();
    expect(coque().activeEffects?.flatMap((e) => e.passive ?? [])).toEqual([{ op: 'moveMod', mod: -1 }, { op: 'skillDRBonus', crewTestType: { id: 'manoeuvre' }, bonus: -1 }]);
    banc.setState({ travelPlan: null });
    expect(lancer(COURANTS.id)).toMatchObject({ motif: 'conditionDeLancement' });
  });

  it('à quai, la coque sans trajet ne se vise pas, et la feuille du navire se joue au navire de campagne (MDG 11 l.225)', () => {
    banc.setState({ travelPlan: null });
    const humeur = () => etatDeLaJauge(g().vessel!.jauges, entreeDe('jauges', 'humeur-de-manann', g().catalogue)!).score, avant = humeur();
    expect([lancer(HUMEUR.id), humeur() - avant, lancer(VOILES.id)]).toMatchObject([null, 3, { motif: 'conditionDeLancement' }]);
  });

  it('en voyage, Mer d’huile tombe sur la coque qui porte le groupe (LDB 48 l.246)', () => {
    embarquer('brise-fraiche');
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, focus: { spell: 'mer-d-huile', dr: 10 }, spells: ['mer-d-huile'], talents: [{ talentId: 'magie-des-arcanes', spec: 'cieux', times: 1 }] })) } as never));
    expect([lancer('mer-d-huile'), !!ventSurLaCoque(g(), coque())?.encalmine]).toEqual([null, true]);
  });

  it('« affects » trie les coques', () => {
    expect(lancer(VOIE.id, coque().id)).toMatchObject({ motif: 'cibleAbsente' });
    expect(parserSousCatalogue(spellTargetSchema, { kind: 'navire', affects: { kind: 'navire', who: 'target' } }, g().catalogue).success).toBe(true);
  });
});

describe('Effets actifs de la coque', () => {
  it('−1 M et −1 DR à la manœuvre, jusqu’à l’échéance, et la sauvegarde les garde', () => {
    const avant = allure(coque()).baseM;
    const dr = () => navalTestTypeDR(coque(), 'manoeuvre', g().catalogue);
    const drAvant = dr();
    lancer(COURANTS.id);
    expect(dr()).toBe(drAvant - 1);
    expect(allure(coque()).baseM).toBe(avant - 1);
    banc.setState({ travelPlan: JSON.parse(JSON.stringify(g().travelPlan)) });
    expect(allure(coque()).baseM).toBe(avant - 1);
    g().avancerLeTemps(31);
    expect(coque().activeEffects ?? []).toEqual([]);
    expect(allure(coque()).baseM).toBe(avant);
  });
});

describe('Vent sur la coque', () => {
  const pct = () => ventSurLaCoque(g(), coque());
  it('calme plat imposé : le voilier s’arrête, la galère passe aux avirons', () => {
    poserSur(coque(), [{ op: 'vent', force: { id: 'calme-plat' } }]);
    expect(allure(coque()).propulsionBloquee).toBe(true);
    embarquer('brise-fraiche', 'galere-de-guerre');
    poserSur(coque(), [{ op: 'vent', force: { id: 'calme-plat' } }]);
    expect(allure(coque())).toMatchObject({ propulsionBloquee: false, competence: { id: 'ramer' } });
  });

  it('un cran de plus sur le vent du jour, borné au plus fort', () => {
    expect(pct()).toMatchObject({ pctSail: 0 });
    poserSur(coque(), [{ op: 'vent', cran: 1 }]);
    expect(pct()).toMatchObject({ pctSail: 10 });
    poserSur(coque(), [{ op: 'vent', cran: 9 }]);
    expect(pct()).toEqual({ affaler: true });
  });

  it('favorable : ni pourcentage négatif, ni voiles à affaler', () => {
    const { sea } = g().travelPlan!;
    banc.setState({ travelPlan: { ...g().travelPlan!, sea: { ...sea!, weather: { ...sea!.weather!, vent: 'vent-modere' }, windFrom: 'est' } } });
    expect(pct()).toMatchObject({ pctSail: -50 });
    poserSur(coque(), [{ op: 'vent', favorable: true }]);
    expect(pct()).toEqual({ pctSail: 0, pctOther: 0 });
  });

  it('en combat, le vent du jour se prend au cap de la coque ; oblique, de côté', () => {
    embarquer('vent-modere');
    const ennemi = combattantDeTest({ id: 'ennemi', label: 'ennemi', camp: 'ennemis', bodyShape: 'vehicule', creatureId: 'cogue', pos: { x: 1, y: 1 }, conditions: [], weapons: [] });
    const au = (cap: string) => {
      banc.setState({ battle: { combatants: [ennemi], order: ['ennemi'], turn: 0, log: [] } as never, facing: { ennemi: cap } as never, scene: null as never });
      return ventSurLaCoque(g(), ennemi)?.pctSail;
    };
    expect([au('O'), au('E'), au('NE')]).toEqual([-50, 25, 25]);
    const calme = shipManeuverParams(ennemi, 'maritime', g().catalogue);
    expect(shipManeuverParams(ennemi, 'maritime', g().catalogue, undefined, { pctSail: -50 }).baseM).toBe(Math.round(calme.baseM / 2));
  });
});

describe('Régime du navire', () => {
  const admis = (on: string, op: object) => parserSousCatalogue(effetsDeSortSchema, feuille(on, op), g().catalogue).success;
  it('une op de navire ne s’admet qu’à la feuille du navire', () => {
    const jauge = { op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: 1, dice: { n: 1, sides: 10 } } };
    expect([admis('navire', jauge), admis('target', jauge), admis('caster', jauge)]).toEqual([true, false, false]);
    expect(admis('navire', { op: 'navireMod', m: -1, jusqua: { jours: 1 } }), 'une op qui règle le voyage n’est pas d’un Sort').toBe(false);
  });

  it('la Voie d’eau double par ses propres pions', () => {
    applyOps(coque(), [{ op: 'condition', id: { id: 'voie-d-eau' }, value: 3 }], { auteurId: null, idNeuf: idsDeTest, label: 'coup', catalogue: g().catalogue });
    expect(lancer(VOIE.id)).toBeNull();
    expect(coque().conditions.find((x) => x.id === 'voie-d-eau')?.value).toBe(6);
  });

  it('l’Humeur du navire de campagne bouge une fois ; sans navire, le lancement se refuse', () => {
    const humeur = () => etatDeLaJauge(g().vessel!.jauges, entreeDe('jauges', 'humeur-de-manann', g().catalogue)!).score;
    const avant = humeur();
    expect(lancer(HUMEUR.id)).toBeNull();
    expect(humeur()).toBe(avant + 3);
    banc.setState({ travelPlan: null, vessel: null });
    expect(lancer(HUMEUR.id)).toEqual({ motif: 'sansNavire' });
  });

  it('plusieurs cibles : la feuille du navire se joue une fois, au DR du lancer, son dé tombé compris', () => {
    const second = { ...mage(), id: 'second' }, troisieme = { ...mage(), id: 'troisieme' };
    banc.setState({ party: [...g().party, second, troisieme] });
    const depart = g().gameTime;
    expect(lancer(BENIE.id, second.id)).toBeNull();
    const { modificateurs, meteosImposees } = g().vessel!;
    expect([modificateurs?.length, meteosImposees?.length]).toEqual([1, 1]);
    const jours = (jusqua: unknown) => Math.floor((Number(jusqua) - depart) / 1440);
    const dr = jours(modificateurs![0].jusqua) - 2;
    expect(dr).toBeGreaterThan(0);
    expect(Math.floor(jours(meteosImposees![0].jusqua) / 100)).toBe(dr);
  });
});

describe('« Préservation » du bateau (ISS 14 l.19)', () => {
  it.each([['grande-barge', true], ['le-carroburg', false]] as const)('%s : offert %s', (vehicleId, offert) => {
    embarquer('legere-brise', vehicleId);
    expect(faitsDuLieu(g).entreesDuMonde(g().party[0])({ de: 'navireDuGroupe', empriseMax: 3 }).map((e) => e.id)).toEqual(offert ? ['navire-1'] : []);
  });

  it('ni la coque ni les voiles n’y cassent en route, le temps du Sort', () => {
    const [m] = g().party;
    const jet = { cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 } as never;
    const casser = () => {
      const avant = coque().wounds.current;
      damageVesselHull(g, banc.setState, coque(), 30, { label: 'Écueil' });
      const entamee = coque().wounds.current < avant;
      const voiles = applierDe('equipage-affaler')!(g, banc.setState, { id: 'equipage-affaler', kind: 'equipage-affaler', label: fixtureText('Affaler'), result: { roll: 90, target: 40, sl: drFixe(-3), success: verdictFixe(false) } } as never, undefined, { steps: [], index: 0 });
      return [entamee, voiles !== undefined];
    };
    applyCast(g, banc.setState, PASSE, m, [m], effectiveSpellOf({ spellId: 'preservation', effetAuChoix: 'navire/navire-1' } as never, m, g().catalogue)!, jet, false);
    draineEtapes(g);
    const [mod] = g().vessel!.modificateurs!;
    expect([mod.intact, mod.jusqua]).toEqual([true, g().gameTime + Math.floor(m.characteristics['force-mentale'] / 10) * 1440]);
    expect(casser()).toEqual([false, false]);
    banc.setState({ gameTime: Number(mod.jusqua) + 1 });
    expect(casser()).toEqual([true, true]);
  });
});

describe('Voilier, Compétence et dissipation (LDB 42 l.17, l.51 ; LDB 46 l.119, l.158)', () => {
  it('« voiles » admet le voilier, refuse la galère sans voile ni la barque', () => {
    expect(lancer(VOILES.id)).toBeNull();
    const sansVoiles = g().catalogue['vehicles.json']!.find((v) => (v.propulsions ?? []).length > 0 && v.propulsions!.every((p) => entreeDe('propulsions', p.propulsion.id, g().catalogue)?.colonne === 'avirons'))!;
    embarquer('legere-brise', sansVoiles.id);
    expect(lancer(VOILES.id)).toMatchObject({ motif: 'conditionDeLancement' });
  });
  it('le DR d’une Compétence posé sur la coque se lit à la manœuvre', () => {
    const dr = () => navalSkillTestDR(coque(), 'voile', g().catalogue);
    const avant = dr();
    lancer(VOILES.id);
    expect(dr()).toBe(avant + 1);
    expect(navalSkillTestDR(coque(), 'ramer', g().catalogue)).toBe(avant);
  });
  it('en voyage, le Sort posé sur la coque se dissipe, sauvegarde comprise', () => {
    lancer(COURANTS.id);
    const [mien] = sortsDissipables(g());
    expect(mien).toMatchObject({ spellId: COURANTS.id });
    const avant = g().travelPlan;
    g().dissiperLeSort(g().party[0].id, COURANTS.id, g().party[0].id);
    expect(g().refus).toBeNull();
    imposerLesD100(1);
    for (let k = 0; k < 12 && coque().activeEffects?.length; k++) {
      if (!g().pendingCascade) g().dissiperLeSort(g().party[0].id, COURANTS.id, g().party[0].id);
      draineEtapes(g);
    }
    expect([coque().activeEffects ?? [], sortsDissipables(g()), g().travelPlan === avant]).toEqual([[], [], false]);
  });
  it('en voyage, un Sort actif sur la coque ne se relance pas', () => {
    expect(lancer(COURANTS.id)).toBeNull();
    expect(lancer(COURANTS.id)).toMatchObject({ motif: 'sortDejaActif' });
  });
});
