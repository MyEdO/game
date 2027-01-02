/**
 * LE CEREVIS (#1279 S3) — la famille (9) du socle : UN SEUL DÉ, DEUX LECTURES, chacune sa conséquence.
 *
 * Verbatim `NADJ 61 l.9` : « à chaque tour de Cerevis, chaque joueur effectue un Test combiné
 * d'**Initiative** et de **Pari Accessible (+20)**. Le joueur qui a obtenu le moins de DR à son Test
 * de **Pari** perd le tour, et doit marquer une chouette. En cas d'échec du Test d'Initiative, le
 * joueur utilise accidentellement le nom correct d'une des cartes et doit prendre une grosse gorgée.
 * Pour chaque 3 Tests d'Initiative auxquels vous échouez et pour chaque 2 chouettes que vous effacez,
 * faites un Test de **Résistance à l'alcool Intermédiaire (+0)**. »
 * Verbatim `NADJ 61 l.7` : « chaque chouette est effacé lorsque le joueur boit une demi-chope de bière ».
 * `LDB 12 l.202-208` (Tests Combinés) : « Faire un seul Test, en comparant donc un unique jet de
 * pourcentage avec la valeur de ces deux Compétences. »
 *
 * NADJ 61 l.7-9.
 */
import { alcoholFailures, tableauDIvresse } from '../engine/passifsDIvresse';
import { effectiveChar } from '../engine/characteristics';
import { d100, makeRNG } from '../engine/dice';
import { isDrunk } from '../engine/drunkenness';
import { nomDe } from '../engine/nom';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { bestForcedRoll, evaluateTest, cibleDuTest, jetPose } from '../engine/tests';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { findTavernGameById } from '../engine/tavernGame';
import { bibliothequeDe, collectionDuCatalogue, composer } from '../data/schemas/catalogue/catalogue';
import { effectiveTarget } from './libellesDeJet';
import { testValue } from '../engine/skills';
import { poserLEtat } from '../engine/poseDesEtats';
import { closeSequenceRound, sequenceAbandonEtatOf } from './sequenceCore';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { jetsEnVue } from './jetsEnVue';
import { modalOwnerOf } from './modalArbiter';
import { snapshotSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { type EtatDeFamille, type MancheClose } from './sequenceContract';
import { TAVERN_SEQUENCE } from './tavernFlow';
import { TAVERN_ROUND_KIND } from './taverne/genres';
import { type TavernPayload, type TavernCombinedState, HABITUE } from './taverne/partie';
import { mancheDeTaverneClose } from './mancheDeTaverne.testkit';
import { fixtureText } from '../i18n/fixtureText';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { issueEntiere } from './jetDeLEtape';
import { garanti } from '../lib/garanti';
import { pnjAuProfil } from './monde/sceneNpc';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { redigerLEntree } from '../hote/journal';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ desFixes: true }); });

/** L'adversaire au profil standard, nommé comme `jouerALaTaverne` le nomme (`opponentActor.label`). */
const NOM_HABITUE = nomDe(pnjAuProfil('humain', HABITUE)!);

const get = () => banc.getState();
/** L'entrée d'une gorgée de cérévis (NADJ 61 l.9). */
const estUneGorgee = (e: EntreeDuJournal): boolean => e.sorte === 'compte' && e.compte.flux === 'jeuDeTaverne' && e.compte.quoi === 'gorgee';
const CEREVIS = findTavernGameById('cerevis')!;
const OPPONENT = 40;
const RESISTANCE_A_L_ALCOOL = { id: 'resistance-a-l-alcool' } as const;

