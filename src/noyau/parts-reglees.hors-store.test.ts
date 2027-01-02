/** La part de chaque héros dans une dépense ou une vente commune du groupe, réglée avant de payer ou de vendre. MyEdO/game#3004 */
import { afterEach, describe, expect, it } from 'vitest';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass, fromBrassParCle, PA_PER_CO, toBrass } from '../engine/money';
import { effacerLesSurcharges, setRule } from '../engine/policy';
import { ouvrirLeBanc } from './banc.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { oublierLesParts, payFromGroup, partsDeLaDepense, partsDeLaVente } from './bourseFlow';
import {
  aLaHalleDeTest,
  auPortDeTest,
  CONVOI_DE_TEST,
  etapeCourante,
  jeterLeMarchandage,
  marchander,
  NAVIRE_DE_TEST,
  trancher,
  trancherLaConclusion,
  trouverLAcheteur,
} from './cargaison.testkit';
import type { FenetreDuMarche } from './cargaison';
import { avecLaPosition } from './compagnies';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import type { Jeu } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { marcheEnVue, partsDuGroupe } from './marcheEnVue';
import { avitaillementEnVue } from './escaleEnVue';
import { portCareenVessel } from './voyageEnMer/chantier';
import { incidentDeNavigation } from '../hote/ecran/voyage';
import { conclureLaReparationAuPort } from './voyageEnMer/reparationAuPort';
import { emptyScene } from './monde/sceneNeuve';
import { SOURCE_DE_TEST } from './bourse.testkit';

afterEach(() => effacerLesSurcharges());

const IDS = ['a', 'b', 'c'] as const;
/** Trois héros, leurs bourses à `avoirs` sous. */
const groupe = (avoirs: readonly number[]) => IDS.map((id, i) =>
  withBourseMoney(combattantDeTest({ id, label: id.toUpperCase(), camp: 'groupe', skills: [{ id: 'marchandage', characteristic: 'sociabilite', advances: 45 }] }), fromBrass(avoirs[i]!), idsDeTest));
const RICHES = [900, 900, 900].map((co) => co * PA_PER_CO);
const avoirs = (s: Pick<Jeu, 'party'>) => s.party.map((h) => toBrass(bourseOf(h)));
const enSous = (parts: Record<string, Parameters<typeof toBrass>[0]>) => Object.fromEntries(Object.entries(parts).map(([id, m]) => [id, toBrass(m)]));

/** Le groupe au marché `cle`, chaque bourse à 900 CO, l'achat de 10 Enc composé. */
function auMarche(cle: FenetreDuMarche) {
  setRule('test-bandes-auto', 'off');
  const banc = ouvrirLeBanc();
  const { getState: get, setState: set } = banc;
  (cle === 'port' ? auPortDeTest : aLaHalleDeTest)(get, set, groupe([0, 0, 0]));
  set({ party: groupe(RICHES), scene: emptyScene('scene-P', 2, 2) });
  const composer = () => {
    get().fenetreChoisir(cle, 'offre', marcheEnVue(get())!.offres[0]!.id);
    get().fenetreChoisir(cle, 'porteur', cle === 'port' ? NAVIRE_DE_TEST : CONVOI_DE_TEST);
    get().fenetreChoisir(cle, 'encombrement', 10);
  };
  composer();
  return { ...banc, get, set, composer };
}
/** Le groupe à quai, son navire sali et endommagé. */
function aQuai() {
  const { get, set } = auMarche('port');
  const { vessel } = get();
  set({ ...avecLaPosition(get(), { lieu: lieuDeTest('P') }), vessel: { ...vessel!, escale: lieuDeTest('P'), provisions: [], waterLitres: 0, fouling: { niveau: 2, lastTestDay: 0 }, wounds: { current: 10, max: 40 } } });
  return { get, set };
}
/** Ce que l'écran dit de la part de chacun, en sous, pour `montant` sous. */
const dites = (s: Jeu, montant: number, depense: Parameters<typeof partsDuGroupe>[2]) => partsDuGroupe(s, fromBrass(montant), depense).map((p) => toBrass(p.part));

