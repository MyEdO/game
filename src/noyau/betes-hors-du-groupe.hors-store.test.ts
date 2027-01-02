/**
 * Une bête possédée vit son jour une fois, là où elle se tient, que son maître soit au groupe, en réserve, d'une autre
 * compagnie ou détenu, ou qu'elle soit déposée à un lieu (#7726), en rencontre comme hors d'elle (#6307). AA 66 l.7-9, AA 70 l.29 ;
 * LDB 09 l.521 ; LDB 18 l.294 ; LDB 20 l.12-13, l.199-200 ; LDB 66 l.14 ; LSS 41 l.45
 */
import { describe, expect, it } from 'vitest';
import { livreAugmente } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { poserLEtat } from '../engine/poseDesEtats';
import { dawnMinute, MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease, type Disease } from '../engine/disease';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import { fromBrass, toBrass } from '../engine/money';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { livreDeLaBete } from './betesDeFixture.testkit';
import { draineEtapes } from './cascade.testkit';
import { placeDuHeros } from './compagnies';
import { placesDesBetes } from './lieuDeLaReserve';
import { estMembreHorsGroupe, laBeteEnJeu } from './monde/combatants';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { touchActors } from './combatOrParty';
import { arena } from './mapSpec';
import { openRestNight } from './ouvertureDuRepos';
import { sleepParty } from './restFlow';
import { jetSurfaced, siegeDe } from './sieges';
import { premierTour } from './tourDeCampagne/reglage';
import { purgeClockEffects } from './entretien/horloge';
import type { WorldMap } from './worldMap';
import { fixtureText } from '../i18n/fixtureText';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';

type Bete = Possession & { nature: 'bete' };

const J = MINUTES_PER_DAY;
const H = 60;
const ECHEC = 96;
const REUSSITE = 5;
const ECURIE = 10;
const PITANCE = 480;
const SOURCE = { book: 'livre-de-base', page: 186 };
const vide = catalogueDeTest({});
const LONGUE = idDeFixtureSousCatalogue('maladie', 'longue-de-test', undefined, vide);
const TOUX = idDeFixtureSousCatalogue('maladie', 'toux-de-test', undefined, vide);
const QUOTIDIENNE = idDeFixtureSousCatalogue('maladie', 'quotidienne-de-test', undefined, vide);
/** Un animal domestique de fixture, et le même à qui il faut deux Couronnes de viande par semaine. */
const ANIMAL = 'animal-de-fixture';
const VORACE = 'vorace-de-fixture';
const HEBERGEMENT = 'hebergement-de-test';
type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];
const longue = { dice: { n: 0, sides: 0, plus: 30 }, unite: 'days' } as const;
const maladie = (id: string, extra: Partial<Maladie> = {}): Maladie => ({
  id, type: 'maladies', label: id, source: SOURCE, contractDifficulty: 'accessible', incubation: longue, duration: longue, symptoms: [], ...extra,
});
const catalogueDe = (coeur: Coeur, regles: LivreDeTest['regles'] = {}) => {
  const base = livreDe(coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc());
  const fixture = livreDeLaBete({ B: 60, endurance: 30 } as never);
  const animal = { ...fixture['creatures.json']![0]!, id: ANIMAL, label: 'Animal', traits: [{ id: 'dresse-dompte' }] } as never as NonNullable<LivreDeTest['creatures.json']>[number];
  return catalogueDeTest({
    ...base, coeur,
    ...livreAugmente(base, { ...fixture, 'creatures.json': [...fixture['creatures.json']!, animal, { ...animal, id: VORACE, label: 'Vorace', pitance: { parSemaine: { gold: 2, silver: 0, brass: 0 }, source: SOURCE } } as never] }),
    regles: { ...base.regles, 'maladie-mode': 'full', 'animaux-par-soigneur': 6, ...regles } as never,
    'maladies.json': [...(base['maladies.json'] ?? []), ...MALADIES_DE_TEST, maladie(LONGUE), maladie(TOUX, { symptoms: [{ symptom: 'touxEternuements' }] }),
      maladie(QUOTIDIENNE, { dailyTest: { symptom: 'fievre', test: {
        kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] },
        echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'grantSymptom', disease: { id: QUOTIDIENNE }, symptom: { id: 'fievre' } }] } },
      } } as never })],
    'lieux-services.json': [...(base['lieux-services.json'] ?? []), { id: HEBERGEMENT, type: 'lieux-services', label: 'Hébergement de test', hebergement: true }],
  });
};
const CATALOGUES = { '4e': catalogueDe('4e'), '5e': catalogueDe('5e') } as const;

const LIEU = lieuDeTest('lieu-de-test');
const DESERT = lieuDeTest('desert-de-test');
const AUBERGE = { lieu: LIEU, etablissement: etablissementDeTest('auberge') } as const;
/** La carte de la suite : un lieu à auberge gratuite, et un lieu sans rien. */
const CARTE: WorldMap = {
  id: 'carte-de-test', label: 'Carte de test', routes: [], places: [
    { id: LIEU, label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 'scene-du-lieu' }, services: [{
      id: AUBERGE.etablissement, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', HEBERGEMENT, undefined, CATALOGUES['4e']) }, label: 'Auberge',
      rest: { qualiteDuRepos: 'normale', couchages: [{ id: 'commune', price: { brass: 0 }, source: SOURCE }, { id: 'repas', price: { brass: 0 }, source: SOURCE }] },
    }] },
    { id: DESERT, label: 'Désert', pos: { x: 9, y: 9 }, scene: { id: 'scene-deserte' } },
  ],
};

