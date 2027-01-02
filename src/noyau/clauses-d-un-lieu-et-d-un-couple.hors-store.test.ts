/** Les clauses de Sort qui gardent un compte dans la durée : Blessures rendues au plus fort, Disponibilité d'un article au
 *  Troc, terre d'un lieu, Test étendu d'un geste offert, enfant conçu.
 *  DSLF 024 l.11 ; ADE3 34 l.47 ; RM 48 l.67, l.83 ; LDB 49 l.20 ; ADE3 64 l.21 ; LDB 43 l.50 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { AttackResult } from '../engine/modeDeCombat';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { avecLaPosition } from './compagnies';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { facteurDuPrixDesAliments, jouerLOpDIntermede } from './opsDIntermede';
import { type MerchantState } from './etalDuMarchand';
import { troquer } from './marchand.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { ficheDuPorteur } from './ficheDuPorteur';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { etatsPosesDuLieu } from './etatsPosesDesLieux';
import { blocageDeRevenus } from './verdictsDInterlude/revenus';
import { tirerSansEffet } from './interlude.testkit';
import { carteEcrite } from './worldMap';
import { findTrappingById, type SpellData } from '../data';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { fromDate, MINUTES_PER_DAY, toDate } from '../engine/clock';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import { finDeSaison } from '../engine/saisons';
import { AVAILABILITIES, sourceDeRangee, type ItemInstance } from '../engine/types';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest } from './testDeScene.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { barterQuote, devisDeTroc } from './troc';
import { naitreLaTouche } from '../engine/modeDeCombat';

const CAT = catalogueDuProcessus();
const CONTEXTE = { auteurId: null, idNeuf: idsDeTest, catalogue: CAT };
const poser = (c: Combatant, ...ops: GameOp[]) => applyOps(c, ops, { ...CONTEXTE, label: 'Sort de fixture', defaultDurationRounds: 3 });

/** Un Péché à chaque délit du porteur. */
const PECHE_AU_DELIT = { op: 'effetsDeclenches', effects: [{ trigger: 'onDelit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'sinMod', amount: 1 }] } } }] } as unknown as GameOp;

describe('`reportDesBlessures` (DSLF 024 l.11)', () => {
  const EPEE = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] } as unknown as Weapon;
  const touche = (woundsLost: number): AttackResult => (naitreLaTouche({
    attackerRoll: 30, netSL: 3, location: 'corps', damage: 12, woundsLost, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, 'gardee'));
  let banc: Banc;
  let H: Combatant;
  let E: Combatant;
  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    ({ H, E } = heroFaceAUnEnnemi(banc, testScene()));
    for (const c of [H, E]) { poserLesBlessures(c, blessuresDeBase(90, 90, c)); c.fate = 0; Object.assign(c.characteristics, { force: 30, endurance: 30, 'capacite-de-combat': 30 }); }
    Object.assign(E.characteristics, { force: 50, endurance: 50 });
    for (const [a, b] of [[H, E], [E, H]] as const) a.engagedWith = [b.id];
  });
  const frapper = (de: Combatant, sur: Combatant, blessures: number): number => {
    const lu = (c: Combatant) => reluDans(banc.getState, c);
    const avant = lu(sur).wounds.current;
    applyAttackResult(banc.getState, banc.setState, lu(de), lu(sur), EPEE, touche(blessures), { suite: { passe: PASSE } });
    return avant - lu(sur).wounds.current;
  };

  it('le coup qui blesse rend la plus forte perte d’une attaque, une fois', () => {
    poser(H, { op: 'reportDesBlessures' });
    expect([frapper(E, H, 7), frapper(E, H, 4)]).toEqual([7, 4]);
    expect([frapper(H, E, 0), frapper(H, E, 3), frapper(H, E, 3)]).toEqual([0, 10, 3]);
  });

  it('frapper un inconscient est un délit, de qui frappe et de qui l’a rendu inconscient (LDB 43 l.281)', () => {
    poser(H, PECHE_AU_DELIT);
    const allie = banc.getState().battle!.combatants.find((c) => c.id !== H.id && c.id !== E.id)!, peches = () => reluDans(banc.getState, H).sinPoints ?? 0;
    frapper(H, E, 1);
    const avant = peches();
    applyOps(reluDans(banc.getState, E), [{ op: 'condition', id: { id: 'inconscient' } }], { ...CONTEXTE, auteurId: H.id, label: 'Sort de fixture', defaultDurationRounds: 9 });
    frapper(H, E, 1);
    const siens = peches();
    frapper(allie, E, 1);
    expect([avant, siens, peches()]).toEqual([0, 1, 2]);
  });

  it('le tuer d’office l’est aussi (LDB 43 l.281)', () => {
    poser(H, PECHE_AU_DELIT);
    const lu = (c: Combatant) => reluDans(banc.getState, c);
    applyOps(lu(E), [{ op: 'condition', id: { id: 'inconscient' } }], { ...CONTEXTE, auteurId: null, label: 'Sort de fixture', defaultDurationRounds: 9 });
    applyAttackResult(banc.getState, banc.setState, lu(H), lu(E), EPEE, { ...touche(1), autoKill: true }, { suite: { passe: PASSE } });
    expect([lu(E).dead, lu(H).sinPoints]).toEqual([true, 1]);
  });

  it('une perte d’après la reddition se garde à son tour', () => {
    poser(H, { op: 'reportDesBlessures' });
    frapper(E, H, 5); frapper(H, E, 1); frapper(E, H, 2);
    expect(frapper(H, E, 1)).toBe(3);
  });

  it.each([
    ['sans l’effet', () => {}],
    ['contre un adversaire qui ne le dépasse que sur une', () => { E.characteristics.endurance = 30; poser(H, { op: 'reportDesBlessures' }); }],
  ])('rien %s', (_cas, monter) => {
    monter();
    frapper(E, H, 7);
    expect(frapper(H, E, 3)).toBe(3);
  });
});