describe('les parts d’une dépense', () => {
  it.each<[string, number, Record<string, number> | null, Record<string, number>]>([
    ['sans réglage, par tête, la bourse courte couverte', 90, null, { a: 55, b: 30, c: 5 }],
    ['un héros à 0, un autre à toute la somme', 40, { b: 40, a: 0 }, { b: 40 }],
    ['un héros à 0 ne couvre qu’en dernier', 70, { a: 0 }, { a: 15, b: 50, c: 5 }],
    ['un réglage au-dessus de la bourse', 90, { b: 500 }, { a: 35, b: 50, c: 5 }],
    ['tous réglés sous le total : le plus ancien réglage couvre', 60, { c: 0, b: 10, a: 20 }, { a: 50, b: 10 }],
    ['tous réglés au-dessus du total : le dernier réglage tient', 50, { b: 40, a: 30 }, { a: 10, b: 40 }],
  ])('%s', (_nom, montant, parts, attendu) => {
    const partsReglees = parts && { cargaison: parts };
    const rendues = partsDeLaDepense({ partsReglees }, groupe([100, 50, 5]), fromBrass(montant), 'cargaison');
    expect(rendues).toEqual(fromBrassParCle(attendu));
    expect(Object.values(rendues).reduce((n, m) => n + toBrass(m), 0)).toBe(montant);
  });
});

describe('les parts d’une vente', () => {
  const etat = (parts: Record<string, number> | null, party = groupe([100, 50, 5])) =>
    ({ ...ouvrirLeBanc({ etat: { party } }).getState(), partsReglees: parts && { vente: parts } });
  it.each<[string, Record<string, number> | null, Record<string, number>]>([
    ['sans réglage, par tête', null, { a: 30, b: 30, c: 30 }],
    ['un héros à 0, le reste par tête', { a: 0 }, { b: 45, c: 45 }],
    ['au-delà de la bourse d’un héros', { c: 67 }, { a: 15, b: 15, c: 60 }],
    ['un réglage de toute la somme', { b: 100 }, { b: 90 }],
    ['tous réglés sous la somme : le plus ancien réglage prend le reste', { c: 0, b: 11, a: 20 }, { a: 80, b: 10 }],
    ['tous réglés au-dessus : le dernier réglage tient', { b: 67, a: 50 }, { a: 30, b: 60 }],
  ])('%s', (_nom, parts, attendu) => {
    expect(enSous(partsDeLaVente(etat(parts), fromBrass(90)))).toEqual(attendu);
  });

  it('le réglage d’une dépense n’y change rien', () => {
    const s = etat(null);
    expect(enSous(partsDeLaVente({ ...s, partsReglees: { cargaison: { a: 0 } } }, fromBrass(90)))).toEqual({ a: 30, b: 30, c: 30 });
  });
});

describe('le verbe `reglerLaPart`', () => {
  it('borne la part d’une vente à toute la somme, jamais à la bourse', () => {
    const { getState: get } = ouvrirLeBanc({ etat: { party: groupe([100, 50, 5]) } });
    get().reglerLaPart('vente', 'c', 180);
    get().reglerLaPart('vente', 'a', -3);
    expect(get().partsReglees).toEqual({ vente: { a: 0, c: 100 } });
  });

  it('borne à la bourse, garde le dernier réglage d’abord, à côté de celui d’une autre dépense', () => {
    const { getState: get, setState } = ouvrirLeBanc({ etat: { party: groupe([100, 50, 5]) } });
    get().reglerLaPart('cargaison', 'a', -3);
    get().reglerLaPart('cargaison', 'b', 80);
    expect(Object.entries(get().partsReglees!.cargaison!)).toEqual([['b', 50], ['a', 0]]);
    get().reglerLaPart('cargaison', 'a', 20);
    expect(Object.entries(get().partsReglees!.cargaison!)).toEqual([['a', 20], ['b', 50]]);
    get().reglerLaPart('navire', 'c', 4);
    expect(get().partsReglees).toEqual({ cargaison: { a: 20, b: 50 }, navire: { c: 4 } });
    oublierLesParts(get, setState, 'cargaison');
    expect(get().partsReglees, 'l’autre dépense garde son réglage').toEqual({ navire: { c: 4 } });
  });

  it.each([
    ['un héros hors du groupe', ['cargaison', 'absent', 5], { motif: 'herosInconnu', id: 'absent' }],
    ['un nombre non entier', ['cargaison', 'a', 1.5], { motif: 'valeurNonConforme', id: 'a', valeur: '1.5' }],
    ['une dépense inconnue', ['toString', 'a', 5], { motif: 'valeurNonConforme', id: 'a', valeur: 'toString' }],
  ])('refuse %s', (_nom, args, raison) => {
    const { getState: get } = ouvrirLeBanc({ etat: { party: groupe([100, 50, 5]) } });
    get().reglerLaPart(...args as Parameters<Jeu['reglerLaPart']>);
    expect([get().partsReglees, get().refus?.raison]).toEqual([null, raison]);
  });
});

