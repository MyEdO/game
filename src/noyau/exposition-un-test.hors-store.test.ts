/**
 * Un Test d'Exposition, quelle que soit sa route : la nuit lit volet et Difficulté de la température du temps du lieu,
 * le rang d'un échec se lit des effets d'Exposition persistés du héros, la protection magique dispense du Test et le
 * manteau manquant est la même ligne nommée. LDB 18 l.326-334 ; LDB 65 l.44
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { applyEffects } from './combatEffects';
import { emptyScene } from './monde/scene';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { donneeDe, texteDe } from '../engine/journal.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant, Difficulty } from '../engine/types';
import { MINUTES_PER_DAY } from '../engine/clock';
import { entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { currentSeason } from '../engine/travelStages';
import { contractDisease } from '../engine/disease';
import { catalogueSousLesTempsDeTest, MALADIE_DE_TEST } from './meteoDuLieu.testkit';
import { stacks } from '../engine/conditions';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import type { CascadeStep } from './pendings';

let banc: Banc;
const get = () => banc.getState();

const GIVRE = idDeFixture('weatherCondition', 'givre-de-test');
const FOURNAISE = idDeFixture('weatherCondition', 'fournaise-de-test');
const VERGLAS = idDeFixture('weatherCondition', 'verglas-de-test');
const ETUVE = idDeFixture('weatherCondition', 'etuve-de-test');

/** Le catalogue du banc, plus quatre temps de fixture : un givre (froid, Difficile), une fournaise (chaleur), chacun à
 *  un Test toutes les 4 h, un verglas, le givre dont l'échec rend Exténué sous l'option « Attraper froid », et une
 *  étuve, la fournaise dont l'échec rend Aveuglé. */
function sousLesTempsDeTest(): void {
  const origine = get().catalogue;
  const source = { book: 'livre-de-base', page: 1 };
  const meteo = origine['weather.json'];
  const GLACE = { id: idDeFixture('temperature', 'glace-de-test') };
  const BRULANT = { id: idDeFixture('temperature', 'brulant-de-test') };
  const VERGLACANT = { id: idDeFixture('temperature', 'verglacant-de-test') };
  const TORRIDE = { id: idDeFixture('temperature', 'torride-de-test') };
  banc.recomposer(catalogueDeTest({
    ...livreDe(origine),
    'weather.json': {
      ...meteo,
      conditions: [...meteo.conditions, { id: GIVRE, label: 'Givre de test', temperature: GLACE }, { id: FOURNAISE, label: 'Fournaise de test', temperature: BRULANT }, { id: VERGLAS, label: 'Verglas de test', temperature: VERGLACANT }, { id: ETUVE, label: 'Étuve de test', temperature: TORRIDE }],
      temperatures: [
        ...meteo.temperatures,
        { id: GLACE.id, label: 'Glace de test', testEveryHours: 4, difficulty: 'difficile', exposure: 'froid', source },
        { id: BRULANT.id, label: 'Brûlant de test', testEveryHours: 4, difficulty: 'complexe', exposure: 'chaleur', source },
        {
          id: VERGLACANT.id, label: 'Verglaçant de test', testEveryHours: 4, difficulty: 'difficile', exposure: 'froid', gatedByRule: { id: 'voyage-attraper-froid' },
          consequence: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } }, source,
        },
        {
          id: TORRIDE.id, label: 'Torride de test', testEveryHours: 4, difficulty: 'complexe', exposure: 'chaleur',
          consequence: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'aveugle' }, value: 1 }] } }, source,
        },
      ],
    },
  }));
}

const heros = (id: string): Combatant => combattantDeTest({ id, label: `Héros ${id}`, kind: 'heros', characteristics: { endurance: 40 }, items: [] });

beforeEach(() => {
  banc = ouvrirLeBanc();
  sousLesTempsDeTest();
});

/** Le d100 d'une rangée d'Exposition : `1` si elle tient, `100` si elle échoue. */
const issue = (tient: boolean): number => (tient ? 1 : 100);

/** Une nuit sous le temps `temps`, au camp (`camp`) ou à l'abri d'une maison : l'abri de fortune échoue, la vague
 *  d'Exposition `n` tient si `vague(n)`. Rend les bandes d'Exposition traversées. */
function nuit(temps: string, vague: (n: number) => boolean, camp = true): CascadeStep[] {
  const sc = emptyScene('scene-test', 10, 10);
  sc.weather = { id: temps as never };
  banc.setState({ scene: sc, pendingCascade: null });
  get().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: camp ? { camp: true } : { maison: true } });
  for (const h of get().party) get().fenetreChoisir('repos', 'pitance', 'rien', h.id);
  get().fenetreValider('repos');
  return draineEtapes(get, 60, (etape, rangee) => {
    if (etape.kind === 'abri-de-fortune') return issue(false);
    return etape.kind === 'exposition-nocturne' && rangee ? issue(vague(Number(etape.meta?.wave ?? 0))) : undefined;
  }).filter((e) => e.kind === 'exposition-nocturne');
}