const surLaCible = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } }) as SpellData['effects'];
const sortQui = (nom: string, effects: SpellData['effects'], n = 1, duration: object = { kind: 'instant' }) =>
  sortDeTest(nom, { range: { kind: 'touch' }, target: { kind: 'count', n }, effects, duration } as Partial<SpellData>);
const HEURES = { kind: 'clock', value: 4, unite: 'hours' };
const FERTILISER = sortQui('fertiliser', surLaCible({ op: 'poserLEtatDuLieu', etatDuLieu: 'garantie', duration: { n: 1, unite: 'saisons' } }));
const POURRIR = sortQui('pourrir', surLaCible({ op: 'poserLEtatDuLieu', etatDuLieu: 'pourrie', duration: { n: 0, unite: 'saisons' } }));
const STERILISER = sortQui('steriliser', surLaCible({ op: 'poserLEtatDuLieu', etatDuLieu: 'sterile', duration: { n: { dice: { n: 1, sides: 10 } }, unite: 'annees' } }));
const SOURCIER = sortQui('sourcier', surLaCible({
  op: 'gesteOffert', minutes: 60, cumul: { drCible: { dice: { n: 1, sides: 11, plus: 4 } }, atteint: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'money', montant: { brass: 12 } }] } } },
  flow: { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire', label: 'Suivre' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } },
}), 1, HEURES);
const UNIR = sortQui('unir', {
  kind: 'choix', par: 'cible', invite: 'Consentir', options: [{ id: 'oui', label: 'Oui', flow: surLaCible({ op: 'concevoir' }) }, { id: 'non', label: 'Non', flow: { kind: 'sequence', etapes: [] } }],
} as unknown as SpellData['effects'], 2, HEURES);
poserLesSorts(FERTILISER, POURRIR, STERILISER, SOURCIER, UNIR);

const heros = (id: string, reste: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, label: id, camp: 'groupe', species: 'humains-reiklander', wounds: blessuresDeBase(20), ...reste });
const membre = (banc: Banc, id: string): Combatant => banc.getState().party.find((h) => h.id === id)!;
const JET: CastResult = { cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 };
/** `mage` lance `sort` sur `cibles`, hors combat ; ses étapes restent ouvertes. */
const lancer = (banc: Banc, sort: { id: string }, ...cibles: string[]): void => {
  const fiche = banc.getState().catalogue['spells.json']!.find((x) => x.id === sort.id) as SpellData;
  applyCast(banc.getState, banc.setState, PASSE, membre(banc, 'mage'), cibles.map((id) => membre(banc, id)), fiche, JET, false);
};
const groupe = (...autres: Combatant[]): Banc => ouvrirLeBanc({ desFixes: true, etat: { party: [heros('mage'), ...autres] } });

