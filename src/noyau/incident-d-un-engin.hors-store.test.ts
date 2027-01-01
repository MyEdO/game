/**
 * L'incident d'un engin : ce qui l'ouvre, ce que chaque rangée de sa table brise et qui en souffre, et l'épave. Joué par les
 * gestes du noyau, sur un engin à vapeur et un second engin sans vapeur ni réserve, tous deux de fixture.
 * EW 17 l.5-40 ; EW 18 l.13-15 ; EW 19 l.118-124 ; #7491
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as critiquesSchema } from '../data/schemas/defs/mer/critiques-de-coque';
import { schema as jaugesSchema } from '../data/schemas/defs/sante/jauges';
import { schema as tablesSchema } from '../data/schemas/defs/mer/tables-de-coque';
import { stacks } from '../engine/pionsDEtat';
import { etatDeLaJauge, jaugesTenues, sureteDe } from '../engine/jauges';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { applyOps } from '../engine/ops';
import type { Combatant, ShipPoste } from '../engine/types';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { redigerLEntree } from '../hote/journal';
import { plateauEnVue } from '../hote/figurinesEnVue';
import { offresDeLActif } from './verbesDeLaBarre';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade, type PoseDe } from './cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { buildAiInput } from './combat/vueIA';
import { checkBattleOver } from './combat/finDeCombat';
import { availableAttacks, refusDeLaManoeuvre, refusDeLaPiece } from './effetsDeManoeuvre';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { lieuxVisables } from './fenetreDAttaque';
import { chooseEnemyAction } from './monde/ai';
import type { SceneEntity } from './monde/scene';
import { serveAtPoste } from './monde/shipPostes';
import { buildScene } from './mapSpec';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import type { CascadeStep } from './pendings/cascade';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const SOURCE = { book: 'livre-de-base', page: 1 };
const VAPEUR = 'points-de-vapeur';
const MUNITION = 'balles-et-poudre-pierrier';
const effet = (ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
const geste = (id: string, ops: object[], plus: object = {}) => ({
  id, type: 'maneuvers', label: id, kind: 'technique', activation: 'action', coutEnAvantage: 0, ciblage: 'soi', effects: [{ trigger: 'onHit', on: 'sonVehicule', flow: effet(ops) }], rendu: null, source: SOURCE, ...plus,
});
/** Le second engin : son ressort se rompt à 5 Blessures d'un coup, sa table n'a qu'une rangée, son épave est la sienne. */
const TABLE_DU_MANEGE = { id: 'manege-de-test', type: 'tables-de-coque', label: 'Manège', source: SOURCE, parDefaut: { id: 'ressort-de-test' }, critiqueAZero: 'depassement', critiqueSurBlessures: { seuil: 5 }, etatAZero: { id: 'manege-brise' } };