describe.each(['port', 'marcheDeTerre'] as const)('l’achat réglé au marché `%s`', (cle) => {
  it('sans marchander, débite les parts que l’écran montre, puis éteint le réglage', () => {
    const { get } = auMarche(cle);
    get().reglerLaPart('cargaison', 'a', 0);
    get().reglerLaPart('cargaison', 'b', 7 * PA_PER_CO);
    const { parts, total } = marcheEnVue(get())!.achat!;
    const montrees = parts.map((p) => toBrass(p.part));
    expect(montrees).toEqual([0, 7 * PA_PER_CO, toBrass(total) - 7 * PA_PER_CO]);
    get().fenetreChoisir(cle, 'acheter', true);
    expect(get().partsReglees, 'le réglage tient sous la séquence').not.toBeNull();
    trancher(get, 'acheter');
    expect(avoirs(get())).toEqual(RICHES.map((n, i) => n - montrees[i]!));
    expect(get().partsReglees).toBeNull();
  });

  it('au Marchandage, les parts réglées tiennent et le reste absorbe l’écart de prix', () => {
    const { get } = auMarche(cle);
    get().reglerLaPart('cargaison', 'a', 0);
    get().reglerLaPart('cargaison', 'b', 7 * PA_PER_CO);
    const estime = toBrass(marcheEnVue(get())!.achat!.total);
    get().fenetreChoisir(cle, 'acheter', true);
    marchander(get);
    const etape = jeterLeMarchandage(get, 1);
    if (etape.options?.some((o) => o.key === 'conclure')) get().jetRegler('cascade', 'choix', 'conclure', etapeCourante(get).id);
    get().jetValider('cascade');
    const payees = avoirs(get()).map((n, i) => RICHES[i]! - n);
    expect(payees.slice(0, 2)).toEqual([0, 7 * PA_PER_CO]);
    expect(payees[2]).toBeGreaterThan(0);
    expect(payees[2], 'le prix a bougé au Marchandage').not.toBe(estime - 7 * PA_PER_CO);
    const faits = get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' ? [[e.fait.cible, e.fait.valeur]] : []));
    expect(Object.fromEntries(faits), 'le journal dit le débit').toEqual({ b: -payees[1]!, c: -payees[2]! });
  });

  it('s’éteint au changement d’offre et à la fermeture du marché, pas au changement d’Enc', () => {
    const { get, set, composer } = auMarche(cle);
    get().reglerLaPart('cargaison', 'a', 0);
    composer();
    expect(get().partsReglees).not.toBeNull();
    const autre = cle === 'port' ? { port: { ...get().port!, offers: [...get().port!.offers, { ...get().port!.offers[0]!, cargoId: 'vin-eau-de-vie' }] } }
      : { landMarket: { ...get().landMarket!, offers: [...get().landMarket!.offers, { ...get().landMarket!.offers[0]!, id: 'autre' }] } };
    set(autre);
    get().fenetreChoisir(cle, 'offre', marcheEnVue(get())!.offres[1]!.id);
    expect(get().partsReglees).toBeNull();
    get().reglerLaPart('cargaison', 'a', 0);
    get().fenetreFermer(cle);
    expect(get().partsReglees).toBeNull();
  });
});

