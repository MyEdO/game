/**
 * LES ENTREPRISES (MyEdO/game#5481, lot A) : fonder une Entreprise à crédit, seul ou à plusieurs associés, sous l'apport
 * minimal du niveau et le créancier que suggère sa sorte ; la dette, que rembourse une Activité, partiellement ou en
 * entier ; l'intérêt du niveau atteint, payé à la clôture de l'interlude avant le gaspillage par les bourses des
 * investisseurs, manqué quand elles ne le couvrent pas ou qu'ils refusent de le payer ; l'Expansion, qu'interdit une dette
 * en cours ; et ce que chaque paiement investit. ADE3 06 l.22-24, l.36 ; ADE3 07 l.13-23 ; ADE3 08 l.5-9 ; ADE3 09 l.103 ;
 * ADE3 12 l.19
 *
 * Sortes, Activités et héros DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { formatMoney, fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { clore, pratiquer, tirerSansEffet } from './interlude.testkit';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { devisDeCloture } from './verdictsDInterlude';
import { entrepriseDe, entrepriseDuHeros, interetDu } from './entreprises';
import { servicesDuLieu } from './lieuFlow';
import { conditionCtxDe } from './bourseFlow';
import { evalCondition } from '../engine/flowCore';
import { niveauxDEtablissementSchema } from '../data/schemas/grammaire/etablissement';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { t } from '../i18n';
import type { Combatant } from '../engine/types';
import type { PlaceService } from './worldMap';

const source = { book: 'archives-de-l-empire-3', page: 7 };
const ENTREPRISE = 'entreprise-de-fixture';
const BANDE = 'bande-de-fixture';
const TAVERNE = 'taverne-de-fixture';
const FONDER = 'fonder-de-fixture';
const DEVELOPPER = 'developper-de-fixture';
const REMBOURSER = 'rembourser-de-fixture';
const SALAIRE = 'salaire-de-fixture';
const PRETEUR = 'Prêteur de fixture';
const N1 = { cout: 1200, minimum: 120, interet: 60 };
const N2 = { cout: 12000, minimum: 1200, interet: 600 };
const niveau = (n: { cout: number; minimum: number; interet: number }) =>
  ({ cout: { montant: { brass: n.cout }, payeur: 'heros' }, credit: { minimum: n.minimum, interet: n.interet }, source });
const auHeros = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops } });
const activite = (id: string, flow: object) => ({ type: 'activities', id, label: id, contexts: ['interlude'], source, temps: { activites: 1 }, flow });
const LIVRE = {
  'lieux-services.json': [
    { id: ENTREPRISE, type: 'lieux-services', label: 'Entreprise de fixture', niveaux: [niveau(N1), niveau(N2)], creanciers: [PRETEUR, 'Banquier de fixture'] },
    { id: BANDE, type: 'lieux-services', label: 'Bande de fixture', niveaux: [niveau({ cout: 1200, minimum: 0, interet: 120 })], creanciers: [PRETEUR] },
    { id: TAVERNE, type: 'lieux-services', label: 'Taverne de fixture' },
  ],
  'activities.json': [
    activite(FONDER, { kind: 'effet', effet: { type: 'batir', sortes: [ENTREPRISE, BANDE] } }),
    activite(DEVELOPPER, { kind: 'effet', effet: { type: 'developper' } }),
    activite(REMBOURSER, auHeros({ op: 'rembourser' })),
    activite(SALAIRE, auHeros({ op: 'argentParEchelon', aLaCloture: true, parEchelon: ['bronze', 'argent', 'or'].map((echelon) => ({ echelon, montant: { gold: 10 } })) })),
  ],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const CAT = catalogueAvec(LIVRE);
const sorte = (id: string) => idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, CAT);
const ICI = lieuDeTest('ville-des-entreprises');
const MENEUR = 'meneur';
const ASSOCIE = 'associe';

/** Le héros `id`, `brass` sous de cuivre en bourse. */
const heros = (id: string, brass: number): Combatant =>
  withBourseMoney(combattantDeTest({ id, label: id === MENEUR ? 'Meneur' : 'Associé', kind: 'heros' }), { gold: 0, silver: 0, brass }, idsDeTest, CAT);

/** Le banc : le meneur et l'associé aux bourses `bourses` (sous de cuivre), au lieu fait de `services`, un interlude de
 *  trois semaines ouvert, ses dés d'Événement posés sans effet. */