poserLeDataset('etats', (l) => [...l, { id: 'manege-brise', type: 'etats', label: 'Manège brisé', desc: 'Fixture.', marqueCouleur: '#808080', nonCumulable: true, source: SOURCE }] as never);
poserLeDataset('localisationsDeCoque', (l) => [...l, { id: 'ressort-de-test', type: 'localisations-de-coque', label: 'ressort', source: SOURCE, nonVisable: true }, { id: 'toile-de-test', type: 'localisations-de-coque', label: 'toile', source: SOURCE }] as never);
/** Le coup se chiffre ici sans le DR du défenseur immobile, dont `defense-d-un-engin` répond. EW 19 l.116 */
poserLeDataset('tablesDeCoque', (l) => [...l.map(({ drDuDefenseurImmobile: _dr, ...table }) => table), TABLE_DU_MANEGE] as never);
poserLeDataset('critiquesDeCoque', (l) => [...l,
  { id: 'manege-ressort', type: 'critiques-de-coque', label: 'Ressort', source: SOURCE, localisation: { id: 'ressort-de-test' }, tables: ['manege-de-test'], entries: [{ id: 'ressort-rompu', label: 'Ressort rompu', note: 'Fixture.', sansAvarie: true, ops: [{ op: 'condition', id: { id: 'emballement' }, value: 1 }] }] },
  { id: 'manege-toile', type: 'critiques-de-coque', label: 'Toile', source: SOURCE, localisation: { id: 'toile-de-test' }, tables: ['manege-de-test'], entries: [{ id: 'toile-dechiree', label: 'Toile déchirée', note: 'Fixture.', sansAvarie: true }] },
] as never);
poserLeDataset('siegeEngines', (l) => {
  const { vues: _vues, descRef: _desc, famille: _famille, ...pierrier } = l.find((e) => e.id === 'pierrier') as unknown as Record<string, unknown>;
  return [...l, ...['canon-de-test', 'salve-de-test'].map((id) => ({ ...pierrier, id, label: id, range: 60, qualities: [{ id: 'recharge', value: 4 }] }))] as never;
});
poserLeDataset('maneuvers', (l) => [...l,
  geste('souffler-de-test', [{ op: 'jauge', jauge: { id: VAPEUR }, delta: 1 }]),
  geste('vider-de-test', [{ op: 'jauge', jauge: { id: VAPEUR }, delta: -1 }]),
  geste('payer-de-test', [{ op: 'heal', amount: 1 }], { cout: { en: { id: VAPEUR }, points: 1 } }),
  geste('mener-de-test', [{ op: 'conduire', allure: 'accelerer' }]),
] as never);
poserLeDataset('traits', (l) => [...l,
  { id: 'vannes-de-test', type: 'traits', label: 'Vannes', grantsManeuvers: ['souffler-de-test', 'vider-de-test', 'payer-de-test'].map((id) => ({ id })), source: SOURCE },
  { id: 'leviers-de-test', type: 'traits', label: 'Leviers', grantsManeuvers: [{ id: 'mener-de-test' }], source: SOURCE },
] as never);
poserLeDataset('stations', (l) => [...l.map((s) => (s.id === 'locomotion' ? { ...s, passive: [{ op: 'grantTrait', trait: { id: 'leviers-de-test' } }] } : s)),
  { id: 'vannes-de-test', type: 'stations', label: 'Vannes', desc: 'Fixture.', source: SOURCE, passive: [{ op: 'grantTrait', trait: { id: 'vannes-de-test' } }] },
] as never);
poserLeDataset('vehicles', (l) => {
  const { vues: _vues, sommetDesVues: _sommet, traction: _traction, manoeuvre: _manoeuvre, propulsions: _propulsions, reserve: _reserve, choc: _choc, ...charrette } = l.find((v) => v.id === 'charrette')! as unknown as Record<string, unknown>;
  const place = (id: string, nombre: number, bord: string) => ({ station: { id }, count: nombre, bord: { id: bord } });
  const engin = (id: string, plus: object) => ({ ...charrette, id, label: id, hull: { char: { endurance: 80, B: 80 }, bodyShape: 'vehicule' }, bords: [{ id: 'dedans', places: 9, closed: true }, { id: 'dessus', places: 3 }],
    stations: [place('locomotion', 1, 'dedans'), place('chaudiere', 1, 'dedans'), place('tir', 3, 'dedans'), place('vannes-de-test', 2, 'dedans'), place('trappe', 2, 'dessus')], ...plus });
  return [...l, engin('tank-de-test', { reserve: { id: VAPEUR }, tableDeCoque: { id: 'engin-a-vapeur' } }), engin('manege-de-test', { tableDeCoque: { id: 'manege-de-test' } })] as never;
});

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const lu = (id: string, b: Banc = banc): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const score = (b: Banc = banc): number => { const c = lu('char', b); return etatDeLaJauge(c.jauges, jaugesTenues(c, cat())[0]).score; };
const maximum = (): number => { const c = lu('char'); return sureteDe(c, jaugesTenues(c, cat())[0], cat())!.max; };
const reserve = (n: number): void => { lu('char').jauges = { [VAPEUR]: { score: n } }; };
const pions = (etat: string, b: Banc = banc): number => stacks(lu('char', b), etat, cat());
const pertes = (id: string, b: Banc = banc): number => lu(id, b).wounds.max - lu(id, b).wounds.current;
const entrees = (b: Banc = banc) => b.getState().battle!.log.map((l) => l.entree);
const tombes = (b: Banc = banc): string[] => critiquesDeNavireDe(entrees(b)).flatMap((c) => c.rangee?.id ?? []);
const relances = (b: Banc = banc): string[] => entrees(b).flatMap((e) => (e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'critiqueEcartee' && e.raison.cause === 'relance' ? [e.raison.rangee] : []));
const enCours = (b: Banc = banc): CascadeStep | undefined => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const auTour = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });

const homme = (id: string, station?: string, x = 5, y = 10): SceneEntity => ({
  id, kind: 'personnage', label: id, pos: { x, y }, ...(station ? { station: { id: station } } : {}),
  statblock: { type: 'statblock', label: 'Homme', char: { M: 4, B: 90, initiative: 30, endurance: 10, force: 30, agilite: 30, 'capacite-de-tir': 40 }, skills: [{ id: 'projectiles', spec: 'poudre-noire', value: 60 }] },
}) as unknown as SceneEntity;
/** Ceux de l'engin : quatre dedans, un sur le toit. */
const EQUIPAGE = [['cocher', 'locomotion'], ['chauffeur', 'chaudiere'], ['canonnier', 'tir'], ['vannier', 'vannes-de-test'], ['guetteur', 'trappe']] as const;
interface Mise { type?: string; pieces?: string[]; equipage?: readonly (readonly [string, string])[] }
/** Le combat au tour de `h0`, au contact de l'engin ennemi (réserve `n`), son équipage à bord. */
function lancer(n: number, { type = 'tank-de-test', pieces = [], equipage = EQUIPAGE }: Mise = {}): void {
  banc.setState({ party: [{ ...heroDuDuel(), id: 'h0' as never, label: 'H0' }] as Combatant[] });
  const char = { id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', equipage: personnagesDeScene(...(equipage.map(([id]) => id))),
    postes: pieces.map((id) => ({ engin: { id }, loaded: true, munitions: { [MUNITION]: 9 }, station: { id: 'tir' } })) } as unknown as SceneEntity;
  const gens = equipage.map(([id, station]) => homme(id, station));
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], terrain: 'herbe', heroStart: { x: 3, y: 10 }, entities: [char, ...gens],
    encounters: [{ id: 'e', members: [{ entityId: { id: 'char' } }, ...gens.map((x) => ({ entityId: { id: x.id } }))] }],
  } as never, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
  banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }) as never);
  if (type === 'tank-de-test') reserve(n);
  lu('h0').pos = { x: 4, y: 10 };
  auTour('h0');
}

/** Pose les dés des étapes : l'incident à `incidents`, dans l'ordre, la pièce ou l'occupant à `designe`, tout autre dé à `autre`. */
const poser = (incidents: number[], autre = 4, designe = autre): PoseDe => {
  const file = [...incidents];
  return (e) => (e.kind === 'critiqueDeNavire' ? file.shift() : !e.de || e.de.result ? undefined : e.kind === 'deDuCritiqueDeNavire' ? designe : autre);
};
const finir = (incidents: number[] = [], autre = 4, b: Banc = banc, designe = autre): void => { draineCascade(b.getState, 200, poser(incidents, autre, designe)); };
/** `h0` frappe la coque de Dégâts plats `flat`, son dé à `de` : la touche appliquée, ses suites encore ouvertes. L'arme est
 *  Inoffensive : une touche peut n'infliger aucune Blessure. LDB 62 */
function frapper(flat: number, de: number): void {
  const h0 = lu('h0');
  h0.weapons = [{ label: 'Masse', uid: 'masse', type: 'melee', damage: { plusBF: false, flat }, qualities: [{ id: 'inoffensive' }] }] as never;
  lesDesA(5, de, () => {
    for (let i = 0; i < 2 && !attaqueEnCours(g()); i++) cliquerSurLeCombattant(banc.getState, 'char');
    if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', 'char');
    lancerLAttaque(g());
    g().jetValider('cascade');
  });
}
/** Un coup d'exactement `blessures` après le Bonus d'Endurance, critique ou non (LDB 14 l.3 : un double) ; ses suites ouvertes. Rend
 *  les Dégâts plats qui le donnent. */