function seul(): Combatant {
  const a = tousLesHerosDeScenario(idsDeTest)[0] as Combatant;
  banc.setState({ battle: null, party: [a], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  return get().party[0];
}

/** Partie en cours, avec le compte que la table lui donne. Les MARQUES sont l'accumulateur du socle
 *  (`cumuls`), les échecs et effacements la charge utile du jeu. */
function partie(challengerId: string, etat?: Partial<TavernCombinedState>, marks?: Record<string, number>): EtatDeFamille<typeof TAVERN_SEQUENCE> {
  return {
    definition: TAVERN_SEQUENCE, manche: 2, cumuls: { ...marks },
    parametres: { combined: structuredClone(CEREVIS.combined!) },
    chargeUtile: {
      gameId: 'cerevis', challengerId, opponentValue: OPPONENT, opponentName: NOM_HABITUE, stakeBrass: 0,
      combined: { echecs: { joueur: 0, adversaire: 0 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1, ...etat },
    },
  };
}

/** Tour CLOS : une rangée par camp (cible POSÉE, dé POSÉ). Le dé d'un camp est le SEUL de son camp, la seconde lecture,
 *  à l'Initiative Accessible du camp, se fait dessus. NADJ 61 l.9 */
function tour(actorId: string, mien: { roll: number; target: number; sl: number }, sien: { roll: number; sl: number }): MancheClose {
  const joueur = garanti(get().party.find((h) => h.id === actorId), actorId, 'joueur');
  const camp = (id: string, { roll, target, sl }: { roll: number; target: number; sl: number }, initiative: number) => ({
    id, base: target,
    jet: { roll, target, sl: drFixe(sl), success: evaluateTest(roll, cibleDuTest(target)).success, secondeLecture: jetPose(evaluateTest(roll, cibleDuTest(initiative, 'accessible'))) },
  });
  return mancheDeTaverneClose(fixtureText('cerevis'), { gameId: 'cerevis', opponentName: NOM_HABITUE, stakeBrass: 0 }, 2, 'accessible',
    [camp(actorId, mien, testValue(joueur, { characteristic: 'initiative' })), camp(HABITUE, { ...sien, target: OPPONENT + 20 }, OPPONENT)]);
}

/** Le compte tenu par la partie en cours. */
const compte = (): TavernCombinedState => (get().sequence!.chargeUtile as TavernPayload).combined!;
/** Les MARQUES par camp, là où le socle les tient. */
const marques = (): Record<string, number> => get().sequence!.cumuls;

function ouvrirLeDuel(combined: Partial<TavernCombinedState>, coop = false): [Combatant, Combatant] {
  const [a, b] = tousLesHerosDeScenario(idsDeTest).slice(0, 2) as [Combatant, Combatant];
  a.characteristics.initiative = 22;
  a.characteristics.endurance = 18;
  a.skills = [{ ...RESISTANCE_A_L_ALCOOL, characteristic: 'endurance', advances: 12 }];
  b.characteristics.initiative = 27;
  b.characteristics.endurance = 61;
  b.skills = [{ ...RESISTANCE_A_L_ALCOOL, characteristic: 'endurance', advances: 9 }];
  banc.setState({
    party: [a, b],
    ...(coop ? { net: { ...initialNet(), mode: 'hote', slots: [0, 1, 0, 0], ownership: { [b.id]: 1 } } } : {}),
  });
  get().jouerALaTaverne(a.id, { gameId: 'cerevis', opponent: { nature: 'heros', id: b.id } });
  const seq = get().sequence as EtatDeFamille<typeof TAVERN_SEQUENCE>;
  banc.setState({ sequence: { ...seq, chargeUtile: {
    ...seq.chargeUtile,
    combined: { echecs: { joueur: 0, adversaire: 0 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1, ...combined },
  } } });
  return [a, b];
}

function etapeCourante(): CascadeStep {
  const cascade = get().pendingCascade!;
  return cascade.participants[cascade.cursor];
}

function poserLeDe(flux: 'cascade' | 'cascadeEnBande', id: string, de: number, siege = 0): void {
  expect(appliquerLIntentionDUnSiege(get, siege, 'jetLancer', [flux, id])).toBe('appliquee');
  expect(appliquerLIntentionDUnSiege(get, siege, 'jetImposerLeResultat', [flux, de, id])).toBe('appliquee');
}

function jouerLeTour(a: Combatant, b: Combatant, des: [number, number], siegeAdverse = 0): void {
  poserLeDe('cascadeEnBande', a.id, des[0]);
  poserLeDe('cascadeEnBande', b.id, des[1], siegeAdverse);
  const jetee = etapeCourante();
  expect(jetee.participants?.map((r) => r.result?.roll)).toEqual(des);
  get().jetValider('cascade');
  const p = get().pendingCascade;
  if (siegeAdverse && p?.participants[p.cursor]?.id === jetee.id) expect(appliquerLIntentionDUnSiege(get, siegeAdverse, 'jetValider', ['cascade']), 'l’autre siège renonce').toBe('appliquee');
}

const ivresseDesCamps = () => get().party.map(alcoholFailures);

function verifierTestDeBoisson(buveur: Combatant): CascadeStep {
  const etape = etapeCourante();
  const cible = testValue(buveur, { skill: RESISTANCE_A_L_ALCOOL });
  expect(etape).toMatchObject({
    kind: 'taverneBoisson', actorId: buveur.id, teste: { skill: RESISTANCE_A_L_ALCOOL },
    difficulty: 'intermediaire', base: cible, target: cible, result: null,
  });
  expect(jetsEnVue(get())).toMatchObject([{
    flux: 'cascade', sorte: 'simple', oppose: null,
    lignes: [{ qui: buveur.id, cible, reference: { genre: 'competence', ...RESISTANCE_A_L_ALCOOL }, etat: 'aJouer', jet: null }],
  }]);
  return etape;
}

beforeEach(() => {
  seedBattleRng(5);
  banc.setState({ battle: null, party: [], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
});

describe('Le Cerevis — la donnée porte la règle, et dit ce qui est maison', () => {
  it('Test combiné Initiative + Pari Accessible (+20), 3 échecs, 2 chouettes effacées, marque au perdant', () => {
    expect(CEREVIS.difficulty, '« Pari Accessible (+20) »').toBe('accessible');
    expect(CEREVIS.skill).toEqual({ id: 'pari' });
    expect(CEREVIS.combined?.second, '« un Test combiné d’Initiative et de… »').toEqual({ characteristic: 'initiative' });
    expect(CEREVIS.combined?.echecsParEcheance, '« Pour chaque 3 Tests d’Initiative auxquels vous échouez »').toBe(3);
    expect(CEREVIS.combined?.effacementsParEcheance, '« pour chaque 2 chouettes que vous effacez »').toBe(2);
    expect(CEREVIS.combined?.markLoser, '« Le joueur qui a obtenu le moins de DR […] doit marquer une chouette »').toBe(true);
    expect(CEREVIS.combined?.test).toEqual({ skill: RESISTANCE_A_L_ALCOOL, difficulty: 'intermediaire' });
    expect(CEREVIS.combined?.ops).toEqual([{ op: 'intoxicate' }]);
    // `NADJ 61 l.9` s'achève sur le Tableau Ivre : aucune fin de partie n'y est écrite. Le nombre
    // de tours vit donc en DONNÉE éditable, et ce test mesure qu'il y vit.
    expect(CEREVIS.combined?.tours, 'nombre de tours = donnée maison, jamais du RAW').toBe(6);
  });

  it('la partie s’ouvre sur le Test que la donnée déclare — Pari, à sa Difficulté propre', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'cerevis', opponent: { nature: 'profil', id: 'elfe-haut-et-sylvain' } });
    const step = get().pendingCascade!.participants[0];
    expect(step.kind).toBe(TAVERN_ROUND_KIND);
    expect(step.participants!.map((r) => r.difficulty), '« Pari Accessible (+20) », pas le repli Intermédiaire du jeu rapide').toEqual(['accessible', 'accessible']);
    expect(step.participants!.map((r) => r.teste)).toEqual([{ skill: { id: 'pari' } }, { skill: { id: 'pari' } }]);
  });

  /**
   * CE QUE LA FENÊTRE ANNONCE (#1279 Sf) : SES DEUX cibles. Le joueur ne doit pas découvrir le second
   * Test en le ratant — la seconde lecture est déclarée SUR l'étape, avant tout dé, et tranchée
   * ensuite sur le MÊME jet (`LDB 12 l.206` : « un unique jet de pourcentage »).
   */
  it('la fenêtre porte la SECONDE LECTURE (Initiative) dès l’ouverture, sur la MÊME cible que la clôture', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'cerevis', opponent: { nature: 'profil', id: 'elfe-haut-et-sylvain' } });
    const rangee = garanti(etapeCourante().participants?.find((r) => r.id === a.id), a.id, 'rangée du challenger');
    const attendue = effectiveTarget(get().party[0], { characteristic: 'initiative' }, 'accessible').target;
    expect(rangee.second, 'aucun second Test caché : la rangée le DIT').toEqual({
      label: 'Initiative',
      teste: { characteristic: 'initiative' },
      base: testValue(get().party[0], { characteristic: 'initiative' }),
      target: attendue,
      difficulty: 'accessible',
    });
    // Avant le dé, la seconde lecture n'annonce que sa cible : aucune issue n'est posée sur la rangée.
    expect(rangee.result).toBeNull();
  });

  it('héros CONTRE héros : CHAQUE rangée de la bande porte SA seconde lecture', () => {
    const [a, b] = tousLesHerosDeScenario(idsDeTest) as Combatant[];
    banc.setState({ battle: null, party: [a, b], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    get().jouerALaTaverne(a.id, { gameId: 'cerevis', opponent: { nature: 'heros', id: b.id } });
    const bande = get().pendingCascade!.participants[0];
    expect(bande.participants).toHaveLength(2);
    for (const r of bande.participants!) {
      const porteur = get().party.find((h) => h.id === r.id)!;
      expect(r.second, `la rangée de ${porteur.label} dit sa seconde cible`).toEqual({
        label: 'Initiative',
        teste: { characteristic: 'initiative' },
        base: testValue(porteur, { characteristic: 'initiative' }),
        target: effectiveTarget(porteur, { characteristic: 'initiative' }, 'accessible').target,
        difficulty: 'accessible',
      });
    }
  });
});

describe('Le Cerevis — les deux lectures du MÊME dé', () => {
  it('LA PREMIÈRE : le plus BAS DR au Pari prend la chouette — à égalité, personne', () => {
    const a = seul();
    banc.setState({ sequence: partie(a.id) });
    closeSequenceRound(get, banc.setState, tour(a.id, { roll: 20, target: 90, sl: 1 }, { roll: 20, sl: 4 }));
    expect(marques().joueur, 'le challenger a le moins de DR : la chouette est pour lui').toBe(1);
    expect(marques().adversaire ?? 0).toBe(0);

    banc.setState({ tavernGames: null, sequence: partie(a.id) });
    closeSequenceRound(get, banc.setState, tour(a.id, { roll: 20, target: 90, sl: 3 }, { roll: 20, sl: 3 }));
    expect(marques().joueur ?? 0, 'DR égaux : la source ne désigne personne').toBe(0);
    expect(marques().adversaire ?? 0).toBe(0);
  });

  /**
   * LA SECONDE lecture est faite sur LE MÊME dé (LDB 12 l.202-208) : le cas qui la PROUVE est le dé
   * qui tombe ENTRE les deux cibles — réussite au Pari, échec à l'Initiative. Un dé sous les deux
   * cibles ne discriminerait rien (les deux lectures réussissent).
   */
  it('LA SECONDE : le même dé, sous le Pari mais au-dessus de l’Initiative, coûte la gorgée', () => {
    const a = seul();
    const cibleInit = effectiveTarget(a, { characteristic: 'initiative' }, 'accessible').target;
    banc.setState({ sequence: partie(a.id) });
    // Dé ENTRE les deux cibles : le Pari passe (cible 95), l'Initiative lâche.
    closeSequenceRound(get, banc.setState, tour(a.id, { roll: cibleInit + 1, target: 95, sl: 5 }, { roll: 10, sl: 1 }));
    expect(compte().echecs.joueur, 'l’échec de la seconde lecture est compté').toBe(1);
    expect(get().journal.filter(estUneGorgee), 'la gorgée de qui a lâché le nom d’une carte').toEqual([
      { sorte: 'compte', compte: { flux: 'jeuDeTaverne', quoi: 'gorgee', joueur: { id: a.id, nom: a.label } } },
    ]);

    banc.setState({ tavernGames: null, journal: [], sequence: partie(a.id) });
    // Dé sous les DEUX cibles : rien à boire.
    closeSequenceRound(get, banc.setState, tour(a.id, { roll: Math.max(1, cibleInit - 5), target: 95, sl: 5 }, { roll: 10, sl: 1 }));
    expect(compte().echecs.joueur, 'les deux lectures réussissent').toBe(0);
    expect(get().journal.filter(estUneGorgee)).toEqual([]);
  });

  it.each([0, 1])('avec %i échec préalable, une gorgée compte sans ouvrir de Test', (avant) => {
    const [a, b] = ouvrirLeDuel({ echecs: { joueur: avant, adversaire: 0 } });
    jouerLeTour(a, b, [99, 1]);
    expect(compte().echecs).toEqual({ joueur: avant + 1, adversaire: 0 });
    expect(etapeCourante().kind).toBe('taverneEffacement');
    expect(ivresseDesCamps()).toEqual([0, 0]);
  });

  it('une rangée au Pari réussi et à l’Initiative ratée n’est pas réussie : la Résilience y est offerte, et son dé réussit les deux lectures (LDB 17 l.68 ; LDB 12 l.206)', () => {
    const [a] = ouvrirLeDuel({});
    const rangee = () => garanti(etapeCourante().participants?.find((r) => r.id === a.id), a.id, 'rangée du challenger');
    const { target, second } = rangee();
    const initiative = garanti(second, a.id, 'seconde lecture').target;
    expect(target, 'témoin : le Pari vise plus haut que l’Initiative').toBeGreaterThan(initiative + 1);
    poserLeDe('cascadeEnBande', a.id, initiative + 1);
    expect(rangee().result, 'le Pari réussit').toMatchObject({ success: true });
    expect(issueEntiere(rangee()), 'l’Initiative ratée défait le Test combiné').toMatchObject({ success: false });
    banc.setState({ party: get().party.map((h) => (h.id === a.id ? { ...h, resilience: 1 } : h)) });
    expect(appliquerLIntentionDUnSiege(get, 0, 'jetForcerLaReussite', ['cascadeEnBande', a.id])).toBe('appliquee');
    expect(rangee().result).toMatchObject({ roll: bestForcedRoll(initiative) });
    expect(issueEntiere(rangee())).toMatchObject({ success: true });
    get().jetImposerLeResultat('cascadeEnBande', initiative + 1, a.id);
    expect(rangee().result, 'le dé choisi qui rate l’Initiative est refusé').toMatchObject({ roll: bestForcedRoll(initiative) });
    get().jetImposerLeResultat('cascadeEnBande', initiative, a.id);
    expect(rangee().result).toMatchObject({ roll: initiative });
    expect(issueEntiere(rangee())).toMatchObject({ success: true });
  });

  it.each([
    { phase: 'après les dés posés', bilan: false },
    { phase: 'au bilan de Tout résoudre', bilan: true },
  ])('$phase, l’abandon ne permet pas de sauter le Test d’alcool engagé', ({ bilan }) => {
    const [a, b] = ouvrirLeDuel({ echecs: { joueur: 2, adversaire: 0 } });
    poserLeDe('cascadeEnBande', a.id, 99);
    poserLeDe('cascadeEnBande', b.id, 1);
    expect(etapeCourante().participants?.map((r) => r.result?.roll)).toEqual([99, 1]);
    if (bilan) get().jetLancer('cascade');
    const cascade = get().pendingCascade!;
    expect(cascade.cursor).toBe(bilan ? cascade.participants.length : 0);
    expect(compte().echecs.joueur).toBe(2);

    expect(sequenceAbandonEtatOf(get)?.refus).toBeTruthy();
    expect(appliquerLIntentionDUnSiege(get, 0, 'jetRegler', ['cascade', 'abandon', true])).toBe('appliquee');
    expect(get().sequence?.abandon).toBeUndefined();
    expect(get().pendingCascade?.cursor).toBe(cascade.cursor);

    if (bilan) get().fenetreFermer('cascade');
    else get().jetValider('cascade');
    expect(compte().echecs.joueur).toBe(3);
    verifierTestDeBoisson(a);
    expect(ivresseDesCamps()).toEqual([0, 0]);
  });

  it('au troisième échec des deux camps, chaque siège joue son Test dû, même au dernier tour et après relecture de la sauvegarde', () => {
    const [a, b] = ouvrirLeDuel({ echecs: { joueur: 2, adversaire: 2 }, tour: CEREVIS.combined!.tours! }, true);
    const net = get().net;
    const caracs = tableauDIvresse(get().catalogue).characteristics.map((carac) => effectiveChar(a, carac));
    jouerLeTour(a, b, [99, 99], 1);
    expect(compte().echecs).toEqual({ joueur: 3, adversaire: 3 });
    const premier = verifierTestDeBoisson(a);
    expect(modalOwnerOf(get())).toBe(a.id);
    expect(sequenceAbandonEtatOf(get)?.refus).toBeTruthy();
    expect(get().tavernGames?.result ?? null).toBeNull();
    expect(ivresseDesCamps()).toEqual([0, 0]);

    poserLeDe('cascade', premier.id, 99);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.setState({ net });
    expect(ivresseDesCamps()).toEqual([0, 0]);
    expect(jetsEnVue(get())[0]?.lignes).toMatchObject([
      { qui: a.id, etat: 'revele', jet: { d100: 99, verdict: 'echec' } },
    ]);
    get().jetLancer('cascade');
    expect(get().pendingCascade!.cursor).toBe(get().pendingCascade!.participants.length);
    expect(ivresseDesCamps()).toEqual([1, 0]);
    expect(isDrunk(get().party[0])).toBe(true);
    expect(tableauDIvresse(get().catalogue).characteristics.map((carac) => effectiveChar(get().party[0], carac))).toEqual(caracs.map((valeur) => valeur - 10));
    expect(get().tavernGames?.result ?? null).toBeNull();

    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.setState({ net });
    get().fenetreFermer('cascade');
    const deuxieme = verifierTestDeBoisson(b);
    expect(modalOwnerOf(get())).toBe(b.id);
    expect(appliquerLIntentionDUnSiege(get, 0, 'jetLancer', ['cascade', deuxieme.id])).toBe('refusee');
    expect(appliquerLIntentionDUnSiege(get, 0, 'jetValider', ['cascade'])).toBe('refusee');
    expect(etapeCourante().result).toBeNull();
    expect(ivresseDesCamps()).toEqual([1, 0]);
    poserLeDe('cascade', deuxieme.id, 1, 1);
    expect(appliquerLIntentionDUnSiege(get, 1, 'jetValider', ['cascade'])).toBe('appliquee');
    expect(get().sequence).toBeNull();
    expect(get().tavernGames?.result).toBeTruthy();
    get().jetValider('cascade');
    expect(ivresseDesCamps()).toEqual([1, 0]);
  });

  it('la sauvegarde retrouve la règle du catalogue quand le test n’y figure pas', () => {
    const [a, b] = ouvrirLeDuel({ echecs: { joueur: 2, adversaire: 0 } });
    const save = snapshotSave(get(), '2026-11-21T12:00:00Z');
    const regles = save.data.sequence!.parametres.combined!;
    delete regles.test;
    chargerSurLeBanc(banc, JSON.stringify(save));

    jouerLeTour(a, b, [99, 1]);
    const test = verifierTestDeBoisson(a);
    expect(ivresseDesCamps()).toEqual([0, 0]);
    poserLeDe('cascade', test.id, 1);
    get().jetValider('cascade');
    expect(ivresseDesCamps()).toEqual([0, 0]);
  });

  it.each([
    { graine: 24, de: 34, crans: 0 },
    { graine: 67, de: 99, crans: 1 },
  ])('l’habitué joue le $de d’office sur sa vraie Résistance et prend $crans cran', ({ graine, de, crans }) => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'cerevis', opponent: { nature: 'profil', id: 'nain' } });
    const seq = get().sequence as EtatDeFamille<typeof TAVERN_SEQUENCE>;
    banc.setState({ sequence: { ...seq, chargeUtile: { ...seq.chargeUtile, combined: {
      echecs: { joueur: 0, adversaire: 2 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1,
    } } } });
    const manche = etapeCourante();
    expect(manche.participants?.find((r) => r.id === HABITUE)?.result?.roll).toBe(69);
    poserLeDe('cascadeEnBande', a.id, 1);
    const rng = makeRNG(graine);
    expect(d100(rng)).toBe(de);
    const prochainDe = d100(rng);
    seedBattleRng(graine);
    get().jetValider('cascade');

    expect(compte().echecs).toEqual({ joueur: 0, adversaire: 3 });
    expect(ivresseDesCamps()).toEqual([0]);
    const pnj = (get().sequence!.chargeUtile as TavernPayload).ficheAdverseDeLaPartie!;
    expect(alcoholFailures(pnj)).toBe(crans);
    expect(etapeCourante()).toMatchObject({
      kind: TAVERN_ROUND_KIND,
      participants: [{ id: a.id }, { id: HABITUE, result: { roll: prochainDe, target: 50 - 10 * crans } }],
    });
  });
});

