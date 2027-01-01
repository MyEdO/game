/** Les Événements d'une Entreprise et leurs suites. ADE3 09-19 */
import { describe, expect, it } from 'vitest';
import { type Banc } from './banc.testkit';
import { bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { clore, pratiquer } from './interlude.testkit';
import { type ChoisitCle } from './cascade.testkit';
import type { CascadeStep } from './pendings/cascade';
import { refusDuChoix } from './choixDeFenetre';
import { offreDe } from './verdictsDInterlude/offre';
import { interetDu, sourceDeGain, sourcesDeLEntreprise } from './entreprises';
import { ravitaillementDuLieu } from '../engine/croissances';
import { snapshotSave, exporterLaSauvegarde, lireSave, chargerLaSave } from './persistance/save';
import { serviceDuLieu } from './lieuDeLaReserve';
import { garanti } from '../lib/garanti';
import { conditionCtxDe } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { hasCondition } from '../engine/conditions';
import { porteurParId } from './monde/combatants';
import { runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { refDeRegle } from '../engine/reglesChiffrees';
import { ligneDe } from '../engine/modLine.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import {
  ASSOCIE,
  BANDE,
  batis,
  bourse,
  DEVELOPPER,
  entreprise,
  ENTREPRISE,
  EVENEMENTS,
  faveurs,
  fonder,
  FONDER,
  fonderSourcee,
  gagner,
  interetsAuJournal,
  meneur,
  MENEUR,
  monter,
  N1,
  N2,
  PRETEUR,
  RANGEES_D_ENTREPRISE,
  RAVITAILLEUSE,
  ref,
  REMBOURSER,
  rentier,
  restantes,
  revenus,
  rouvrir,
  S_ALTERNE,
  S_BRONZE,
  S_OR,
  S_TOURNOI,
  SALAIRE,
  sorte,
  SOURCEE,
  sources,
  statut,
  tirer,
  travailler,
  valeursDeLaSource,
} from './entreprises.testkit';

/** Le dé de la rangée `id` de la table de fixture. */
const rangee = (id: string) => RANGEES_D_ENTREPRISE.findIndex(([x]) => x === id) + 1;
/** Le meneur tire la rangée `id` de la table des Événements d'Entreprise de fixture. */
const evenement = (banc: Banc, id: string, choisir?: ChoisitCle, options?: Parameters<typeof tirer>[3]) => tirer(banc, { [MENEUR]: [EVENEMENTS, rangee(id)] }, choisir, options);
/** Le choix de flux ou la voix d'un vote tranchés `cle`. */
const repond = (cle: 'oui' | 'non'): ChoisitCle => (e) => (e.kind === 'choixDeFlux' || e.kind === 'volontaireDeFlux' ? cle : undefined);

describe('les Événements d’Entreprise (ADE3 09)', () => {
  /** Ce que le meneur doit encore après avoir développé son Entreprise à crédit (`expansee`). */
  const RESTE = 100;
  /** Le meneur fonde l'Entreprise de fixture à tout son coût, la développe au niveau 2 à crédit, `RESTE` emprunté, et
   *  travaille pour un salaire versé à la clôture. */
  const expansee = (banc: Banc) => {
    fonder(banc, [[MENEUR, N1.cout]]);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.cout - RESTE]], creancier: PRETEUR });
    pratiquer(banc.getState, MENEUR, SALAIRE);
  };

  it('la table s’offre à l’investisseur, une fois par Entreprise : quand le premier la prend, le second ne voit pas l’option (l.5)', () => {
    const banc = monter({ meneur: 2400, associe: 2400 });
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, 700], [ASSOCIE, 500]] });
    clore(banc);
    const offres = (etapes: CascadeStep[]) => etapes.filter((e) => e.kind === 'tableDEvenement').map((e) => [e.actorId, (e.options ?? []).some((o) => o.key === EVENEMENTS)]);
    const sansPrise = offres(tirer(banc, {}));
    clore(banc);
    const avecPrise = offres(tirer(banc, { [MENEUR]: [EVENEMENTS, rangee('sans-effet-de-fixture')] }));
    const tables = Object.entries(banc.getState().interlude!.perHero).map(([id, st]) => [id, st.evenement?.tableId === EVENEMENTS]);
    expect([sansPrise, avecPrise, tables]).toEqual([[[MENEUR, true], [ASSOCIE, true]], [[MENEUR, true]], [[MENEUR, true], [ASSOCIE, false]]]);
  });

  it('l’étape du héros suivant suit celle que la rangée du précédent a poussée (l.5)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    const etapes = evenement(banc, 'client-de-fixture');
    expect(etapes.filter((e) => e.actorId !== undefined).map((e) => [e.kind, e.actorId])).toEqual([
      ['tableDEvenement', MENEUR], ['evenementDInterlude', MENEUR], ['choixDeLEntreprise', MENEUR], ['evenementDInterlude', ASSOCIE],
    ]);
  });

  it('03-05 : ni Revenus par une Source ni travail par elle jusqu’à la fin de l’aventure, les Revenus de carrière ouverts ; rouverts à l’interlude suivant (l.15)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'recession-de-fixture');
    const auTravail = () => sourceDeGain(banc.getState(), meneur(banc), [])?.id;
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    const pendant = [valeursDeLaSource(banc).map(([v, refus]) => [v, refus !== null]), auTravail()];
    const carriere = gagner(banc).st.didRevenus;
    clore(banc);
    const entreDeux = auTravail();
    rouvrir(banc);
    expect([pendant, carriere, entreDeux, auTravail(), entreprise(banc)?.periode]).toEqual([
      [[[null, false], [S_OR, true], [S_BRONZE, true], [S_ALTERNE, true]], undefined], true, undefined, S_ALTERNE, undefined,
    ]);
  });

  it('09-10 : l’intérêt doublé tant que la dette court, gardé après un intérêt payé et après un remboursement (l.23)', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, SALAIRE);
    clore(banc);
    evenement(banc, 'inflation-de-fixture');
    const double = interetDu(banc.getState(), ref(banc));
    pratiquer(banc.getState, MENEUR, SALAIRE);
    clore(banc);
    rouvrir(banc);
    const apresLInteret = interetDu(banc.getState(), ref(banc));
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: 500 });
    expect([double, apresLInteret, interetsAuJournal(banc).slice(-1)[0], interetDu(banc.getState(), ref(banc)), entreprise(banc)?.dette]).toEqual([
      2 * N1.interet, 2 * N1.interet, { nature: 'interetPaye', montant: 2 * N1.interet, creancier: PRETEUR }, 2 * N1.interet, { montant: N1.cout - N1.minimum - 500, creancier: PRETEUR, impayes: 0, facteur: 2 },
    ]);
  });

  it('01-02 Expansée et endettée : l’Expansion suspendue, l’intérêt du niveau réel, rétablie au solde (l.11)', () => {
    const banc = monter({ meneur: N1.cout + N2.cout + N2.interet });
    expansee(banc);
    clore(banc);
    evenement(banc, 'faillite-de-fixture');
    const suspendue = [batis(banc), entreprise(banc)?.dette?.niveauSuspendu, interetDu(banc.getState(), ref(banc))];
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: RESTE });
    expect([suspendue, batis(banc), entreprise(banc)?.dette]).toEqual([[[[ENTREPRISE, 2]], true, N2.interet], [[ENTREPRISE, 2]], undefined]);
  });

  it('01-02 Expansée et endettée : les Sources sont celles du niveau inférieur jusqu’au solde (l.11)', () => {
    const banc = monter({ meneur: 2 * N1.cout + N1.interet }, [], { meneur: rentier() });
    fonderSourcee(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N1.cout - RESTE]], creancier: PRETEUR, sourceId: S_ALTERNE });
    pratiquer(banc.getState, MENEUR, SALAIRE);
    const deuxieme = sources(banc);
    clore(banc);
    evenement(banc, 'faillite-de-fixture');
    const suspendue = sources(banc);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: RESTE });
    expect([suspendue, sources(banc)]).toEqual([[[S_OR, 'or', 2], [S_BRONZE, 'bronze', 1], [S_ALTERNE, 'or', 3]], deuxieme]);
  });

  it('01-02 Expansée sans dette : le niveau est perdu, sans retour (M27) ; sans Expansion : niveau 0, l’Entreprise et sa dette restent (l.11)', () => {
    const sansDette = monter({ meneur: N1.cout + N2.cout });
    fonder(sansDette, [[MENEUR, N1.cout]]);
    pratiquer(sansDette.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.cout]] });
    clore(sansDette);
    evenement(sansDette, 'faillite-de-fixture');
    const sansExpansion = monter({ meneur: 2400 });
    fonder(sansExpansion, [[MENEUR, N1.minimum]]);
    clore(sansExpansion);
    evenement(sansExpansion, 'faillite-de-fixture');
    expect([batis(sansDette), entreprise(sansDette), batis(sansExpansion), entreprise(sansExpansion)?.dette, interetDu(sansExpansion.getState(), ref(sansExpansion))]).toEqual([
      [[ENTREPRISE, 1]], { investi: { [MENEUR]: N1.cout + N2.cout } }, [[ENTREPRISE, undefined]], { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 0 }, N1.interet,
    ]);
  });

  it('52-54 : la dernière Expansion cédée contre le solde de la dette ; sans Expansion, rien n’est offert (l.71)', () => {
    const banc = monter({ meneur: N1.cout + N2.cout + N2.interet });
    expansee(banc);
    clore(banc);
    const bourseAvant = bourse(banc, MENEUR);
    evenement(banc, 'scission-de-fixture', repond('oui'));
    const seule = monter({ meneur: 2400 });
    fonder(seule, [[MENEUR, N1.minimum]]);
    clore(seule);
    const etapes = evenement(seule, 'scission-de-fixture', repond('oui'));
    expect([batis(banc), entreprise(banc)?.dette, bourse(banc, MENEUR), etapes.some((e) => e.kind === 'choixDeFlux'), entreprise(seule)?.dette?.montant]).toEqual([
      [[ENTREPRISE, 1]], undefined, bourseAvant, false, N1.cout - N1.minimum,
    ]);
  });

  it('70-72 : le tireur développe malgré la dette, sans Activité, l’offre consommée ; son co-investisseur reste refusé (l.95)', () => {
    const banc = monter({ meneur: 4800, associe: 4800 });
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, N1.minimum], [ASSOCIE, N1.minimum]], creancier: PRETEUR });
    for (const id of [MENEUR, ASSOCIE]) pratiquer(banc.getState, id, SALAIRE);
    clore(banc);
    evenement(banc, 'fusion-de-fixture');
    pratiquer(banc.getState, ASSOCIE, DEVELOPPER, { apports: [[ASSOCIE, N2.minimum]], creancier: PRETEUR });
    const associe = [refusDuChoix(banc.getState(), 'interlude', 'activite', DEVELOPPER, ASSOCIE), batis(banc)];
    const avant = restantes(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.minimum]], creancier: PRETEUR });
    expect([associe, batis(banc), restantes(banc), entreprise(banc)?.dette?.montant, offreDe(banc.getState(), MENEUR, DEVELOPPER)]).toEqual([
      [{ motif: 'detteEnCours' }, [[ENTREPRISE, 1]]], [[ENTREPRISE, 2]], avant, N1.cout - 2 * N1.minimum + N2.cout - N2.minimum, -1,
    ]);
  });

  it('82-85 : des Revenus par une Source tout de suite, hors budget, à 0 Activité ; ceux de la carrière restent refusés (l.119)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'autonome-de-fixture');
    while (restantes(banc) > 0) pratiquer(banc.getState, MENEUR, SALAIRE);
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    const carriere = refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, MENEUR) !== null;
    const salaires = banc.getState().interlude!.perHero[MENEUR].revenueBrass ?? 0;
    const { st } = gagner(banc, S_OR);
    expect([carriere, st.didRevenus, (st.revenueBrass ?? 0) - salaires, st.left, offreDe(banc.getState(), MENEUR, revenus(banc), { sourceId: S_OR })]).toEqual([true, true, 480, 0, -1]);
  });

  it('73-75 : une Source au choix +1 jusqu’à la clôture ; 89-91 : +1 durable, gardé aux interludes suivants (l.107, l.127)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    const source = (id: string): ChoisitCle => (e) => (e.kind === 'choixDeLEntreprise' ? id : undefined);
    evenement(banc, 'client-de-fixture', source(S_OR));
    const client = sources(banc);
    clore(banc);
    const apresLaCloture = [sources(banc), entreprise(banc)?.relevesDeStatut];
    evenement(banc, 'profits-de-fixture', source(S_BRONZE));
    clore(banc);
    rouvrir(banc);
    expect([client, apresLaCloture, sources(banc), entreprise(banc)?.relevesDeStatut]).toEqual([
      [[S_OR, 'or', 3], [S_BRONZE, 'bronze', 1], [S_ALTERNE, 'or', 3]],
      [[[S_OR, 'or', 2], [S_BRONZE, 'bronze', 1], [S_ALTERNE, 'or', 3]], undefined],
      [[S_OR, 'or', 2], [S_BRONZE, 'bronze', 2], [S_ALTERNE, 'or', 3]], [{ source: S_BRONZE, standing: 1, jusqua: 'durable' }],
    ]);
  });

  it('98-100 : le rachat demande l’accord de chaque investisseur, un refus suffit ; accepté, le double du coût partagé au prorata (M26, l.139)', () => {
    const banc = monter({ meneur: 2400, associe: 2400 });
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, 700], [ASSOCIE, 500]] });
    clore(banc);
    const vote = (associe: 'oui' | 'non'): ChoisitCle => (e) => (e.kind === 'volontaireDeFlux' ? (e.actorId === ASSOCIE ? associe : 'oui') : undefined);
    const votants = evenement(banc, 'rachat-de-fixture', vote('non')).filter((e) => e.kind === 'volontaireDeFlux').map((e) => e.actorId);
    const refuse = [batis(banc), entreprise(banc)];
    clore(banc);
    const avant = [bourse(banc, MENEUR), bourse(banc, ASSOCIE)];
    evenement(banc, 'rachat-de-fixture', vote('oui'));
    expect([votants, refuse, batis(banc), banc.getState().entreprises, [bourse(banc, MENEUR) - avant[0], bourse(banc, ASSOCIE) - avant[1]]]).toEqual([
      [MENEUR, ASSOCIE], [[[ENTREPRISE, 1]], { investi: { [MENEUR]: 700, [ASSOCIE]: 500 } }], [], {}, [1400, 1000],
    ]);
  });

  it('la sauvegarde rouvre les champs neufs : facteur et suspension de la dette, période, relevés, prises, Source inventée, modificateur de gain', () => {
    const banc = monter({ meneur: 2 * N1.cout + N1.interet }, [], { meneur: rentier() });
    fonderSourcee(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N1.cout - RESTE]], creancier: PRETEUR, sourceId: S_ALTERNE });
    for (const [id, choix] of [['faillite-de-fixture'], ['inflation-de-fixture'], ['profits-de-fixture', S_OR], ['renovation-de-fixture'], ['innovation-de-fixture']] as const) {
      pratiquer(banc.getState, MENEUR, SALAIRE);
      clore(banc);
      evenement(banc, id, (e) => (e.kind === 'choixDeLEntreprise' ? choix : undefined));
    }
    gagner(banc, S_OR);
    pratiquer(banc.getState, MENEUR, SALAIRE);
    clore(banc);
    evenement(banc, 'recession-de-fixture');
    const cat = banc.getState().catalogue;
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), 'x')), null, cat);
    if (typeof lue === 'string') throw new Error(`save refusée : ${JSON.stringify(lue)}`);
    const rechargee = Object.values(chargerLaSave(lue, cat).etat.entreprises)[0];
    expect([Object.keys(rechargee).sort(), Object.keys(rechargee.dette ?? {}).sort(), rechargee]).toEqual([
      ['dernieresPrises', 'dette', 'investi', 'modDeGain', 'periode', 'relevesChoisis', 'relevesDeStatut', 'sourcesInventees'],
      ['creancier', 'facteur', 'impayes', 'montant', 'niveauSuspendu'], entreprise(banc),
    ]);
  });

  it('M28 au travail : le Test de gain d’un membre par une Source rénovée est à +10 (l.67)', () => {
    const cible = (renovee: boolean) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
      fonderSourcee(banc);
      clore(banc);
      evenement(banc, renovee ? 'renovation-de-fixture' : 'sans-effet-de-fixture');
      clore(banc);
      return travailler(banc)?.cible ?? 0;
    };
    expect(cible(true) - cible(false)).toBe(10);
  });

  it('le ravitaillement et le repos d’une Entreprise suivent son niveau effectif : suspendu à la dette (01-02), prêté (79-81) (l.11, l.115)', () => {
    const lieu = (banc: Banc) => banc.getState().worldMap!.places[0];
    const repos = (banc: Banc) => {
      const etablissement = garanti(lieu(banc).services?.[0], RAVITAILLEUSE, 'Entreprise ravitailleuse, seul établissement du lieu').id;
      return serviceDuLieu(meneur(banc), { lieu: lieu(banc).id, etablissement }, banc.getState()).nuit.quality;
    };
    const ravitaillement = (banc: Banc) => [ravitaillementDuLieu(lieu(banc), conditionCtxDe(banc.getState()).monde!), repos(banc)];
    const banc = monter({ meneur: N1.cout + N2.cout + N2.interet });
    fonder(banc, [[MENEUR, N1.cout]], RAVITAILLEUSE);
    const premier = ravitaillement(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.cout - RESTE]], creancier: PRETEUR });
    pratiquer(banc.getState, MENEUR, SALAIRE);
    const deuxieme = ravitaillement(banc);
    clore(banc);
    evenement(banc, 'faillite-de-fixture');
    const suspendu = ravitaillement(banc);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: RESTE });
    const solde = ravitaillement(banc);
    const seul = monter({ meneur: N1.cout });
    fonder(seul, [[MENEUR, N1.cout]], RAVITAILLEUSE);
    clore(seul);
    evenement(seul, 'expansion-de-fixture');
    expect([premier, deuxieme, suspendu, solde, ravitaillement(seul)]).toEqual([[1, 'normale'], [2, 'grande'], [1, 'normale'], [2, 'grande'], [2, 'grande']]);
  });
});