function infliger(blessures: number, critique = false, preparer: () => void = () => {}, mise: Mise = {}): number {
  const de = critique ? 11 : 12;
  lancer(5, mise);
  frapper(60, de);
  const exces = pertes('char') - blessures;
  lancer(5, mise);
  preparer();
  const avant = pertes('char');
  frapper(60 - exces, de);
  expect(pertes('char') - avant).toBe(blessures);
  return 60 - exces;
}
/** L'incident tiré à `de` par un coup de 20 Blessures, chaque autre dé à `autre`, l'engin tel que `preparer` le laisse. */
const incident = (de: number | number[], autre = 4, preparer?: () => void, mise?: Mise, designe?: number): void => { infliger(20, false, preparer, mise); finir([de].flat(), autre, banc, designe); };
const touches = (): string[] => EQUIPAGE.flatMap(([id]) => (pertes(id) ? [id] : []));
const contexte = () => ({ scene: g().scene, active: lu(g().battle!.order[g().battle!.turn]), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g(), catalogue: cat() });
const refusDe = (id: string, manoeuvre: string) => refusDeLaManoeuvre(g().scene, g().battle!, lu(id), entreeDe('maneuvers', manoeuvre, cat())!, cat());
const piece = (i = 0): ShipPoste => lu('char').postes![i];
const refusDePiece = (i: number) => refusDeLaPiece(g().battle!.combatants, piece(i).item.uid, cat());

describe('ce qu’une attaque ouvre (EW 19 l.124)', () => {
  it.each([[19, 0], [20, 1]])('%i Blessures d’un coup : %i incident', (blessures, n) => {
    infliger(blessures);
    finir([25]);
    expect(tombes()).toHaveLength(n);
  });
  it('20 Blessures en deux coups : aucun', () => {
    const flat = infliger(10);
    finir([25]);
    auTour('h0');
    frapper(flat, 12);
    finir([25]);
    expect(pertes('char') - 10).toBeLessThan(20);
    expect(pertes('char')).toBeGreaterThanOrEqual(20);
    expect(tombes()).toEqual([]);
  });
  it.each([[0, 0], [1, 1]])('un Critique à %i Blessure : %i incident', (blessures, n) => {
    infliger(blessures, true);
    finir([25]);
    expect(tombes()).toHaveLength(n);
  });
  it('un Critique de 20 Blessures : un seul incident', () => {
    infliger(20, true);
    finir([25, 50]);
    expect(tombes()).toEqual(['engin-fuite']);
  });
  it('une perte hors attaque : aucun', () => {
    lancer(5);
    const char = lu('char');
    applyOps(char, [{ op: 'wounds', amount: 30, ignoreTB: true, ignoreAP: true }], { catalogue: cat(), idNeuf: g().forgerUnId } as never);
    expect([pertes('char'), g().pendingCascade, tombes()]).toEqual([30, null, []]);
  });
  it('la localisation de l’incident ne se vise pas ; les lieux que ses rangées nomment, si (EW 19 l.126-131)', () => {
    lancer(5);
    expect(lieuxVisables(lu('char'), cat())).toEqual(['roues', 'chaudiere', 'acces'].map((emplacement) => ({ emplacement })));
    lancer(5, { type: 'manege-de-test' });
    expect(lieuxVisables(lu('char'), cat())).toEqual([{ emplacement: 'toile-de-test' }]);
  });
});

describe('la réserve hors de sa plage l’ouvre (EW 18 l.13)', () => {
  const jouer = (id: string): void => { g().manoeuvrerSurSoi(id); };
  it.each([['souffler-de-test', 10, 11], ['vider-de-test', 0, -1]])('%s à %i : un incident dans le Tour, un autre au début du Round', (id, depart, apres) => {
    lancer(depart);
    auTour('vannier');
    jouer(id);
    expect(score()).toBe(apres);
    finir([1]);
    expect(tombes()).toEqual(['engin-emballement']);
    franchirLeRound(banc, ['h0']);
    finir([75, 1, 50]);
    expect(tombes()).toEqual(['engin-emballement', 'engin-surchauffe']);
    expect(relances()).toEqual(['engin-piece-hors-service', 'engin-emballement']);
  });
  it('dans la plage : aucun', () => {
    lancer(9);
    auTour('vannier');
    jouer('souffler-de-test');
    finir([1]);
    expect([score(), tombes()]).toEqual([10, []]);
  });
  it('une Surchauffe qui fait passer le maximum sous le score en ouvre un autre, une fois (EW 17 l.28)', () => {
    incident([50, 1], 4, () => reserve(10));
    expect([maximum(), tombes()]).toEqual([9, ['engin-surchauffe', 'engin-emballement']]);
    incident([50, 1], 4, () => reserve(9));
    expect(tombes()).toEqual(['engin-surchauffe']);
  });
});