const heros = (id: string, extra: Partial<Combatant> = {}, sous = 0): Combatant => {
  const h = combattantDeTest({ id, camp: 'groupe', label: id, ...extra });
  return sous ? withBourseMoney(h, fromBrass(sous), idsDeTest) : h;
};
const SOIGNEUR = { skills: [{ id: 'soin-aux-animaux', characteristic: 'intelligence' as const, advances: 10 }] };
const bete = (uid: string, ownerId: string, extra: Partial<Bete> = {}): Bete => ({
  uid, nature: 'bete', ownerId, label: uid, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: ANIMAL }, ...extra,
});
const active = (id: string): Disease => contractDisease(id, { incubation: 'instant' }, CATALOGUES['4e'])!;
const auLieu = (lieu: RefDeLieu['lieu']) => ({ location: { kind: 'au-lieu' as const, ref: { lieu } } });

interface Monde {
  party?: Combatant[];
  reserve?: { heros: Combatant; noeud?: RefDeLieu }[];
  autre?: { membres: Combatant[]; position?: RefDeLieu | null; loges?: RefDeLieu };
  detenu?: Combatant;
  position?: RefDeLieu | null;
  betes: Bete[];
}
/** Le banc à 10 h du premier jour, le groupe au lieu `position` (défaut : nulle part), une autre compagnie `autre`. */
function monter({ party = [heros('temoin')], reserve = [], autre, detenu, position = null, betes }: Monde, coeur: Coeur = '4e', regles?: LivreDeTest['regles']): Banc {
  const banc = ouvrirLeBanc({ catalogue: regles ? catalogueDe(coeur, regles) : CATALOGUES[coeur], cadence: 'manuel' });
  banc.getState().creerLaCompagnie('Bande');
  const [groupe, bande] = banc.getState().compagnies;
  const gameTime = 10 * H;
  const loge = (noeud?: RefDeLieu) => (noeud ? { noeud, depuis: 0 } : null);
  banc.setState({
    party, gameTime, lastUpkeepDay: 0, lastNightDay: 0, derniereAubeDeLaReserve: 0, pendingCascade: null, battle: null, worldMap: CARTE, possessions: betes,
    compagnies: [
      { ...groupe!, position, reserve: reserve.map((m) => ({ heros: m.heros, lieu: loge(m.noeud) })) },
      { ...bande!, position: autre?.position ?? null, reserve: (autre?.membres ?? []).map((h) => ({ heros: h, lieu: loge(autre?.loges) })) },
    ],
    detenus: detenu ? [{ heros: detenu, compagnie: bande!.id } as never] : [],
  });
  return banc;
}
const possession = (b: Banc, uid: string): Bete => b.getState().possessions.find((p): p is Bete => p.uid === uid && p.nature === 'bete')!;
const corps = (b: Banc, uid: string) => possession(b, uid).corps;
const extenue = (b: Banc, uid: string): number => corps(b, uid)?.conditions?.find((c) => c.id === 'extenue')?.value ?? 0;
const jeune = (b: Banc, uid: string): number => corps(b, uid)?.hunger?.days ?? 0;
const bourse = (b: Banc, id: string): number => toBrass(bourseOf(placeDuHeros(b.getState(), id)!.heros));
/** Une nuit du groupe, nourri, tout dé à `d100`. */
const dormir = (b: Banc, d100: number): void => lesDesA(5, d100, () => {
  sleepParty(b.getState, b.setState, 1, { fedDaily: 'offert' });
  draineEtapes(b.getState, 400, () => d100);
});
/** Fait passer `minutes`, tout dé à `d100`, et rend les étapes montrées. */
function passer(b: Banc, minutes: number, d100 = ECHEC) {
  let montrees: ReturnType<typeof draineEtapes> = [];
  lesDesA(5, d100, () => {
    b.getState().avancerLeTemps(minutes);
    montrees = draineEtapes(b.getState, 400, () => d100);
  });
  return montrees;
}
const rangees = (etapes: ReturnType<typeof passer>, id: string): string[] =>
  etapes.flatMap((e) => (e.actorId === id || e.participants?.some((r) => r.id === id) ? [e.kind] : []));

const EN_RESERVE = { reserve: [{ heros: heros('maitre'), noeud: AUBERGE }] };