describe.each([['port', 'lot-1'], ['marcheDeTerre', 'lot-2']] as const)('la vente réglée au marché `%s`', (cle, lot) => {
  const recues = (s: Jeu) => avoirs(s).map((n, i) => n - RICHES[i]!);
  /** Les parts que la page du lot montre, en sous. */
  const montrees = (s: Jeu) => marcheEnVue(s)!.cargaison.flatMap((c) => c.lots).find((l) => l.uid === lot)!.devis!.parts.map((p) => toBrass(p.part));
  const regler = (s: Jeu) => {
    s.reglerLaPart('vente', 'a', 0);
    s.reglerLaPart('vente', 'b', 25);
  };

  it('vendu au prix estimé, chacun reçoit la part que l’écran montre, puis le réglage s’éteint', () => {
    const { get, reprendreLesEnAttente } = auMarche(cle);
    regler(get());
    const dit = montrees(get());
    const estime = dit.reduce((n, p) => n + p, 0);
    expect(estime).toBeGreaterThan(0);
    expect(dit).toEqual([0, Math.round(estime / 4), estime - Math.round(estime / 4)]);
    get().fenetreChoisir(cle, 'vendre', lot);
    expect(get().partsReglees, 'le réglage tient sous la séquence').not.toBeNull();
    trouverLAcheteur(get, reprendreLesEnAttente, 1, 10, 100);
    trancherLaConclusion(get, 'conclure');
    expect(recues(get())).toEqual(dit);
    expect(get().partsReglees).toBeNull();
  });

  it('bradé, le lot se partage aux parts réglées, puis le réglage s’éteint', () => {
    const { get, set } = auMarche(cle);
    set(cle === 'port' ? { port: { ...get().port!, port: { ...get().port!.port, production: ['commerce-mer'] } } }
      : { landMarket: { ...get().landMarket!, market: { ...get().landMarket!.market, produits: ['commerce-terre'] } } } as Partial<Jeu>);
    regler(get());
    get().fenetreChoisir(cle, 'jeter', lot);
    const total = recues(get()).reduce((n, p) => n + p, 0);
    expect(total).toBeGreaterThan(0);
    expect(recues(get())).toEqual([0, Math.round(total / 4), total - Math.round(total / 4)]);
    expect(get().partsReglees).toBeNull();
  });
});

describe('les services à quai', () => {
  it.each([
    ['l’avitaillement', 'avitaillement', (s: Jeu): number => toBrass(avitaillementEnVue(s, s.vessel!, { tonneaux: 30 }).devis.total), ({ get }: ReturnType<typeof aQuai>): void => void get().avitaillerLeNavire({}, 30)],
    ['le carénage', 'navire', null, ({ get, set }: ReturnType<typeof aQuai>): void => void portCareenVessel(get, set)],
    ['la réparation', 'navire', null, ({ get, set }: ReturnType<typeof aQuai>): void => void conclureLaReparationAuPort(get, set)],
  ] as const)('%s débite les parts réglées', (_nom, depense, devis, payer) => {
    const { get, set } = aQuai();
    get().reglerLaPart(depense, 'a', 0);
    get().reglerLaPart(depense, 'b', 5);
    const avant = get();
    payer({ get, set });
    const payees = avoirs(get()).map((n, i) => RICHES[i]! - n), total = payees.reduce((n, p) => n + p, 0);
    expect(payees).toEqual([0, 5, total - 5]);
    expect(total).toBeGreaterThan(5);
    expect(payees, 'l’écran le disait').toEqual(dites(avant, total, depense));
    if (devis) expect(total).toBe(devis(avant));
    expect(get().partsReglees).toBeNull();
  });
});

/** Le groupe au Conseil de bord, `semaines` semaines de solde dues à un équipage d'un mousse. */
function auConseil(semaines: number) {
  setRule('test-bandes-auto', 'off');
  const { getState: get, setState: set } = ouvrirLeBanc({ etat: { gameTime: 0, lastUpkeepDay: 0, party: groupe(RICHES), vessel: { uid: NAVIRE_DE_TEST, vehicleId: 'barque-fluviale', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 1 }] } } });
  get().avancerLeTemps(semaines * 8 * MINUTES_PER_DAY);
  const { wageBrass } = get().pendingCouncil!;
  return { get, set, due: semaines * wageBrass, wageBrass };
}
const payees = (s: Jeu) => avoirs(s).map((n, i) => RICHES[i]! - n);
/** Les parts que le Conseil montre, et le type de leur élément. */
const auCarton = (s: Jeu) => incidentDeNavigation(s, 'conseil').flatMap((e) => (e.id.startsWith('part/') && e.id !== 'part/total' ? [[e.type, e.type === 'curseur' ? e.valeur : null]] : []));