it.each([['terre', STERILISER], ['geste', SOURCIER], ['union', UNIR]])('l’effet « %s » s’écrit dans un Sort', (_nom, sort) => {
  expect(parserSousCatalogue(effetsDeSortSchema, sort.effects, CAT).success).toBe(true);
});

describe('`disponibiliteAuTroc` (ADE3 34 l.47)', () => {
  const [COMMUNE, LIMITEE] = AVAILABILITIES;
  const [DAGUE, HALLEBARDE, ARC] = ['dague', 'hallebarde', 'arc-long'].map((id) => findTrappingById(id)!);
  const monter = (...ops: GameOp[]): Banc => {
    const hero = heros('h', { items: ['hallebarde', 'hallebarde', 'hallebarde', 'hallebarde'].map((id) => itemFromTrappingById(id, idsDeTest) as ItemInstance) });
    applyOps(hero, ops, { ...CONTEXTE, label: 'Sort de fixture', defaultUntilTime: 60 });
    const banc = ouvrirLeBanc({ etat: { party: [hero] } });
    const compagnie = banc.getState().compagnieDuGroupe;
    banc.setState({ merchant: { entityId: 'p', compagnie, archetype: 'armurier', settlement: 'ville', resaleRate: 0.5, stock: [{ id: 'dague', qty: 5 }, { id: 'arc-long', qty: 5 }], cart: [], bargainLocked: false } as MerchantState });
    return banc;
  };
  const cote = (banc: Banc, getStockId: string) => {
    const { getState: get } = banc;
    const { quote } = devisDeTroc(get().merchant!, get(), { giveHeroId: 'h', giveArticle: 'hallebarde', getStockId }, findTrappingById, get().catalogue);
    return [quote?.giveAv, quote?.getAv];
  };

  it('un cran de moins à l’article acquis, un cran de plus au bien cédé, bornés à l’échelle', () => {
    expect(cote(monter(), 'arc-long')).toEqual([COMMUNE, LIMITEE]);
    expect(cote(monter({ op: 'disponibiliteAuTroc', crans: -1 }), 'arc-long')).toEqual([COMMUNE, COMMUNE]);
    expect(cote(monter({ op: 'disponibiliteAuTroc', crans: 1 }), 'arc-long')).toEqual([LIMITEE, LIMITEE]);
    expect(cote(monter({ op: 'disponibiliteAuTroc', crans: -1 }), 'dague'), 'déjà la plus courante').toEqual([COMMUNE, COMMUNE]);
    expect(barterQuote(HALLEBARDE, ARC, 1, undefined, CAT, undefined, {}, { donne: 0, recu: -1 })!.giveCount).toBe(barterQuote(HALLEBARDE, { ...ARC, availability: DAGUE.availability }, 1)!.giveCount);
  });

  it('le premier troc désigne l’article : lui seul en profite ensuite, ce que le groupe possède reste tel quel', () => {
    const banc = monter({ op: 'disponibiliteAuTroc', crans: 1 }, { op: 'disponibiliteAuTroc', crans: -1 });
    troquer(banc.getState, { giveHeroId: 'h', giveArticle: 'hallebarde', getStockId: 'dague', getCount: 1 });
    expect(membre(banc, 'h').activeEffects?.map((e) => e.disponibiliteAuTroc)).toEqual([{ crans: 1, article: 'hallebarde' }, { crans: -1, article: 'dague' }]);
    expect(cote(banc, 'arc-long')).toEqual([LIMITEE, LIMITEE]);
    expect([findTrappingById('hallebarde')!.availability, membre(banc, 'h').items?.filter((i) => i.trappingId === 'dague').length]).toEqual([COMMUNE, 1]);
  });

  it('l’effet fini, plus rien', () => {
    const banc = monter({ op: 'disponibiliteAuTroc', crans: 1 });
    banc.getState().avancerLeTemps(61);
    expect(cote(banc, 'arc-long')).toEqual([COMMUNE, LIMITEE]);
  });
});