describe.each(['4e', '5e'] as const)('la maladie suit la bête où qu’elle soit, en %s (LDB 20 l.12-13)', (coeur) => {
  it.each<[string, Omit<Monde, 'betes'>, Partial<Bete>?]>([
    ['maître au groupe', { party: [heros('maitre')] }],
    ['maître logé', EN_RESERVE],
    ['maître d’une autre compagnie au monde', { autre: { membres: [heros('maitre')], position: { lieu: LIEU } } }],
    ['maître détenu, sa compagnie au monde', { autre: { membres: [heros('compere')], position: { lieu: LIEU } }, detenu: heros('maitre') }],
    ['déposée à un lieu habité', { party: [heros('maitre')] }, auLieu(LIEU)],
    ['déposée à un lieu désert', { party: [heros('maitre')] }, auLieu(DESERT)],
  ])('%s : deux jours vécus', (_cas, monde, extra) => {
    const b = monter({ ...monde, betes: [bete('chien', 'maitre', { ...extra, corps: { diseases: [active(LONGUE)] } })] }, coeur);
    passer(b, 2 * J, REUSSITE);
    expect(corps(b, 'chien')?.diseases?.map((d) => d.minutesLeft)).toEqual([28 * J]);
  });

  it('maître d’une compagnie hors du monde, sans lieu : la bête reste intacte, comme lui', () => {
    const malade = { diseases: [active(LONGUE)] };
    const b = monter({ autre: { membres: [heros('maitre', { ...malade, wounds: { current: 5, max: 12 } } as never)] }, betes: [bete('chien', 'maitre', { corps: structuredClone(malade) })] }, coeur);
    const [avant, maitre] = [structuredClone(possession(b, 'chien')), structuredClone(placeDuHeros(b.getState(), 'maitre')!.heros)];
    passer(b, 2 * J);
    expect([possession(b, 'chien'), placeDuHeros(b.getState(), 'maitre')!.heros]).toEqual([avant, maitre]);
  });
});

describe.each(['4e', '5e'] as const)('la négligence, la récupération et la nuit, une fois par jour, en %s (AA 66 l.9 ; LDB 18 l.294)', (coeur) => {
  const enRoute = (b: Banc): void => {
    const id = b.getState().compagnies[1]!.id;
    b.setState({ tourDeCampagne: { ...premierTour(0, 1), trajets: { [id]: { route: 'route', mode: 'pied', depuis: { lieu: LIEU }, vers: { lieu: DESERT }, depart: 0, heures: 8, H: 8, arrivee: 90 * J, aConfronterDepuis: 0, tranchesJugees: 0, faitDuDepart: 0 } } } as never });
  };
  const CAS: [string, Omit<Monde, 'betes'>, Partial<Bete>, ((b: Banc) => void)?][] = [
    ['maître logé sans le sou', EN_RESERVE, {}],
    ['maître non logé d’une compagnie posée', { autre: { membres: [heros('maitre')], position: { lieu: DESERT } } }, {}],
    ['maître en route au tour', { autre: { membres: [heros('maitre')] } }, {}, enRoute],
    ['maître détenu', { autre: { membres: [], position: { lieu: DESERT } }, detenu: heros('maitre') }, {}],
    ['déposée à un lieu habité, impayée', { party: [heros('maitre')] }, auLieu(LIEU)],
    ['déposée à un lieu désert', { party: [heros('maitre')] }, auLieu(DESERT)],
  ];
  it.each(CAS)('%s, sans soigneur : un jour de négligence et un Test échoué par jour, d’une traite ou par pas', (_cas, monde, extra, poser) => {
    const joue = (pas: readonly number[]) => {
      const b = monter({ ...structuredClone(monde), betes: [bete('chien', 'maitre', extra)] }, coeur);
      poser?.(b);
      for (const minutes of pas) passer(b, minutes);
      return [jeune(b, 'chien'), extenue(b, 'chien')];
    };
    const [jours, echecs] = joue([3 * J]);
    expect(jours).toBe(3);
    expect(echecs).toBe(3);
    expect(joue(Array.from({ length: 36 }, () => 2 * H))).toEqual([jours, echecs]);
  });

  it('au même lieu qu’un soigneur, elle n’a pas faim, son Exténué part et ses Blessures remontent d’un même pas que celles de la bête du groupe', () => {
    const blessee = (uid: string, maitre: string) => bete(uid, maitre, { blessures: 2, corps: { conditions: [{ id: 'extenue', value: 1 }] } });
    const b = monter({
      party: [heros('temoin', SOIGNEUR)], autre: { membres: [heros('maitre'), heros('palefrenier', SOIGNEUR)], position: { lieu: DESERT } },
      betes: [blessee('ici', 'temoin'), blessee('ailleurs', 'maitre')],
    }, coeur);
    dormir(b, REUSSITE);
    const lire = (uid: string) => [possession(b, uid).blessures, extenue(b, uid), jeune(b, uid)];
    expect(lire('ailleurs')).toEqual(lire('ici'));
    expect(lire('ailleurs').slice(1)).toEqual([0, 0]);
    expect(possession(b, 'ailleurs').blessures ?? Infinity).toBeGreaterThan(2);
  });
});