describe('Le Cerevis — les chouettes s’effacent au geste du joueur (NADJ 61 l.7)', () => {
  it('avec des chouettes au tableau, la fenêtre OFFRE l’effacement — et l’effacer en retire une', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'cerevis', opponent: { nature: 'profil', id: 'elfe-haut-et-sylvain' } });
    // Un tour PERDU met une chouette au tableau ; le tour SUIVANT s'ouvre alors sur la question de
    // l'effacement — c'est le cycle du socle qui l'ouvre, aucune fenêtre n'est forgée ici.
    const seq = get().sequence as EtatDeFamille<typeof TAVERN_SEQUENCE>;
    banc.setState({
      pendingCascade: null, // la fenêtre du 1ᵉʳ tour est remplacée par le tour POSÉ ci-dessous
      sequence: { ...seq, cumuls: { joueur: 1 }, chargeUtile: { ...seq.chargeUtile, combined: { echecs: { joueur: 0, adversaire: 0 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1 } } },
    });
    closeSequenceRound(get, banc.setState, tour(a.id, { roll: 20, target: 90, sl: 1 }, { roll: 20, sl: 4 }));
    const etape = get().pendingCascade!.participants[0];
    expect(etape.kind, 'le joueur décide s’il boit pour effacer').toBe('taverneEffacement');
    expect(etape.options!.map((o) => o.key)).toEqual(['efface', 'garde']);
    get().jetRegler('cascade', 'choix', 'efface', etape.id);
    get().jetValider('cascade');
    expect(marques().joueur, 'une chouette de moins').toBe(1);
    expect(compte().effacements.joueur).toBe(1);
  });

  it('l’effacement du premier camp reste engagé pendant le choix de l’autre siège', () => {
    const [a, b] = ouvrirLeDuel({ effacements: { joueur: 1, adversaire: 1 } }, true);
    banc.setState({ sequence: { ...get().sequence!, cumuls: { joueur: 1, adversaire: 1 } } });
    jouerLeTour(a, b, [1, 1], 1);
    const choix = etapeCourante();
    expect(choix).toMatchObject({ kind: 'taverneEffacement', actorId: a.id });
    get().jetRegler('cascade', 'choix', 'efface', choix.id);
    get().jetValider('cascade');
    const choixAdverse = etapeCourante();
    expect(choixAdverse).toMatchObject({ kind: 'taverneEffacement', actorId: b.id });
    expect(sequenceAbandonEtatOf(get)?.refus).toBeTruthy();
    expect(appliquerLIntentionDUnSiege(get, 0, 'jetRegler', ['cascade', 'abandon', true])).toBe('appliquee');
    expect(etapeCourante().id).toBe(choixAdverse.id);
    expect(get().sequence?.abandon).toBeUndefined();

    expect(appliquerLIntentionDUnSiege(get, 1, 'jetRegler', ['cascade', 'choix', 'garde', choixAdverse.id])).toBe('appliquee');
    expect(appliquerLIntentionDUnSiege(get, 1, 'jetValider', ['cascade'])).toBe('appliquee');
    expect(compte().effacements).toEqual({ joueur: 2, adversaire: 1 });
    const test = verifierTestDeBoisson(a);
    poserLeDe('cascade', test.id, 1);
    get().jetValider('cascade');
    expect(etapeCourante().kind).toBe(TAVERN_ROUND_KIND);
    expect(ivresseDesCamps()).toEqual([0, 0]);
  });

  it.each([
    { avant: 0, de: null, crans: 0 },
    { avant: 1, de: 1, crans: 0 },
    { avant: 1, de: 99, crans: 1 },
  ])('après $avant effacement préalable, le camp adverse joue $de et prend $crans cran', ({ avant, de, crans }) => {
    const [a, b] = ouvrirLeDuel({ effacements: { joueur: 0, adversaire: avant } });
    jouerLeTour(a, b, [1, 99]);
    expect(marques().adversaire).toBe(1);
    const choix = etapeCourante();
    expect(choix).toMatchObject({ kind: 'taverneEffacement', actorId: b.id });
    get().jetRegler('cascade', 'choix', 'efface', choix.id);
    get().jetValider('cascade');
    expect(marques().adversaire).toBe(0);
    expect(compte().effacements).toEqual({ joueur: 0, adversaire: avant + 1 });
    expect(ivresseDesCamps()).toEqual([0, 0]);

    if (de !== null) {
      const test = verifierTestDeBoisson(b);
      poserLeDe('cascade', test.id, de);
      expect(ivresseDesCamps()).toEqual([0, 0]);
      get().jetValider('cascade');
    }
    expect(etapeCourante().kind).toBe(TAVERN_ROUND_KIND);
    expect(ivresseDesCamps()).toEqual([0, crans]);
    expect(compte().effacements).toEqual({ joueur: 0, adversaire: avant + 1 });
    expect(compte().tour).toBe(2);
  });
});