describe('`poserLEtatDuLieu` (RM 48 l.67 ; LDB 49 l.20 ; ADE3 64 l.21)', () => {
  const carte = carteEcrite({
    id: 'fief', label: 'Le fief', regions: [{ id: 'fief', label: 'Le fief' }],
    places: ['bourg', 'moulin'].map((id, x) => ({ id, label: id, pos: { x: 10 * x, y: 10 }, scene: { id }, region: { id: 'fief' } })), routes: [],
  });
  const prix = (banc: Banc, lieu?: string) => facteurDuPrixDesAliments(banc.getState(), lieu === undefined ? undefined : { region: carte.regions![0], lieu: lieuDeTest(lieu) } as never);
  const auBourg = (): Banc => {
    const banc = groupe(heros('paysan', { career: 'chasseur' }));
    banc.setState((s) => ({ worldMap: carte, ...avecLaPosition(s, { lieu: lieuDeTest('bourg') }) }));
    return banc;
  };
  const alInterlude = (banc: Banc, tiree: boolean): Banc => {
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    if (tiree) for (const op of CAT['tables.json']!.flatMap((x) => ('entries' in x ? (x.entries as { id: string; ops: GameOp[] }[]) : [])).find((r) => r.id === 'mauvaise-recolte')!.ops) jouerLOpDIntermede(banc.getState, banc.setState, op as never, ['paysan'], { source: sourceDeRangee('mauvaise-recolte') });
    return banc;
  };
  const jours = (n: number) => n * MINUTES_PER_DAY;

  it('garantie, la mauvaise récolte de la région n’atteint ni les prix ni les Revenus du lieu, seulement du lieu', () => {
    const [sans, avec] = [auBourg(), auBourg()];
    lancer(avec, FERTILISER, 'paysan');
    for (const b of [sans, avec]) alInterlude(b, true);
    expect([prix(sans), prix(sans, 'moulin'), prix(avec), prix(avec, 'moulin')]).toEqual([2, 2, 1, 2]);
    expect([sans, avec].map((b) => blocageDeRevenus(b.getState(), 'paysan')?.motif)).toEqual(['incomeBlocked', undefined]);
  });

  it('pourrie, la récolte du lieu est perdue sans qu’elle ait été tirée ; tirée aussi, elle ne compte qu’une fois', () => {
    const [seule, tiree] = [auBourg(), auBourg()];
    for (const b of [seule, tiree]) lancer(b, POURRIR, 'paysan');
    alInterlude(seule, false); alInterlude(tiree, true);
    expect([prix(seule), prix(seule, 'moulin'), prix(tiree)]).toEqual([2, 1, 2]);
    expect(blocageDeRevenus(seule.getState(), 'paysan')).toMatchObject({ motif: 'incomeBlocked', evenement: { id: 'mauvaise-recolte' } });
  });

  it('les saisons courent jusqu’à la fin de la suivante, les années du dé ; la garantie prime sur la terre stérile', () => {
    const banc = auBourg();
    const depart = banc.getState().gameTime;
    lancer(banc, STERILISER, 'paysan');
    draineCascade(banc.getState, 10, poseSurDeNonTombe(3));
    const jusqua = banc.getState().etatsPosesDesLieux[lieuDeTest('bourg')]?.sterile ?? 0;
    expect([toDate(jusqua).annee - toDate(depart).annee, prix(banc)]).toEqual([3, 2]);
    lancer(banc, FERTILISER, 'paysan');
    expect(prix(banc)).toBe(1);
    expect(etatsPosesDuLieu(banc.getState(), lieuDeTest('bourg'))).toEqual([{ etat: 'garantie', nom: 'Récolte garantie', jusqua: finDeSaison(depart, 1) }, { etat: 'sterile', nom: 'Terre stérile', jusqua }]);
    banc.setState({ gameTime: finDeSaison(depart, 1) });
    expect(prix(banc)).toBe(2);
    const relu = auBourg();
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect(relu.getState().etatsPosesDesLieux).toEqual(banc.getState().etatsPosesDesLieux);
  });

  it('la fin de saison : au début du calendrier de la suivante', () => {
    const mi = fromDate({ annee: 2512, mois: 'sommerzeit', jour: 1, heure: 0, minute: 0 });
    expect([finDeSaison(mi, 0), finDeSaison(mi, 1), finDeSaison(mi, 4)].map((m) => { const d = toDate(m); return [d.annee, d.mois?.id, d.jour]; })).toEqual([[2512, 'nachgeheim', 17], [2512, 'kaldezeit', 18], [2513, 'nachgeheim', 17]]);
    expect(finDeSaison(finDeSaison(mi, 0), 0)).toBe(finDeSaison(mi, 1));
    expect(finDeSaison(mi, 0) - mi).toBeGreaterThan(jours(30));
  });

  it('hors de tout lieu, rien ne se pose', () => {
    const banc = groupe();
    lancer(banc, FERTILISER, 'mage');
    expect(banc.getState().etatsPosesDesLieux).toEqual({});
  });
});

