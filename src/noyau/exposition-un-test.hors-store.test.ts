/**
 * Un Test d'Exposition, quelle que soit sa route : la nuit lit volet et Difficulté de la température du temps du lieu,
 * le rang d'un échec se lit des effets d'Exposition persistés du héros, la protection magique dispense du Test, le
 * manteau manquant est la même ligne nommée, et l'équipement qui protège d'une température se lit sur son entrée.
 * LDB 18 l.324-332 ; LDB 65 l.44 ; EDOC 052 l.41, l.43
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { dePoseDe, donneeDe } from '../engine/journal.testkit';
import type { FaitApplique } from '../engine/faits';
import { nomDe } from '../engine/nom';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant, Difficulty, ItemInstance } from '../engine/types';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { currentSeason } from '../engine/saisons';
import { contractDisease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { catalogueSousLesTempsDeTest, MALADIE_DE_TEST } from './meteoDuLieu.testkit';
import { stacks } from '../engine/pionsDEtat';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import type { CascadeStep } from './pendings/cascade';
import { buildExposureSteps, type StageContext } from './travelPostes';
import { openSequence } from './rollSeam';
import type { Weather } from '../engine/travelStages';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
const get = () => banc.getState();

const GIVRE = idDeFixture('weatherCondition', 'givre-de-test');
const FOURNAISE = idDeFixture('weatherCondition', 'fournaise-de-test');
const VERGLAS = idDeFixture('weatherCondition', 'verglas-de-test');
const ETUVE = idDeFixture('weatherCondition', 'etuve-de-test');
const CANICULE = idDeFixture('weatherCondition', 'canicule-de-test');

/** Le catalogue du banc, plus cinq temps de fixture : un givre (froid, Difficile), une fournaise (chaleur), chacun à
 *  un Test toutes les 4 h, un verglas, le givre dont l'échec rend Exténué sous l'option « Attraper froid », une
 *  étuve, la fournaise dont l'échec rend Aveuglé, et une canicule, la fournaise dont seule la Maladresse rend Aveuglé. */
function sousLesTempsDeTest(): void {
  const origine = get().catalogue;
  const source = { book: 'livre-de-base', page: 1 };
  const meteo = origine['weather.json'];
  const GLACE = { id: idDeFixture('temperature', 'glace-de-test') };
  const BRULANT = { id: idDeFixture('temperature', 'brulant-de-test') };
  const VERGLACANT = { id: idDeFixture('temperature', 'verglacant-de-test') };
  const TORRIDE = { id: idDeFixture('temperature', 'torride-de-test') };
  const ACCABLANT = { id: idDeFixture('temperature', 'accablant-de-test') };
  banc.recomposer(catalogueDeTest({
    ...livreDe(origine),
    'weather.json': {
      ...meteo,
      conditions: [...meteo.conditions, { id: GIVRE, label: 'Givre de test', icon: 'meteo/beau', temperature: GLACE }, { id: FOURNAISE, label: 'Fournaise de test', icon: 'meteo/beau', temperature: BRULANT }, { id: VERGLAS, label: 'Verglas de test', icon: 'meteo/beau', temperature: VERGLACANT }, { id: ETUVE, label: 'Étuve de test', icon: 'meteo/beau', temperature: TORRIDE }, { id: CANICULE, label: 'Canicule de test', icon: 'meteo/beau', temperature: ACCABLANT }],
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
        {
          id: ACCABLANT.id, label: 'Accablant de test', testEveryHours: 4, difficulty: 'complexe', exposure: 'chaleur',
          consequence: { kind: 'si', condition: { kind: 'maladresse' }, alors: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'aveugle' }, value: 1 }] } } }, source,
        },
      ],
    },
  }));
}

const heros = (id: string): Combatant => combattantDeTest({ id, label: `Héros ${id}`, camp: 'groupe', characteristics: { endurance: 40 }, items: [] });

beforeEach(() => {
  banc = ouvrirLeBanc();
  sousLesTempsDeTest();
});

/** Le d100 d'une rangée d'Exposition : `1` si elle tient, `100` si elle échoue, ou celui qu'on lui donne. */
const issue = (tient: boolean | number): number => (typeof tient === 'number' ? tient : tient ? 1 : 100);