describe('la nuit des bêtes hors du groupe (LDB 18 l.294)', () => {
  /** Un dé de récupération qui rend quelques Blessures, jamais toutes. */
  const PETIT_SUCCES = 40;
  const blessures = (b: Banc, minutes: number): number => { passer(b, minutes, PETIT_SUCCES); return possession(b, 'chien').blessures!; };

  it('elle dort une fois à chaque aube, au lieu désert compris', () => {
    const b = monter({ party: [heros('maitre')], betes: [bete('chien', 'maitre', { ...auLieu(DESERT), blessures: 1, convalescente: 'rangee-de-test' })] });
    const aube = J + dawnMinute(b.getState().catalogue);
    const [avant, une, soir, deux] = [aube - 1, aube, 2 * J - 1, J + aube].map((minute) => blessures(b, minute - b.getState().gameTime));
    expect([avant, soir]).toEqual([1, une]);
    expect(une).toBeGreaterThan(1);
    expect(deux! - soir!, 'une nuit rend ce que rend la première').toBe(une! - 1);
  });

  it('la nuit dormie avec le groupe, puis déposée : l’heure qui passe ne la recouche pas', () => {
    const b = monter({ party: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT }, betes: [bete('chien', 'maitre', { blessures: 1 })] });
    dormir(b, PETIT_SUCCES);
    const apres = possession(b, 'chien').blessures!;
    expect(apres, 'prémisse : la nuit la soigne').toBeGreaterThan(1);
    b.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, ...auLieu(LIEU) })) }));
    expect(blessures(b, H)).toBe(apres);
  });

  it('sous un tour de campagne, la bête du groupe dort avec lui à l’aube, une fois', () => {
    const b = monter({ party: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT }, betes: [bete('chien', 'maitre', { blessures: 1 })] });
    b.setState({ tourDeCampagne: premierTour(0, 1) as never });
    const apres = blessures(b, J);
    expect(apres).toBeGreaterThan(1);
    expect(blessures(b, H)).toBe(apres);
  });
});

describe('la toilette des bêtes à l’aube (LDB 46 l.68)', () => {
  const SALE = { corps: { conditions: [{ id: 'extenue', value: 1, unlockBy: 'toilette' as const, deverrouillerSeulement: true }] } } as unknown as Partial<Bete>;
  const sale = (b: Banc, uid: string): boolean => corps(b, uid)?.conditions?.some((c) => c.unlockBy === 'toilette') ?? false;
  const MER = { id: 'mer-de-test', a: { id: LIEU }, b: { id: DESERT }, km: 100, modes: [], voie: { id: 'maritime' } } as never;
  const SEC = lieuDeTest('lieu-sec-de-test');
  const enMer = (b: Banc): void => {
    const id = b.getState().compagnies[1]!.id;
    b.setState({ worldMap: { ...CARTE, places: [...CARTE.places, { id: SEC, label: 'Sec', pos: { x: 5, y: 9 }, scene: { id: 'scene-seche' } }], routes: [MER] }, tourDeCampagne: { ...premierTour(0, 1), trajets: { [id]: { route: 'mer-de-test', mode: 'pied', depuis: { lieu: LIEU }, vers: { lieu: DESERT }, depart: 0, heures: 8, H: 8, arrivee: 90 * J, aConfronterDepuis: 0, tranchesJugees: 0, faitDuDepart: null } } } } as never);
  };
  const auTour = (b: Banc): void => b.setState({ tourDeCampagne: premierTour(0, 1) as never });
  const auGite = (b: Banc): void => b.setState((s) => ({ tourDeCampagne: premierTour(0, 1) as never, party: s.party.map((h) => ({ ...h, gitePaye: 1 })) }));
  it.each<[string, Omit<Monde, 'betes'>, Partial<Bete>, ((b: Banc) => void) | null, boolean]>([
    ['du groupe, son maître au gîte', { party: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT } }, {}, auGite, false],
    ['du groupe, au campement sec', { party: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT } }, {}, auTour, true],
    ['de la réserve, son maître logé', EN_RESERVE, {}, null, false],
    ['de la réserve, au campement sec', { autre: { membres: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT } } }, {}, null, true],
    ['de la réserve, en mer', { autre: { membres: [heros('maitre', SOIGNEUR)] } }, {}, enMer, false],
    ['déposée au lieu désert, son maître logé', EN_RESERVE, auLieu(DESERT), null, true],
    ['déposée à terre loin de l’eau, son maître en mer', { autre: { membres: [heros('maitre', SOIGNEUR)] } }, auLieu(SEC), enMer, true],
  ])('%s', (_cas, monde, extra, poser, reste) => {
    const b = monter({ ...structuredClone(monde), betes: [bete('chien', 'maitre', { ...structuredClone(SALE), ...extra })] });
    poser?.(b);
    expect(sale(b, 'chien'), 'prémisse : souillée').toBe(true);
    passer(b, J, REUSSITE);
    expect(sale(b, 'chien')).toBe(reste);
  });
});