describe('Le Cerevis — la fin de partie (arbitrage maison assumé)', () => {
  it('au dernier tour DÉCLARÉ, le MOINS de chouettes l’emporte', () => {
    const a = seul();
    banc.setState({
      sequence: partie(a.id, { tour: CEREVIS.combined!.tours! }, { joueur: 1, adversaire: 3 }),
    });
    closeSequenceRound(get, banc.setState, tour(a.id, { roll: 20, target: 90, sl: 5 }, { roll: 20, sl: 5 }));
    const res = get().tavernGames!.result!;
    expect(res.resultat.winner, '1 chouette contre 3 : le plus sobre gagne').toBe('joueur');
    expect([res.resultat.dr.joueur, res.resultat.dr.adversaire], 'ce qui se compte, ce sont les chouettes').toEqual([1, 3]);
    expect(get().sequence).toBeNull();
  });

  it('la ligne finale dit l’unité de score DÉCLARÉE par le jeu (`scoreUnit`), jamais un mot en dur', () => {
    const cat = get().catalogue;
    const jeux = collectionDuCatalogue('tavernGames', cat).map((g) =>
      g.id === 'cerevis' ? { ...g, scoreUnit: 'marques', scoreUnitSingular: 'marque' } : g);
    banc.recomposer(composer({ ...bibliothequeDe(cat), 'tavernGames.json': jeux }, cat.composition));
    const a = seul();
    banc.setState({ sequence: partie(a.id, { tour: CEREVIS.combined!.tours! }, { joueur: 1, adversaire: 3 }) });
    closeSequenceRound(get, banc.setState, tour(a.id, { roll: 20, target: 90, sl: 5 }, { roll: 20, sl: 5 }));
    expect(redigerLEntree(entreeDeJalon(get().tavernGames!.result!))).toContain(': 1 marque contre 3 en');
  });

});