function monter(bourses: { meneur: number; associe?: number }, services: PlaceService[] = []): Banc {
  const banc = ouvrirLeBanc({ catalogue: CAT, graine: 3, desFixes: true, etat: { party: [heros(MENEUR, bourses.meneur), heros(ASSOCIE, bourses.associe ?? 0)] } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], places: [{ id: ICI, label: 'Ville', pos: { x: 0, y: 0 }, scene: { id: ICI }, services }] },
    ...avecLaPosition(s, { lieu: ICI }),
    screen: 'interlude',
  }));
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const bourse = (banc: Banc, id: string) => toBrass(bourseOf(banc.getState().party.find((h) => h.id === id)!));
const restantes = (banc: Banc, id = MENEUR) => banc.getState().interlude!.perHero[id].left;
/** L'Entreprise que gère le héros `id`. */
const entreprise = (banc: Banc, id = MENEUR) => {
  const ref = entrepriseDuHeros(banc.getState(), id);
  return ref && entrepriseDe(banc.getState(), ref);
};
/** Les établissements du lieu : leur sorte et leur niveau. */
const batis = (banc: Banc) => (banc.getState().worldMap!.places[0].services ?? []).map((sv) => [sv.kind.id, sv.niveau]);
/** Le meneur fonde une Entreprise de la sorte `id`, les apports `apports` réglés, le créancier de fixture choisi. */
const fonder = (banc: Banc, apports: [string, number][], id = ENTREPRISE) =>
  pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(id), apports, creancier: PRETEUR });
/** Ce que disent les entrées du journal d'intérêt. */
const interetsAuJournal = (banc: Banc) => banc.getState().journal.flatMap((e) => (e.sorte === 'donnee' && e.detail && e.detail.nature.startsWith('interet') ? [e.detail] : []));

describe('fonder une Entreprise (ADE3 06 l.22-24 ; ADE3 07 l.13)', () => {
  it('à l’apport minimal : le meneur paie son apport, le reste est la dette auprès du créancier choisi, l’établissement est bâti', () => {
    const banc = monter({ meneur: 2400 });
    const avant = restantes(banc);
    fonder(banc, [[MENEUR, N1.minimum]]);
    expect([bourse(banc, MENEUR), restantes(banc), batis(banc), entreprise(banc)]).toEqual([
      2400 - N1.minimum, avant - 1, [[ENTREPRISE, 1]], { investi: { [MENEUR]: N1.minimum }, dette: { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 0 } },
    ]);
  });

  it('sous l’apport minimal, la prise est refusée : ni débit, ni Activité consommée, ni établissement, ni Entreprise', () => {
    const banc = monter({ meneur: 2400 });
    const avant = restantes(banc);
    fonder(banc, [[MENEUR, N1.minimum - 1]]);
    expect([bourse(banc, MENEUR), restantes(banc), batis(banc), banc.getState().entreprises]).toEqual([2400, avant, [], {}]);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, MENEUR)).toBe(t('entreprise.apportMinimal', { minimum: formatMoney(fromBrass(N1.minimum)) }));
  });

  it('deux associés qui paient tout le coût : chacun investit son apport, sans dette ni créancier à choisir', () => {
    const banc = monter({ meneur: 2400, associe: 2400 });
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, 700], [ASSOCIE, 500]] });
    expect([bourse(banc, MENEUR), bourse(banc, ASSOCIE), entreprise(banc), entreprise(banc, ASSOCIE)]).toEqual([
      1700, 1900, { investi: { [MENEUR]: 700, [ASSOCIE]: 500 } }, { investi: { [MENEUR]: 700, [ASSOCIE]: 500 } },
    ]);
  });

  it('un héros qui gère déjà une Entreprise n’en fonde pas une autre', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(BANDE), creancier: PRETEUR });
    const offerte = (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'batiment', MENEUR).valeurs ?? []).find((v) => v.valeur === BANDE);
    expect([offerte?.refus, batis(banc)]).toEqual([t('entreprise.dejaInvestisseur', { name: 'Meneur' }), [[ENTREPRISE, 1]]]);
  });

  it('une Bande à l’apport minimal nul : le meneur en est investisseur à 0, tout le coût est la dette', () => {
    const banc = monter({ meneur: 0 });
    fonder(banc, [], BANDE);
    expect(entreprise(banc)).toEqual({ investi: { [MENEUR]: 0 }, dette: { montant: 1200, creancier: PRETEUR, impayes: 0 } });
  });
});