describe('les bourses (AA 70 l.29 ; LDB 66 l.14)', () => {
  it('l’écurie du maître logé se paie de sa bourse chaque jour ; vide, sa bête est négligée', () => {
    const b = monter({ reserve: [{ heros: heros('maitre', {}, ECURIE), noeud: AUBERGE }], betes: [bete('chien', 'maitre')] });
    passer(b, J);
    expect([bourse(b, 'maitre'), jeune(b, 'chien')]).toEqual([0, 0]);
    passer(b, J);
    expect([bourse(b, 'maitre'), jeune(b, 'chien')]).toEqual([0, 1]);
  });

  it('déposée à un lieu habité, la bête d’un héros du groupe présent ou non y est soignée à ses frais', () => {
    for (const position of [null, { lieu: LIEU }]) {
      const b = monter({ party: [heros('maitre', SOIGNEUR, 2 * ECURIE)], position, betes: [bete('chien', 'maitre', auLieu(LIEU))] });
      passer(b, 2 * J);
      expect([bourse(b, 'maitre'), jeune(b, 'chien')]).toEqual([0, 0]);
    }
  });

  it.each<[string, Omit<Monde, 'betes'>, Partial<Bete>, number]>([
    ['un membre logé la soigne', { reserve: [{ heros: heros('maitre'), noeud: AUBERGE }, { heros: heros('palefrenier', SOIGNEUR), noeud: AUBERGE }] }, {}, 0],
    ['le groupe au lieu la soigne', { party: [heros('maitre', SOIGNEUR)], position: { lieu: LIEU } }, auLieu(LIEU), 0],
    ['la compagnie de son maître au lieu la soigne', { autre: { membres: [heros('maitre', SOIGNEUR)], position: { lieu: LIEU } } }, auLieu(LIEU), 0],
    ['le groupe ailleurs, elle est négligée', { party: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT } }, auLieu(LIEU), 2],
  ])('écurie impayée, %s (AA 66 l.9)', (_cas, monde, extra, jours) => {
    const b = monter({ ...structuredClone(monde), betes: [bete('chien', 'maitre', extra)] });
    passer(b, 2 * J);
    expect(jeune(b, 'chien')).toBe(jours);
  });

  it('le soigneur au lieu garde sa capacité entre la bête du groupe et l’impayée (LDB 09 l.521)', () => {
    const b = monter({ party: [heros('maitre', SOIGNEUR)], position: { lieu: LIEU }, betes: [bete('la', 'maitre', auLieu(LIEU)), bete('ici', 'maitre')] }, '4e', { 'animaux-par-soigneur': 1 });
    passer(b, J);
    expect([jeune(b, 'la'), jeune(b, 'ici')]).toEqual([0, 1]);
  });

  it('la pitance reste due à l’écurie, et la compagnie du maître non logé la paie', () => {
    const b = monter({
      reserve: [{ heros: heros('loge', {}, PITANCE + ECURIE), noeud: AUBERGE }],
      autre: { membres: [heros('maitre', SOIGNEUR), heros('riche', {}, PITANCE)], position: { lieu: DESERT } },
      betes: [bete('griffe', 'loge', { ref: { id: VORACE } }), bete('serre', 'maitre', { ref: { id: VORACE } })],
    });
    passer(b, J);
    expect([bourse(b, 'loge'), bourse(b, 'riche'), jeune(b, 'griffe'), jeune(b, 'serre')]).toEqual([0, 0, 0, 0]);
  });

  it('impayée, la pitance laisse la bête négligée malgré son soigneur', () => {
    const b = monter({ autre: { membres: [heros('maitre', SOIGNEUR, PITANCE - 1)], position: { lieu: DESERT } }, betes: [bete('serre', 'maitre', { ref: { id: VORACE } })] });
    passer(b, 2 * J);
    expect([bourse(b, 'maitre'), jeune(b, 'serre')]).toEqual([PITANCE - 1, 2]);
  });

  it('la compagnie et ses membres logés ne dépensent pas deux fois la même bourse', () => {
    const b = monter({
      autre: { membres: [heros('loge', {}, PITANCE), heros('maitre', SOIGNEUR)], position: { lieu: DESERT } },
      betes: [bete('griffe', 'loge', { ref: { id: VORACE } }), bete('serre', 'maitre', { ref: { id: VORACE } })],
    });
    b.setState((s) => ({ compagnies: s.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'loge' ? { ...m, lieu: { noeud: AUBERGE, depuis: 0 } } : m)) })) }));
    passer(b, J);
    expect([bourse(b, 'loge'), jeune(b, 'griffe'), jeune(b, 'serre')]).toEqual([0, 1, 1]);
  });

  it('le maître expulsé à minuit, sa bête n’est pas soignée dans le logement perdu', () => {
    const b = monter({ autre: { membres: [heros('maitre', {}, ECURIE)], position: null, loges: AUBERGE }, betes: [bete('chien', 'maitre', { corps: { diseases: [active(LONGUE)] } })] });
    b.setState({ worldMap: { ...CARTE, places: CARTE.places.map((p) => ({ ...p, services: p.services?.map((sv) => ({ ...sv, rest: { quality: 'normale', couchages: [{ id: 'commune', prix: { brass: 0 }, source: SOURCE }, { id: 'repas', prix: { brass: ECURIE + 1 }, source: SOURCE }] } })) })) } as never });
    passer(b, J);
    expect(b.getState().compagnies[1]!.reserve[0]!.lieu, 'prémisse : expulsé').toBeNull();
    expect([bourse(b, 'maitre'), jeune(b, 'chien'), corps(b, 'chien')?.diseases?.[0]?.minutesLeft]).toEqual([ECURIE, 0, 29 * J]);
  });

  it('la convalescente est soignée partout, sans prix ni place de soigneur (LSS 41 l.45)', () => {
    const b = monter({
      party: [heros('maitre', SOIGNEUR, PITANCE)], position: { lieu: LIEU },
      betes: [bete('convalescente', 'maitre', { ...auLieu(LIEU), ref: { id: VORACE }, convalescente: 'rangee-de-test' }), bete('valide', 'maitre')],
    }, '4e', { 'animaux-par-soigneur': 1 });
    passer(b, J);
    expect([bourse(b, 'maitre'), jeune(b, 'convalescente'), jeune(b, 'valide')]).toEqual([PITANCE, 0, 0]);
  });
});

