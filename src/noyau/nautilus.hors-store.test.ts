/**
 * Le *Nautilus* du catalogue et sa torpille : sa bordée sous l'eau, la Coque qu'elle frappe, ses ratés à leurs bornes, le coup coincé que
 * l'équipage désamorce ou qui éclate, l'IA qui plonge et recharge ; un second submersible et une seconde munition sans code.
 * DPG 30 l.89-167 ; DPG 27 l.100-111 ; #7491
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { orderCatalog } from '../engine/activities';
import type { EntreeDuJournal } from '../engine/journal';
import { campOf } from '../engine/relations';
import type { Combatant, ShipPoste } from '../engine/types';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { garanti } from '../lib/garanti';
import { scenario as groupeAuNautilus } from '../scenes/test-scenarios/nautilus';
import { scenario as nautilusEnnemi } from '../scenes/test-scenarios/nautilus-ennemi';
import { actionGate } from './actionRegistry';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { attackPlan } from './combat/resolution';
import { runEnemyAI } from './combat/tourDeLIA';
import { tirerLaBordeeDeLIA } from './combat/navireIA';
import { refusDeLaPiece } from './effetsDeManoeuvre';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { poserLAltitude } from './monde/shipPostes';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { batteryBlock } from './apercusDuCiblage';
import { poserLesBlessures } from '../engine/characteristics';

const CAT = catalogueDuBanc();
const [TUBE, TORPILLE, SURE] = ['tube-lance-torpilles', 'torpille-du-nautilus', 90];
const TABLE = `incidentDeTir:${TORPILLE}`;

let banc: Banc;
const get = () => banc.getState();
const lu = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const tubes = (): ShipPoste[] => lu('nautilus').postes!.filter((p) => entreeDe('siegeEngines', p.item.trappingId, get().catalogue)?.sousLEau);
const tourelle = (): ShipPoste => garanti(lu('nautilus').postes!.find((p) => !tubes().includes(p)), 'tourelle', 'tourelle');
const stock = (p: ShipPoste): number => (p.ammo ?? []).reduce((n, m) => n + (m.qty ?? 0), 0);
const manque = (id: string): number => lu(id).wounds.max - lu(id).wounds.current;
const journal = (): EntreeDuJournal[] => get().battle!.log.map((l) => l.entree);
const coups = () => journal().flatMap((e) => (e.sorte === 'coup' && 'chiffres' in e ? [e.chiffres] : []));

/** Le combat du scénario `sc` ouvert, la main à `actif`, le Nautilus à `pieds` de la surface. */
function ouvrir({ sc = groupeAuNautilus, cat = CAT, actif = 'nautilus', pieds = 0 }: { sc?: typeof groupeAuNautilus; cat?: Catalogue; actif?: string; pieds?: number } = {}): void {
  banc = ouvrirLeBanc({ catalogue: cat });
  const { party, scene } = sc.construire(idsDeTest, cat);
  get().fixerLeGroupe(party);
  get().lancerLaScene(scene);
  get().lancerLeCombat('chasse', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  if (pieds) poserLAltitude(get().battle!.combatants, lu('nautilus'), pieds);
  donnerUnTourNeuf(banc, actif, { movedPreAction: false });
}
/** Qui est à bord de la cogue survit au souffle des torpilles : la bataille dure. */
const endurcir = (): void => { for (const c of get().battle!.combatants) if (!['nautilus', 'cogue'].includes(c.id) && campOf(c) === campOf(lu('cogue'))) c.characteristics.endurance = 900; };
const finDuRound = (actif = 'nautilus'): void => { franchirLeRound(banc, [...get().battle!.order]); draineEtapes(get, 60, de(50)); lancerLeRoundDu(banc); donnerUnTourNeuf(banc, actif, { movedPreAction: false }); };
/** La table des ratés à `die`, tout autre dé à `autres`, toute autre table à 50. */
const de = (die: number, autres = 2): PoseDe => (e) => (e.table && !e.table.result ? (e.table.tableId?.startsWith('incidentDeTir') ? die : 50) : e.de && !e.de.result ? autres : undefined);
/** La bordée du Nautilus, tout d100 à `d100`. */
const bordee = (d100: number, poser?: PoseDe): string[] => {
  let joues: string[] = [];
  lesDesA(5, d100, () => { tirerLaBordeeDeLIA(get, banc.setState, lu('nautilus'), lu('nautilus'), 'cogue'); joues = draineEtapes(get, 60, (e) => (e.kind === 'deDePiece' ? d100 : poser?.(e))).map((e) => e.table?.tableId ?? e.kind); });
  return joues;
};
const ecran = (): string => JSON.stringify(zonesDeLEcran(get(), projeter(get(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(get()), null, null, []));

const etatDuTube = (p = tubes()[0]) => ({ chargee: p.loaded, stock: stock(p), minuterie: p.minuterie });
/** Les deux tubes ratent sur 99, leur table à `die`, leur minuterie à `rounds` ; le premier seul était chargé quand `un` le dit. */
function rater(die: number, rounds = 2, { d100 = 99, seul = true } = {}): string[] {
  ouvrir({ pieds: -SURE });
  if (seul) tubes()[1].loaded = false;
  return bordee(d100, de(die, rounds));
}
/** L'équipage du tube tente de désamorcer, son dé à `d100`, puis prend `voie`. */
const desamorcer = (d100: number, voie = 'arreter'): void => lesDesA(5, d100, () => { get().desarmerLaPiece(); draineEtapes(get, 20, undefined, (e) => (e.kind === 'choixDuDesamorcage' ? voie : undefined)); });

describe('la bordée du Nautilus sous l’eau (DPG 30 l.107, l.149-157)', () => {
  it('il plonge d’une Action, puis torpille à 150 m : la Coque frappée sans dé de Localisation, les Dégâts du tube comptés une fois, le Briseur muet', () => {
    ouvrir();
    get().plonger();
    expect(get().battle!.acted).toBe(true);
    finDuRound();
    expect([lu('nautilus').altitude, etatDuTube()]).toEqual([-SURE, { chargee: true, stock: 2, minuterie: undefined }]);
    const joues = bordee(40);
    const portes = coups();
    expect(joues.filter((j) => /localisation/i.test(j))).toEqual([]);
    expect(portes.map((c) => c.emplacement)).toEqual([{ id: 'coque' }, { id: 'coque' }]);
    expect(tubes().map((p) => etatDuTube(p))).toEqual([1, 2].map(() => ({ chargee: false, stock: 1, minuterie: undefined })));
    const [dr] = journal().flatMap((e) => (e.sorte === 'testDEquipage' ? [e.dr] : []));
    expect([tourelle().loaded, portes.map((c) => c.degats)]).toEqual([true, [14 + dr, 14 + dr]]);
  });

  it('en surface, les mêmes pièces tirent toutes, la torpille à la Coque, le boulet où son dé tombe', () => {
    ouvrir();
    bordee(40);
    expect([...tubes(), tourelle()].map((p) => p.loaded)).toEqual([false, false, false]);
    expect(coups().filter((c) => c.emplacement?.id === 'coque').length).toBeGreaterThanOrEqual(2);
  });

  it.each([
    ['sous l’eau, son Briseur se tait', -SURE, 'nautilus-tourelle', { motif: 'enPlongee' }],
    ['sous l’eau, son tube tire', -SURE, 'nautilus-tube-1', undefined],
    ['en surface, son Briseur tire', 0, 'nautilus-tourelle', undefined],
  ])('au geste de son servant : %s', (_nom, pieds, servant, refus) => {
    ouvrir({ pieds });
    lu('cogue').pos = { x: 11, y: 8 };
    const plan = attackPlan(get, lu(servant), lu('cogue'), { weaponUid: lu(servant).mannedPoste!.item.uid });
    expect(plan.kind === 'bloque' ? plan.reason : undefined).toEqual(refus);
  });

  it('l’Action du bord dépensée à la manœuvre, la bordée part encore (MDG 72 l.32, MDG 73 l.73)', () => {
    ouvrir();
    banc.setState({ battle: { ...get().battle!, acted: true } });
    const { battle, scene, gameTime } = get();
    expect(actionGate('bordee', { active: lu('nautilus'), battle: battle!, scene, gameTime, state: get() }).ok).toBe(true);
    get().ouvrirLaBordee('nautilus', 'cogue');
    expect([get().refus, get().pendingCascade !== null]).toEqual([null, true]);
  });

  it.each([
    ['en vol', (c: Combatant) => { c.altitude = 30; }],
    ['à terre', (c: Combatant) => { c.creatureId = 'diligence'; }],
  ])('une cible %s se refuse à la torpille, avec sa raison', (_nom, sortir) => {
    ouvrir();
    lu('nautilus').postes = tubes();
    sortir(lu('cogue'));
    const refus = { motif: 'cibleHorsDeLEau' };
    expect(batteryBlock(get, lu('nautilus'), lu('cogue'))).toMatchObject({ refus });
    get().ouvrirLaBordee('nautilus', 'cogue');
    expect([get().refus?.raison, tubes()[0].loaded, attackPlan(get, lu('nautilus-tube-1'), lu('cogue'), { weaponUid: tubes()[0].item.uid })]).toMatchObject([refus, true, { kind: 'bloque', reason: refus }]);
  });
});

describe('les ratés de la torpille, à leurs bornes (DPG 30 l.159-167)', () => {
  const CALE = { chargee: true, stock: 2, minuterie: { rounds: 2 } }, COINCEE = { ...CALE, minuterie: { rounds: 2, explosion: { dr: 9 } } }, PERDUE = { chargee: false, stock: 1, minuterie: undefined };
  it.each([[1, CALE], [45, CALE], [46, PERDUE], [85, PERDUE], [86, COINCEE], [100, COINCEE]])('%i', (die, attendu) => {
    expect(rater(die)).toContain(TABLE);
    expect([etatDuTube(), manque('cogue'), manque('nautilus')]).toEqual([attendu, 0, 0]);
  });

  it('un échec sans double la perd, sans table', () => {
    expect(rater(90, 2, { d100: 98 })).not.toContain(TABLE);
    expect([etatDuTube(), manque('cogue')]).toEqual([PERDUE, 0]);
  });

  it('réussie, un double n’a pas de raté', () => {
    ouvrir({ pieds: -SURE });
    expect(bordee(11, de(90))).not.toContain(TABLE);
  });

  it('calée, elle attend ses Rounds sans désamorçage, puis tire sans recharge', () => {
    rater(1, 1);
    expect([refusDeLaPiece(get().battle!.combatants, tubes()[0].item.uid, CAT), 'refus' in batteryBlock(get, lu('nautilus'), lu('cogue')) || 'reason' in batteryBlock(get, lu('nautilus'), lu('cogue'))])
      .toEqual([{ motif: 'pieceCoincee', arme: 'Tube lance-torpilles', rounds: 1 }, true]);
    finDuRound();
    expect(etatDuTube()).toEqual({ chargee: true, stock: 2, minuterie: undefined });
    bordee(1);
    expect([etatDuTube(), coups().length]).toEqual([PERDUE, 1]);
  });
});

describe('la torpille coincée (DPG 30 l.167)', () => {
  it.each([
    ['arrêtée, elle reste au tube', 1, 'arreter', { chargee: true, stock: 2, minuterie: undefined }],
    ['éjectée, elle est perdue', 1, 'ejecter', { chargee: false, stock: 1, minuterie: undefined }],
    ['le Test manqué, sa minuterie court', 97, 'arreter', { chargee: true, stock: 2, minuterie: { rounds: 2, explosion: { dr: 9 } } }],
  ])('%s, au prix de l’Action d’un servant', (_nom, d100, voie, attendu) => {
    rater(90);
    const engages = get().battle!.crewActed!.nautilus;
    desamorcer(d100, voie);
    expect([etatDuTube(), get().battle!.crewActed!.nautilus.filter((id) => !engages.includes(id))]).toEqual([attendu, ['nautilus-aide-1']]);
    if (d100 > 90) return;
    finDuRound(); finDuRound();
    expect(manque('nautilus')).toBe(0);
  });

  it('à l’échéance, elle éclate dans son tube : la Coque du Nautilus prend la frappe, DR 9, le coup est perdu', () => {
    rater(90);
    finDuRound();
    expect([etatDuTube().minuterie?.rounds, manque('nautilus')]).toEqual([1, 0]);
    poserLesBlessures(lu('nautilus'), { ...lu('nautilus').wounds, current: 0 });
    finDuRound();
    expect(etatDuTube()).toEqual({ chargee: false, stock: 1, minuterie: undefined });
    const critiques = journal().flatMap((e) => (e.sorte === 'critiqueDeNavire' ? [e.critique] : []));
    expect(critiques[0]?.localisation).toBe('coque');
  });

  it('l’éclat inflige les Dégâts du tube et 9 DR, moins l’Endurance de la coque', () => {
    rater(90);
    finDuRound(); finDuRound();
    expect(manque('nautilus')).toBe(14 + 9 - 6);
  });

  it('nul servant sans Métier (Ingénieur) ne la désamorce', () => {
    rater(90);
    for (const c of get().battle!.combatants) c.skills = c.skills.filter((x) => x.id !== 'metier');
    get().desarmerLaPiece();
    expect([get().refus?.raison, etatDuTube().minuterie?.rounds]).toEqual([{ motif: 'offreAbsente', action: { id: 'desamorcage-piece' } }, 2]);
  });

  it('la partie rechargée garde la minuterie, et l’écran la dit', () => {
    rater(90);
    expect(ecran()).toMatch(/Va éclater dans 2 Rounds/);
    expect(ecran()).toMatch(/"libelle":"Torpille","valeur":"4"/);
    const texte = sauverLeBanc(banc);
    banc = ouvrirLeBanc({ catalogue: CAT });
    chargerSurLeBanc(banc, texte);
    expect(etatDuTube().minuterie).toEqual({ rounds: 2, explosion: { dr: 9 } });
    desamorcer(1);
    expect(etatDuTube().minuterie).toBeUndefined();
  });

  it('à plusieurs sièges, le siège qui tient le tour de la coque désamorce, l’autre non', () => {
    rater(90);
    const { net, party } = get();
    banc.setState({ net: { ...net, mode: 'hote', mySeat: 0, gmSeat: 1, seatNames: { 0: 'Hôte', 1: 'A', 2: 'B' }, slots: [2, 0, 0, 0], ownership: { [party[0].id]: 2 } } });
    expect([2, 1].map((siege) => appliquerLIntentionDUnSiege(get, siege, 'desarmerLaPiece', []))).toEqual(['refusee', 'appliquee']);
  });
});

describe('le Nautilus que mène l’IA (DPG 30 l.107-117, l.151)', () => {
  const tour = (d100 = 1, qui = 'nautilus'): void => { donnerUnTourNeuf(banc, qui, { movedPreAction: false }); lesDesA(5, d100, () => { runEnemyAI(banc.getState, banc.setState, qui); draineEtapes(get, 80, de(90)); }); };
  const enChasse = (over: Parameters<typeof ouvrir>[0] = {}): void => ouvrir({ sc: nautilusEnnemi, ...over });
  const ordre = () => get().battle!.profondeurs?.nautilus;

  it('à la surface, il plonge', () => {
    enChasse();
    tour();
    expect(ordre()).toBe(-SURE);
  });

  it.each([
    ['plus de tube en état', () => { for (const p of tubes()) p.item.destroyed = true; }],
    ['plus la moitié de son air', () => { lu('nautilus').jauges = { ...lu('nautilus').jauges, air: { score: 20 } }; }],
    ['une cible en vol', () => { lu('cogue').altitude = 30; }],
  ])('%s : il reste en surface', (_nom, poser) => {
    enChasse();
    poser();
    tour();
    expect(ordre()).toBeUndefined();
  });

  it('sous l’eau, il torpille la cogue, recharge ses tubes à l’équipage, les tire encore, et reste au fond', () => {
    enChasse({ pieds: -SURE });
    endurcir();
    tour();
    expect([coups().length, tubes().map((p) => p.loaded), ordre()]).toEqual([2, [false, false], undefined]);
    finDuRound();
    tour();
    expect([coups().length, ordre()]).toEqual([4, undefined]);
  });

  it('à sa dernière minute d’air, il remonte', () => {
    enChasse({ pieds: -SURE });
    lu('nautilus').jauges = { ...lu('nautilus').jauges, air: { score: 1 } };
    tour();
    expect(ordre()).toBe(0);
  });

  it.each([['à son tour de coque', 'nautilus'], ['au tour propre du servant', 'nautilus-tube-1']])('son équipage désamorce la torpille coincée, %s', (_nom, qui) => {
    enChasse({ pieds: -SURE });
    const { battle } = get();
    if (!battle!.order.includes(qui)) banc.setState({ battle: { ...battle!, order: [...battle!.order, qui] } });
    tubes()[0].minuterie = { rounds: 2, explosion: { dr: 9 } };
    tour(1, qui);
    expect(tubes()[0].minuterie).toBeUndefined();
  });
});

describe('sans code (DPG 30 l.151-167)', () => {
  const LIVRE = livreDe(CAT);
  const autre = <T extends { id: string }>(dataset: readonly T[] | undefined, id: string, over: Partial<T>): T => ({ ...garanti(dataset?.find((e) => e.id === id), id, 'entrée livrée'), ...over });
  const [BATHYSCAPHE, MINE, LANCEUR] = ['bathyscaphe-de-test', 'mine-de-test', 'lanceur-de-test'];
  const torpille = autre(LIVRE['trappings.json'], TORPILLE, { id: MINE, label: 'Mine' });
  const cat = catalogueDeTest({
    ...LIVRE,
    'trappings.json': [...LIVRE['trappings.json']!, { ...torpille, sousLaFlottaison: { id: 'equipage' }, incidentDeTir: { jets: 'doubles', table: { die: { n: 1, sides: 100 }, entries: [{ ...torpille.incidentDeTir!.table.entries[2], id: 'mine-coincee', min: 1, max: 100, explosion: { dr: 1 } }] } } }],
    'siege-engines.json': [...LIVRE['siege-engines.json']!, { ...autre(LIVRE['siege-engines.json'], TUBE, { id: LANCEUR, label: 'Lanceur' }), munitions: [MINE] }],
    'vehicles.json': [...LIVRE['vehicles.json']!, autre(LIVRE['vehicles.json'], 'nautilus', { id: BATHYSCAPHE, label: 'Bathyscaphe', profondeurSure: 30 })],
  } as LivreDeTest);
  const sc: typeof groupeAuNautilus = { ...groupeAuNautilus, construire: (idNeuf, c) => {
    const contenu = groupeAuNautilus.construire(idNeuf, c);
    contenu.scene!.entities = contenu.scene!.entities.map((e) => (e.id === 'nautilus' ? { ...e, vehicule: { id: BATHYSCAPHE }, postes: [{ engin: { id: LANCEUR }, side: 'proue', munitions: { [MINE]: 1 }, servants: personnagesDeScene('nautilus-tube-1', 'nautilus-aide-1') }] } as typeof e : e));
    return contenu;
  } };

  it('un autre submersible plonge à sa profondeur, et sa munition joue sa table à elle', () => {
    ouvrir({ sc, cat });
    get().plonger();
    finDuRound();
    expect(lu('nautilus').altitude).toBe(-30);
    expect(bordee(99, de(1))).toContain(`incidentDeTir:${MINE}`);
    expect(etatDuTube()).toEqual({ chargee: true, stock: 1, minuterie: { rounds: 2, explosion: { dr: 1 } } });
    finDuRound(); finDuRound();
    expect(manque('nautilus')).toBe(14 + 1 - 6);
  });
});

it('le Tube et la Torpille, Exotiques, se commandent (LDB 23 l.176-182)', () => {
  const prix = Object.fromEntries(orderCatalog(CAT).map(({ id, priceBrass }) => [id, priceBrass / 240]));
  expect([prix[TUBE], prix[TORPILLE]]).toEqual([250, 500]);
});