/** Une nuit sous le temps `temps`, au camp (`camp`) ou à l'abri d'une maison : chaque Test du camp échoue, sa Résistance tient, la vague
 *  d'Exposition `n` tient si `vague(n)`. Rend les bandes d'Exposition traversées. */
function nuit(temps: string, vague: (n: number) => boolean | number, camp = true): CascadeStep[] {
  const sc = emptyScene('scene-test', 10, 10);
  sc.meteo = { temps: { id: temps as never } };
  banc.setState({ scene: sc, pendingCascade: null });
  get().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: camp ? { camp: true } : { maison: true } });
  for (const h of get().party) get().fenetreChoisir('repos', 'pitance', 'rien', h.id);
  get().fenetreValider('repos');
  return draineEtapes(get, 60, (etape, rangee) => {
    if (etape.kind === 'campement') return issue(false);
    if (etape.kind === 'campement-resistance') return issue(true);
    return etape.kind === 'exposition-nocturne' && rangee ? issue(vague(Number(etape.meta?.wave ?? 0))) : undefined;
  }).filter((e) => e.kind === 'exposition-nocturne');
}

/** Une nuit dehors sous le temps `temps`. */
const nuitDehors = (temps: string, vague: (n: number) => boolean | number): CascadeStep[] => nuit(temps, vague);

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
    applyOps(abrite, [{ op: 'weatherWard' }], { auteurId: null, idNeuf: idsDeTest, label: 'Peau de loup d’hiver', defaultDurationRounds: 9999 });
    banc.setState({ party: [heros('a'), abrite], journal: [] });
    const bandes = nuitDehors(GIVRE, () => true);
    expect(bandes.map((b) => b.participants!.map((r) => r.id))).toEqual([['a'], ['a']]);
    expect(get().journal).toContainEqual({ sorte: 'sansObjet', nom: nomDe(abrite), raison: { motif: 'meteoConjuree', volet: 'froid' }, deFixe: true });
  });
});

const FROID_1 = ['agilite', 'capacite-de-tir', 'dexterite'];
const FROID_2 = ['agilite', 'capacite-de-combat', 'capacite-de-tir', 'dexterite', 'endurance', 'force', 'force-mentale', 'initiative', 'intelligence', 'sociabilite'];
const blessures = (id: string) => get().party.find((h) => h.id === id)!.wounds.current;
const bonusDExposition = (id: string) => (get().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.expiresOnRespite).map((e) => e.bonus);

describe('la nuit dehors joue la suite d’un échec que porte la température, sous sa règle optionnelle. LDB 18 l.328 ; MyEdO/game#6655', () => {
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

describe('l’échec de chaleur joue sa suite, la possession lourde gardée ou non, et le journal dit l’échec avant elle. LDB 18 l.328-330 ; MyEdO/game#6655', () => {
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

  for (const [nom, items] of [['sans délestage', []], ['le délestage refusé', [sac]]] as const) for (const [d100, attendu] of [[88, 1], [89, 0]] as const) {
    it(`${nom}, raté à ${d100} : la suite sur Maladresse ${attendu ? 'joue' : 'ne joue pas'}. LDB 12 l.127`, () => {
      banc.setState({ party: [{ ...heros('a'), items: [...items] as Combatant['items'] }] });
      nuitDehors(CANICULE, (n) => (n > 0 ? true : d100));
      expect(effetsDe('a', 'chaleur'), 'l’escalade de LDB 18').toEqual(['force-mentale', 'intelligence']);
      expect(aveugle('a')).toBe(attendu);
    });
  }

  it('la ligne de l’échec précède celle de la suite', () => {
    banc.setState({ party: [heros('a')], journal: [] });
    nuitDehors(ETUVE, (n) => n > 0);
    const journal = get().journal;
    const echec = journal.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'privation' && e.fait.besoin === 'chaleur');
    const suite = journal.findIndex((e) => JSON.stringify(donneeDe(e)).includes('"aveugle"'));
    expect([echec, suite].every((i) => i >= 0), `prémisse : les deux lignes au journal\n${journal.map((e) => JSON.stringify(donneeDe(e))).join('\n')}`).toBe(true);
    expect(echec).toBeLessThan(suite);
  });
});

describe('hors d’une Étape de voyage, la nuit ratée ne contracte pas la maladie de la suite, elle prolonge celle qui court. EDOC 052 l.43, l.73', () => {
  afterEach(() => retablirLaPartie('voyage-attraper-froid'));
  /** Sous les temps de la suite météo, l'option « Attraper froid » allumée, au premier jour de jeu dont la saison du
   *  calendrier est `froide` ou non ; aucun trajet en cours. */
  function aUnJour(froide: boolean): void {
    banc.recomposer(catalogueSousLesTempsDeTest(get().catalogue));
    reglerLaPartie('voyage-attraper-froid', true);
    let jour = 0;
    while (!!entreeDe('weather', currentSeason(jour * MINUTES_PER_DAY, get().catalogue), get().catalogue)?.froide !== froide) jour++;
    banc.setState({ gameTime: jour * MINUTES_PER_DAY + 8 * 60, lastUpkeepDay: jour, travelPlan: null });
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
    porteur.diseases = [contractDisease(MALADIE_DE_TEST.id, { incubation: 'instant', duration: enJours(1000) }, get().catalogue)!];
    banc.setState({ party: [porteur] });
    nuitDehors('pluie', (n) => n > 0);
    const [[id, jours]] = maladies();
    expect(id).toBe(MALADIE_DE_TEST.id);
    expect(jours).toBeGreaterThan(1000);
  });
});