describe('les Événements des sortes et leurs suites (ADE3 10-19)', () => {
  /** Les étapes jouées de `kind`. */
  const de = (etapes: CascadeStep[], kind: string) => etapes.filter((e) => e.kind === kind);
  /** Les dés du monde jetés pour le mécène de fixture. */
  const desDuMecene = (etapes: CascadeStep[]) => de(etapes, 'operationsDuMondeDe').length;
  /** Le choix de l'Entreprise tranché `cle`. */
  const choisit = (cle: string): ChoisitCle => (e) => (e.kind === 'choixDeLEntreprise' ? cle : undefined);
  /** Les Sources de l'Entreprise du meneur que voit `heroId` (aucun : la lecture sans héros). */
  const sourcesPour = (banc: Banc, heroId?: string) => sourcesDeLEntreprise(banc.getState(), ref(banc), heroId).map((x) => [x.id, x.statut.tier, x.statut.standing]);
  /** Le meneur et l'associé fondent l'Entreprise à Sources à parts égales, sans dette. */
  const fonderAPlusieurs = (banc: Banc) => pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(SOURCEE), apports: [[MENEUR, N1.cout / 2], [ASSOCIE, N1.cout / 2]] });
  const mort = (banc: Banc, id: string) => banc.setState((s) => ({ party: s.party.map((h) => (h.id === id ? { ...h, dead: true } : h)) }));
  /** L'associé fonde seul une Bande, à tout son coût. */
  const fonderLaBande = (banc: Banc) => pratiquer(banc.getState, ASSOCIE, FONDER, { batiment: sorte(BANDE), apports: [[ASSOCIE, 1200]] });

  it('une suite de l’interlude suivant se joue une fois, à son ouverture, après le régional et avant l’Événement du premier héros (ADE3 11 l.27)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'penurie-de-fixture');
    const gardee = entreprise(banc)?.suites;
    clore(banc);
    const etapes = tirer(banc, {}, repond('oui'));
    const rang = (k: (e: CascadeStep) => boolean) => etapes.findIndex(k);
    const ordre = [
      rang((e) => e.kind === 'evenementRegional'), rang((e) => e.kind === 'suiteDEvenement'), rang((e) => e.kind === 'choixDeFlux'),
      rang((e) => e.actorId === MENEUR && e.kind === 'tableDEvenement'),
    ];
    const posee = entreprise(banc)?.periode?.map((x) => [x.op.op, x.op.source, x.jusqua]);
    clore(banc);
    const ensuite = de(tirer(banc, {}), 'suiteDEvenement').length;
    expect([gardee, ordre.slice(1).every((n, i) => n > ordre[i]), de(etapes, 'suiteDEvenement').map((e) => e.actorId), posee, ensuite]).toEqual([
      [{ rangee: 'approvisionnement-de-fixture', heroId: MENEUR, moment: 'interludeSuivant' }], true, [MENEUR],
      [['revenusDIntermede', 'approvisionnement-de-fixture', 'cloture']], 0,
    ]);
  });

  it('le porteur d’une suite : son tireur mort, l’investisseur du palier la joue ; à `duTireur`, elle tombe avec lui (R11.4)', () => {
    const suiteSansTireur = (id: string) => {
      const banc = monter({ meneur: N1.cout, associe: N1.cout }, [], { meneur: rentier() });
      fonderAPlusieurs(banc);
      clore(banc);
      evenement(banc, id);
      clore(banc);
      mort(banc, MENEUR);
      const etapes = tirer(banc, {}, repond('oui'));
      return [de(etapes, 'suiteDEvenement').map((e) => e.actorId), entreprise(banc, ASSOCIE)?.suites, (entreprise(banc, ASSOCIE)?.periode ?? []).map((x) => x.op.source)];
    };
    expect([suiteSansTireur('penurie-de-fixture'), suiteSansTireur('gros-coup-de-fixture')]).toEqual([
      [[ASSOCIE], undefined, ['approvisionnement-de-fixture']], [[], undefined, []],
    ]);
  });

  it('le mécène (ADE3 18 l.31) : aucun d10 sur son propre tirage, un seul ensuite, AE2 deux fois donne une suite ; 3-7 la garde, 1-2 la lève', () => {
    const banc = monter({ meneur: N1.cout, associe: 2400 }, [], { meneur: rentier() });
    fonderSourcee(banc);
    fonderLaBande(banc);
    clore(banc);
    const premier = desDuMecene(evenement(banc, 'admirateur-de-fixture', undefined, { deDuMonde: 5 }));
    clore(banc);
    const second = evenement(banc, 'admirateur-de-fixture', undefined, { deDuMonde: 5 });
    const suites = entreprise(banc)?.suites;
    clore(banc);
    const deux = tirer(banc, { [MENEUR]: [EVENEMENTS, rangee('sans-effet-de-fixture')], [ASSOCIE]: [EVENEMENTS, rangee('sans-effet-de-fixture')] }, undefined, { deDuMonde: 1 });
    const levee = entreprise(banc)?.suites;
    clore(banc);
    const apres = desDuMecene(evenement(banc, 'sans-effet-de-fixture', undefined, { deDuMonde: 9 }));
    expect([premier, desDuMecene(second), suites, desDuMecene(deux), levee, apres]).toEqual([
      0, 1, [{ rangee: 'mecene-suite-de-fixture', apres: EVENEMENTS }], 1, undefined, 0,
    ]);
  });

  it('le mécène généreux (8-10) double le travail par une Source jusqu’à la fin de l’aventure, contre une Faveur Mineure (M32, ADE3 18 l.31)', () => {
    const gainAuTravail = (jet: number) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
      fonderSourcee(banc);
      clore(banc);
      evenement(banc, 'admirateur-de-fixture');
      clore(banc);
      evenement(banc, 'sans-effet-de-fixture', undefined, { deDuMonde: jet });
      clore(banc);
      const avant = bourse(banc, MENEUR);
      travailler(banc);
      return [toBrass(bourseOf(garanti(porteurParId(banc.getState(), MENEUR), MENEUR, 'meneur au travail'))) - avant, faveurs(banc).map(([, level]) => level)] as const;
    };
    const [[simple, sansFaveur], [double, avecFaveur]] = [gainAuTravail(5), gainAuTravail(9)];
    expect([simple > 0, double, sansFaveur, avecFaveur]).toEqual([true, 2 * simple, [], ['mineure']]);
  });

  it('le prix d’un choix lu sur l’Entreprise du payeur : bourse vide, 21-23 dépense l’Activité et la charité ne pose rien ; pleine, la somme exacte (R10.B3)', () => {
    const jouer = (id: string, enBourse: number) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
      fonder(banc, [[MENEUR, N1.cout]]);
      clore(banc);
      verserEnBourse(banc.getState, banc.setState, MENEUR, fromBrass(enBourse));
      const avant = bourse(banc, MENEUR);
      const offerts = de(evenement(banc, id, repond('oui')), 'choixDeFlux').length;
      return [offerts, avant - bourse(banc, MENEUR), 3 - restantes(banc), meneur(banc).activeEffects?.some((e) => e.penalitesDeStatutIgnorees) ?? false];
    };
    expect([jouer('auditeurs-de-fixture', 0), jouer('auditeurs-de-fixture', 1000), jouer('charite-de-fixture', 0), jouer('charite-de-fixture', 1000)]).toEqual([
      [0, 0, 1, false], [1, N1.cout / 10, 0, false], [0, 0, 0, false], [1, N1.interet, 0, true],
    ]);
  });

  it('la charité ignore la ligne de Statut négative d’un Test social jusqu’à l’interlude suivant (ADE3 17 l.33)', () => {
    const ligne = (charite: boolean) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
      fonder(banc, [[MENEUR, N1.cout]]);
      clore(banc);
      verserEnBourse(banc.getState, banc.setState, MENEUR, fromBrass(1000));
      evenement(banc, charite ? 'charite-de-fixture' : 'sans-effet-de-fixture', repond('oui'));
      clore(banc);
      mort(banc, ASSOCIE);
      const statutDuTest = () => {
        runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'ragot' }, difficulty: 'intermediaire', noSupport: true, vsStatus: statut('or', 1) }, EMPTY_FLOW, EMPTY_FLOW));
        const valeur = ligneDe(testOuvert(banc.getState())!.mods, refDeRegle('statut'))?.value;
        banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
        banc.getState().jetValider('cascade');
        return valeur;
      };
      const pendant = statutDuTest();
      rouvrir(banc);
      return [pendant, statutDuTest()];
    };
    expect([ligne(false), ligne(true)]).toEqual([[-10, -10], [0, -10]]);
  });

  it('une Source du niveau suivant pour le seul tireur, purgée à la clôture ; une Source fixe pour tous, à son libellé, purgée à l’aventure (ADE3 17 l.37 ; ADE3 14 l.37)', () => {
    const banc = monter({ meneur: N1.cout, associe: N1.cout }, [], { meneur: rentier() });
    fonderAPlusieurs(banc);
    clore(banc);
    evenement(banc, 'maitre-absent-de-fixture', choisit(S_BRONZE));
    const suivant = [sourcesPour(banc, MENEUR), sourcesPour(banc, ASSOCIE), sourcesPour(banc)];
    clore(banc);
    const clos = sourcesPour(banc, MENEUR);
    evenement(banc, 'tournoi-de-fixture');
    const tournoi = sourcesDeLEntreprise(banc.getState(), ref(banc)).find((x) => x.id === S_TOURNOI);
    clore(banc);
    const apresLaCloture = sourcesPour(banc, ASSOCIE).some(([id]) => id === S_TOURNOI);
    rouvrir(banc);
    const base = [[S_OR, 'or', 2], [S_BRONZE, 'bronze', 1], [S_ALTERNE, 'or', 3]];
    expect([suivant, clos, [tournoi?.label, tournoi?.statut], apresLaCloture, sourcesPour(banc, ASSOCIE)]).toEqual([
      [[[S_OR, 'or', 2], [S_BRONZE, 'argent', 1], [S_ALTERNE, 'or', 3]], base, base], base, ['Tournoi de fixture', statut('or', 2)], true, base,
    ]);
  });

  it('`uneFois` : une seule prise par une Source de l’Entreprise ; `toutes` : les autres Activités refusées (ADE3 12 l.39 ; ADE3 11 l.29)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'gros-coup-de-fixture');
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    const avant = valeursDeLaSource(banc).find(([v]) => v === S_OR)?.[1];
    gagner(banc, S_OR);
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    const apres = valeursDeLaSource(banc).filter(([v]) => v !== null).map(([, refus]) => refus !== null);
    clore(banc);
    rouvrir(banc);
    const exigeant = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(exigeant);
    clore(exigeant);
    evenement(exigeant, 'client-exigeant-de-fixture', repond('oui'));
    expect([avant, apres, refusDuChoix(exigeant.getState(), 'interlude', 'activite', SALAIRE, MENEUR), offreDe(exigeant.getState(), MENEUR, revenus(exigeant)) >= 0]).toEqual([
      null, [true, true, true], { motif: 'revenusObliges', qui: 'Meneur' }, true,
    ]);
  });

  it('le devoir de l’Elfe (R11.1) : trois semaines, rien ne lui est demandé ; une semaine sans devoir, l’obligation et l’offre', () => {
    const exigence = (semaines: number) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: { ...rentier(), species: 'hauts-elfes' } });
      fonderSourcee(banc);
      clore(banc);
      const etapes = evenement(banc, 'client-exigeant-de-fixture', repond('oui'), { semaines });
      const mods = (banc.getState().interlude!.perHero[MENEUR].modificateurs ?? []).map((m) => m.op);
      return [banc.getState().interlude!.perHero[MENEUR].elfDuty ?? false, de(etapes, 'choixDeFlux').length, mods];
    };
    expect([exigence(3), exigence(1)]).toEqual([[true, 0, []], [false, 1, ['revenusObliges', 'activiteOfferte']]]);
  });

  it('Exténué au début de la prochaine aventure : rien pendant l’interlude, posé à sa clôture (ADE3 12 l.35)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'riposte-de-fixture', repond('oui'));
    const pendant = hasCondition(meneur(banc), 'extenue');
    clore(banc);
    expect([pendant, hasCondition(meneur(banc), 'extenue')]).toEqual([false, true]);
  });

  it('la Faveur rabaissée (ADE3 16 l.31) : importante → majeure, mineure acquittée, au choix entre deux, et celle d’un co-investisseur au créancier', () => {
    const rabaisser = (dues: [string, 'mineure' | 'majeure' | 'importante', string][], choix?: number) => {
      const banc = monter({ meneur: N1.cout, associe: N1.cout });
      pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, N1.minimum], [ASSOCIE, N1.minimum]], creancier: PRETEUR });
      clore(banc);
      for (const [id, level, owedTo] of dues) banc.getState().accorderLaFaveur(id, level, owedTo, owedTo, 'due');
      const cible = choix === undefined ? undefined : banc.getState().favors[choix].id;
      const etapes = evenement(banc, 'dette-acquittee-de-fixture', cible === undefined ? undefined : choisit(cible));
      return [de(etapes, 'choixDeLEntreprise').map((e) => (e.options ?? []).length), faveurs(banc)];
    };
    expect([
      rabaisser([[MENEUR, 'importante', 'Comte']]), rabaisser([[MENEUR, 'mineure', 'Comte']]),
      rabaisser([[MENEUR, 'majeure', 'Comte'], [MENEUR, 'mineure', 'Baron']], 0),
      rabaisser([[ASSOCIE, 'majeure', PRETEUR], [ASSOCIE, 'mineure', 'Baron']]),
    ]).toEqual([
      [[], [[MENEUR, 'majeure', 'Comte']]], [[], []],
      [[2], [[MENEUR, 'mineure', 'Comte'], [MENEUR, 'mineure', 'Baron']]],
      [[], [[ASSOCIE, 'mineure', PRETEUR], [ASSOCIE, 'mineure', 'Baron']]],
    ]);
  });

  it('les exclusions de la Bande (ADE3 12 l.53-57) : sa rangée gardée joue l’Événement alternatif 1 de sa sorte ; une autre sorte, l’effet de la rangée', () => {
    const garde = (id: string) => {
      const banc = monter({ meneur: 2400 });
      fonder(banc, [[MENEUR, N1.cout]], id);
      clore(banc);
      evenement(banc, 'garde-de-fixture');
      return [entreprise(banc)?.modDeGain, 3 - restantes(banc)];
    };
    expect([garde(BANDE), garde(ENTREPRISE)]).toEqual([[{ mod: 5, rangee: 'bande-ae1-de-fixture' }, 0], [undefined, 1]]);
  });

  it('la sauvegarde rouvre une suite de chaque forme et une Source inventée bornée (R10.C4)', () => {
    const banc = monter({ meneur: N1.cout, associe: 2400 }, [], { meneur: rentier() });
    fonderSourcee(banc);
    fonderLaBande(banc);
    clore(banc);
    evenement(banc, 'admirateur-de-fixture');
    clore(banc);
    tirer(banc, { [MENEUR]: [EVENEMENTS, rangee('penurie-de-fixture')], [ASSOCIE]: [EVENEMENTS, rangee('tournoi-de-fixture')] }, undefined, { deDuMonde: 5 });
    clore(banc);
    const cat = banc.getState().catalogue;
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), 'x')), null, cat);
    if (typeof lue === 'string') throw new Error(`save refusée : ${JSON.stringify(lue)}`);
    const rechargees = chargerLaSave(lue, cat).etat.entreprises;
    expect([entreprise(banc)?.suites?.length, entreprise(banc, ASSOCIE)?.sourcesInventees?.[0]?.jusqua, rechargees]).toEqual([2, 'aventure', banc.getState().entreprises]);
  });
});