describe('la contagion au même lieu (LDB 20 l.199-200)', () => {
  const malades = (b: Banc, uid: string) => (corps(b, uid)?.diseases ?? []).map((d) => d.id);
  const tousseur = () => heros('tousseur', { diseases: [active(TOUX)] });

  it('en route, la mule d’un compagnon contracte la Toux du réserviste, et la lui donne', () => {
    const b = monter({ autre: { membres: [tousseur(), heros('maitre')], position: { lieu: DESERT } }, betes: [bete('mule', 'maitre')] });
    passer(b, H);
    expect(malades(b, 'mule')).toEqual([TOUX]);
    const inverse = monter({ autre: { membres: [heros('maitre')], position: { lieu: DESERT } }, betes: [bete('mule', 'maitre', { corps: { diseases: [active(TOUX)] } })] });
    passer(inverse, H);
    expect(placeDuHeros(inverse.getState(), 'maitre')!.heros.diseases?.map((d) => d.id)).toEqual([TOUX]);
  });

  it.each([
    ['à la même auberge', LIEU, [TOUX]],
    ['à un autre lieu', DESERT, []],
  ] as const)('déposée %s qu’un réserviste malade : %j', (_cas, lieu, attendu) => {
    const b = monter({ party: [heros('maitre')], reserve: [{ heros: tousseur(), noeud: AUBERGE }], betes: [bete('mule', 'maitre', auLieu(lieu))] });
    passer(b, H);
    expect(malades(b, 'mule')).toEqual(attendu);
  });
});

describe('ce que voit le joueur (MyEdO/game#5803)', () => {
  it('les Tests de la bête d’une autre compagnie se jouent d’office ; ceux de la mule d’un réserviste du groupe se montrent', () => {
    const b = monter({
      reserve: [{ heros: heros('reserviste'), noeud: { lieu: DESERT } }], autre: { membres: [heros('maitre')], position: { lieu: DESERT } },
      betes: [bete('sienne', 'reserviste'), bete('autre', 'maitre')],
    });
    const etapes = passer(b, J);
    expect(rangees(etapes, 'sienne')).toContain('animal-neglige');
    expect(rangees(etapes, 'autre')).toEqual([]);
    expect([extenue(b, 'sienne'), extenue(b, 'autre')]).toEqual([1, 1]);
  });

  it('la bête répond comme son maître : hors du groupe, surfaçage et siège', () => {
    const b = monter({ autre: { membres: [heros('maitre')], position: { lieu: DESERT } }, betes: [bete('autre', 'maitre'), bete('ici', 'temoin')] });
    const s = b.getState();
    const lire = (uid: string) => [estMembreHorsGroupe(s, uid), jetSurfaced(s, laBeteEnJeu(s, possession(b, uid)))];
    expect([lire('autre'), lire('ici')]).toEqual([[true, false], [false, true]]);
    expect(siegeDe(s, 'autre')).toBe(siegeDe(s, 'maitre'));
  });
});

describe('le jour entier d’une bête hors du groupe', () => {
  it('plaie, maladie et négligence le même jour : les trois effets restent sur elle, Tests joués d’office (LDB 20 l.10-14)', () => {
    const b = monter({
      autre: { membres: [heros('maitre')], position: { lieu: DESERT } },
      betes: [bete('chien', 'maitre', { corps: { plaieOuverte: true, diseases: [active(QUOTIDIENNE)] } as never })],
    }, '5e');
    passer(b, J);
    const c = corps(b, 'chien')!;
    const quotidienne = c.diseases?.find((d) => d.id === QUOTIDIENNE);
    expect({ extenue: extenue(b, 'chien'), plaieOuverte: c.plaieOuverte, infections: c.infectionsDePlaie, symptomes: quotidienne?.symptoms.map((x) => x.symptom), reste: quotidienne?.minutesLeft })
      .toEqual({ extenue: 1, plaieOuverte: undefined, infections: 1, symptomes: ['fievre'], reste: 29 * J });
  });

  it('les Rounds écoulés saignent la bête d’une autre compagnie (LDB 16 l.105)', () => {
    const b = monter({ autre: { membres: [heros('maitre')], position: { lieu: DESERT } }, betes: [bete('chien', 'maitre', { blessures: 5, corps: { conditions: [{ id: 'hemorragique', value: 1 }] } })] });
    jouerLEntretienDesRoundsEcoules(b.getState, b.setState, 2, b.getState().gameTime + 2);
    expect(possession(b, 'chien').blessures).toBe(3);
  });

  it('embarquée sur l’hôte d’un autre, elle est où est cet hôte', () => {
    const barge = { uid: 'barge', ownerId: 'maitre', nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] } as unknown as Possession;
    const b = monter({ party: [heros('temoin')], autre: { membres: [heros('maitre')], position: { lieu: DESERT } }, betes: [bete('chien', 'temoin', { location: { kind: 'embarquee', hostUid: 'barge' } })] });
    b.setState((s) => ({ possessions: [...s.possessions, barge] }));
    expect(placesDesBetes(b.getState()).map((p) => [p.heros.id, p.compagnie])).toEqual([['chien', b.getState().compagnies[1]!.id]]);
  });
});