describe('une seule mémoire d’escalade, qui se dissipe d’un bloc passé N heures sans Test. LDB 18 l.328, l.332', () => {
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

describe('la peau de phoque portée ajoute son DR, l’échec reste un échec. MDG 76 l.45 ; LDB 12 l.13, l.94', () => {
  const peau = { uid: 'peau-1', trappingId: 'peau-de-phoque', name: 'Peau de phoque', label: 'Peau de phoque', kind: 'misc', qualities: [], equipped: true, enc: 1, capabilities: { drContreLeFroid: 1 } } as never;

  it('le héros à la peau et le héros sans peau ratent du même dé : la rangée nomme le DR, les deux sont frappés', () => {
    banc.setState({ party: [combattantDeTest({ id: 'p', label: 'Héros p', camp: 'groupe', characteristics: { endurance: 40 }, items: [peau] }), heros('n')], journal: [] });
    const vues: Record<string, unknown> = {};
    banc.setState({ pendingCascade: null });
    applyEffects(get, banc.setState, [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }]);
    draineEtapes(get, 20, (_etape, rangee) => {
      if (!rangee) return undefined;
      vues[rangee.id] = rangee.modsDR;
      return rangee.target + 1;
    });
    expect(vues).toEqual({ p: [{ label: 'Peau de phoque', famille: 'jet', dr: 1, ref: { category: 'trappings', id: 'peau-de-phoque' } }], n: undefined });
    expect(effetsDe('p', 'froid')).toEqual(FROID_1);
    expect(effetsDe('n', 'froid')).toEqual(FROID_1);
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

/** Un objet porté qui donne les `capabilities` : un manteau (`weatherProtection`) ou une tente (`placesDAbri`). */
const objet = (uid: string, capabilities: NonNullable<ItemInstance['capabilities']>) =>
  ({ uid, trappingId: idDeFixture('trapping', uid), label: uid, kind: 'misc', qualities: [], equipped: true, enc: 1, capabilities }) as never;
const manteau = (uid: string) => objet(`manteau-${uid}`, { weatherProtection: true });
const tente = objet('tente-de-test', { placesDAbri: 4 });
const equipe = (id: string, items: never[]): Combatant => ({ ...heros(id), items });

/** L'Étape de rang `index` sous le temps `temps`, à la saison `season`, que tiennent les héros du groupe. */
const etapeSous = (temps: Weather, index = 0, season: StageContext['season'] = 'ete'): StageContext =>
  ({ index, weather: temps, season, livingIds: get().party.map((h) => h.id), results: [], relevesDuCamp: [], ravitailles: {} });

/** La fin de l'Étape `stage` : le Test d'Exposition qu'elle monte, joué dans une séquence, chaque rangée au d100 `d100`.
 *  Rend la bande montée. EDOC 052 l.41 */
function finDEtape(stage: StageContext, d100: number): CascadeStep[] {
  const { bande, applique } = buildExposureSteps(get(), 'groupe', stage, 'fin');
  if (applique.length) get().ecrireAuJournal(applique);
  banc.setState({ pendingCascade: null });
  if (bande.length) openSequence(get, banc.setState, { title: fixtureText('Fin d’Étape'), icon: 'repos/froid', purpose: 'test', steps: bande });
  draineEtapes(get, 20, (_etape, rangee) => (rangee ? d100 : undefined));
  return bande;
}

/** La rangée porte-t-elle la ligne « Sans manteau » ? LDB 65 l.44 */
const sansManteauSur = (rangee: NonNullable<CascadeStep['participants']>[number]) => rangee.mods?.some((m) => m.label === t('exp.noCoatMod')) ?? false;

/** Les rangées de la bande, porteur et Difficulté. */
const rangees = (bande: CascadeStep[]) => bande.flatMap((b) => b.participants!.map((r) => [r.id, r.difficulty]));

describe('l’équipement qui protège d’une température, en donnée de son entrée, lu par la fabrique héros par héros. EDOC 052 l.41 ; LDB 65 l.44', () => {
  beforeEach(() => { banc.recomposer(catalogueSousLesTempsDeTest(get().catalogue)); reglerLaPartie('voyage-attraper-froid', true); });
  afterEach(() => retablirLaPartie('voyage-attraper-froid'));

  it('sous la Pluie, le héros sans manteau, le groupe sous tente : Test à la Difficulté nue, avec la ligne « Sans manteau ». LDB 18 l.332 ; LDB 65 l.44', () => {
    banc.setState({ party: [equipe('a', [tente]), equipe('b', [manteau('b')])] });
    const bande = finDEtape(etapeSous('pluie'), 1);
    expect(rangees(bande)).toEqual([['a', 'intermediaire']]);
    expect(sansManteauSur(bande[0].participants![0])).toBe(true);
  });

  it('sous la Pluie, le héros au manteau, le groupe sans tente : Test à la Difficulté nue, sans ligne « Sans manteau »', () => {
    banc.setState({ party: [equipe('a', [manteau('a')])] });
    const bande = finDEtape(etapeSous('pluie'), 1);
    expect(rangees(bande)).toEqual([['a', 'intermediaire']]);
    expect(sansManteauSur(bande[0].participants![0])).toBe(false);
  });

  it('sous la Pluie, manteau et tente : aucun Test', () => {
    banc.setState({ party: [equipe('a', [tente, manteau('a')])] });
    expect(finDEtape(etapeSous('pluie'), 1)).toEqual([]);
  });

  it('sous le Déluge, un cran par pièce manquante, aucune dispense : manteau et tente Intermédiaire, sans tente Complexe, sans rien Difficile', () => {
    banc.setState({ party: [equipe('a', [tente, manteau('a')]), heros('b')] });
    expect(rangees(finDEtape(etapeSous('pluie-diluvienne'), 1))).toEqual([['a', 'intermediaire'], ['b', 'complexe']]);
    banc.setState({ party: [equipe('a', [manteau('a')]), heros('b')] });
    expect(rangees(finDEtape(etapeSous('pluie-diluvienne'), 1))).toEqual([['a', 'complexe'], ['b', 'difficile']]);
  });

  it('la tente abrite autant de voyageurs qu’elle a de places, dans l’ordre du groupe : le suivant fait son Test. LDB 74 l.62', () => {
    const uneTente = (places: number) => [equipe('a', [objet('petite', { placesDAbri: places }), manteau('a')]), equipe('b', [manteau('b')]), equipe('c', [manteau('c')])];
    banc.setState({ party: uneTente(2) });
    expect(rangees(finDEtape(etapeSous('pluie'), 1)).map(([id]) => id)).toEqual(['c']);
    banc.setState({ party: uneTente(3) });
    expect(finDEtape(etapeSous('pluie'), 1)).toEqual([]);
  });

  it('deux Étapes de Pluie, deux échecs : rang 1, puis rang 2', () => {
    banc.setState({ party: [heros('a')] });
    finDEtape(etapeSous('pluie', 0), 100);
    expect(effetsDe('a', 'froid')).toEqual(FROID_1);
    finDEtape(etapeSous('pluie', 1), 100);
    expect(effetsDe('a', 'froid')).toEqual(FROID_2);
  });

  const dehors = () => [equipe('a', [manteau('a')]), heros('b')];
  const sousTente = () => [equipe('a', [tente, manteau('a')]), heros('b')];
  for (const [temps, abri, groupe] of [
    ['pluie', 'camp raté', dehors], ['pluie-diluvienne', 'camp raté', dehors], ['pluie-diluvienne', 'sous tente', sousTente],
  ] as const) it(`la nuit sous ${temps}, ${abri}, ne lit pas l’équipement : option allumée ou non, les mêmes rangées, la ligne « Sans manteau » au héros qui n’en a pas`, () => {
    const rangeesDeLaNuit = (option: boolean) => {
      reglerLaPartie('voyage-attraper-froid', option);
      banc.setState({ party: groupe() });
      return nuitDehors(temps, () => true).flatMap((b) => b.participants!.map((r) => ({ id: r.id, difficulte: r.difficulty, cible: r.target, mods: r.mods ?? [] })));
    };
    const eteinte = rangeesDeLaNuit(false);
    const sansManteau = eteinte.filter((r) => r.id === 'b');
    expect(sansManteau.length && sansManteau.every((r) => r.mods.some((m) => m.label === t('exp.noCoatMod'))), 'prémisse : la nuit éteinte jette, avec la ligne « Sans manteau »').toBeTruthy();
    expect(rangeesDeLaNuit(true)).toEqual(eteinte);
  });
});

describe('la nuit pendant une Étape lit la saison de l’Étape : la maladie de la suite se contracte sous une Étape froide, pas sous une Étape chaude ni hors Étape. EDOC 052 l.43', () => {
  afterEach(() => retablirLaPartie('voyage-attraper-froid'));
  /** Le premier jour de jeu dont la saison du calendrier n'est PAS froide, et une saison du calendrier `froide` ou non. */
  const jourChaud = () => { let j = 0; while (entreeDe('weather', currentSeason(j * MINUTES_PER_DAY, get().catalogue), get().catalogue)?.froide) j++; return j * MINUTES_PER_DAY + 8 * 60; };
  const saison = (froide: boolean) => {
    let j = 0;
    while (!!entreeDe('weather', currentSeason(j * MINUTES_PER_DAY, get().catalogue), get().catalogue)?.froide !== froide) j++;
    return currentSeason(j * MINUTES_PER_DAY, get().catalogue);
  };
  for (const [nom, plan, maladie] of [
    ['une Étape froide ouverte, au calendrier d’une saison chaude', () => ({ routeId: 'r', stage: etapeSous('pluie', 0, saison(true)) }), [MALADIE_DE_TEST.id]],
    ['une Étape chaude ouverte', () => ({ routeId: 'r', stage: etapeSous('pluie', 0, saison(false)) }), []],
    ['un trajet sans Étape', () => ({ routeId: 'r' }), []],
    ['aucun trajet', () => null, []],
  ] as const) it(`${nom} : ${maladie.length ? 'la maladie' : 'aucune maladie'}`, () => {
    banc.recomposer(catalogueSousLesTempsDeTest(get().catalogue));
    reglerLaPartie('voyage-attraper-froid', true);
    banc.setState({ party: [heros('a')] });
    banc.setState({ gameTime: jourChaud(), lastUpkeepDay: dayIndex(jourChaud()), travelPlan: plan() as never });
    nuitDehors('pluie', (n) => n > 0);
    expect(effetsDe('a', 'froid'), 'prémisse : l’échec s’applique').toEqual(FROID_1);
    expect((get().party[0].diseases ?? []).map((d) => d.id)).toEqual(maladie);
  });
});

describe('l’échec d’Exposition au froid se dit par son fait de privation, puis par son aggravation. LDB 18 l.332 ; #6952', () => {
  it('cœur 4e, 1er puis 2e échec de l’effet de scène', () => {
    const h = heros('a');
    banc.setState({ party: [h] });
    const H = { cible: h.id, camp: 'groupe' } as const;
    const E = (fait: FaitApplique) => ({ sorte: 'fait', fait, nom: nomDe(h) });
    const de = dePoseDe(nomDe(h), 100);
    const entrees = capterLesEntrees(banc);
    froidDeScene(() => 100);
    const premier = entrees.splice(0);
    froidDeScene(() => 100);
    expect([premier, entrees]).toEqual([
      [de, E({ genre: 'privation', ...H, besoin: 'froid', valeur: 1 })],
      // LDB 18 l.332
      [de, E({ genre: 'privation', ...H, besoin: 'froid', valeur: 1, aggrave: true }),
        E({ genre: 'blessures', ...H, valeur: -1 }), E({ genre: 'blessures', ...H, valeur: -2 }), E({ genre: 'blessures', ...H, valeur: -1 })],
    ]);
  });
});