describe('la solde au Conseil de bord', () => {
  it.each([1, 4])('un bloc de %i semaine(s) débite les parts que le Conseil montre, puis éteint le réglage', (semaines) => {
    const { get, due, wageBrass } = auConseil(semaines);
    const grosse = Math.floor(1.5 * wageBrass);
    get().reglerLaPart('gages', 'a', 0);
    get().reglerLaPart('gages', 'b', semaines > 1 ? grosse : 5);
    const montrees = dites(get(), due, 'gages');
    expect(auCarton(get())).toEqual(montrees.map((n) => ['curseur', n]));
    expect(montrees.slice(0, 2)).toEqual([0, semaines > 1 ? grosse : 5]);
    get().fenetreChoisir('conseil', 'paie', 'paie-reguliere');
    expect(payees(get())).toEqual(montrees);
    expect(get().partsReglees).toBeNull();
  });

  it('un choix de paie sans solde éteint le réglage sans débiter', () => {
    const { get } = auConseil(1);
    get().reglerLaPart('gages', 'a', 0);
    get().fenetreChoisir('conseil', 'paie', 'pas-de-paie');
    expect(payees(get())).toEqual([0, 0, 0]);
    expect(get().partsReglees).toBeNull();
  });

  it('une solde que les bourses ne couvrent pas ne se règle pas', () => {
    const { get, set } = auConseil(1);
    set({ party: groupe([1, 1, 1]) });
    expect(auCarton(get()).map(([type]) => type)).toEqual(['puce', 'puce', 'puce']);
  });
});

describe('le réglage ne vaut que pour la dépense commune du groupe', () => {
  const regle = () => {
    const banc = ouvrirLeBanc({ etat: { party: groupe([100, 100, 100]) } });
    banc.getState().reglerLaPart('cargaison', 'a', 0);
    return banc;
  };
  const PAR_TETE = { a: 10, b: 10, c: 10 };

  it.each([
    ['un autre motif', { motif: 'peage' }, undefined],
    ['une dépense à bénéficiaires', { motif: 'cargaison', beneficiaires: fromBrassParCle(PAR_TETE) }, undefined],
    ['une compagnie nommée, comme en paie le pilote', { motif: 'cargaison' }, 'compagnie'],
  ] as const)('%s paie par tête et laisse le réglage', (_nom, depense, qui) => {
    const { getState: get, setState: set } = regle();
    const { partsReglees } = get();
    const debits = payFromGroup(get, set, fromBrass(30), { ...depense, source: SOURCE_DE_TEST }, qui && { compagnie: get().compagnieDuGroupe });
    expect(enSous(debits!.sommes)).toEqual(PAR_TETE);
    expect(get().partsReglees).toEqual(partsReglees);
  });

  it('une dépense que les bourses ne couvrent pas laisse le réglage', () => {
    const { getState: get, setState: set } = regle();
    expect(payFromGroup(get, set, fromBrass(301), { motif: 'cargaison', source: SOURCE_DE_TEST })).toBeNull();
    expect(get().partsReglees).not.toBeNull();
  });
});

it('une scène quittée éteint le réglage', () => {
  const { getState: get } = ouvrirLeBanc({ etat: { party: groupe([100, 100, 100]) } });
  get().reglerLaPart('navire', 'a', 0);
  expect(get().partsReglees).not.toBeNull();
  get().entrerDansLaScene(emptyScene('scene-P', 2, 2));
  expect(get().partsReglees).toBeNull();
});

it('en coop, chacun règle la part du héros qu’il tient, et la table la voit', () => {
  const { getState: get, setState: set } = ouvrirLeBanc({ etat: { party: groupe([100, 100, 100]) } });
  set({ net: { ...get().net, mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Invitée' }, ownership: { a: 0, b: 1, c: 0 } } });
  expect(appliquerLIntentionDUnSiege(get, 1, 'reglerLaPart', ['cargaison', 'a', 5])).toBe('refusee');
  expect(appliquerLIntentionDUnSiege(get, 0, 'reglerLaPart', ['cargaison', 'b', 5])).toBe('refusee');
  expect(get().partsReglees).toBeNull();
  expect(appliquerLIntentionDUnSiege(get, 1, 'reglerLaPart', ['cargaison', 'b', 5])).toBe('appliquee');
  expect(get().partsReglees).toEqual({ cargaison: { b: 5 } });
  expect(appliquerLInstantane(instantaneDeLaCoop(get()), ouvrirLeBanc().getState()).etat.partsReglees).toEqual(get().partsReglees);
});