describe('`gesteOffert.cumul` (RM 48 l.83)', () => {
  const geste = (banc: Banc) => offresDesGestesOfferts(banc.getState(), 'h')[0];
  /** Le porteur, l'instrument éveillé, sa cible tirée à 6 DR. */
  const sourcier = (): Banc => {
    const banc = groupe(heros('h', { characteristics: { ...heros('h').characteristics, 'force-mentale': 50 } }));
    lancer(banc, SOURCIER, 'h');
    draineCascade(banc.getState, 10, poseSurDeNonTombe(2));
    return banc;
  };
  const suivre = (banc: Banc, roll: number): number | undefined => {
    banc.actions.jouerLeGesteOffert('h', geste(banc).id);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', roll, idDuTest(banc.getState()));
    banc.getState().jetValider('cascade');
    draineCascade(banc.getState);
    return membre(banc, 'h').activeEffects?.find((e) => e.gesteOffert)?.gesteOffert?.cumul?.total;
  };
  const joue = (banc: Banc) => toBrass(bourseOf(membre(banc, 'h'))) === 12;

  it('chaque geste ajoute son DR, jamais sous 0, et passe son heure ; la cible atteinte joue et ferme', () => {
    const banc = sourcier();
    const cible = membre(banc, 'h').activeEffects!.find((e) => e.gesteOffert)!.gesteOffert!.cumul!.cible;
    const debut = banc.getState().gameTime;
    expect([cible, suivre(banc, 90), suivre(banc, 21), joue(banc)]).toEqual([6, 0, 3, false]);
    expect(banc.getState().gameTime - debut).toBe(120);
    expect([suivre(banc, 21), joue(banc), geste(banc)]).toEqual([undefined, true, undefined]);
  });

  it('le geste est à celui que le Sort vise, à nul autre, et il le joue sans le lanceur', () => {
    const banc = sourcier();
    expect([offresDesGestesOfferts(banc.getState(), 'mage'), membre(banc, 'mage').activeEffects ?? []]).toEqual([[], []]);
    banc.setState((s) => ({ party: s.party.filter((h) => h.id !== 'mage') }));
    expect([suivre(banc, 21), suivre(banc, 21), joue(banc)]).toEqual([3, undefined, true]);
  });

  it('l’effet fini avant la cible, rien ne se joue', () => {
    const banc = sourcier();
    suivre(banc, 21);
    banc.getState().avancerLeTemps(4 * 60);
    expect([geste(banc), joue(banc)]).toEqual([undefined, false]);
  });

  it('le total traverse une sauvegarde', () => {
    const banc = sourcier();
    suivre(banc, 21);
    const relu = groupe();
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    expect([suivre(relu, 21), joue(relu)]).toEqual([undefined, true]);
  });
});