/** Une nuit dehors sous le temps `temps`. */
const nuitDehors = (temps: string, vague: (n: number) => boolean): CascadeStep[] => nuit(temps, vague);

/** L'effet de scène `exposureNight` au froid, un Test ; chaque rangée prend le d100 `d100(cible)`. */
function froidDeScene(d100: (cible: number) => number): void {
  banc.setState({ pendingCascade: null });
  applyEffects(get, banc.setState, [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }]);
  draineEtapes(get, 20, (_etape, rangee) => (rangee ? d100(rangee.target) : undefined));
}

const effetsDe = (id: string, kind: 'froid' | 'chaleur') =>
  (get().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.effectId === `exposition-${kind}`).map((e) => e.characteristic).sort();

describe('la nuit dehors : volet et Difficulté de la température du temps du lieu', () => {
  it('par temps de givre, la bande est de froid, à la Difficulté de la température', () => {
    banc.setState({ party: [heros('a')] });
    const [bande] = nuitDehors(GIVRE, () => true);
    expect(bande.meta?.kind).toBe('froid');
    expect(bande.participants!.map((r) => r.difficulty)).toEqual<Difficulty[]>(['difficile']);
  });

  it('par temps de fournaise, la bande est de chaleur, et son échec rend Exténué', () => {
    banc.setState({ party: [heros('a')] });
    const [bande] = nuitDehors(FOURNAISE, (n) => n > 0);
    expect(bande.meta?.kind).toBe('chaleur');
    expect(bande.participants!.map((r) => r.difficulty)).toEqual<Difficulty[]>(['complexe']);
    expect(effetsDe('a', 'chaleur')).toEqual(['force-mentale', 'intelligence']);
    expect((get().party[0].conditions ?? []).some((c) => c.id === 'extenue')).toBe(true);
  });

  it('un héros sous protection magique de la météo n’a aucun Test, et le journal le dit', () => {
    const abrite = heros('b');
    applyOps(abrite, [{ op: 'weatherWard' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Peau de loup d’hiver', defaultDurationRounds: 9999 });
    banc.setState({ party: [heros('a'), abrite], journal: [] });
    const bandes = nuitDehors(GIVRE, () => true);
    expect(bandes.map((b) => b.participants!.map((r) => r.id))).toEqual([['a'], ['a']]);
    expect(get().journal.map((e) => texteDe(e))).toContain(t('eff.meteoConjuree', { name: 'Héros b', what: t('eff.protectionDuFroid') }));
  });
});

const FROID_1 = ['agilite', 'capacite-de-tir', 'dexterite'];
const FROID_2 = ['agilite', 'capacite-de-combat', 'capacite-de-tir', 'dexterite', 'endurance', 'force', 'force-mentale', 'initiative', 'intelligence', 'sociabilite'];
const blessures = (id: string) => get().party.find((h) => h.id === id)!.wounds.current;
const bonusDExposition = (id: string) => (get().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.expiresOnRespite).map((e) => e.bonus);

describe('la nuit dehors joue la suite d’un échec que porte la température, sous sa règle optionnelle. LDB 18 l.330 ; MyEdO/game#6655', () => {
  afterEach(() => retablirLaPartie('voyage-attraper-froid'));
  const extenue = (id: string) => stacks(get().party.find((h) => h.id === id)!, 'extenue', get().catalogue);

  for (const [option, vague, attendu] of [[true, false, 1], [true, true, 0], [false, false, 0]] as const) {
    it(`option ${option ? 'allumée' : 'éteinte'}, la vague ${vague ? 'tenue' : 'ratée'} : ${attendu ? 'la suite rend Exténué' : 'aucune suite'}`, () => {
      reglerLaPartie('voyage-attraper-froid', option);
      banc.setState({ party: [heros('a')] });
      const [bande] = nuitDehors(VERGLAS, (n) => n > 0 || vague);
      expect(bande.meta?.temperature, 'la bande nomme la température').toBe(idDeFixture('temperature', 'verglacant-de-test'));
      expect(effetsDe('a', 'froid'), 'l’escalade de LDB 18 suit l’issue').toEqual(vague ? [] : FROID_1);
      expect(extenue('a')).toBe(attendu);
    });
  }
});

describe('l’échec de chaleur joue sa suite, la possession lourde gardée ou non, et le journal dit l’échec avant elle. LDB 18 l.330-332 ; MyEdO/game#6655', () => {
  const aveugle = (id: string) => stacks(get().party.find((h) => h.id === id)!, 'aveugle', get().catalogue);
  const sac = { uid: 'sac-de-test', trappingId: idDeFixture('trapping', 'sac-de-test'), label: 'Sac de test', kind: 'misc', qualities: [], equipped: true, enc: 3 };

  for (const [nom, items] of [['sans possession lourde', []], ['la possession lourde gardée (choix par défaut)', [sac]]] as const) {
    it(`${nom} : l’escalade, puis la suite`, () => {
      banc.setState({ party: [{ ...heros('a'), items: [...items] as Combatant['items'] }] });
      nuitDehors(ETUVE, (n) => n > 0);
      expect(effetsDe('a', 'chaleur'), 'l’escalade de LDB 18').toEqual(['force-mentale', 'intelligence']);
      expect(aveugle('a'), 'la suite de la température').toBe(1);
    });
  }

  it('la ligne de l’échec précède celle de la suite', () => {
    banc.setState({ party: [heros('a')], journal: [] });
    nuitDehors(ETUVE, (n) => n > 0);
    const journal = get().journal;
    const echec = journal.findIndex((e) => texteDe(e) === t('exp.heatstruck', { name: 'Héros a' }));
    const suite = journal.findIndex((e) => JSON.stringify(donneeDe(e)).includes('"aveugle"'));
    expect([echec, suite].every((i) => i >= 0), `prémisse : les deux lignes au journal\n${journal.map((e) => JSON.stringify(donneeDe(e))).join('\n')}`).toBe(true);
    expect(echec).toBeLessThan(suite);
  });
});

describe('hors d’une Étape de voyage, la nuit ratée ne contracte pas la maladie de la suite, elle prolonge celle qui court. EDOC 08 l.92, l.122', () => {
  afterEach(() => retablirLaPartie('voyage-attraper-froid'));
  /** Sous les temps de la suite météo, l'option « Attraper froid » allumée, au premier jour de jeu dont la saison du
   *  calendrier est `froide` ou non ; aucun trajet en cours. */
  function aUnJour(froide: boolean): void {
    banc.recomposer(catalogueSousLesTempsDeTest(get().catalogue));
    reglerLaPartie('voyage-attraper-froid', true);
    let jour = 0;
    while (!!entreeDe('weather', currentSeason(jour * MINUTES_PER_DAY, get().catalogue), get().catalogue)?.froide !== froide) jour++;
    banc.setState({ gameTime: jour * MINUTES_PER_DAY + 8 * 60, travelPlan: null });
  }
  const maladies = () => (get().party[0].diseases ?? []).map((d) => [d.id, d.durationMinutes / MINUTES_PER_DAY]);

  it('en saison froide du calendrier, sans voyage : aucune contraction', () => {
    aUnJour(true);
    banc.setState({ party: [heros('a')] });
    nuitDehors('pluie', (n) => n > 0);
    expect(effetsDe('a', 'froid'), 'prémisse : l’échec s’applique').toEqual(FROID_1);
    expect(maladies()).toEqual([]);
  });

  it('en saison chaude, le porteur de la maladie : sa durée se prolonge de la ré-exposition', () => {
    aUnJour(false);
    const porteur = heros('a');
    porteur.diseases = [contractDisease(MALADIE_DE_TEST.id, desDuTest, { incubation: 0, duration: 1000 }, get().catalogue)!];
    banc.setState({ party: [porteur] });
    nuitDehors('pluie', (n) => n > 0);
    const [[id, jours]] = maladies();
    expect(id).toBe(MALADIE_DE_TEST.id);
    expect(jours).toBeGreaterThan(1000);
  });
});

describe('une seule mémoire d’escalade, qui se dissipe d’un bloc passé N heures sans Test. LDB 18 l.330, l.334', () => {
  it('trois nuits de givre, un échec par nuit : rang 1, rang 2, puis des Dégâts, jamais −20', () => {
    banc.setState({ party: [heros('a')] });
    nuitDehors(GIVRE, (n) => n !== 1);
    expect(effetsDe('a', 'froid')).toEqual(FROID_1);
    nuitDehors(GIVRE, (n) => n !== 1);
    expect(effetsDe('a', 'froid')).toEqual(FROID_2);
    const avant = blessures('a');
    nuitDehors(GIVRE, (n) => n !== 1);
    expect(effetsDe('a', 'froid')).toEqual(FROID_2);
    expect(bonusDExposition('a').every((b) => b === -10)).toBe(true);
    expect(blessures('a')).toBeLessThan(avant);
  });

  it('un échec la nuit, puis des nuits à l’abri au-delà de l’échéance : les pénalités sont dissipées, le prochain échec est de rang 1', () => {
    banc.setState({ party: [heros('a')] });
    nuitDehors(GIVRE, (n) => n !== 1);
    expect(effetsDe('a', 'froid')).toEqual(FROID_1);
    nuit(GIVRE, () => true, false);
    nuit(GIVRE, () => true, false);
    expect(effetsDe('a', 'froid')).toEqual([]);
    nuitDehors(GIVRE, (n) => n !== 1);
    expect(effetsDe('a', 'froid')).toEqual(FROID_1);
  });

  it('un échec à l’effet de scène, puis des nuits à l’abri : les pénalités se dissipent aussi', () => {
    banc.setState({ party: [heros('a')] });
    froidDeScene(() => issue(false));
    expect(effetsDe('a', 'froid')).toEqual(FROID_1);
    nuit(GIVRE, () => true, false);
    nuit(GIVRE, () => true, false);
    expect(effetsDe('a', 'froid')).toEqual([]);
  });

  it('un échec à l’effet de scène, dix jours sans aucun Test par le temps qui passe, puis un échec : rang 1', () => {
    banc.setState({ party: [heros('a')] });
    froidDeScene(() => issue(false));
    get().laisserPasserLeTemps(10 * MINUTES_PER_DAY);
    draineEtapes(get, 200);
    expect(effetsDe('a', 'froid')).toEqual([]);
    froidDeScene(() => issue(false));
    expect(effetsDe('a', 'froid')).toEqual(FROID_1);
  });

  it('deux échecs espacés d’exactement N heures escaladent ; d’une minute de plus, non', () => {
    const heures = Number(regle('exposition-dissipation-heures', get().catalogue)) * 60;
    for (const [ecart, attendu] of [[heures, FROID_2], [heures + 1, FROID_1]] as const) {
      banc.setState({ party: [heros('a')] });
      froidDeScene(() => issue(false));
      get().laisserPasserLeTemps(ecart);
      draineEtapes(get, 200);
      froidDeScene(() => issue(false));
      expect(effetsDe('a', 'froid'), `écart ${ecart} min`).toEqual(attendu);
    }
  });
});

describe('la peau de phoque portée retient l’échec de justesse au froid. MDG 14 l.279', () => {
  const peau = { uid: 'peau-1', trappingId: 'peau-de-phoque', name: 'Peau de phoque', label: 'Peau de phoque', kind: 'misc', qualities: [], equipped: true, enc: 1, capabilities: { sealskin: true } } as never;
  const dr0 = (cible: number): number => { expect(cible % 10, 'un échec à DR 0 existe').not.toBe(9); return cible + 1; };
  const drMoins1 = (cible: number): number => (Math.floor(cible / 10) + 1) * 10 + 5;

  it('échec à DR 0 : tenu par la peau, le journal le dit, aucun effet ; le héros sans peau, même jet, est frappé', () => {
    banc.setState({ party: [combattantDeTest({ id: 'p', label: 'Héros p', kind: 'heros', characteristics: { endurance: 40 }, items: [peau] }), heros('n')], journal: [] });
    froidDeScene(dr0);
    expect(effetsDe('p', 'froid')).toEqual([]);
    expect(get().journal.map((e) => texteDe(e))).toContain(t('exp.sealskinHeld', { name: 'Héros p' }));
    expect(effetsDe('n', 'froid')).toEqual(FROID_1);
  });

  it('échec à DR −1 : la peau ne tient pas', () => {
    banc.setState({ party: [combattantDeTest({ id: 'p', label: 'Héros p', kind: 'heros', characteristics: { endurance: 40 }, items: [peau] })] });
    froidDeScene(drMoins1);
    expect(effetsDe('p', 'froid')).toEqual(FROID_1);
  });
});

describe('le manteau manquant : la même ligne nommée sur chaque route', () => {
  const sansManteau = (b: CascadeStep) => b.participants![0].mods?.filter((m) => m.label === t('exp.noCoatMod'));

  it('la nuit et l’effet de scène portent la ligne « Sans manteau » au Test de froid', () => {
    banc.setState({ party: [heros('a')] });
    const [nocturne] = nuitDehors(GIVRE, () => true);
    banc.setState({ pendingCascade: null });
    applyEffects(get, banc.setState, [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }]);
    const p = get().pendingCascade!;
    const scene = p.participants[p.cursor];
    expect(sansManteau(nocturne)).toHaveLength(1);
    expect(sansManteau(scene)).toEqual(sansManteau(nocturne));
  });
});