describe('le maître mort ou parti', () => {
  const SCENE = 'scene-de-l-auberge';
  const DEUX_COUCHAGES: WorldMap = { ...CARTE, places: CARTE.places.map((p) => ({ ...p, services: p.services?.map((sv) => ({
    ...sv, scene: { id: SCENE }, rest: { quality: 'normale' as const, couchages: [{ id: 'commune' as const, prix: { brass: 0 }, source: SOURCE }, { id: 'chambre' as const, prix: { brass: 5 }, source: SOURCE }, { id: 'repas' as const, prix: { brass: 0 }, source: SOURCE }] },
  })) })) };

  it.each<[string, Omit<Monde, 'betes'>, Partial<Bete>?]>([
    ['réserviste mort logé', { reserve: [{ heros: heros('maitre', { dead: true }), noeud: AUBERGE }] }],
    ['héros mort du groupe, la bête déposée à l’auberge', { party: [heros('temoin'), heros('maitre', { dead: true })] }, auLieu(LIEU)],
  ])('%s, deux couchages : elle vit ses jours, et la nuit du groupe au même toit passe', (_cas, monde, extra) => {
    const b = monter({ ...monde, betes: [bete('chien', 'maitre', extra)] });
    b.setState({ worldMap: DEUX_COUCHAGES, scene: arena({ id: SCENE, label: SCENE }), enSceneDepuis: 0 });
    passer(b, 2 * J);
    expect([jeune(b, 'chien'), extenue(b, 'chien')]).toEqual([2, 2]);
    lesDesA(5, REUSSITE, () => {
      openRestNight(b.getState, b.setState, { places: { auberge: true }, lieu: { nom: fixtureText('Auberge') }, couchages: [{ id: 'commune' }, { id: 'repas' }], quality: 'normale', jours: 1, phase: 'setup', perHero: { temoin: { lodging: 'commune', food: 'repas' } } }, 1);
      draineEtapes(b.getState, 400, () => REUSSITE);
    });
    expect(b.getState().gameTime).toBeGreaterThan(10 * H + 2 * J);
  });

  it('le dernier vivant renvoyé, sa bête n’a plus de maître placé : aucun Test ne se montre', () => {
    const b = monter({ autre: { membres: [heros('maitre')], position: { lieu: LIEU } }, betes: [bete('chien', 'maitre', auLieu(LIEU))] });
    b.getState().renvoyerLeHeros('maitre');
    expect(placeDuHeros(b.getState(), 'maitre'), 'prémisse : renvoyé').toBeUndefined();
    expect(rangees(passer(b, 2 * J), 'chien')).toEqual([]);
    expect(jeune(b, 'chien')).toBe(0);
  });
});