describe('C20 — un joueur SOUS LA TABLE arrête la partie avant terme : l’arrêt est un jalon (NADJ 61 l.7 ; #7051)', () => {
  const ARRET = 'inconscient';
  const JEU = 'jeu-combine-de-fixture';
  const JEU_SANCTION = 'jeu-combine-a-sanction-de-fixture';
  const source = { book: 'nuits-agitees-et-dures-journees', page: 93 } as const;
  const catalogue = catalogueDeTest({
    'tavernGames.json': [{
      id: JEU, type: 'tavernGames', label: 'Jeu combiné (fixture)', skill: { id: 'pari' }, characteristic: 'initiative', mode: 'oppose', difficulty: 'accessible',
      combined: { second: { characteristic: 'initiative' }, markLoser: true, stopCondition: ARRET, tours: 6 }, source,
    }],
    'etats.json': [{ type: 'etats', id: ARRET, label: 'Inconscient (fixture)', marqueCouleur: '#779966', source }],
    'skills.json': [{ type: 'skills', id: 'pari', label: 'Pari (fixture)', acces: 'base', characteristic: 'intelligence', source }],
    'reglesOptionnelles.json': [...REGLES_DES_FLUX,
      { id: 'jeux-de-taverne', type: 'reglesOptionnelles', label: 'Jeux de taverne', source, citation: 'NADJ 54 l.9', group: 'Activités', kind: 'flag', default: true },
      { id: 'jeux-de-taverne-rapides', type: 'reglesOptionnelles', label: 'Jeux de taverne rapides', source, citation: 'NADJ 54 l.9-11', group: 'Activités', kind: 'flag', default: false },
    ],
  });

  it('(a) l’État posé hors de la sanction : la clôture dit l’arrêt, une fois, et le compte des marques tranche', () => {
    banc = ouvrirLeBanc({ catalogue, desFixes: true });
    const a = combattantDeTest({ id: 'a', label: 'A (fixture)', camp: 'groupe' });
    poserLEtat(a, ARRET, 1, catalogue, { auteur: null });
    banc.setState({ party: [a], journal: [], tavernGames: null, pendingCascade: null, sequence: {
      definition: TAVERN_SEQUENCE, manche: 2, cumuls: { joueur: 0, adversaire: 1 },
      parametres: { combined: structuredClone(collectionDuCatalogue('tavernGames', catalogue)[0].combined!) },
      chargeUtile: {
        gameId: JEU, challengerId: a.id, opponentValue: OPPONENT, opponentName: NOM_HABITUE, stakeBrass: 0,
        combined: { echecs: { joueur: 0, adversaire: 0 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1 },
      },
    } });
    const close = tour(a.id, { roll: 20, target: 90, sl: 5 }, { roll: 20, sl: 5 });
    close.participants[0].meta = { ...close.participants[0].meta, gameId: JEU };
    closeSequenceRound(get, banc.setState, close);
    expect(get().journal.filter((e) => e.sorte === 'jalon')).toEqual([
      entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'sousLaTable', joueur: { id: 'a', nom: 'A (fixture)' } }),
      entreeDeJalon({
        flux: 'jeuDeTaverne', moment: 'cloture', jeu: { category: 'tavernGames', id: JEU }, joueur: { id: 'a', nom: 'A (fixture)' },
        adversaire: { id: 'habitue', nom: NOM_HABITUE }, resultat: { winner: 'joueur', dr: { joueur: 0, adversaire: 1 }, rounds: 1 }, partie: { forme: 'camps' },
      }),
    ]);
  });

  it('(b) l’État posé par la sanction : la clôture dit l’arrêt après le fait de l’État', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDeTest({ ...livreDe(catalogue),
      'tavernGames.json': [{ ...collectionDuCatalogue('tavernGames', catalogue)[0], id: JEU_SANCTION, combined: {
        second: { characteristic: 'initiative' }, markLoser: true, stopCondition: ARRET, tours: 6, echecsParEcheance: 1,
        test: { skill: { id: 'tenue-de-fixture' }, difficulty: 'intermediaire' }, ops: [{ op: 'condition', id: { id: ARRET } }],
      } }],
      'skills.json': [...collectionDuCatalogue('skills', catalogue), { type: 'skills', id: 'tenue-de-fixture', label: 'Tenue (fixture)', acces: 'base', characteristic: 'endurance', source }],
      'stakes.json': [{ id: 'taverne-partie', type: 'stakes', label: 'Partie (fixture)', cascade: 'combat', template: '{jeu} contre {adversaire}.', form: 'descripteur', source }],
    }), desFixes: true });
    const a = combattantDeTest({ id: 'a', label: 'A (fixture)', camp: 'groupe' });
    a.characteristics.initiative = 10;
    const temoin = combattantDeTest({ id: 'temoin', label: 'Témoin (fixture)', camp: 'groupe' });
    banc.setState({ party: [a, temoin], journal: [], tavernGames: null, pendingCascade: null, sequence: {
      definition: TAVERN_SEQUENCE, manche: 2, cumuls: { joueur: 0, adversaire: 1 },
      parametres: { combined: structuredClone(collectionDuCatalogue('tavernGames', get().catalogue)[0].combined!) },
      chargeUtile: {
        gameId: JEU_SANCTION, challengerId: a.id, opponentValue: OPPONENT, opponentName: NOM_HABITUE, stakeBrass: 0,
        combined: { echecs: { joueur: 0, adversaire: 0 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1 },
      },
    } });
    const close = tour(a.id, { roll: 85, target: 90, sl: 0 }, { roll: 20, sl: 0 });
    close.participants[0].meta = { ...close.participants[0].meta, gameId: JEU_SANCTION };
    closeSequenceRound(get, banc.setState, close);
    const n = get().journal.length;
    poserLeDe('cascade', etapeCourante().id, 99);
    get().jetValider('cascade');
    expect(get().journal.slice(n).filter((e) => e.sorte !== 'dePose')).toEqual([
      { sorte: 'fait', fait: { genre: 'etat', cible: 'a', camp: 'groupe', id: ARRET, valeur: 1 }, nom: 'A (fixture)', source: { entite: { kind: 'jeuDeTaverne', id: JEU_SANCTION } }, deFixe: true },
      entreeDeJalon({ flux: 'jeuDeTaverne', moment: 'arret', cause: 'sousLaTable', joueur: { id: 'a', nom: 'A (fixture)' } }),
      entreeDeJalon({
        flux: 'jeuDeTaverne', moment: 'cloture', jeu: { category: 'tavernGames', id: JEU_SANCTION }, joueur: { id: 'a', nom: 'A (fixture)' },
        adversaire: { id: 'habitue', nom: NOM_HABITUE }, resultat: { winner: 'joueur', dr: { joueur: 0, adversaire: 1 }, rounds: 1 }, partie: { forme: 'camps' },
      }),
    ]);
  });
});