describe('les six incidents (EW 17 l.7-40)', () => {
  it.each([
    [1, 'engin-emballement'], [24, 'engin-emballement'], [25, 'engin-fuite'], [49, 'engin-fuite'], [50, 'engin-surchauffe'], [74, 'engin-surchauffe'],
    [75, 'engin-piece-hors-service'], [94, 'engin-piece-hors-service'], [95, 'engin-immobilise'], [99, 'engin-immobilise'], [100, 'engin-fusion'],
  ])('un dé de %i : %s ; la coque garde l’avarie dont la rangée dit le travail', (de, rangee) => {
    incident(de, 4, undefined, { pieces: ['canon-de-test'] });
    expect([tombes(), lu('char').critEntriesSuffered ?? []]).toEqual([[rangee], ['engin-piece-hors-service', 'engin-immobilise'].includes(rangee) ? [rangee] : []]);
  });
  it('Emballement : l’engin ne se mène plus, jusqu’à un Test réussi au poste de locomotion ; nul n’est blessé', () => {
    incident(1);
    expect(touches()).toEqual([]);
    expect(refusDe('cocher', 'mener-de-test')).toEqual({ motif: 'vehiculeArrete', etat: 'Emballement' });
    const secours = (id: string) => { auTour(id); return offresDeLActif(contexte() as never).filter((o) => JSON.stringify(o.args).includes('emballement')); };
    expect(secours('chauffeur')).toEqual([]);
    expect(secours('cocher')).toHaveLength(1);
    const essayer = (de: number) => { auTour('cocher'); lesDesA(5, de, () => { g().seRemettre('cocher', 'emballement', 'char'); finir(); }); return pions('emballement'); };
    expect([essayer(99), essayer(1)]).toEqual([1, 0]);
    expect(g().battle!.acted).toBe(true);
    expect(refusDe('cocher', 'mener-de-test')?.motif).not.toBe('vehiculeArrete');
  });
  it('Fuite : 1d10 à l’un de ceux du dedans, jamais à qui est dessus ; un point de moins par fuite et par Round', () => {
    incident(25);
    expect(touches()).toHaveLength(1);
    for (const rang of [1, 2, 3, 4]) { incident(49, 7, undefined, undefined, rang); expect(EQUIPAGE.map(([id]) => pertes(id))).toEqual(EQUIPAGE.map((_, i) => (i === rang - 1 ? 6 : 0))); }
    incident(25, 4, undefined, { equipage: [['guetteur', 'trappe']] });
    expect(pertes('guetteur')).toBe(0);

    const fuir = (n: number): number => {
      incident(25);
      for (let i = 1; i < n; i++) { auTour('h0'); poserLesBlessures(lu('char'), { ...lu('char').wounds, current: 80 }); frapper(60, 12); finir([25]); }
      expect(pions('fuite-de-vapeur')).toBe(n);
      reserve(8);
      franchirLeRound(banc, ['h0']);
      return score();
    };
    expect([fuir(1), fuir(2)]).toEqual([7, 6]);
  });
  it('Surchauffe : 1d10 à chacun, dedans et dessus, moins le Bonus d’Endurance ; un point de maximum en moins par surchauffe', () => {
    incident(50, 6);
    expect(EQUIPAGE.map(([id]) => pertes(id))).toEqual([5, 5, 5, 5, 5]);
    expect([maximum(), plateauEnVue(g()).find((c) => c.id === 'char')!.reserve!.surete]).toEqual([9, [0, 9]]);
    auTour('h0');
    frapper(60, 12);
    finir([74]);
    expect([pions('surchauffe'), maximum()]).toEqual([2, 8]);
  });
  it('Pièce hors service : une pièce tirée au sort, 1d10 à qui la sert ; elle se refuse au joueur et à la machine, l’autre tire', () => {
    const DEUX: Mise = { pieces: ['canon-de-test', 'salve-de-test'], equipage: [...EQUIPAGE, ['artilleur', 'tir']] };
    const servir = () => { serveAtPoste(PASSE, lu('canonnier'), piece(0), g().battle!.combatants, cat()); serveAtPoste(PASSE, lu('artilleur'), piece(1), g().battle!.combatants, cat()); };
    incident(75, 2, servir, DEUX, 2);
    expect([piece(0).horsService, piece(1).horsService, pertes('canonnier'), pertes('artilleur')]).toEqual([undefined, true, 0, 1]);
    expect(refusDePiece(1)).toEqual({ motif: 'pieceHorsService', arme: 'salve-de-test' });
    expect(refusDePiece(0)).toBeNull();
    lu('h0').pos = { x: 14, y: 10 };
    const offre = (id: string) => { auTour(id); return availableAttacks(g().scene, lu(id), g().battle!, cat()).find((a) => a.id === 'poste')?.refus?.motif; };
    expect([offre('artilleur'), offre('canonnier')]).toEqual(['pieceHorsService', undefined]);
    auTour('artilleur');
    expect(chooseEnemyAction(buildAiInput(lu('artilleur'), g)).kind).not.toBe('tir');
    auTour('canonnier');
    expect(chooseEnemyAction(buildAiInput(lu('canonnier'), g))).toMatchObject({ kind: 'tir', targetId: 'h0' });

    auTour('h0');
    lu('h0').pos = { x: 4, y: 10 };
    frapper(60, 12);
    finir([94]);
    expect([piece(0).horsService, piece(1).horsService, pertes('artilleur')]).toEqual([true, true, 1]);
    auTour('h0');
    frapper(60, 12);
    finir([75, 94, 50]);
    expect([relances(), tombes().slice(-1)]).toEqual([['engin-piece-hors-service', 'engin-piece-hors-service'], ['engin-surchauffe']]);
  });
  it('Immobilisé : 1d10 à la locomotion et à la chaudière ; tant qu’il tient, 01-24 et 95-99 se relancent', () => {
    incident(95, 6);
    expect(EQUIPAGE.map(([id]) => pertes(id))).toEqual([5, 5, 0, 0, 0]);
    expect(refusDe('cocher', 'mener-de-test')).toEqual({ motif: 'vehiculeHorsDUsage' });
    auTour('h0');
    frapper(60, 12);
    finir([1, 24, 95, 99, 25]);
    expect(relances()).toEqual(['engin-emballement', 'engin-emballement', 'engin-immobilise', 'engin-immobilise']);
    expect(tombes()).toEqual(['engin-immobilise', 'engin-fuite']);
    expect(pions('emballement')).toBe(0);
  });
  it('Fusion : 2d10 à chacun, la réserve à 0, l’épave', () => {
    incident(100, 12, () => reserve(7));
    expect(EQUIPAGE.map(([id]) => pertes(id))).toEqual([11, 11, 11, 11, 11]);
    expect([score(), pions('epave')]).toEqual([0, 1]);
    expect(tombes()).toEqual(['engin-fusion']);
  });
});