describe('rien ne se perd de ce qui arrive à la bête (#7726)', () => {
  const tour = (b: Banc): void => {
    b.setState((s) => ({ tourDeCampagne: premierTour(0, 1) as never, compagnies: s.compagnies.map((c, i) => (i === 0 ? { ...c, position: { lieu: LIEU } } : c)) }));
  };

  it('Colique : la bête d’une autre compagnie subit les mêmes États que celle du groupe (LDB 20 l.10-14)', () => {
    const malade = (uid: string, maitre: string) => bete(uid, maitre, { blessures: 6, corps: { diseases: [contractDisease('colique-de-test', { incubation: 'instant' }, CATALOGUES['4e'])!] } });
    const b = monter({
      party: [heros('temoin', SOIGNEUR)], autre: { membres: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT } },
      betes: [malade('ici', 'temoin'), malade('la', 'maitre')],
    });
    tour(b);
    const etats = (uid: string) => (corps(b, uid)?.conditions ?? []).map((c) => `${c.id} ${c.value}`).sort();
    for (let heure = 0; heure < 24; heure++) {
      passer(b, H);
      expect([heure, etats('la')]).toEqual([heure, etats('ici')]);
    }
    expect(etats('la')).toContain('inconscient 1');
  });

  it('un effet à Test de fin échu à minuit ne rend pas à son objet le premier Dégât du jour écoulé (ADE II 21 l.347)', () => {
    const base = livreDe(CATALOGUES['4e']);
    const cat = catalogueDeTest({ ...base, 'creatures.json': base['creatures.json']!.map((c) => (c.id === ANIMAL ? { ...c, trappings: [{ id: 'dague' }] } : c)) as never });
    const flowAtExpiry = { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } } };
    const b = monter({ autre: { membres: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT } }, betes: [bete('chien', 'maitre', {
      items: [{ uid: 'o1', trappingId: 'dague', label: 'Dague', qty: 1, enc: 0, qualities: [], flaws: [], premierDegatDuJour: true }] as never,
      corps: { species: 'humain', activeEffects: [{ label: 'Veille', bonus: 0, duration: { scale: 'clock', until: J }, flowAtExpiry }] } as never,
    })] });
    b.setState({ catalogue: cat, gameTime: J + 5 });
    lesDesA(5, ECHEC, () => { purgeClockEffects(b.getState, b.setState, 10); });
    expect([extenue(b, 'chien'), possession(b, 'chien').items.map((i) => i.premierDegatDuJour)]).toEqual([1, [undefined]]);
  });

  it('en 5e, la plaie ouverte et la récupération du même minuit gardent toutes deux leur effet (CRB 038 l.13, l.31)', () => {
    const b = monter({
      autre: { membres: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT } }, betes: [bete('chien', 'maitre', { blessures: 3, corps: { plaieOuverte: true } })],
    }, '5e');
    passer(b, J, REUSSITE);
    expect([possession(b, 'chien').blessures, corps(b, 'chien')?.plaieOuverte]).toEqual([11, undefined]);
  });

  it('en 5e, l’Infection du sang contractée à minuit n’a vécu aucun jour, comme sur la bête du groupe (LDB 20 l.10-14)', () => {
    const malade = (uid: string, maitre: string) => bete(uid, maitre, { blessures: 6, corps: { infectionsDePlaie: 1 } });
    const b = monter({
      party: [heros('temoin', SOIGNEUR)], autre: { membres: [heros('maitre', SOIGNEUR)], position: { lieu: DESERT } },
      betes: [malade('ici', 'temoin'), malade('la', 'maitre')],
    }, '5e');
    tour(b);
    passer(b, 14 * H + 5);
    const jours = (uid: string) => corps(b, uid)?.diseases?.map((d) => [d.id, d.activeDaysElapsed ?? 0]);
    expect(jours('la')).toEqual(jours('ici'));
    expect(jours('la')).toHaveLength(1);
  });

  it('la projection survit à l’écriture du corps ; un autre geste sur la possession la refait', () => {
    const b = monter({ party: [heros('maitre')], betes: [bete('chien', 'maitre')] });
    const lire = () => laBeteEnJeu(b.getState(), possession(b, 'chien'));
    const avant = lire();
    poserLEtat(avant, 'extenue', 1, b.getState().catalogue);
    b.setState(touchActors(b.getState()));
    expect(extenue(b, 'chien')).toBe(1);
    expect(lire()).toBe(avant);
    const [dresse] = livreDe(CATALOGUES['4e'])['traits.json']!.filter((t) => t.id === 'dresse-monture');
    b.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, label: 'Rex', learnedTraits: [dresse!.id] }) as Bete) }));
    expect([lire().label, lire().traits?.some((x) => x.id === dresse!.id), lire().conditions.map((c) => c.id)]).toEqual(['Rex', true, ['extenue']]);
  });
});

describe('les suites de la négligence, chez une compagnie qu’aucun siège ne tient (AA 66 l.9 ; MyEdO/game#8014)', () => {
  it.each(['4e', '5e'] as const)('en %s, la table se tire et se clôt seule : aucune étape montrée, aucune séquence en attente', (coeur) => {
    const b = monter({
      autre: { membres: [heros('maitre')], position: { lieu: DESERT } },
      betes: [bete('chien', 'maitre', { corps: { conditions: [{ id: 'extenue', value: 1 }] } })],
    }, coeur, { 'entretien-des-animaux-suites': true });
    const montrees = passer(b, J);
    expect(extenue(b, 'chien'), 'prémisse : la bête déjà Exténuée a raté son Test').toBeGreaterThan(1);
    expect(montrees.map((e) => e.kind).filter((k) => k === 'tableDuRepos' || k === 'suiteDuRepos')).toEqual([]);
    expect([b.getState().pendingCascade, b.getState().suspendedCascades]).toEqual([null, []]);
  });
});

describe('minuit en rencontre (#6307)', () => {
  it.each(['4e', '5e'] as const)('en %s, la bête engagée teste sa négligence et sa maladie avance, sur sa copie', (coeur) => {
    const b = monter({ party: [heros('maitre')], betes: [bete('chien', 'maitre', { corps: { diseases: [active(LONGUE)] } })] }, coeur);
    b.setState({ gameTime: J - 5 });
    const s = b.getState();
    const [maitre, chien] = [structuredClone(s.party[0]!), structuredClone(laBeteEnJeu(s, possession(b, 'chien')))];
    const adverse = combattantDeTest({ id: 'adverse', camp: 'ennemis', label: 'Adverse' });
    b.setState({ battle: { combatants: [maitre, chien, adverse], order: ['maitre', 'chien', 'adverse'], turn: 0, round: 1, log: [], over: null } as never });
    b.getState().avancerLeTemps(10);
    const enFile = b.getState().deferredUpkeepQueue.flatMap((e) => (e.kind === 'animal-neglige' ? e.participants?.map((r) => r.id) ?? [] : []));
    expect([enFile, chien.hunger?.days, chien.diseases?.[0]?.minutesLeft]).toEqual([['chien'], 1, 30 * J - 10]);
  });
});