describe('l’intérêt à la clôture de l’interlude (ADE3 07 l.19, l.23 ; ADE3 12 l.19)', () => {
  it('se paie avant le gaspillage, par la bourse de l’investisseur, et s’investit', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    const ref = entrepriseDuHeros(banc.getState(), MENEUR)!;
    const devis = devisDeCloture(banc.getState())!;
    expect([devis.interets, devis.gaspillages.find((g) => g.heroId === MENEUR)?.brass]).toEqual([
      [{ entreprise: ref, montant: N1.interet, creancier: PRETEUR, debits: { [MENEUR]: N1.interet } }], 2400 - N1.minimum - N1.interet,
    ]);
    clore(banc);
    expect([entreprise(banc), interetsAuJournal(banc)]).toEqual([
      { investi: { [MENEUR]: N1.minimum + N1.interet }, dette: { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 0 } },
      [{ nature: 'interetPaye', montant: N1.interet, creancier: PRETEUR }],
    ]);
  });

  it('le revenu de la période ne le paie pas : bourse vide, il est manqué, et le revenu reste au héros', () => {
    const banc = monter({ meneur: N1.minimum });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, SALAIRE);
    clore(banc);
    expect([bourse(banc, MENEUR), entreprise(banc)?.dette?.impayes, entreprise(banc)?.investi, interetsAuJournal(banc)]).toEqual([
      2400, 1, { [MENEUR]: N1.minimum }, [{ nature: 'interetManque', montant: N1.interet, creancier: PRETEUR, impayes: 1 }],
    ]);
  });

  it('refusé par le geste d’un investisseur : manqué malgré la bourse, rien débité ni investi, le refus levé après la clôture', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    banc.actions.fenetreChoisir('interlude', 'refuserLInteret', true, MENEUR);
    expect([entreprise(banc)?.interetRefuse, devisDeCloture(banc.getState())!.interets[0].debits]).toEqual([true, null]);
    clore(banc);
    expect(entreprise(banc)).toEqual({ investi: { [MENEUR]: N1.minimum }, dette: { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 1 } });
  });
});

describe('rembourser la dette, puis développer l’Entreprise (ADE3 07 l.15 ; ADE3 08 l.5-9 ; ADE3 09 l.103)', () => {
  it('un remboursement partiel puis total : la dette diminue puis s’efface, chaque remboursement investi', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: 500 });
    expect([bourse(banc, MENEUR), entreprise(banc)]).toEqual([
      2400 - N1.minimum - 500, { investi: { [MENEUR]: N1.minimum + 500 }, dette: { montant: N1.cout - N1.minimum - 500, creancier: PRETEUR, impayes: 0 } },
    ]);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: N1.cout - N1.minimum - 500 });
    expect([bourse(banc, MENEUR), entreprise(banc), interetDu(banc.getState(), entrepriseDuHeros(banc.getState(), MENEUR)!)]).toEqual([
      2400 - N1.cout, { investi: { [MENEUR]: N1.cout } }, 0,
    ]);
  });

  it('le développement est refusé tant que la dette court, puis se finance à crédit et doit l’intérêt du niveau 2', () => {
    const banc = monter({ meneur: 4800 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    const avant = restantes(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.minimum]], creancier: PRETEUR });
    expect([refusDuChoix(banc.getState(), 'interlude', 'activite', DEVELOPPER, MENEUR), restantes(banc), batis(banc), bourse(banc, MENEUR)])
      .toEqual([t('entreprise.detteEnCours'), avant, [[ENTREPRISE, 1]], 4800 - N1.minimum]);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: N1.cout - N1.minimum });
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.minimum]], creancier: PRETEUR });
    expect([batis(banc), bourse(banc, MENEUR), entreprise(banc), interetDu(banc.getState(), entrepriseDuHeros(banc.getState(), MENEUR)!)]).toEqual([
      [[ENTREPRISE, 2]], 4800 - N1.cout - N2.minimum,
      { investi: { [MENEUR]: N1.cout + N2.minimum }, dette: { montant: N2.cout - N2.minimum, creancier: PRETEUR, impayes: 0 } }, N2.interet,
    ]);
  });
});

describe('les établissements d’auteur et les niveaux à crédit (ADE3 08 l.5)', () => {
  it('ni la taverne d’auteur ni l’Entreprise n’offrent de développement ; la taverne compte bâtie', () => {
    const services: PlaceService[] = [
      { id: etablissementDeTest('taverne-0'), kind: { id: sorte(TAVERNE) } },
      { id: etablissementDeTest('entreprise-0'), kind: { id: sorte(ENTREPRISE) }, niveau: 1 },
    ];
    const banc = monter({ meneur: 0 }, services);
    const offres = servicesDuLieu(banc.getState()).filter((sv) => sv.kind === TAVERNE || sv.kind === ENTREPRISE).map((sv) => [sv.kind, (sv.offres ?? []).map((o) => o.id)]);
    const batie = evalCondition({ kind: 'etablissements', sortes: [sorte(TAVERNE)], min: 1 }, conditionCtxDe(banc.getState()), banc.getState().catalogue);
    expect([offres, batie]).toEqual([[[TAVERNE, []], [ENTREPRISE, []]], true]);
  });

  it('un crédit exige un coût littéral que son apport minimal ne dépasse pas', () => {
    const parse = (minimum: number) => jugerSousCatalogue(CAT, () => niveauxDEtablissementSchema.safeParse([niveau({ cout: 100, minimum, interet: 5 })]).success);
    expect([parse(100), parse(101)]).toEqual([true, false]);
  });
});