describe('`concevoir` (LDB 43 l.50 ; CRB 067 l.258)', () => {
  const F = (id: string, reste: Partial<Combatant> = {}) => heros(id, { appearance: { sex: 'F' } as never, ...reste });
  const M = (id: string, reste: Partial<Combatant> = {}) => heros(id, { appearance: { sex: 'M' } as never, ...reste });
  const TERME = 280 * MINUTES_PER_DAY;
  /** Les deux parents, unis ; chacun répond `reponse`. */
  const unir = (a: Combatant, b: Combatant, reponse = 'oui'): Banc => {
    const banc = groupe(a, b);
    lancer(banc, UNIR, a.id, b.id);
    for (let i = 0; i < 10 && banc.getState().pendingCascade; i += 1) avanceEtapeCascade(banc.getState, undefined, () => reponse);
    return banc;
  };
  const enfantsDe = (banc: Banc, id: string) => membre(banc, id).enfants ?? [];
  const naissances = (banc: Banc) => banc.getState().scheduledEffects.filter((e) => e.naissance).length;
  const auTerme = (banc: Banc, de: number): void => {
    banc.getState().avancerLHorloge(banc.getState().scheduledEffects.find((e) => e.naissance)!.executeAt - banc.getState().gameTime);
    draineCascade(banc.getState, 10, poseSurDeNonTombe(de));
  };

  it('le couple conçoit un enfant, au terme de 280 jours, sur la fiche des deux', () => {
    const banc = unir(M('p'), F('m'));
    const { gameTime } = banc.getState();
    const enfant = { concuLe: gameTime, terme: gameTime + TERME, mere: 'm' };
    expect([enfantsDe(banc, 'p'), enfantsDe(banc, 'm')]).toEqual([[{ ...enfant, avec: { id: 'm', nom: 'm' } }], [{ ...enfant, avec: { id: 'p', nom: 'p' } }]]);
    expect(ficheDuPorteur(banc.getState(), 'm')?.enfants).toEqual(enfantsDe(banc, 'm'));
    expect(naissances(banc)).toBe(1);
  });

  it.each([
    ['un parent refuse', () => unir(M('p'), F('m'), 'non')],
    ['deux sexes semblables', () => unir(F('p'), F('m'))],
    ['deux races', () => unir(M('p', { species: 'nains' }), F('m'))],
  ])('rien : %s', (_cas, monter) => {
    const banc = monter();
    expect([enfantsDe(banc, 'p'), enfantsDe(banc, 'm'), naissances(banc)]).toEqual([[], [], 0]);
  });

  it('une mère n’attend qu’un enfant à la fois', () => {
    const banc = unir(M('p'), F('m'));
    lancer(banc, UNIR, 'p', 'm');
    for (let i = 0; i < 10 && banc.getState().pendingCascade; i += 1) avanceEtapeCascade(banc.getState, undefined, () => 'oui');
    expect([enfantsDe(banc, 'm').length, naissances(banc)]).toEqual([1, 1]);
  });

  it('la naissance survit à une sauvegarde et à la mort du père ; la pièce dit le sexe', () => {
    const banc = unir(M('p'), F('m'));
    const relu = groupe();
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    relu.setState((s) => ({ party: s.party.map((h) => (h.id === 'p' ? { ...h, dead: true } : h)) }));
    auTerme(relu, 1);
    const [enfant] = enfantsDe(relu, 'm');
    expect([enfant.sexe, enfant.neLe, naissances(relu)]).toEqual(['F', enfant.terme, 0]);
    expect(relu.getState().journal.some((l) => JSON.stringify(l).includes('"sorte":"enfant"') && JSON.stringify(l).includes('"sexe":"F"'))).toBe(true);
    expect(ficheDuPorteur(relu.getState(), 'm')?.enfants).toEqual([enfant]);
  });

  it('né près de qui porte la Malédiction du vieillissement, l’enfant vit un quart de moins, sa fiche le garde et le dit (VDM 55 l.20)', () => {
    const ne = (aura?: object) => {
      const banc = unir(M('p'), F('m'));
      if (aura) applyOps(membre(banc, 'p'), [aura as never], { idNeuf: idsDeTest, auteurId: null, catalogue: banc.getState().catalogue, now: 0 });
      banc.setState({});
      auTerme(banc, 1);
      const relu = groupe();
      chargerSurLeBanc(relu, sauverLeBanc(banc));
      return ficheDuPorteur(relu.getState(), 'm')!.enfants!.map((e) => e.longevite);
    };
    const { ops } = groupe().getState().catalogue['tables.json'].flatMap((t) => ('entries' in t ? t.entries : [])).find((r) => 'id' in r && r.id === 'marque-mort-malediction-du-vieillissement') as { ops: object[] };
    expect([ne(), ne(ops[0]), ne({ op: 'aura', rangeM: 5, affects: 'tous', passive: [{ op: 'facteurDeTemps', de: 'vie', facteur: 0.5 }] })]).toEqual([[undefined], [0.75], [0.5]]);
  });

  it('la mort de la mère avant terme éteint la naissance', () => {
    const banc = unir(M('p'), F('m'));
    banc.setState((s) => ({ party: s.party.map((h) => (h.id === 'm' ? { ...h, dead: true } : h)) }));
    expect(ficheDuPorteur(banc.getState(), 'p')?.enfants).toBeUndefined();
    auTerme(banc, 1);
    expect([enfantsDe(banc, 'p'), enfantsDe(banc, 'm'), naissances(banc)]).toEqual([[], [], 0]);
  });
});