describe('à 0 Blessure, une épave (EW 19 l.122)', () => {
  const abattre = (mise: Mise = {}): void => { infliger(20, false, () => { poserLesBlessures(lu('char'), { ...lu('char').wounds, current: 20 }); }, mise); finir([25]); };
  it('le coup qui l’y mène ouvre son incident, puis plus rien ne sert : ni marche, ni tir, ni réserve, ni autre incident', () => {
    abattre({ pieces: ['canon-de-test'] });
    const REFUS = { motif: 'vehiculeEpave', etat: 'Épave' };
    expect([lu('char').wounds.current, pions('epave'), tombes()]).toEqual([0, 1, ['engin-fuite']]);
    expect(['mener-de-test', 'souffler-de-test', 'vider-de-test', 'payer-de-test', 'chauffer', 'purger'].map((id) => refusDe('vannier', id))).toEqual(Array(6).fill(REFUS));
    expect(refusDePiece(0)).toEqual(REFUS);
    reserve(5);
    franchirLeRound(banc, ['h0']);
    lancerLeRoundDu(banc);
    expect(score()).toBe(5);
    reserve(12);
    franchirLeRound(banc, ['h0']);
    lancerLeRoundDu(banc);
    auTour('h0');
    frapper(60, 11);
    finir([1]);
    expect(tombes()).toEqual(['engin-fuite']);
  });
  it('sans coup : le feu l’y mène aussi ; elle reste dans la scène après le combat', () => {
    lancer(5);
    applyOps(lu('char'), [{ op: 'wounds', amount: 80, ignoreTB: true, ignoreAP: true }], { catalogue: cat(), idNeuf: g().forgerUnId } as never);
    expect(pions('epave')).toBe(1);
    for (const c of g().battle!.combatants) if (c.camp === 'ennemis' && c.id !== 'char') c.dead = true;
    checkBattleOver(banc.getState, banc.setState);
    g().fenetreFermer('victoire');
    draineCascade(banc.getState);
    expect(g().battle).toBeNull();
    expect(g().scene!.entities.some((e) => e.id === 'char')).toBe(true);
  });
  it('un second engin, sans vapeur ni réserve : son seuil, sa rangée sans dé, sa propre épave, sans code', () => {
    infliger(4, false, undefined, { type: 'manege-de-test' });
    expect(tombes()).toEqual([]);
    infliger(5, false, undefined, { type: 'manege-de-test' });
    finir();
    expect([tombes(), pions('emballement')]).toEqual([['ressort-rompu'], 1]);
    abattre({ type: 'manege-de-test' });
    expect([pions('manege-brise'), pions('epave')]).toEqual([1, 0]);
    expect(refusDe('cocher', 'mener-de-test')).toEqual({ motif: 'vehiculeEpave', etat: 'Manège brisé' });
  });
});

it('une partie relue entre deux dés d’un incident tombe pareil', () => {
  infliger(20);
  for (let i = 0; i < 9 && enCours()?.kind !== 'deDuCritiqueDeNavire'; i++) avanceEtapeCascade(banc.getState, poser([25]));
  const relu = ouvrirLeBanc({ catalogue: cat() });
  chargerSurLeBanc(relu, sauverLeBanc(banc));
  relu.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }) as never);
  const etat = (b: Banc) => [tombes(b), pions('fuite-de-vapeur', b), EQUIPAGE.map(([id]) => pertes(id, b)), score(b)];
  for (const b of [banc, relu]) finir([], 3, b);
  expect(etat(relu)).toEqual(etat(banc));
  expect(etat(relu)).toEqual([['engin-fuite'], 1, [0, 0, 2, 0, 0], 5]);
});

it('l’écran dit les États de l’engin, sa pièce hors service et son maximum réduit ; le journal, la pièce et la relance', () => {
  incident(75, 4, undefined, { pieces: ['canon-de-test'] });
  auTour('h0');
  frapper(60, 12);
  finir([75, 50]);
  auTour('vannier');
  const [fiche] = zonesDeLEtat(g())['combat.actif'] as unknown as { elements: { id: string; libelle?: string; valeur?: string; texte?: string }[] }[];
  const dits = fiche.elements.filter((e) => /^(reserve|vehicule|horsService)/.test(e.id)).map((e) => [e.libelle, e.valeur ?? e.texte]);
  expect(dits).toContainEqual(['canon-de-test', 'Hors service']);
  expect(dits).toContainEqual(['Points de Vapeur', '5 / 9']);
  expect(dits).toContainEqual(['Surchauffe', '1']);
  const lignes = entrees().map((e) => redigerLEntree(e));
  expect(lignes.some((l) => l?.includes('canon-de-test est hors service.'))).toBe(true);
  expect(lignes.some((l) => l?.includes('tank-de-test : « Pièce hors service » ne s’applique pas, le dé se relance.'))).toBe(true);
});

it('les schémas refusent une table sans fin, un seuil vide et un Critique hors du véhicule', () => {
  const fautes = (schema: Parameters<typeof parserSousCatalogue>[0], entree: object): string[] => parserSousCatalogue(schema, [entree], cat()).error?.issues.map((i) => i.message) ?? [];
  const vapeur = structuredClone(entreeDe('critiquesDeCoque', 'engin-a-vapeur-rouages', cat()))! as unknown as { entries: Record<string, unknown>[] };
  for (const e of vapeur.entries) delete e.desc;
  expect(fautes(critiquesSchema, vapeur)).toEqual([]);
  for (const e of vapeur.entries) e.relanceSi = vapeur.entries[0].relanceSi;
  expect(fautes(critiquesSchema, vapeur).join()).toContain('le dé ne finirait pas');
  expect(fautes(tablesSchema, TABLE_DU_MANEGE)).toEqual([]);
  expect(fautes(tablesSchema, { ...TABLE_DU_MANEGE, critiqueSurBlessures: {} })).toHaveLength(1);
  const { desc: _desc, ...jauge } = entreeDe('jauges', VAPEUR, cat())! as unknown as { desc?: string; effects: object[] };
  expect(fautes(jaugesSchema, jauge)).toEqual([]);
  expect(fautes(jaugesSchema, { ...jauge, effects: [{ ...jauge.effects[0], on: 'aBord' }] })).toContain('Un Critique de coque s’ouvre sur le véhicule qui tient la jauge, en combat : « on: soi ».');
});
