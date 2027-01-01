/**
 * PLUSIEURS BANDES DE JOUEURS EN LIGNE, JOUÉES PAR L'HÔTE (MyEdO/game#5325, MyEdO/game#6355) : une session coop, une bande par
 * participant, et une compagnie de l'IA. La bande de l'hôte est au groupe, chaque autre est tenue par le participant de son
 * siège, qui joue par les intentions de sa session. Drapeaux, minuteries, fins et départ de chacune ; la save les garde.
 * Carte et scènes CONSTRUITES (`tourDeCampagne.testkit.ts`).
 */
import { afterAll, afterEach, beforeEach, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from './partie';
import { bibliothequeDeLHote, composerLeJeu, remplacerLaBibliotheque } from './catalogue';
import { jouerLeCombat } from './combat';
import { bandesReprises, hoteFini, mondeAuRepos, partieDeLaBande } from './bandesEnLigne';
import { combattantEnVue } from '../noyau/visionDuGroupe';
import { duCampDuGroupe } from '../noyau/visionState';
import { ouvrirLaPartieJoueur } from './joueurDeCampagne';
import type { PartieDeCampagne } from './partieDeCampagne';
import { ouvrirLaRencontre, rendreLeRapport, type RencontreJouee } from './tour';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { dawnMinute, dayIndex, joursParSemaine, MINUTES_PER_DAY, semainesCompletes } from '../engine/clock';
import { semaineCourante } from '../engine/gages';
import { bourseBrass } from '../engine/bourse';
import { tenantDe } from '../engine/factions';
import { FACTIONS_DES_CRANS, GUILDE, JALOUSE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import type { ClotureBlock } from '../data/schemas/defs-scenes/narratif';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { RaisonDuRefus } from '../engine/journal';
import { etatInitialDuJeu, initialNet, type EtatDeJeu, type Jeu } from '../noyau/etat';
import { appliquerLInstantane, instantaneDeLaCoop } from '../noyau/coop';
import { FakeTransport } from './coop/transport.testkit';
import { GuestSession, HostSession } from './coop/session';
import { lancementDuProjet } from '../noyau/lancementDeScenario';
import { snapshotChapitre, termeDUneBande } from '../noyau/chapitreRecap';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { engage } from '../noyau/creation/engagement.testkit';
import { garanti } from '../lib/garanti';
import { jeuBranche } from '../noyau/branchement';
import { runFlow, relireLesConditionsDEtat } from '../noyau/effets/effets';
import { avanceEtapeCascade, draineCascade, jeteursDe } from '../noyau/cascade.testkit';
import { effetDIvresseDeTest } from '../engine/ivresseDeTest.testkit';
import type { Combatant } from '../engine/types';
import { imposerLesD100, lesDesA } from '../noyau/battleRng.testkit';
import { runDailyUpkeep } from '../noyau/upkeep';
import { jouerLaCompagnie } from '../noyau/partyFlow';
import { redigerLEntree } from './journal';
import { preferenceDef } from '../noyau/preferences';
import { jouerLesGestesAttendus } from './rencontre';
import {
  compagnieParId,
  compagniesDuParticipant,
  effectifDeLaCompagnie,
  groupeSansBande,
  lieuJoueAilleurs,
  herosPlaces,
  membreParId,
  participantDeLaCompagnie,
  sansSurvivant,
} from '../noyau/compagnies';
import { checkPartyWiped } from '../noyau/partyWipe';
import { ecrireActeur } from '../noyau/monde/combatants';
import { bandesDesJoueurs, fermerLeSiege, siegeDe, siegeDeLaCompagnie } from '../noyau/sieges';
import { lireSave, snapshotSave, type SaveGame } from '../noyau/persistance/save';
import { sceneAuteurDuRegistre } from '../noyau/monde/registreDesScenes';
import { PLAGE_D_IDS } from '../noyau/idsDuMonde';
import { quitterLaPartie, vuDeLaBande } from '../noyau/bandesDeJoueurs';
import { PARTICIPANT_LOCAL } from '../noyau/participantsDeCampagne';
import { memoireDuGroupe, partDeLaCle } from '../noyau/partDesCles';
import { fenetreDeLaBande, mondeOuvertPar, partieDeLAffaire, partieDeLaBande as partieDeLaBandeDuMonde } from '../noyau/partieDeLaBande';
import { jusquAuBout } from '../lib/jusquAuBout';
import { ordresDuSiege, siegesEnAttente } from '../noyau/tourDeCampagne/sieges';
import { rapportDeLaRencontre, refusDeLaRencontreDistante } from '../noyau/tourDeCampagne/rencontre';
import {
  A,
  B,
  C,
  CONQUERANTS,
  D,
  E,
  ENTREES,
  JEU,
  LIEUX,
  REGLAGE,
  carte,
  faitsDuTour,
  jouerLesOps,
  poserSous,
  sceneDu,
} from '../noyau/tourDeCampagne.testkit';
import { avecSesReprises, draineLeTour } from '../tourAuSiege.testkit';
import { testOuvert } from '../noyau/testDeScene.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], ...FACTIONS_DES_CRANS] });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** Le profil aux ordres sans but : la compagnie de l'IA tient son lieu, et reste une rivale. */
const TENEURS = { ...CONQUERANTS, ordres: { buts: {}, portee: 10 } };
const JEU_A_RESERVE = { ...JEU, profilsDeCompagnie: { teneurs: TENEURS } };
const TENIR = { verbe: 'tenir' } as const;
const QUAND = '2026-12-23T00:00:00.000Z';
const CAMPAGNE = { contenu: JEU_A_RESERVE, recharger: (x) => rouvrirLaSauvegarde(x, JEU_A_RESERVE, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;

/** Les parties ouvertes par le test, fermées à sa fin. */
let ouvertes: PartieAuGroupe[] = [];
afterEach(() => { for (const o of ouvertes.splice(0)) o.partie.fermer(); });
const tenue = <P extends PartieAuGroupe>(o: P): P => { ouvertes.push(o); return o; };
/** Ferme la partie `o` avant la fin du test. */
const fermer = (o: PartieAuGroupe) => { ouvertes = ouvertes.filter((x) => x !== o); o.partie.fermer(); };

/** Le geste `type` de l'hôte, et le refus qu'il dit. */
function geste(o: PartieAuGroupe, type: string, ...args: unknown[]): RaisonDuRefus | null {
  const avant = o.partie.etat().refus;
  avecSesReprises(o, o.partie.envoyer({ type, args } as never));
  const { refus } = o.partie.etat();
  return refus && refus !== avant ? refus.raison : null;
}
/** Joue l'effet `e` au contexte du groupe, ou porté par le héros `heroId`, et relit le monde. */
const effet = (e: Effect, heroId?: string) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  runFlow(get, set, { kind: 'effet', effet: e }, 'Effet', heroId === undefined ? undefined : { heroId });
  relireLesConditionsDEtat(get, set);
};
const engages = (o: PartieAuGroupe) => o.partie.etat().party.map((h) => h.id);
/** Joue les ops du monde `ops`. */
const duMonde = (...ops: object[]) => effet({ type: 'ops', ops } as Effect);
/** Joue l'op `op` sur chaque héros du groupe engagé, ou de la bande du héros `heroId`. */
const aLaBande = (op: GameOp, heroId?: string) => effet({ type: 'ops', on: 'groupe', ops: [op] } as Effect, heroId);
const lever = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
/** Pose le drapeau `flag` à la bande du groupe, ou à celle du héros `heroId`. */
const poser = (flag: string, heroId?: string) => effet(lever(flag).effet as Effect, heroId);
/** Les drapeaux de la bande `id`. */
const drapeaux = (o: PartieAuGroupe, id: string) => compagnieParId(o.partie.etat(), id)!.flags ?? {};
/** Tranche chaque fenêtre de Destin par la survie, et joue les séquences qu'elle rouvre. LDB 17 l.31 */
function survivreAuDestin(o: PartieAuGroupe): void {
  while (o.partie.etat().pendingFateSave) {
    expect(geste(o, 'fenetreChoisir', 'destin', 'issue', 'survivre')).toBeNull();
    draineLeTour(o);
  }
}

/** Rend au monde le rapport de la rencontre jouée dans `derivee`, puis joue ce que le tour ouvre encore, une mort due survécue. */
function rendreEtFinirLeTour(o: PartieAuGroupe, derivee: PartieAuGroupe, issue: RencontreJouee['rapport']['issues'][number]): RencontreJouee['rapport'] {
  const { rapport } = rendreLeRapport(o, derivee, issue);
  draineLeTour(o);
  survivreAuDestin(o);
  return rapport;
}

/** Résout le tour, joue les séquences qu'il ouvre jusqu'à la dernière, et relit le monde comme à la fin de chaque geste. */
function resoudre(o: PartieAuGroupe): void {
  expect(geste(o, 'resoudreLeTour')).toBeNull();
  draineLeTour(o);
  survivreAuDestin(o);
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  relireLesConditionsDEtat(get, set);
}
/** Donne à chaque compagnie que tient le siège `siege` et qui en attend un l'ordre de tenir, au nom de ce siège. */
function tenirAuSiege(o: PartieAuGroupe, siege: number): void {
  for (const x of ordresDuSiege(o.partie.etat(), siege)) {
    if (!x.ordre && x.offre.length) expect(o.partie.envoyer({ type: 'ordonner', args: [x.compagnie, TENIR], siege } as never).issue).toBe('appliquee');
  }
}
/** Chaque siège donne ses ordres de tenir, puis l'hôte résout le tour. */
function tourDeTenue(o: PartieAuGroupe): void {
  for (const { siege } of bandesDesJoueurs(o.partie.etat())) tenirAuSiege(o, siege);
  resoudre(o);
}
/** Ce que porte chaque membre de la compagnie `id`. */
const corps = (o: PartieAuGroupe, id: string) => structuredClone(effectifDeLaCompagnie(o.partie.etat(), id));
const valider = (o: PartieAuGroupe) => o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] } as never);

/** L'enquête de la campagne : un indice par bande. */
const AFFAIRE = { id: 'enquete', titre: 'Enquête' };
const INDICES = ['marc', 'anna'].map((id) => ({ id: `indice-de-${id}`, affaireId: AFFAIRE.id, kind: 'indice' as const, titre: id, stades: [{ id: 's', prose: 'Une trace.' }] }));
/** Le groupe (« meneur », « second » en réserve) à l'écran du lieu B, la bande d'Anna (« anna », « garde ») en C, une
 *  compagnie de l'IA de la guilde en `adversaire` ; la campagne finit par `clotures`, sous le jeu `jeu`. */
function campagne(adversaire: string, clotures: ClotureBlock[] = [], jeu = JEU_A_RESERVE) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = tenue(ouvrirLeLancement(ENTREES, jeu, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: { ...emptyNarratif(), clotures, affaires: [AFFAIRE], indices: INDICES } }, [], scenes[0].id, null), () => {}));
  poserSous(o, 'Gardes', ['g1', 'g2'], adversaire, GUILDE, 'teneurs');
  o.partie.etat().recruterLeHeros(engage('meneur'));
  o.partie.etat().recruterLeHeros(engage('second'));
  o.partie.etat().mettreEnReserve('second');
  jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: B } } } as never, { op: 'changerDeFaction', faction: { id: LIGUE } } as never);
  const bande = poserSous(o, 'Bande d’Anna', ['anna', 'garde'], C, LIGUE, undefined);
  o.partie.etat().ouvrirLeLieu();
  return { o, bande, groupe: o.partie.etat().compagnieDuGroupe };
}
/** L'hôte de `o` ouvre une session aux joueurs `noms`, le sien d'abord. */
const ouvrirLaSession = (o: PartieAuGroupe, ...noms: string[]) =>
  o.partie.etat().poserLeReseau({
    ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: Object.fromEntries(noms.entries()),
    presence: Object.fromEntries(noms.slice(1).map((_nom, i) => [i + 1, 'present'])),
  });
/** Le joueur du siège `siege` rejoint la session de `o` : ses intentions, le refus que l'hôte lui rend, et l'état qu'il
 *  reçoit. */
function rejoindre(o: PartieAuGroupe, siege: number) {
  const [a, b] = FakeTransport.pair();
  let recu: Record<string, unknown> = {};
  let refus: string | null = null;
  const session = new HostSession({
    build: 'test',
    applyIntent: (type, args, seat) => { const r = o.partie.envoyer({ type, args, siege: seat } as never); return r.issue === 'appliquee' ? undefined : r.issue; },
    getSnapshot: () => JSON.parse(JSON.stringify(instantaneDeLaCoop(o.partie.etat()))) as Record<string, unknown>,
  });
  const invite = new GuestSession({ build: 'test', label: `Siège ${siege}`, applySnapshot: (d) => { recu = d; }, onIntentRefused: (texte) => { refus = texte; } });
  session.addGuest(a, siege);
  invite.connect(b);
  return {
    envoyer: (type: string, ...args: unknown[]): string | null => { refus = null; invite.sendIntent(type, args); return refus; },
    etat: (): EtatDeJeu => {
      session.broadcastSnapshot();
      return appliquerLInstantane(recu, { ...o.partie.etat(), net: { ...initialNet(), mode: 'invite', mySeat: siege, roomCode: 'ABC234' } }).etat;
    },
  };
}
/** La session de Marc et d'Anna, Anna au siège 1 avec sa bande ; `avant` joué avant qu'elle s'asseye. */
function session(adversaire: string = E, clotures: ClotureBlock[] = [], avant: () => void = () => {}, jeu = JEU_A_RESERVE) {
  const c = campagne(adversaire, clotures, jeu);
  avant();
  ouvrirLaSession(c.o, 'Marc', 'Anna');
  expect(geste(c.o, 'affecterLaCompagnieAuSiege', c.bande, 1)).toBeNull();
  return { ...c, anna: rejoindre(c.o, 1) };
}
/** La campagne à trois joueurs, la bande de Carl (« carl ») créée avant la session de Marc, Anna et Carl. */
function sessionDeTrois(adversaire: string = E, jeu = JEU_A_RESERVE) {
  const { o, bande, groupe } = campagne(adversaire, [], jeu);
  o.partie.etat().creerLaCompagnie('Bande de Carl', undefined);
  const carl = o.partie.etat().compagnies.slice(-1)[0].id;
  o.partie.etat().recruterLeHeros(engage('carl'), carl);
  ouvrirLaSession(o, 'Marc', 'Anna', 'Carl');
  geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
  return { o, bande, carl, groupe };
}
const relire = (save: SaveGame, jeu = JEU_A_RESERVE): PartieAuGroupe => {
  const lue = lireSave(JSON.stringify(save), null, composerLeJeu({ regles: {} }));
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return tenue(rouvrirLaSauvegarde(lue, jeu, () => {}));
};
/** Les nuits de cauchemar que l'entretien ouvre, un id par nuit (`nuits`), et l'horloge qui les fait venir (`jusquA`). */
function veilleur() {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  const nuits: string[] = [];
  /** Passe à la minute `gameTime` par l'entretien, relève chaque nuit due, remise ou ouverte à l'écran, et joue ses fenêtres. */
  const jusquA = (gameTime: number) => {
    get().avancerLHorloge(gameTime - get().gameTime);
    runDailyUpkeep(get, set, { onDeferTest: (x) => { if (x.kind === 'cauchemar') nuits.push(x.heroId); }, onContagion: () => {}, onCamp: () => {} });
    const { pendingCascade, suspendedCascades } = get();
    for (const etape of [pendingCascade, ...suspendedCascades].flatMap((c) => c?.participants ?? [])) {
      if (etape.kind === 'cauchemar') nuits.push(...(etape.participants ?? []).map((r) => r.id));
    }
    draineCascade(get);
  };
  return { nuits, jusquA };
}
/** Donne des cauchemars à tout membre de toute bande. */
function troublerLesNuits(): void {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  set({
    party: get().party.map((h) => ({ ...h, nightmares: true })),
    compagnies: get().compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, nightmares: true } })) })),
  });
}
/** Tue les héros `ids`, où qu'ils se tiennent, leur Destin dépensé d'abord, par le Flow que chacun porte. */
const tuer = (o: PartieAuGroupe, ...ids: string[]) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  for (const heroId of ids) runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'gainResource', resource: 'fate', amount: -10 }, { op: 'kill' }] } as Effect }, 'Mort', { heroId });
  draineLeTour(o);
  relireLesConditionsDEtat(get, set);
};
const recap = (o: PartieAuGroupe) => o.partie.etat().pendingChapterRecap?.titre ?? null;
const leCroisement = (o: PartieAuGroupe) => faitsDuTour(o).filter((f) => f.genre === 'croisement').length;

describe('les bandes d’une session', () => {
  it('une par participant qui tient une compagnie : seule celle de l’hôte avant l’attribution, puis celle du siège 1, qu’il quitte ou non la table', () => {
    const { o, bande, groupe } = campagne(E);
      expect(bandesDesJoueurs(o.partie.etat())).toEqual([{ participant: 0, siege: 0, compagnie: groupe }]);
    ouvrirLaSession(o, 'Marc', 'Anna');
    expect(bandesDesJoueurs(o.partie.etat())).toEqual([{ participant: 0, siege: 0, compagnie: groupe }]);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    expect(bandesDesJoueurs(o.partie.etat())).toEqual([{ participant: 0, siege: 0, compagnie: groupe }, { participant: 1, siege: 1, compagnie: bande }]);
    o.partie.etat().poserLeReseau(initialNet());
    expect(bandesDesJoueurs(o.partie.etat()), 'sans siège, elle reste à son participant, jouée au siège du monde').toEqual([{ participant: 0, siege: 0, compagnie: groupe }, { participant: 1, siege: 0, compagnie: bande }]);
  });

  it('chaque siège n’ordonne que la sienne, et le tour attend le dernier', () => {
    const { o, bande, groupe, anna } = session();
    tenirAuSiege(o, 0);
    expect(geste(o, 'resoudreLeTour')).toMatchObject({ motif: 'ordresAttendus', sieges: ['Anna'] });
    expect([anna.envoyer('ordonner', groupe, TENIR), ordresDuSiege(o.partie.etat(), 1).map((x) => x.compagnie)]).toEqual(['refusee', [bande]]);
    expect(anna.envoyer('ordonner', bande, TENIR)).toBeNull();
    expect(siegesEnAttente(o.partie.etat())).toEqual([]);
    const { numero } = o.partie.etat().tourDeCampagne!;
    resoudre(o);
    expect([o.partie.etat().tourDeCampagne!.numero, anna.etat().tourDeCampagne!.numero, o.partie.etat().compagnieDuGroupe]).toEqual([numero + 1, numero + 1, groupe]);
  });

  it('une compagnie créée est au participant de la bande du groupe ; rendue au siège du monde, elle est à l’hôte', () => {
    const { o, bande } = session();
    expect(geste(o, 'affecterLaCompagnieAuSiege', bande, null)).toBeNull();
    expect([compagnieParId(o.partie.etat(), bande)!.participant, bandesDesJoueurs(o.partie.etat())]).toMatchObject([undefined, [{ participant: 0 }]]);
  });
});

describe('l’objectif secret d’une bande (MyEdO/game#5278)', () => {
  it('ne part que chez elle, son solde compris ; sa révélation atteint une bande qui ne la voit pas', () => {
    const TITRE = 'Voler le sceau de fixture';
    const { o, bande, carl } = sessionDeTrois(E, { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, vue: 'voisins' } } as never);
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const chez = (compagnie: string) => (JSON.parse(JSON.stringify(partieDeLaBandeDuMonde(o.partie.etat(), compagnie, 1))) as SaveGame).data;
    const pose = { type: 'setObjective', id: 'sceau', titre: TITRE, desc: TITRE, secret: true, when: { kind: 'flag', expr: 'sceau-vole' } } as Effect;
    effet(pose, 'anna');
    expect(chez(bande).objectives).toMatchObject([{ id: 'sceau', secret: true, porteur: { heros: 'anna' } }]);
    expect(JSON.stringify(chez(carl))).not.toContain(TITRE);
    poser('sceau-vole', 'anna');
    expect(chez(bande).objectifsSoldes.map((x) => x.id)).toEqual(['sceau']);
    expect([JSON.stringify(chez(carl)).includes(TITRE), JSON.stringify(o.partie.etat().journal).includes(TITRE)]).toEqual([false, false]);
    effet({ type: 'revelerLesObjectifs' }, 'anna');
    const revele = { genre: 'objectif-revele', objectif: { nom: TITRE }, porteur: { id: 'anna' } };
    expect([bande, carl].map((c) => chez(c).faitsDuTour.map((f) => f.fait).filter((f) => f.genre === 'objectif-revele'))).toMatchObject([[revele], [revele]]);
  });

  it('révélé dans la partie de sa bande, il se dit au monde à son retour, une fois', () => {
    const { o, bande } = session();
    effet({ type: 'setObjective', id: 'sceau', titre: 'Voler le sceau de fixture', desc: 'Voler le sceau de fixture', secret: true } as Effect, 'anna');
    const { chez } = chezElle(o, bande);
    const reveles = (p: PartieAuGroupe) => p.partie.etat().faitsDuTour.filter((f) => f.fait.genre === 'objectif-revele').length;
    effet({ type: 'revelerLesObjectifs' }, 'anna');
    expect([reveles(chez), reveles(o)]).toEqual([1, 0]);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect(reveles(o)).toBe(1);
    expect(o.partie.etat().objectives.find((x) => x.id === 'sceau')).not.toHaveProperty('secret');
  });
});

describe('l’objectif secret d’une bande anéantie (MyEdO/game#5278)', () => {
  it('se révèle seul : celui d’une bande qui joue encore reste tu', () => {
    const { o, carl } = sessionDeTrois();
    geste(o, 'affecterLaCompagnieAuSiege', carl, 2);
    for (const id of ['anna', 'carl']) effet({ type: 'setObjective', id: `secret-${id}`, titre: id, desc: id, secret: true } as Effect, id);
    tuer(o, 'anna', 'garde');
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    relireLesConditionsDEtat(get, set);
    expect([get().partyWiped, get().objectives.filter((x) => x.secret).map((x) => x.id)]).toEqual([true, ['secret-carl']]);
  });
});

describe('deux bandes hostiles de deux sièges au même lieu (MyEdO/game#7875)', () => {
  const croisement = { orgueil: {}, ambition: {}, interet: {}, devoir: {} };
  const JEU_AU_CHOIX = { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, croisement, vue: 'voisins' } } as const;
  /** Marc et Anna en C, sa bande passée à la guilde, le tour résolu jusqu'à leurs choix. */
  const croisees = () => {
    const s = session(E, [], () => {}, JEU_AU_CHOIX as never);
    if (s.o.partie.etat().lieuOuvert) geste(s.o, 'fenetreFermer', 'ecranDuLieu');
    jouerLesOps(s.o, { op: 'deplacerCompagnie', vers: { lieu: { id: C } } } as never, { op: 'changerDeFaction', compagnie: { id: s.bande }, faction: { id: GUILDE } } as never);
    s.o.partie.etat().ouvrirLeLieu();
    for (const siege of [0, 1]) tenirAuSiege(s.o, siege);
    expect(geste(s.o, 'resoudreLeTour')).toBeNull();
    return s;
  };
  const etapesDe = (c: Jeu['pendingCascade'] | undefined) => (c?.participants ?? []).flatMap((e) => (e.kind === 'croisement' ? [[e.meta!.compagnies![0], e.chosen ?? null]] : []));

  it('chacune ne reçoit que son choix ; celui de Marc reste secret jusqu’à celui d’Anna, et la bataille attend les deux', () => {
    const { o, bande, groupe } = croisees();
    const etat = () => o.partie.etat();
    expect(etapesDe(etat().pendingCascade), 'prémisse').toEqual([[groupe, null], [bande, null]]);
    avanceEtapeCascade(etat, undefined, () => 'attaquer');
    const chezAnna = fenetreDeLaBande(etat(), bande);
    expect([etapesDe(chezAnna.data.pendingCascade), JSON.stringify(chezAnna).includes('"chosen"')]).toEqual([[[bande, null]], false]);
    expect([etat().tourDeCampagne!.rencontres, leCroisement(o)]).toEqual([[], 0]);
    draineLeTour(o, 200, undefined, () => 'laisserPasser');
    expect(etat().tourDeCampagne!.rencontres).toMatchObject([{ camps: expect.arrayContaining([[groupe], [bande]]) }]);
  }, 60_000);

  it('la partie d’Anna ne porte pas la place de la bande de l’IA qu’elle ne voit pas, ni un fait qui la nomme', () => {
    const { o, bande } = session(A, [], () => {}, JEU_AU_CHOIX as never);
    tourDeTenue(o);
    const gardes = o.partie.etat().compagnies.find((c) => c.pilotage)!;
    const { data } = JSON.parse(JSON.stringify(partieDeLaBande(o.partie, { compagnie: bande, participant: 1 }, 'semaine'))) as SaveGame;
    expect([gardes.position?.lieu, data.compagnies!.find((c) => c.id === gardes.id)?.position, JSON.stringify(data.faitsDuTour).includes(`"${gardes.id}"`)]).toEqual([A, null, false]);
  }, 60_000);
});

describe('les drapeaux de chaque bande', () => {
  it('ceux de l’une ne sont pas ceux de l’autre', () => {
    const { o, bande } = session();
    poser('secret');
    poser('indice', 'anna');
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([{ secret: true }, { indice: true }]);
  });

  it('une bande hérite, à son attribution, des drapeaux déjà posés de la partie', () => {
    const { o, bande } = session(E, [], () => poser('avant-la-session'));
    poser('apres');
    expect(drapeaux(o, bande)).toEqual({ 'avant-la-session': true });
  });

  it('une bande réattribuée à son joueur n’hérite de rien ; celle qui change de joueur hérite de l’ancien', () => {
    const { o, bande, carl } = sessionDeTrois();
    poser('secret-de-Marc');
    expect(geste(o, 'affecterLaCompagnieAuSiege', bande, 1)).toBeNull();
    expect(drapeaux(o, bande)).toEqual({});
    poser('secret-d-Anna', 'anna');
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    expect(drapeaux(o, carl), 'la bande de Carl était à Marc').toEqual({ 'secret-de-Marc': true });
  });
});

describe('la nuit de chaque bande', () => {
  it('entre minuit et l’aube, chaque dormeur d’un siège fait une nuit et une seule, la compagnie du groupe changée entre les deux', () => {
    const { bande } = session();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    const { nuits, jusquA } = veilleur();
    const jour = dayIndex(get().gameTime);
    const [minuit, aube] = [120, dawnMinute() + 60].map((m) => (jour + 2) * MINUTES_PER_DAY + m);
    jusquA((jour + 1) * MINUTES_PER_DAY + 12 * 60);
    troublerLesNuits();
    jusquA(minuit);
    expect(nuits, 'prémisse : l’aube n’est pas passée').toEqual([]);
    jouerLaCompagnie(get, set, bande);
    jusquA(aube);
    jusquA(aube + 120);
    expect(nuits.sort(), 'à l’écran de son siège').toEqual(['anna', 'garde']);
    expect([get().lastUpkeepDay, get().derniereAubeDeLaReserve]).toEqual([jour + 2, jour + 2]);
  });

  it('une campagne ouverte après l’aube : une seule nuit à chacun en un jour', () => {
    session();
    const { nuits, jusquA } = veilleur();
    troublerLesNuits();
    const debut = garanti(jeuBranche(), 'jeu', 'partie branchée').get().gameTime;
    expect(debut % MINUTES_PER_DAY, 'prémisse').toBeGreaterThan(dawnMinute());
    for (const heures of [1, 12, 24]) jusquA(debut + heures * 60);
    expect(nuits.sort()).toEqual(['anna', 'garde', 'meneur', 'second']);
  });
});

describe('la rencontre d’une bande', () => {
  it('celle de l’hôte se joue de bout en bout : corps, PX, butin et lieu à sa compagnie, rien à l’autre', () => {
    const { o, bande, groupe } = session(B);
    tourDeTenue(o);
    expect(o.partie.etat().tourDeCampagne!.rencontres).toMatchObject([{ lieu: { lieu: B } }]);
    const avant = [corps(o, groupe), corps(o, bande)];
    const derivee = ouvrirLaRencontre(o, JEU_A_RESERVE);
    const d = derivee.partie;
    expect([d.etat().net.mySeat, d.etat().compagnieDuGroupe, d.etat().party.map((h) => siegeDe(d.etat(), h.id))]).toEqual([0, groupe, d.etat().party.map(() => 0)]);
    const { issue } = jouerLeCombat(derivee, [derivee.lancement]);
    aLaBande({ op: 'px', amount: 40 } as GameOp);
    const rapport = rendreEtFinirLeTour(o, derivee, issue);
    const s = o.partie.etat();
    expect(s.tourDeCampagne!.rencontres).toEqual([]);
    const blesses = (party: typeof s.party) => party.map((h) => [h.id, h.wounds.current]);
    expect([s.compagnieDuGroupe, blesses(s.party)], 'le groupe engagé est celui du rapport').toEqual([groupe, blesses(rapport.party)]);
    const apres = corps(o, groupe);
    expect(apres.map((h) => h.id).sort()).toEqual(avant[0].map((h) => h.id).sort());
    expect(apres.map((h) => h.wounds.current), 'ses Blessures').not.toEqual(avant[0].map((h) => h.wounds.current));
    expect(s.party.map((h) => (h.xp ?? 0) - (avant[0].find((x) => x.id === h.id)!.xp ?? 0)), 'ses PX').toEqual(s.party.map(() => 40));
    expect(corps(o, bande), 'rien à l’autre bande').toEqual(avant[1]);
    if (issue === 'victoire') expect(tenantDe(s, { lieu: B })).toEqual({ faction: { id: LIGUE } });
  }, 120_000);

  it('celle d’Anna attend son siège, nommé', () => {
    const { o } = session(C);
    tourDeTenue(o);
    expect(o.partie.etat().tourDeCampagne!.rencontres).toMatchObject([{ lieu: { lieu: C } }]);
    expect(refusDeLaRencontreDistante(o.partie.etat())).toEqual({ motif: 'siegeDistant', sieges: ['Anna'] });
    expect(() => ouvrirLaRencontre(o, JEU_A_RESERVE)).toThrow('Anna');
  });
});

/** Marc à l'écran de sa partie au monde `save`, Anna au siège 1. */
function chezMarc(save: SaveGame) {
  const joueur = ouvrirLaPartieJoueur(CAMPAGNE, { depart: B, reprise: save });
  tenue(joueur.o);
  ouvrirLaSession(joueur.o, 'Marc', 'Anna');
  expect(geste(joueur.o, 'affecterLeParticipantAuSiege', 1, 1)).toBeNull();
  return joueur;
}

describe('l’affaire d’Anna contre une compagnie de l’IA, jouée chez elle (MyEdO/game#6359)', () => {
  /** Le tour où l'IA attaque la bande d'Anna, sa bataille en attente chez Marc. */
  const attaquee = () => {
    const { o: avant, bande, groupe } = session(C);
    const marc = chezMarc(snapshotSave(avant.partie.etat(), QUAND));
    for (const siege of [0, 1]) tenirAuSiege(marc.o, siege);
    jusquAuBout(marc.tourSuivant(null));
    draineLeTour(marc.o);
    expect(marc.affaire(null), 'l’hôte ne la joue pas').toEqual({ siege: 1 });
    return { marc, bande, groupe };
  };
  /** La bataille ouverte chez Anna, de la partie que l'hôte lui envoie. */
  const chezAnna = (marc: ReturnType<typeof chezMarc>, bande: string) => {
    const envoyee = JSON.parse(JSON.stringify(partieDeLaBande(marc.o.partie, { compagnie: bande, participant: 1 }, 'affaire'))) as SaveGame;
    for (const sien of ['"meneur"', '"second"']) expect(JSON.stringify(envoyee), sien).not.toContain(sien);
    const anna = ouvrirLaPartieJoueur(CAMPAGNE, { depart: C, reprise: envoyee });
    tenue(anna.o);
    const affaire = anna.affaire(null);
    if (!affaire || 'siege' in affaire || 'sansJoueur' in affaire) throw new Error('la bataille s’ouvre à l’écran d’Anna');
    return tenue(affaire.derivee) && affaire;
  };

  it('elle la joue, le monde en reçoit le rapport : corps à sa bande, groupe de Marc intact, et le tour finit', () => {
    const { marc, bande, groupe } = attaquee();
    const etat = () => marc.o.partie.etat();
    const { numero } = etat().tourDeCampagne!;
    const deMarc = [corps(marc.o, groupe), engages(marc.o)];
    const { derivee, recus } = chezAnna(marc, bande);
    const { issue } = jouerLeCombat(derivee, recus);
    if (issue === 'impasse') throw new Error('le combat finit');
    const siens = corps(derivee, bande).map((h) => [h.id, h.wounds.current]).sort();
    const rendue = renvoyee(derivee);
    expect(lireSave(JSON.stringify(rendue), null, composerLeJeu({ regles: {} })), 'l’hôte la lit').toBeTypeOf('object');
    marc.rendreLAffaire(rendue, issue, null);
    expect(corps(marc.o, bande).map((h) => [h.id, h.wounds.current]).sort()).toEqual(siens);
    expect([corps(marc.o, groupe), engages(marc.o)]).toEqual(deMarc);
    draineCascade(etat);
    expect([marc.affaire(null), etat().tourDeCampagne!.numero]).toEqual([null, numero + 1]);
  }, 120_000);

  it('un adversaire hors de sa vue ne se montre pas chez elle ; sans héros au groupe, tout se montre (MyEdO/game#6357)', () => {
    const { marc, bande } = attaquee();
    const s = chezAnna(marc, bande).derivee.partie.etat();
    const nuit = { ...s, scene: { ...s.scene!, ambientLight: 'tenebres' as const } };
    const [adversaire] = s.battle!.combatants.filter((c) => !duCampDuGroupe(s, c));
    expect([s.party.map((h) => h.id).sort(), combattantEnVue(s, adversaire), combattantEnVue(nuit, adversaire), combattantEnVue({ ...nuit, party: [] }, adversaire)])
      .toEqual([['anna', 'garde'], true, false, true]);
  }, 120_000);

  it('un rapport d’Anna qui touche la bande de Marc, ou rendu deux fois, se refuse sans rien écrire', () => {
    const { marc, bande, groupe } = attaquee();
    const { derivee } = chezAnna(marc, bande);
    const rapport = rapportDeLaRencontre(derivee.partie.etat(), 'defaite');
    const avant = monde(marc.o);
    const meneur = membreParId(marc.o.partie.etat(), 'meneur')!;
    expect([
      avecSesReprises(marc.o, marc.o.partie.rendreLaRencontre({ ...rapport, bande: { ...rapport.bande!, compagnieDuGroupe: groupe } })).refus,
      avecSesReprises(marc.o, marc.o.partie.rendreLaRencontre({ ...rapport, party: [...rapport.party, meneur] })).refus,
      avecSesReprises(marc.o, marc.o.partie.rendreLaRencontre({ ...rapport, compagnies: [...rapport.compagnies, compagnieParId(marc.o.partie.etat(), groupe)!] })).refus,
    ]).toEqual([{ motif: 'autresCompagnies' }, { motif: 'autresMembres' }, { motif: 'autresCompagnies' }]);
    expect({ ...monde(marc.o), refus: null }).toEqual({ ...avant, refus: null });
    const save = renvoyee(derivee);
    marc.rendreLAffaire(save, 'defaite', null);
    expect(() => marc.rendreLAffaire(save, 'defaite', null)).toThrow();
  }, 120_000);

  it('Anna partie pendant sa bataille, le monde la joue à ses dés, et refuse son rendu tardif', () => {
    const { marc, bande } = attaquee();
    const { derivee } = chezAnna(marc, bande);
    const tardive = renvoyee(derivee);
    const etat = () => marc.o.partie.etat();
    etat().poserLeReseau(fermerLeSiege(etat().net, 1));
    const affaire = marc.affaire(null);
    if (!affaire || !('sansJoueur' in affaire)) throw new Error('la bataille se joue aux dés du monde');
    for (let pas = affaire.sansJoueur.next(); !pas.done; pas = affaire.sansJoueur.next());
    draineCascade(etat);
    expect(marc.affaire(null)).toBeNull();
    expect(() => marc.rendreLAffaire(tardive, 'victoire', null)).toThrow();
  }, 120_000);
});

describe('le Test d’un réserviste d’un autre siège (MyEdO/game#6356)', () => {
  /** Le tour où les membres hantés d'Anna doivent un Test, sa fenêtre ouverte au monde de Marc. */
  const auTestDAnna = () => {
    const { o: avant, bande } = session();
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const { set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ({ compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, nightmares: true, fortune: 3 } })) } : c)) }));
    const reprise = snapshotSave(avant.partie.etat(), QUAND);
    const joueur = chezMarc(reprise), { o } = joueur;
    expect(joueur.siegeDeLaFenetre()).toBeNull();
    const etat = () => o.partie.etat();
    const { numero } = etat().tourDeCampagne!;
    const suivre = () => {
      for (let n = 0; n < 40 && etat().pendingCascade && joueur.siegeDeLaFenetre() === null; n++) {
        joueur.sansJoueur(null);
        if (etat().pendingCascade && joueur.siegeDeLaFenetre() === null) jouerLesGestesAttendus(o, [], {}, () => (joueur.siegeDeLaFenetre() === null ? null : true));
      }
    };
    for (let n = 0; n < 4 && joueur.siegeDeLaFenetre() === null; n++) {
      for (const siege of [0, 1]) tenirAuSiege(o, siege);
      jusquAuBout(joueur.tourSuivant(null));
      suivre();
    }
    expect(joueur.siegeDeLaFenetre(), 'le siège d’Anna la tient').toBe(1);
    return { joueur, bande, etat, numero };
  };

  it('sa fenêtre part chez lui, sans rien de la bande de Marc ; il y relance et y ajoute 1 DR au monde, puis le tour reprend', () => {
    const { joueur, bande, etat, numero } = auTestDAnna();
    const save = fenetreDeLaBande(etat(), bande);
    for (const sien of ['"meneur"', '"second"']) expect(JSON.stringify(save), sien).not.toContain(sien);
    const chez = relire(JSON.parse(JSON.stringify(save)) as SaveGame);
    const { pendingCascade } = chez.partie.etat();
    const ids = pendingCascade!.participants.flatMap((e) => e.participants?.map((r) => r.id) ?? [e.actorId]);
    expect([...new Set(ids)].filter((id) => !['anna', 'garde'].includes(id!))).toEqual([]);
    const id = ids[0]!;
    expect(siegeDe(chez.partie.etat(), id), 'il la tient chez lui').toBe(0);
    const rangee = () => etat().pendingCascade!.participants.flatMap((e) => e.participants ?? []).find((r) => r.id === id)!;
    expect(rangee().result, 'prémisse : à lancer').toBeNull();
    imposerLesD100(99, 98);
    joueur.auSiege(1, 'jetLancer', ['cascadeEnBande', id], null);
    const chance = membreParId(etat(), id)!.fortune!;
    joueur.auSiege(1, 'jetRelancer', ['cascadeEnBande', id], null);
    const { sl } = rangee().result!;
    joueur.auSiege(1, 'jetAjouterUnDR', ['cascadeEnBande', id], null);
    expect([membreParId(etat(), id)!.fortune, rangee().result!.sl]).toEqual([chance - 2, sl + 1]);
    joueur.auSiege(1, 'fenetreValider', ['cascade'], null);
    draineCascade(etat);
    expect([etat().pendingCascade, etat().tourDeCampagne!.numero > numero], 'le tour finit').toEqual([null, true]);
  }, 60_000);

  it('sa Chance se dépense par la session du siège 1, relance et +1 DR ; l’hôte ne joue pas à sa place', () => {
    const { o, bande, anna } = session();
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const { set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ({ compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, nightmares: true, fortune: 3 } })) } : c)) }));
    const enTest = () => {
      const p = o.partie.etat().pendingCascade;
      const etape = p?.participants[p.cursor];
      return etape?.participants?.some((r) => ['anna', 'garde'].includes(r.id)) ? etape : undefined;
    };
    for (let n = 0; n < 4 && !enTest(); n++) {
      for (const siege of [0, 1]) tenirAuSiege(o, siege);
      expect(geste(o, 'resoudreLeTour')).toBeNull();
      jouerLesGestesAttendus(o, [], {}, () => (enTest() ? true : null));
    }
    const [{ id }] = garanti(enTest(), 'étape', 'Test de la bande d’Anna').participants!;
    const heros = () => membreParId(o.partie.etat(), id)!;
    const rangee = () => enTest()!.participants!.find((r) => r.id === id)!;
    imposerLesD100(99, 98);
    if (!rangee().result) {
      expect(geste(o, 'jetLancer', 'cascadeEnBande', id), 'l’hôte n’est pas Anna').not.toBeNull();
      expect(anna.envoyer('jetLancer', 'cascadeEnBande', id)).toBeNull();
    }
    const chance = heros().fortune!;
    expect(anna.envoyer('jetRelancer', 'cascadeEnBande', id)).toBeNull();
    expect([heros().fortune, rangee().result?.roll], 'la relance').toEqual([chance - 1, 98]);
    const dr = rangee().result!.sl;
    expect(anna.envoyer('jetAjouterUnDR', 'cascadeEnBande', id)).toBeNull();
    expect([heros().fortune, rangee().result!.sl], 'le +1 DR').toEqual([chance - 2, dr + 1]);
    expect([siegeDe(o.partie.etat(), id), engages(o)]).toEqual([1, ['meneur']]);
  });

  it('« Tout résoudre » la mène au bilan, qu’elle lit chez elle et clôt ; le tour reprend sans que Marc y touche', () => {
    const { joueur, bande, etat } = auTestDAnna();
    // Une fenêtre toute à elle : sans le camp de la bande de Marc, dont la même aube ouvre le Test.
    garanti(jeuBranche(), 'jeu', 'partie branchée').set(({ pendingCascade: c }: Jeu) => ({ pendingCascade: { ...c!, participants: c!.participants.filter((e) => siegeDe(etat(), e.actorId) === 1) } }));
    const coups = [joueur.auSiege(1, 'jetLancer', ['cascade'], null)];
    const { cursor, participants } = etat().pendingCascade!;
    expect([cursor, joueur.siegeDeLaFenetre()], 'au bilan').toEqual([participants.length, 1]);
    const chez = relire(fenetreDeLaBande(etat(), bande)).partie.etat().pendingCascade!;
    expect([chez.cursor, chez.participants.map((e) => e.actorId)]).toEqual([3, ['anna', 'garde', 'anna']]);
    coups.push(joueur.auSiege(1, 'fenetreFermer', ['cascade'], null));
    expect([coups.flatMap((c) => c.resultats.map((r) => r.issue)), etat().pendingCascade?.participants[0].id === participants[0].id]).toEqual([['appliquee', 'appliquee'], false]);
  });

  it('d’une fenêtre qu’elle partage avec la bande de Carl, elle ne lit que ses rangées', () => {
    const { o, bande, carl } = sessionDeTrois();
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ecrireActeur(s, ['anna', 'garde', 'carl'], (h) => ({ ...h, nightmares: true })));
    get().avancerLHorloge(MINUTES_PER_DAY);
    runDailyUpkeep(get, set, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    const rangees = (c: Jeu['pendingCascade']) => [...new Set(c!.participants.flatMap((e) => e.participants?.map((r) => r.id) ?? [e.actorId]))].sort();
    expect([rangees(get().pendingCascade), rangees(fenetreDeLaBande(get(), bande).data.pendingCascade), rangees(fenetreDeLaBande(get(), carl).data.pendingCascade)])
      .toEqual([['anna', 'carl', 'garde'], ['anna', 'garde'], ['carl']]);
  });

  it('la fin de Marc, due pendant qu’Anna tient sa fenêtre, attend et ne part pas chez elle', () => {
    const { o, bande } = session(E, [{ id: 'v', titre: 'Gagné', when: { kind: 'flag', expr: 'v' } }]);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    poser('v');
    set((s: Jeu) => ecrireActeur(s, ['anna', 'garde'], (h) => ({ ...h, nightmares: true })));
    get().avancerLHorloge(MINUTES_PER_DAY);
    runDailyUpkeep(get, set, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    expect([get().pendingCascade !== null, recap(o)], 'prémisse').toEqual([true, 'Gagné']);
    const { data } = fenetreDeLaBande(get(), bande);
    expect([new Set(data.pendingCascade?.participants.flatMap((e) => e.participants?.map((r) => r.id) ?? [])), data.pendingChapterRecap]).toEqual([new Set(['anna', 'garde']), null]);
  });

  it('le même Test à un membre de la bande d’Anna attend à son siège, à un membre de l’IA se joue d’office', () => {
    const { o: avant } = session();
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const flow = { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire' }, reussite: lever('joue'), echec: lever('joue') } as never;
    const save = snapshotSave(avant.partie.etat(), QUAND);
    expect(['anna', 'g1'].map((heroId) => {
      const joueur = chezMarc(save), etat = () => joueur.o.partie.etat();
      const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
      runFlow(get, set, flow, 'Test', { heroId });
      return [joueur.siegeDeLaFenetre(), testOuvert(etat()) !== null];
    })).toEqual([[1, true], [null, false]]);
  });
});

describe('les minuteries d’une session', () => {
  const minuterie = (minutes: number, flow: object, plus: object = {}) => ({ type: 'delayedEffect', afterMinutes: minutes, flow, ...plus } as unknown as Effect);
  const quete = { type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', when: { kind: 'flag', expr: 'fini' } };
  const px = (o: PartieAuGroupe, id: string) => effectifDeLaCompagnie(o.partie.etat(), id).filter((h) => ['anna', 'garde', 'meneur'].includes(h.id)).map((h) => h.xp ?? 0);
  const participants = (o: PartieAuGroupe) => o.partie.etat().scheduledEffects.map((e) => e.participant);

  it('celle d’Anna joue à son heure, à sa bande : ni PX, ni objectif, ni drapeau à Marc ; son drapeau la désamorce', () => {
    const { o, bande, groupe } = session();
    effet(minuterie(60, { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 77 }] } }, { kind: 'effet', effet: quete }, lever('a-anna'),
    ] }), 'anna');
    effet(minuterie(60, lever('desamorcee'), { cancelFlag: 'non' }), 'anna');
    poser('non', 'anna');
    expect(participants(o)).toEqual([1, 1]);
    const avant = [px(o, bande), px(o, groupe)];
    o.partie.etat().avancerLHorloge(60);
    expect([px(o, bande), px(o, groupe)]).toEqual([avant[0].map((n) => n + 77), avant[1]]);
    expect([o.partie.etat().flags, drapeaux(o, bande), participants(o)]).toEqual([{}, { 'a-anna': true, non: true }, []]);
    expect(o.partie.etat().objectives.map((x) => [x.id, x.porteur])).toEqual([['quete', { compagnie: bande }]]);
  });

  it('celle de Marc ne joue qu’à la sienne, qu’un drapeau d’Anna ne désamorce pas', () => {
    const { o, bande } = session();
    effet(minuterie(60, lever('a-marc'), { cancelFlag: 'non' }));
    poser('non', 'anna');
    expect(participants(o)).toEqual([0]);
    o.partie.etat().avancerLHorloge(60);
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([{ 'a-marc': true }, { non: true }]);
  });

  it('celles de l’ouverture, jouée avant que les joueurs s’assoient, et celle qu’elles programment, sont à chaque bande', () => {
    const { o, bande } = session(E, [], () => effet(minuterie(60, { kind: 'sequence', etapes: [lever('premiere'), { kind: 'effet', effet: minuterie(480, lever('seconde')) }] })));
    expect(participants(o)).toEqual([undefined]);
    tourDeTenue(o);
    expect([o.partie.etat().flags, drapeaux(o, bande), participants(o)]).toEqual([{ premiere: true }, { premiere: true }, [undefined]]);
    tourDeTenue(o);
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([{ premiere: true, seconde: true }, { premiere: true, seconde: true }]);
  });

  it('commune, ce que pose la suite de son Test est à tous, la minuterie comprise ; celle de Marc reste à Marc', () => {
    preferenceDef('combat-cadence')!.set('manuel');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const issue = { kind: 'sequence', etapes: [lever('apres'), { kind: 'effet', effet: { type: 'delayedEffect', afterDays: 9, flow: lever('loin') } }] };
    const { o, bande } = session(E, [], () => {
      effet(minuterie(60, { kind: 'sequence', etapes: [lever('avant'), { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, succes: issue, echec: issue }, lever('fin')] }));
      effet(minuterie(60, lever('ensuite')));
    });
    effet(minuterie(20 * MINUTES_PER_DAY, lever('a-marc')));
    tourDeTenue(o);
    const tous = { avant: true, apres: true, fin: true, ensuite: true };
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([tous, tous]);
    expect(participants(o)).toEqual([0, undefined]);
  });

  it('commune, la partie sauvée et relue à chaque étape du tour qu’elle suspend finit au même monde que jouée d’un trait : son Test, son reste, l’entretien et la nuit des deux bandes, une fois chacun', () => {
    onTestFinished(() => preferenceDef('combat-cadence')!.set('auto'));
    const unJour = { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, duree: MINUTES_PER_DAY } };
    const issue = { kind: 'sequence', etapes: [lever('apres'), { kind: 'effet', effet: { type: 'delayedEffect', afterDays: 9, flow: lever('loin') } }] };
    const jouer = (relue: boolean) => {
      const s = session(E, [], () => {
        effet(minuterie(60, { kind: 'sequence', etapes: [lever('avant'), { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, succes: issue, echec: issue }, lever('fin')] }));
        effet(minuterie(60, lever('ensuite')));
      }, unJour);
      preferenceDef('combat-cadence')!.set('manuel');
      let o: PartieAuGroupe = s.o;
      effet(minuterie(20 * MINUTES_PER_DAY, lever('a-marc')));
      const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
      const malade = <H extends Combatant>(h: H): H => ({ ...h, nightmares: true, activeEffects: [effetDIvresseDeTest(1)] });
      set({
        party: get().party.map(malade),
        compagnies: get().compagnies.map((c) => (c.id === s.bande ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: malade(m.heros) })) } : c)),
      });
      for (const siege of [0, 1]) tenirAuSiege(o, siege);
      expect(geste(o, 'resoudreLeTour')).toBeNull();
      avecSesReprises(o, o.partie.reprendreLaCadence());
      const etapes: unknown[] = [];
      while (o.partie.etat().pendingCascade) {
        if (relue) {
          const save = snapshotSave(o.partie.etat(), QUAND);
          fermer(o);
          o = relire(save, unJour);
          ouvrirLaSession(o, 'Marc', 'Anna');
          expect(geste(o, 'affecterLeParticipantAuSiege', 1, 1)).toBeNull();
        }
        const { participants, cursor } = o.partie.etat().pendingCascade!;
        etapes.push([participants[cursor]?.kind, jeteursDe(participants[cursor])]);
        avanceEtapeCascade(() => o.partie.etat());
        avecSesReprises(o, o.partie.reprendreLaCadence());
      }
      return { etapes, drapeaux: [o.partie.etat().flags, drapeaux(o, s.bande)], minuteries: participants(o), numero: o.partie.etat().tourDeCampagne!.numero, monde: monde(o) };
    };
    const dUnTrait = jouer(false);
    const tous = { avant: true, apres: true, fin: true, ensuite: true };
    expect(dUnTrait).toMatchObject({ drapeaux: [tous, tous], minuteries: [0, undefined], numero: 2 });
    const [camps, tests] = [true, false].map((camp) => dUnTrait.etapes.map((e) => String(e)).filter((e) => e.startsWith('campement') === camp));
    expect(camps, 'le camp de chaque bande').toEqual(expect.arrayContaining(['campement,anna', 'campement,meneur']));
    expect(new Set(tests), 'chaque Test du tour, aux deux bandes').toEqual(new Set([
      'round,', 'testDeScene,meneur', ...['anna', 'garde', 'meneur'].flatMap((id) => [`cauchemar,${id}`, `dessoulage,${id}`]),
    ]));
    expect(jouer(true)).toEqual(dUnTrait);
  });

  it('celle d’un joueur sans bande attend qu’il en retrouve une', () => {
    const { o, bande } = session();
    effet(minuterie(60, lever('a-anna')), 'anna');
    geste(o, 'affecterLaCompagnieAuSiege', bande, null);
    o.partie.etat().avancerLHorloge(120);
    expect([o.partie.etat().flags, participants(o)]).toEqual([{}, [1]]);
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    o.partie.etat().avancerLHorloge(1);
    expect([o.partie.etat().flags, drapeaux(o, bande), participants(o)]).toEqual([{}, { 'a-anna': true }, []]);
  });
});

describe('les fins, une par bande (MyEdO/game#5325)', () => {
  const MIENNE = { factionDuGroupe: true } as const;
  const deux = 2 * REGLAGE.duree / MINUTES_PER_DAY;
  const non = (of: ConditionCondCtx): ConditionCondCtx => ({ kind: 'not', of });
  const vivants = (min: number): ConditionCondCtx => ({ kind: 'membresVivants', min });
  /** Le patron de Malepierre : chef mort, bande réduite, la date perdue ou gagnée, la cité tenue, la dernière bande. */
  const FINS: ClotureBlock[] = [
    { id: 'plus-de-chef', perdue: true, titre: 'Plus personne', when: { kind: 'all', of: [{ kind: 'partyDead', who: 'all' }, non(vivants(1))] } as ConditionCondCtx },
    { id: 'bande-reduite', perdue: true, titre: 'La bande se défait', pendantJours: deux, when: { kind: 'all', of: [vivants(1), non(vivants(2))] } },
    { id: 'date-perdue', perdue: true, titre: 'Date perdue', when: { kind: 'all', of: [{ kind: 'flag', expr: 'date' }, non({ kind: 'lieuxTenus', enTete: true })] } },
    { id: 'cite-prise', titre: 'Maîtres de la cité', pendantJours: deux, when: { kind: 'all', of: [{ kind: 'lieuxTenus', min: 2 }, { kind: 'tenant', lieu: { lieu: { id: E } }, tenant: MIENNE }] } as ConditionCondCtx },
    { id: 'derniere-bande', titre: 'La dernière bande', when: { kind: 'all', of: [vivants(1), non({ kind: 'membresVivants', rivales: true, min: 1 })] } },
    { id: 'date-gagnee', titre: 'Date gagnée', when: { kind: 'all', of: [{ kind: 'flag', expr: 'date' }, { kind: 'lieuxTenus', enTete: true }] } },
  ];
  /** La session aux fins `FINS`, Marc à la ligue, Anna à la jalouse, les Gardes de l'IA en A. */
  function sessionAuxFins(avant?: () => void) {
    const c = session(A, FINS, avant);
    c.o.partie.etat().recruterLeHeros(engage('tiers'));
    duMonde({ op: 'changerDeFaction', compagnie: { id: c.bande }, faction: { id: JALOUSE } });
    return c;
  }
  const prendre = (faction: string, ...lieux: string[]) =>
    duMonde(...lieux.map((id) => ({ op: 'changerDeTenant', lieu: { lieu: { id } }, tenant: { faction: { id: faction } } })));

  it('la bande réduite d’Anna tient sa fin ; à son terme son récap s’ouvre au monde, elle quitte la partie, et Marc continue', () => {
    const { o, bande, groupe } = sessionAuxFins();
    tuer(o, 'garde');
    const tenue = () => o.partie.etat().finsTenues[1]?.['bande-reduite'];
    const debut = tenue();
    expect([debut, o.partie.etat().finsTenues[0]?.['bande-reduite']]).toEqual([o.partie.etat().gameTime, undefined]);
    tourDeTenue(o);
    expect([tenue(), recap(o)]).toEqual([debut, null]);
    tourDeTenue(o);
    expect(recap(o)).toBe('La bande se défait');
    expect(o.partie.etat().pendingChapterRecap!.tombes.map((h) => h.id)).toEqual(['garde']);
    expect(geste(o, 'resoudreLeTour')).toEqual({ motif: 'bandeAuTerme', siege: 'Anna' });
    const avant = o.partie.etat();
    valider(o);
    const s = o.partie.etat();
    expect([s.compagnieDuGroupe, s.party, s.net.mySeat, compagnieParId(s, bande), s.clotureConsommee, recap(o)]).toEqual([groupe, avant.party, 0, undefined, false, null]);
    expect([s.finsTenues[1], s.finsAtteintes[1], bandesDesJoueurs(s).map((b) => b.participant), s.net.seatNames]).toEqual([undefined, undefined, [0], { 0: 'Marc', 1: 'Anna' }]);
    const { numero } = s.tourDeCampagne!;
    tourDeTenue(o);
    expect(o.partie.etat().tourDeCampagne!.numero, 'Marc joue la suite').toBe(numero + 1);
  });

  it('les bandes des autres joueurs sont des rivales ; la dernière gagne et ferme la partie à tous', () => {
    const { o } = sessionAuxFins();
    tuer(o, 'g1', 'g2');
    expect(recap(o), 'l’IA morte, Anna reste une rivale').toBeNull();
    tuer(o, 'anna', 'garde');
    expect(recap(o), 'la fin perdue d’Anna passe avant la victoire de Marc').toBe('Plus personne');
    valider(o);
    expect(recap(o)).toBe('La dernière bande');
    valider(o);
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
  });

  it('la cité tenue par Anna deux tours : sa victoire ferme la partie à tous', () => {
    const { o } = sessionAuxFins();
    prendre(JALOUSE, D, E);
    tourDeTenue(o);
    expect(o.partie.etat().finsAtteintes).toEqual({});
    tourDeTenue(o);
    expect([recap(o), o.partie.etat().finsAtteintes, geste(o, 'resoudreLeTour')]).toEqual(['Maîtres de la cité', { 1: 'cite-prise' }, { motif: 'campagneFinie' }]);
    valider(o);
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
  });

  it('à la date programmée avant la session, chacun la lit : celle qui n’est pas en tête est perdue, l’autre gagne', () => {
    const { o } = sessionAuxFins(() => effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever('date') } as unknown as Effect));
    prendre(LIGUE, A, B, C, D);
    tourDeTenue(o);
    expect(recap(o)).toBe('Date perdue');
    valider(o);
    expect(recap(o)).toBe('Date gagnée');
  });

  it('la fin perdue de Marc ne donne le groupe à personne : il tient le monde sans bande, Anna garde la sienne à son siège, et le tour se joue', () => {
    const { o, bande, groupe, anna } = sessionAuxFins();
    poser('de-marc');
    poser('d-anna', 'anna');
    effet({ type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', when: { kind: 'flag', expr: 'fini' } } as unknown as Effect);
    aLaBande({ op: 'px', amount: 500 } as GameOp, 'anna');
    tuer(o, 'meneur', 'second', 'tiers');
    expect([recap(o), mondeAuRepos(o.partie)], 'sa fin attend sa lecture, le monde ne se garde pas').toEqual(['Plus personne', false]);
    valider(o);
    const s = o.partie.etat();
    expect(mondeAuRepos(o.partie)).toBe(true);
    expect([groupeSansBande(s), engages(o), s.net.mySeat, s.lieuOuvert, compagnieParId(s, groupe), s.clotureConsommee]).toEqual([true, [], 0, false, undefined, false]);
    expect([s.flags, drapeaux(o, bande), s.objectives, siegeDe(s, 'anna'), siegeDeLaCompagnie(s, bande), siegesEnAttente(s), hoteFini(o.partie)]).toEqual([{}, { 'd-anna': true }, [], 1, 1, [1], true]);
    expect(anna.envoyer('acheterLaCaracteristique', 'anna', 'endurance')).toBeNull();
    expect(membreParId(o.partie.etat(), 'anna')!.xp, 'ses PX, dépensés par sa session').toBeLessThan(membreParId(s, 'anna')!.xp!);
    const { numero } = s.tourDeCampagne!;
    for (const attendu of [numero + 1, numero + 2]) {
      const { chez } = chezElle(o, bande);
      expect([engages(chez), chez.partie.etat().compagnies.some((c) => c.id === s.compagnieDuGroupe)], 'sa semaine lui arrive, sans trace du monde sans bande').toEqual([['anna', 'garde'], false]);
      tenirAuSiege(chez, 0);
      expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
      resoudre(o);
      expect([o.partie.etat().tourDeCampagne!.numero, recap(o)], 'Anna joue la suite').toEqual([attendu, null]);
    }
    expect(typeof lireSave(JSON.stringify(snapshotSave(o.partie.etat(), QUAND)), null, composerLeJeu({ regles: {} }))).toBe('object');
  });

  it('anéantie dans sa semaine, la bande d’Anna rentre telle quelle, et sa fin s’ouvre au monde', () => {
    const { o, bande } = sessionAuxFins();
    const { chez } = chezElle(o, bande);
    tuer(chez, 'anna', 'garde');
    expect([chez.partie.etat().partyWiped, recap(chez)], 'rien ne la lui dit chez elle').toEqual([false, null]);
    tenirAuSiege(chez, 0);
    expect([o.partie.rendreLaBande(renvoyee(chez)).refus, recap(o), termeDUneBande(o.partie.etat())?.bande.siege]).toEqual([undefined, 'Plus personne', 1]);
  });

  it('l’ouverture de la campagne est à toutes les bandes : l’hôte sans bande, son échéance joue aux autres, celle d’Anna reste à elle, et sa victoire, la dernière, ferme la partie', () => {
    const { o, bande } = sessionAuxFins();
    const ouverture = { kind: 'sequence', etapes: [lever('ouverte'), { kind: 'effet', effet: { type: 'delayedEffect', afterMinutes: 60, flow: lever('date') } }] } as never;
    expect(geste(o, 'fenetreFermer', 'ecranDuLieu')).toBeNull();
    expect(o.partie.jouerLeFlowDeScene({ flow: ouverture, commun: true }).refus).toBeUndefined();
    expect([o.partie.etat().flags, drapeaux(o, bande)]).toEqual([{ ouverte: true }, { ouverte: true }]);
    prendre(JALOUSE, A, B, C, D);
    effet({ type: 'delayedEffect', afterMinutes: 30, flow: lever('la-sienne') } as unknown as Effect, 'anna');
    tuer(o, 'meneur', 'second', 'tiers');
    valider(o);
    expect(o.partie.etat().scheduledEffects.map((e) => e.participant), 'la commune, puis la sienne').toEqual([undefined, 1]);
    tourDeTenue(o);
    expect([drapeaux(o, bande), recap(o), o.partie.etat().finsAtteintes]).toEqual([{ ouverte: true, 'la-sienne': true, date: true }, 'Date gagnée', { 1: 'date-gagnee' }]);
    valider(o);
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
  });

  it('la dernière bande perdue ferme la partie : son récap, ou, sans fin de l’auteur, l’écran de son anéantissement', () => {
    for (const clotures of [FINS, []]) {
      const { o } = clotures.length ? sessionAuxFins() : session(A);
      const lire = () => (clotures.length ? valider(o) : o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never));
      tuer(o, ...effectifDeLaCompagnie(o.partie.etat(), o.partie.etat().compagnieDuGroupe).map((h) => h.id));
      lire();
      expect([o.partie.etat().clotureConsommee, groupeSansBande(o.partie.etat())]).toEqual([false, true]);
      tuer(o, 'anna', 'garde');
      expect([recap(o), o.partie.etat().partyWiped]).toEqual(clotures.length ? ['Plus personne', false] : [null, true]);
      lire();
      expect([o.partie.etat().clotureConsommee, o.partie.etat().partyWiped, o.partie.etat().screen]).toEqual([true, false, 'campaign']);
      fermer(o);
    }
  });

  it('un coffre `unique` fouillé par la bande partie ne se fouille plus par une autre, chez elle au même lieu', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const fouille = { id: 'fouiller', unique: true, flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 50 }] } } };
    scenes[1].entities.push({ id: 'coffre', kind: 'prop', pos: { x: 2, y: 1 }, label: 'Coffre', decor: { id: 'coffre' }, usable: { actions: [fouille] } } as never);
    const o = tenue(ouvrirLeLancement(ENTREES, JEU_A_RESERVE, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[1].id, null), () => {}));
      o.partie.etat().recruterLeHeros(engage('meneur'));
    jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: B } } } as never);
    const bande = poserSous(o, 'Bande d’Anna', ['anna', 'garde'], B, JALOUSE, undefined);
    o.partie.etat().ouvrirLeLieu();
    ouvrirLaSession(o, 'Marc', 'Anna');
    geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
    const px = (id: string) => effectifDeLaCompagnie(o.partie.etat(), id).map((h) => h.xp ?? 0);
    const fouiller = (chez: PartieAuGroupe) => {
      geste(chez, 'fenetreFermer', 'ecranDuLieu');
      const refus = geste(chez, 'jouerAction', 'coffre', 'fouiller');
      draineLeTour(chez);
      chez.partie.etat().ouvrirLeLieu();
      return refus;
    };
    const groupe = o.partie.etat().compagnieDuGroupe;
    const [avantMarc, avantAnna] = [px(groupe), px(bande)];
    expect([fouiller(o), px(groupe)], 'prémisse : Marc le fouille').toEqual([null, avantMarc.map((n) => n + 50)]);
    tuer(o, 'meneur');
    o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never);
    const { chez } = chezElle(o, bande);
    expect([fouiller(chez), chez.partie.etat().party.map((h) => h.xp ?? 0)]).toEqual([{ motif: 'offreAbsente', action: 'Fouiller' }, avantAnna]);
  });

  it('une bande anéantie sans fin de l’auteur a l’écran de son anéantissement, celle d’un invité comme celle de l’hôte, puis quitte la partie', () => {
    const { o, bande, carl, groupe } = sessionDeTrois();
    geste(o, 'affecterLaCompagnieAuSiege', carl, 2);
    const lire = () => o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never);
    tuer(o, 'anna', 'garde');
    expect([o.partie.etat().partyWiped, termeDUneBande(o.partie.etat())?.bande.siege]).toEqual([true, 1]);
    lire();
    expect([o.partie.etat().partyWiped, compagnieParId(o.partie.etat(), bande), o.partie.etat().compagnieDuGroupe]).toEqual([false, undefined, groupe]);
    tuer(o, 'meneur', 'second');
    expect([o.partie.etat().partyWiped, termeDUneBande(o.partie.etat())?.bande.siege]).toEqual([true, 0]);
    lire();
    const s = o.partie.etat();
    expect([s.partyWiped, s.screen, groupeSansBande(s), engages(o), s.net.mySeat, siegeDe(s, 'carl')]).toEqual([false, 'campaign', true, [], 0, 2]);
  });

  it('le dernier héros debout d’une bande damné : la bande est anéantie (LDB 19 l.89)', () => {
    const { o, bande } = session(A);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    tuer(o, 'garde');
    set((s: Jeu) => ecrireActeur(s, ['anna'], (h) => ({ ...h, damned: true, outOfRencontre: true })));
    checkPartyWiped(get, set);
    expect(effectifDeLaCompagnie(get(), bande).map((h) => h.id), 'son damné y reste jusqu’à son terme').toEqual(['anna', 'garde']);
    relireLesConditionsDEtat(get, set);
    expect([get().partyWiped, termeDUneBande(get())?.bande.compagnie]).toEqual([true, bande]);
  });

  it('un survivant aux mains de l’ennemi : la bande n’est pas anéantie, elle peut le racheter ; mort en captivité, elle l’est', () => {
    const { o, bande } = session(A);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    const [garde] = effectifDeLaCompagnie(get(), bande).filter((h) => h.id === 'garde');
    set((s: Jeu) => ({
      compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.filter((m) => m.heros.id !== 'garde') } : c)),
      detenus: [{ heros: garde, compagnie: bande, lieu: { lieu: A as never }, geole: 'poste', gravite: 'mineur', depuis: s.gameTime, captif: {} }],
    }));
    tuer(o, 'anna');
    expect([get().partyWiped, termeDUneBande(get())]).toEqual([false, undefined]);
    set((s: Jeu) => ({ detenus: s.detenus.map((d) => ({ ...d, heros: { ...d.heros, dead: true } })) }));
    expect(termeDUneBande(get())?.bande.compagnie).toBe(bande);
  });

  it('un vivant dans une autre de ses compagnies : la bande n’est pas anéantie ; son dernier mort la fait quitter, toutes ses compagnies avec elle', () => {
    const { o, bande } = session(A);
    o.partie.etat().creerLaCompagnie('Seconde d’Anna', undefined);
    const seconde = o.partie.etat().compagnies.slice(-1)[0].id;
    o.partie.etat().recruterLeHeros(engage('ailleurs'), seconde);
    geste(o, 'affecterLaCompagnieAuSiege', seconde, 1);
    tuer(o, 'anna', 'garde');
    expect([compagnieParId(o.partie.etat(), bande)?.participant, o.partie.etat().partyWiped]).toEqual([1, false]);
    tuer(o, 'ailleurs');
    o.partie.envoyer({ type: 'fenetreFermer', args: ['aneantissement'] } as never);
    expect([bande, seconde].map((id) => compagnieParId(o.partie.etat(), id))).toEqual([undefined, undefined]);
  });

  it('deux victoires au même tour : chacune a son récap, PX compris, que la save garde, puis la partie se ferme', () => {
    const { o } = session(E, [{ id: 'v', titre: 'Gagné', when: { kind: 'flag', expr: 'v' } }]);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ({ chapitreDepuis: snapshotChapitre([...s.party, ...s.compagnies.flatMap((c) => c.reserve.map((m) => m.heros))], s.gameTime) }));
    aLaBande({ op: 'px', amount: 10 } as GameOp, 'anna');
    set({ flags: { v: true }, compagnies: get().compagnies.map((c) => (c.participant === 1 ? { ...c, flags: { v: true } } : c)) });
    relireLesConditionsDEtat(get, set);
    expect([o.partie.etat().finsAtteintes, o.partie.etat().pendingChapterRecap]).toMatchObject([{ 0: 'v', 1: 'v' }, { titre: 'Gagné', px: 0 }]);
    valider(o);
    expect([o.partie.etat().clotureConsommee, o.partie.etat().victoiresLues, o.partie.etat().pendingChapterRecap]).toMatchObject([false, [0], { titre: 'Gagné', px: 20 }]);
    const save = snapshotSave(o.partie.etat(), QUAND);
    const pxDeMarc = o.partie.etat().party.map((h) => h.xp);
    valider(o);
    expect([o.partie.etat().clotureConsommee, geste(o, 'resoudreLeTour')]).toEqual([true, { motif: 'campagneFinie' }]);
    expect(o.partie.etat().party.map((h) => h.xp), 'la séance de Marc ne se termine qu’une fois').toEqual(pxDeMarc);
    fermer(o);
    const relue = relire(save);
    expect([relue.partie.etat().victoiresLues, relue.partie.etat().pendingChapterRecap?.px]).toEqual([[0], 20]);
  });

  it('le départ d’une bande perdue se dit au journal, sans oubli ni dissolution ; ses objectifs partent avec elle', () => {
    const { o, bande } = sessionAuxFins();
    effet({ type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', when: { kind: 'flag', expr: 'fini' } } as unknown as Effect, 'anna');
    expect(o.partie.etat().objectives.map((x) => x.porteur)).toEqual([{ compagnie: bande }]);
    tuer(o, 'anna', 'garde');
    valider(o);
    const faits = faitsDuTour(o).filter((f) => 'compagnie' in f && f.compagnie.id === bande);
    expect(faits.map((f) => f.genre).slice(-1)).toEqual(['bande-partie']);
    expect(faits.some((f) => f.genre === 'oubli' || f.genre === 'dissolution')).toBe(false);
    const { journal } = o.partie.etat();
    expect(redigerLEntree(journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'bande-partie')!)).toBe('Bande d’Anna quitte la partie.');
    expect([o.partie.etat().objectives, o.partie.etat().objectifsSoldes], 'ni en cours, ni échoués').toEqual([[], []]);
    expect(typeof lireSave(JSON.stringify(snapshotSave(o.partie.etat(), QUAND)), null, composerLeJeu({ regles: {} }))).toBe('object');
  });
});

describe('la save d’une session', () => {
  it('se rouvre hors ligne ; la session rouverte, le joueur rattaché à son participant retrouve sa bande et ses drapeaux', () => {
    const { o, bande, groupe } = session();
    poser('indice', 'anna');
    tenirAuSiege(o, 0);
    const save = snapshotSave(o.partie.etat(), QUAND);
    fermer(o);
    const r = relire(save);
    const s = r.partie.etat();
    expect([s.net, siegeDeLaCompagnie(s, bande), bandesDesJoueurs(s).map((b) => b.participant)]).toEqual([initialNet(), 0, [0, 1]]);
    expect(s.tourDeCampagne!.ordres[groupe], 'l’ordre de Marc est gardé').toEqual(TENIR);
    ouvrirLaSession(r, 'Marc', 'Berthe', 'Anna');
    expect(geste(r, 'affecterLeParticipantAuSiege', 1, 2)).toBeNull();
    expect([siegeDeLaCompagnie(r.partie.etat(), bande), drapeaux(r, bande), siegesEnAttente(r.partie.etat())]).toEqual([2, { indice: true }, [2]]);
  });

  it('un participant inconnu de la campagne est refusé, à une compagnie comme à une minuterie', () => {
    const { o, bande } = session();
    effet({ type: 'delayedEffect', afterDays: 9, flow: lever('loin') } as unknown as Effect);
    const save = snapshotSave(o.partie.etat(), QUAND);
    const lue = (data: object) => lireSave(JSON.stringify({ ...save, data: { ...save.data, ...data } }), null, composerLeJeu({ regles: {} }));
    const compagnie = (participant: unknown) => lue({ compagnies: save.data.compagnies.map((c) => (c.id === bande ? { ...c, participant } : c)) });
    const minuterie = (participant: unknown) => lue({ scheduledEffects: save.data.scheduledEffects.map((e) => ({ ...e, participant })) });
    for (const sous of [compagnie, minuterie]) {
      expect(typeof sous(1)).toBe('object');
      expect([2, -1, 1.5, 'Anna'].map(sous)).toEqual(['sceneInvalide', 'sceneInvalide', 'sceneInvalide', 'sceneInvalide']);
    }
  });

  it('trois tours à deux sièges, Marc attaqué par l’IA, Anna en marche, la partie sauvée et relue au milieu', () => {
    const premiere = session(B);
    let { anna } = premiere;
    let o: PartieAuGroupe = premiere.o;
    const [{ compagnie: groupe }, { compagnie: bande }] = bandesDesJoueurs(o.partie.etat());
    const jouerLeTour = (ordreDAnna: object) => {
      tenirAuSiege(o, 0);
      expect(anna.envoyer('ordonner', bande, ordreDAnna)).toBeNull();
      resoudre(o);
      while (o.partie.etat().tourDeCampagne!.rencontres.length) {
        const d = ouvrirLaRencontre(o, JEU_A_RESERVE);
        rendreEtFinirLeTour(o, d, jouerLeCombat(d, [d.lancement]).issue);
        batailles++;
      }
    };
    let batailles = 0;
    const versD = { verbe: 'deplacer', route: 'route-2', vers: { lieu: D }, mode: 'pied' };
    jouerLeTour(versD);
    expect([batailles, compagnieParId(o.partie.etat(), bande)!.position]).toEqual([1, { lieu: D }]);
    const save = snapshotSave(o.partie.etat(), QUAND);
    fermer(o);
    o = relire(save);
    ouvrirLaSession(o, 'Marc', 'Anna');
    geste(o, 'affecterLeParticipantAuSiege', 1, 1);
    anna = rejoindre(o, 1);
    jouerLeTour({ ...versD, route: 'route-3', vers: { lieu: E } });
    jouerLeTour(TENIR);
    const s = o.partie.etat();
    expect([s.tourDeCampagne!.numero, compagnieParId(s, bande)!.position, siegeDeLaCompagnie(s, bande), siegeDeLaCompagnie(s, groupe)]).toEqual([4, { lieu: E }, 1, 0]);
  }, 180_000);
});

/** La bande `compagnie` partie chez son joueur, sa partie telle qu'il la reçoit, ouverte. */
function chezElle(o: PartieAuGroupe, compagnie: string): { save: SaveGame; chez: PartieAuGroupe } {
  const { partie, refus } = o.partie.envoyerLaBande(compagnie);
  expect(refus).toBeUndefined();
  const save = JSON.parse(JSON.stringify(garanti(partie, compagnie, 'partie de la bande'))) as SaveGame;
  return { save, chez: relire(save) };
}
/** La partie `chez` telle que son joueur la renvoie. */
const renvoyee = (chez: PartieAuGroupe): SaveGame => JSON.parse(JSON.stringify(snapshotSave(chez.partie.etat(), QUAND))) as SaveGame;
const objectif = (id: string) => ({ type: 'setObjective', id, titre: `Titre ${id}`, desc: `Récit ${id}`, when: { kind: 'flag', expr: `fini-${id}` } }) as unknown as Effect;
/** L'état du monde de `o`, hors des dés. */
const monde = (o: PartieAuGroupe) => snapshotSave(o.partie.etat(), QUAND).data;

/** Une ligne de journal qui nomme `nom`, de rang `ligne`. */
const chronique = (nom: string, ligne: number) => ({ sorte: 'texte', texte: `${nom}-${ligne}` }) as never;

describe('le monde rouvert par un autre de ses joueurs (MyEdO/game#5325)', () => {
  /** Le monde de Marc, Anna et Carl après un tour, chacun son drapeau et sa minuterie, Anna sa fin tenue et son personnage. */
  const troisBandes = () => {
    const t = sessionDeTrois();
    geste(t.o, 'affecterLaCompagnieAuSiege', t.carl, 2);
    t.o.partie.etat().engagerLeHeros('second');
    for (const [flag, heros] of [['secret-de-Marc'], ['secret-d-Anna', 'anna'], ['secret-de-Carl', 'carl']]) {
      poser(flag, heros);
      effet({ type: 'delayedEffect', afterDays: 40, flow: lever(flag) } as unknown as Effect, heros);
    }
    const { set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s: Jeu) => ({ succession: { ...s.succession, titulaireParHeros: { ...s.succession.titulaireParHeros, anna: 1, carl: 2 } }, finsTenues: { 0: {}, 1: { gloire: s.gameTime } }, victoiresLues: [1] }));
    tourDeTenue(t.o);
    return t;
  };
  const brute = (o: PartieAuGroupe) => JSON.parse(JSON.stringify(snapshotSave(o.partie.etat(), QUAND))) as SaveGame;

  it('Anna y est la joueuse locale, sa bande au groupe ; Marc et Carl retrouvent leurs bandes au nouveau salon, et le tour se joue', () => {
    const { o, bande, carl, groupe } = troisBandes();
    const s = o.partie.etat();
    const a = relire(mondeOuvertPar(s, 1, QUAND));
    const etat = () => a.partie.etat();
    expect(bandesDesJoueurs(etat()).map((b) => [b.participant, b.compagnie])).toEqual([[0, bande], [1, groupe], [2, carl]]);
    expect([etat().joueurLocal, etat().participantsDeCampagne]).toEqual(['Anna', [{ id: 1, nom: 'Marc' }, { id: 2, nom: 'Carl' }]]);
    expect([engages(a), etat().flags, drapeaux(a, groupe), drapeaux(a, carl)]).toEqual([['anna', 'garde'], { 'secret-d-Anna': true }, { 'secret-de-Marc': true }, { 'secret-de-Carl': true }]);
    expect([etat().succession.titulaireParHeros, etat().finsTenues[0], etat().victoiresLues, etat().scheduledEffects.map((e) => e.participant)])
      .toEqual([{ ...s.succession.titulaireParHeros, meneur: 1, second: 1, anna: 0, carl: 2 }, s.finsTenues[1], [0], [1, 0, 2]]);
    ouvrirLaSession(a, 'Anna', 'Marc', 'Carl');
    expect([geste(a, 'affecterLeParticipantAuSiege', 1, 1), geste(a, 'affecterLeParticipantAuSiege', 2, 2)]).toEqual([null, null]);
    if (!etat().lieuOuvert) etat().ouvrirLeLieu();
    const { numero } = etat().tourDeCampagne!;
    tourDeTenue(a);
    expect(etat().tourDeCampagne!.numero).toBe(numero + 1);
  });

  it('rouvert par un joueur sans bande : il tient le monde à la place de l’hôte, chaque bande à son joueur, et le tour se joue', () => {
    const { o, bande, carl, groupe } = troisBandes();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    quitterLaPartie(get, set, bandesDesJoueurs(o.partie.etat())[1]);
    const a = relire(mondeOuvertPar(o.partie.etat(), 1, QUAND));
    const etat = () => a.partie.etat();
    expect([groupeSansBande(etat()), engages(a), compagnieParId(etat(), bande), etat().joueurLocal]).toEqual([true, [], undefined, 'Anna']);
    expect([...bandesReprises(a.partie).values()].map((b) => [b.participant, b.compagnie])).toEqual([[1, groupe]]);
    ouvrirLaSession(a, 'Anna', 'Marc', 'Carl');
    expect([geste(a, 'affecterLeParticipantAuSiege', 1, 1), geste(a, 'affecterLeParticipantAuSiege', 2, 2)]).toEqual([null, null]);
    expect([siegesEnAttente(etat()), siegeDeLaCompagnie(etat(), groupe), siegeDeLaCompagnie(etat(), carl)]).toEqual([[1, 2], 1, 2]);
    const { numero } = etat().tourDeCampagne!;
    tourDeTenue(a);
    expect(etat().tourDeCampagne!.numero).toBe(numero + 1);
    const deMarc = relire(mondeOuvertPar(etat(), 1, QUAND)).partie.etat();
    expect([deMarc.compagnieDuGroupe, bandesDesJoueurs(deMarc).map((b) => b.compagnie)], 'rendu à Marc').toEqual([groupe, [groupe, carl]]);
  });

  it('rouvert par elle puis rendu à Marc, le monde d’origine, clé par clé, hors la scène où il se tenait', () => {
    const { o } = troisBandes();
    const avant = brute(o);
    const chezAnna = relire(mondeOuvertPar(o.partie.etat(), 1, QUAND));
    const apres = mondeOuvertPar(chezAnna.partie.etat(), 1, QUAND);
    const vide = memoireDuGroupe(etatInitialDuJeu(avant.gameTime));
    const garde = ({ data: { compagnies, ...data }, tirage, rules }: SaveGame) => ({ tirage, rules, compagnies: compagnies.map((c) => (c.participant === undefined ? c : { ...c, memoire: c.memoire ?? vide })), data: Object.fromEntries(Object.entries(data).filter(([cle]) => partDeLaCle(cle as keyof SaveGame['data']) !== 'partie')) });
    expect(garde(apres)).toEqual(garde(avant));
  });
});

describe('la partie d’une bande chez son joueur', () => {
  it('elle y tient le groupe au participant local ; rien de la bande de l’hôte n’y est que son nom, sa faction et sa place', () => {
    const { o, bande, groupe } = session();
    poser('secret-de-Marc');
    poser('secret-d-Anna', 'anna');
    effet(objectif('but-de-Marc'));
    effet(objectif('but-d-Anna'), 'anna');
    effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever('minuterie-de-Marc') } as unknown as Effect);
    const marc = compagnieParId(o.partie.etat(), groupe)!;
    const { save, chez } = chezElle(o, bande);
    const texte = JSON.stringify(save);
    for (const sien of ['"meneur"', '"second"', 'secret-de-Marc', 'but-de-Marc', 'minuterie-de-Marc']) expect(texte, sien).not.toContain(sien);
    const s = chez.partie.etat();
    expect(s.compagnies.find((c) => c.id === groupe)).toEqual({ id: groupe, label: marc.label, faction: marc.faction, position: marc.position, reserve: [], participant: 1 });
    expect([s.compagnieDuGroupe, engages(chez), s.flags, s.objectives.map((x) => [x.id, x.porteur]), bandesDesJoueurs(s)])
      .toEqual([bande, ['anna', 'garde'], { 'secret-d-Anna': true }, [['but-d-Anna', undefined]], [{ participant: 0, siege: 0, compagnie: bande }, { participant: 1, siege: 0, compagnie: groupe }]]);
    expect(s.compagnies.filter((c) => c.pilotage).map((c) => effectifDeLaCompagnie(s, c.id).length), 'la compagnie de l’IA, entière').toEqual([2]);
    expect(ordresDuSiege(s, 0).filter((x) => x.offre.length).map((x) => x.compagnie)).toEqual([bande]);
  });

  it('à trois joueurs, chaque lecteur du participant n’y lit au joueur que sa bande, celles des autres ailleurs ; le monde relit chacune au sien', () => {
    const { o, bande, carl, groupe } = sessionDeTrois();
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: A } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const tenues = () => [groupe, bande, carl].map((id) => participantDeLaCompagnie(o.partie.etat(), id));
    const avant = tenues();
    for (const [sienne, autres] of [[bande, [groupe, carl]], [carl, [groupe, bande]]] as const) {
      const { save, chez } = chezElle(o, sienne);
      const s = chez.partie.etat();
      expect(JSON.stringify(save), 'aucun membre d’une autre bande').not.toContain('"meneur"');
      expect(compagniesDuParticipant(s, PARTICIPANT_LOCAL).map((c) => c.id)).toEqual([sienne]);
      expect(ordresDuSiege(s, 0).map((x) => x.compagnie), 'ses ordres, à la carte').toEqual([sienne]);
      const bandes = bandesDesJoueurs(s);
      expect(new Set(bandes.map((b) => b.participant)).size, 'un participant par bande').toBe(3);
      expect(bandes.filter((b) => b.participant !== PARTICIPANT_LOCAL).map((b) => b.compagnie).sort(), 'ses rivales').toEqual([...autres].sort());
      expect(sansSurvivant(s, PARTICIPANT_LOCAL)).toBe(false);
      expect(vuDeLaBande(s, sienne).party.map((h) => h.id), 'ses fins se lisent sur ses héros').toEqual(engages(chez));
      expect(lieuJoueAilleurs(s, compagnieParId(s, sienne)!.position!.lieu, PARTICIPANT_LOCAL)).toBe(false);
      expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
      expect(tenues()).toEqual(avant);
    }
    expect(avant).toEqual([0, 1, 2]);
  });

  it('les candidats de son lieu y vont entiers, d’un autre lieu sans aucun nom ; la graine de son tour n’est ni celle du monde ni celle d’une autre bande ; un contrat offert à l’hôte n’y est pas dit', () => {
    const { o, bande, carl } = sessionDeTrois();
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: A } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const [dIci, dAilleurs] = [poserSous(o, 'Candidats d’ici', ['recrue-d-ici'], C, null, undefined), poserSous(o, 'Candidats d’ailleurs', ['recrue-d-ailleurs'], D, null, undefined)];
    const offert = { genre: 'contrat-offert' as const, numero: 1, contrat: { id: 'contrat-de-Marc', nom: 'Contrat' }, etablissement: { id: 'bureau', nom: 'Bureau' }, lieu: { id: B, nom: 'B' } };
    garanti(jeuBranche(), 'jeu', 'partie branchée').set((s) => ({
      compagnies: s.compagnies.map((c) => ([dIci, dAilleurs].includes(c.id) ? { ...c, candidats: true as const, position: { lieu: c.id === dIci ? C : D } } : c)),
    }));
    o.partie.etat().ecrireAuJournal({ sorte: 'tour', fait: offert });
    expect(o.partie.etat().faitsDuTour.slice(-1)[0].fait).toEqual(offert);
    const { save, chez } = chezElle(o, bande);
    expect(JSON.stringify(save)).toContain('recrue-d-ici');
    for (const secret of ['recrue-d-ailleurs', 'contrat-de-Marc']) expect(JSON.stringify(save), secret).not.toContain(secret);
    expect(compagnieParId(chez.partie.etat(), dAilleurs)).toMatchObject({ candidats: true, position: { lieu: D }, reserve: [] });
    const graines = [o.partie.etat().tourDeCampagne!.graine, save.data.tourDeCampagne!.graine, chezElle(o, carl).save.data.tourDeCampagne!.graine];
    expect(new Set(graines).size).toBe(3);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect([dIci, dAilleurs].map((id) => effectifDeLaCompagnie(o.partie.etat(), id).map((h) => h.id))).toEqual([['recrue-d-ici'], ['recrue-d-ailleurs']]);
  });

  it('la fenêtre d’entretien ne dit que les gages de la bande de son joueur : chez elle, et au monde une fois sa partie rendue (MyEdO/game#5325)', () => {
    const { o, bande } = session();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    const payeeJusqua = semaineCourante(get());
    set((s: Jeu) => ecrireActeur(s, ['garde', 'second'], (h) => ({ ...h, gages: { payeeJusqua } })));
    /** Les membres dont la fenêtre d'entretien dit les gages, une semaine plus tard. */
    const vus = () => {
      const jeu = garanti(jeuBranche(), 'jeu', 'partie branchée');
      jeu.get().avancerLHorloge(joursParSemaine() * MINUTES_PER_DAY);
      return runDailyUpkeep(jeu.get, jeu.set, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} })
        .flatMap(({ entree }) => (entree.sorte === 'fait' && entree.fait.genre === 'gages' ? [entree.fait.cible] : []));
    };
    const { chez } = chezElle(o, bande);
    const rendue = renvoyee(chez);
    chez.partie.etat();
    expect(vus(), 'chez elle').toEqual(['garde']);
    expect(o.partie.rendreLaBande(rendue).issue).toBe('appliquee');
    expect(vus(), 'au monde de Marc').toEqual(['second']);
  });

  it('une compagnie qu’elle y a créée est à elle au retour', () => {
    const { o, bande } = session();
    const { chez } = chezElle(o, bande);
    chez.partie.etat().creerLaCompagnie('Seconde d’Anna', undefined);
    const seconde = chez.partie.etat().compagnies.slice(-1)[0].id;
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect([0, 1].map((p) => compagniesDuParticipant(o.partie.etat(), p as never).map((c) => c.id))).toEqual([[o.partie.etat().compagnieDuGroupe], [bande, seconde]]);
  });

  it('elle rend au monde ce qu’elle y a fait : corps, bourse, drapeaux, objectifs, minuteries, noms vus et ordre ; l’hôte garde les siens', () => {
    const { o, bande, groupe } = session();
    poser('secret-de-Marc');
    const [avant, siens] = [corps(o, groupe), corps(o, bande)];
    tenirAuSiege(o, 1);
    const { chez } = chezElle(o, bande);
    chez.partie.etat();
    aLaBande({ op: 'px', amount: 25 } as GameOp);
    aLaBande({ op: 'jaugeDeCampagne', jauge: { id: 'allegeance' }, score: 4 } as GameOp);
    poser('secret-d-Anna');
    effet(objectif('but-d-Anna'));
    effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever('minuterie-d-Anna') } as unknown as Effect);
    garanti(jeuBranche(), 'jeu', 'partie branchée').set({ personnesVues: { [A]: { vu: 'Un passant' as never } }, meneurChoisi: 'garde' });
    tenirAuSiege(chez, 0);
    expect([geste(o, 'ouvrirLeLieu'), siegesEnAttente(o.partie.etat())], 'le tour l’attend, son ordre déjà donné').toEqual([null, [1]]);
    expect(o.partie.rendreLaBande(renvoyee(chez)).issue).toBe('appliquee');
    const s = o.partie.etat();
    expect([corps(o, bande).map((h) => [h.id, h.xp ?? 0]), corps(o, groupe), s.flags]).toEqual([siens.map((h) => [h.id, h.xp! + 25]), avant, { 'secret-de-Marc': true }]);
    const rentree = compagnieParId(s, bande)!;
    expect([rentree.participant, rentree.sortie, rentree.memoire, drapeaux(o, bande)]).toEqual([1, undefined, { explored: {}, personnesVues: { [A]: { vu: 'Un passant' } }, meneurChoisi: 'garde', journal: chez.partie.etat().journal, reperesDuJournal: chez.partie.etat().reperesDuJournal, clues: {}, dialogueHistory: [], abattus: [], combatsRapportes: [], ambitionsSoldees: [], jauges: { allegeance: { score: 4 } } }, { 'secret-d-Anna': true }]);
    expect([s.objectives.map((x) => [x.id, x.porteur]), s.scheduledEffects.map((e) => e.participant), s.tourDeCampagne!.ordres[bande], siegesEnAttente(s)])
      .toEqual([[['but-d-Anna', { compagnie: bande }]], [1], TENIR, []]);
    tenirAuSiege(o, 0);
    resoudre(o);
    expect(lireSave(JSON.stringify(snapshotSave(o.partie.etat(), QUAND)), null, composerLeJeu({ regles: {} }))).toBeTypeOf('object');
  });

  /** La ligne `ligne`, l'indice et la conversation de `nom`, chacun par le verbe qui l'écrit. */
  const vivre = (o: PartieAuGroupe, nom: string, ligne: number) => {
    o.partie.etat().ecrireAuJournal(chronique(nom, ligne));
    effet({ type: 'revealClue', indiceId: `indice-de-${nom}` } as Effect);
    garanti(jeuBranche(), 'jeu', 'partie branchée').set({
      dialogue: { dialogue: { id: `dialogue-de-${nom}`, nodes: [{ id: 'n', desc: 'Qui va là ?', choix: [{ id: 'oui', label: nom }] }] }, nodeId: 'n', session: 1 } as never,
    });
    expect(geste(o, 'fenetreChoisir', 'dialogue', 'reponse', 'oui')).toBeNull();
    draineLeTour(o);
  };
  /** Les lignes, les indices et les conversations de `s` qui nomment une bande. */
  const carnet = (s: Pick<EtatDeJeu, 'journal' | 'clues' | 'dialogueHistory'>) => [
    JSON.stringify(s.journal).match(/(marc|anna)-\d+/g) ?? [], Object.keys(s.clues), s.dialogueHistory.map((d) => d.choiceText),
  ];

  it('le journal, les indices et les conversations d’Anna l’attendent chez elle au tour suivant, à la borne du journal, et nul autre ne les voit', () => {
    const { o, bande, carl } = sessionDeTrois();
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: A } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    vivre(o, 'marc', 0);
    const { chez } = chezElle(o, bande);
    expect(carnet(chez.partie.etat()), 'celui de l’hôte ne part pas').toEqual([[], [], []]);
    vivre(chez, 'anna', 0);
    for (let i = 1; i < 220; i++) chez.partie.etat().ecrireAuJournal(chronique('anna', i));
    const { journal } = chez.partie.etat();
    expect(journal).toHaveLength(201);
    tenirAuSiege(chez, 0);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    const deMarc = [['marc-0'], ['indice-de-marc'], ['marc']];
    expect(carnet(o.partie.etat()), 'au monde').toEqual(deMarc);
    const deCarl = chezElle(o, carl);
    expect(JSON.stringify(deCarl.save)).not.toMatch(/anna-\d|indice-de-anna"\s*:\s*\{"stade|dialogue-de-/);
    expect(o.partie.rendreLaBande(renvoyee(deCarl.chez)).refus).toBeUndefined();
    for (const siege of [0, 2]) tenirAuSiege(o, siege);
    resoudre(o);
    expect(carnet(o.partie.etat()), 'au monde, le tour fini').toEqual(deMarc);
    const auTourSuivant = chezElle(o, bande).chez.partie.etat();
    expect([auTourSuivant.journal, carnet(auTourSuivant).slice(1)]).toEqual([journal, [['indice-de-anna'], ['anna']]]);
  });

  it('la bande d’Anna retrouve son carnet au monde qu’elle rouvre, la bande de Marc partie', () => {
    const { o, bande } = session();
    vivre(o, 'marc', 0);
    const { chez } = chezElle(o, bande);
    vivre(chez, 'anna', 0);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    quitterLaPartie(get, set, bandesDesJoueurs(o.partie.etat())[0]);
    const s = mondeOuvertPar(o.partie.etat(), 1, QUAND).data;
    expect([s.compagnieDuGroupe, s.compagnies.some((c) => c.id === o.partie.etat().compagnieDuGroupe), carnet(s)]).toEqual([bande, false, [['anna-0'], ['indice-de-anna'], ['anna']]]);
  });

  it('les jours et les nuits vécus chez elle ne se recomptent pas au monde : son corps et son sac n’y changent plus, ceux de l’hôte si', () => {
    const { o, bande, groupe } = session(E, [], () => {}, { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, duree: 4 * MINUTES_PER_DAY } });
    for (const id of ['anna', 'garde']) effet({ type: 'ops', on: 'heros', ops: Array.from({ length: 12 }, () => ({ op: 'giveTrapping', objet: { id: 'ration' } })) } as unknown as Effect, id);
    jouerLesGestesAttendus(o, [], {}, () => null);
    const { chez } = chezElle(o, bande);
    chez.partie.etat().avancerLeTemps(4 * MINUTES_PER_DAY);
    draineLeTour(chez);
    aLaBande({ op: 'condition', id: { id: 'extenue' }, value: 9 } as unknown as GameOp);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    o.partie.etat();
    aLaBande({ op: 'condition', id: { id: 'extenue' }, value: 9 } as unknown as GameOp);
    const [elle, hote] = [corps(o, bande), corps(o, groupe)];
    for (const siege of [0, 1]) tenirAuSiege(o, siege);
    resoudre(o);
    expect(corps(o, bande)).toEqual(elle);
    expect(corps(o, groupe)).not.toEqual(hote);
  });

  it('l’hôte sans bande, ils ne se recomptent pas davantage ; le jour suivant compte', () => {
    const { o, bande } = session();
    const { chez } = chezElle(o, bande);
    chez.partie.etat().avancerLeTemps(REGLAGE.duree);
    const vecu = { minute: chez.partie.etat().gameTime, jour: dayIndex(chez.partie.etat().gameTime) + 2, aube: dayIndex(chez.partie.etat().gameTime) + 2 };
    draineLeTour(chez);
    const save = renvoyee(chez);
    expect(o.partie.rendreLaBande({ ...save, data: { ...save.data, lastUpkeepDay: vecu.jour, lastNightDay: vecu.aube } }).refus).toBeUndefined();
    expect(compagnieParId(o.partie.etat(), bande)!.vecu).toEqual(vecu);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    quitterLaPartie(get, set, bandesDesJoueurs(o.partie.etat())[0]);
    aLaBande({ op: 'condition', id: { id: 'extenue' }, value: 9 } as unknown as GameOp, 'anna');
    const elle = corps(o, bande);
    get().avancerLeTemps((vecu.jour + 1) * MINUTES_PER_DAY - 60 - get().gameTime);
    draineCascade(get);
    expect(corps(o, bande)).toEqual(elle);
    get().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(get);
    expect(corps(o, bande)).not.toEqual(elle);
  });

  it('une échéance commune jouée au monde pendant qu’elle est chez elle lui reste', () => {
    const { o, bande } = session();
    const { chez } = chezElle(o, bande);
    chez.partie.etat();
    poser('d-Anna');
    o.partie.etat();
    poser('commun', 'anna');
    expect(o.partie.rendreLaBande(renvoyee(chez)).issue).toBe('appliquee');
    expect(drapeaux(o, bande)).toEqual({ commun: true, 'd-Anna': true });
  });

  it('deux bandes rendues dans un ordre ou dans l’autre font le même monde', () => {
    const jouer = (dabord: 'anna' | 'carl') => {
      const { o, bande, carl } = sessionDeTrois();
      duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: A } } });
      expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
      const parties = { anna: chezElle(o, bande).chez, carl: chezElle(o, carl).chez };
      for (const [nom, chez] of Object.entries(parties)) {
        chez.partie.etat();
        aLaBande({ op: 'px', amount: 10 } as GameOp);
        poser(`secret-de-${nom}`);
        effet(objectif(`but-de-${nom}`));
        effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever(nom) } as unknown as Effect);
        aLaBande({ op: 'money', montant: { brass: 240 } } as GameOp);
        jouerLesGestesAttendus(chez, [], {}, () => null);
        tenirAuSiege(chez, 0);
      }
      for (const nom of dabord === 'anna' ? ['anna', 'carl'] as const : ['carl', 'anna'] as const) expect(o.partie.rendreLaBande(renvoyee(parties[nom])).refus).toBeUndefined();
      return monde(o);
    };
    const [une, autre] = [jouer('anna'), jouer('carl')];
    expect(une.objectives.map((x) => x.id)).toEqual(['but-de-anna', 'but-de-carl']);
    expect(autre).toEqual(une);
  });

  it('un mandat qui vise un membre d’une autre bande ne lève ni n’échoue chez son chasseur, et court toujours au monde', () => {
    const { o, bande } = session();
    const chasse = { id: 'chasse', titre: 'Chasse', texte: 'Le meneur.', porteur: { compagnie: bande }, mandat: { target: 'meneur', lieu: B } };
    garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({
      party: s.party.map((h) => ({ ...h, casier: { mandats: [{ lieu: B, gravite: 'grave', vivant: 240, mort: 120 }] } as never })), objectives: [chasse as never],
    }));
    const { chez } = chezElle(o, bande);
    tenirAuSiege(chez, 0);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect([o.partie.etat().objectives.map((x) => x.id), o.partie.etat().objectifsSoldes]).toEqual([['chasse'], []]);
  });
});

describe('la semaine d’une bande se vit en ligne comme en solo', () => {
  const JOURS = 7;
  const SEMAINE = { ...JEU_A_RESERVE, reglageDuTour: { ...REGLAGE, duree: JOURS * MINUTES_PER_DAY } };
  /** Les genres d'étapes que `passer` a jouées. */
  let etapes: string[] = [];
  beforeEach(() => { etapes = []; });
  const aux = (o: PartieAuGroupe, corps: () => void) => { o.partie.etat(); lesDesA(5, 60, corps); };
  const passer = (o: PartieAuGroupe, jours: number) => aux(o, () => { o.partie.etat().avancerLeTemps(jours * MINUTES_PER_DAY); etapes.push(...draineLeTour(o)); });
  /** Ce que le temps change à la bande `id` : le corps, la faim, les États et la bourse de chaque membre et de chaque
   *  détenu, et ses bêtes. */
  const vie = (o: PartieAuGroupe, id: string) => {
    const s = o.partie.etat();
    const lire = (h: (typeof s.party)[number]) => ({
      id: h.id, faim: h.hunger, etats: h.conditions.map((x) => [x.id, x.value]), blessures: h.wounds.current, maladies: h.diseases, convalescence: h.traumas?.map((x) => x.recoveryDays),
      gages: h.gages, bourse: bourseBrass(h), sac: h.items?.map((x) => [x.trappingId, x.qty]),
    });
    return structuredClone({
      membres: effectifDeLaCompagnie(s, id).map(lire), detenus: s.detenus.map(({ heros }) => lire(heros)),
      betes: s.possessions.flatMap((p) => (p.nature === 'bete' ? [{ corps: p.corps, blessures: p.blessures }] : [])),
    });
  };
  /** Donne au héros `id` `n` rations et `brass` sous. */
  const pourvoir = (id: string, n: number, brass = 0) =>
    effet({ type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass } }, ...Array.from({ length: n }, () => ({ op: 'giveTrapping', objet: { id: 'ration' } }))] } as unknown as Effect, id);
  /** Chacun assez endurant pour que la faim ne tue personne en deux semaines. LDB 18 l.340 */
  const endurcir = (o: PartieAuGroupe) => {
    o.partie.etat();
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set(ecrireActeur(get(), herosPlaces(get()).map((h) => h.id), (h) => ({ ...h, characteristics: { ...h.characteristics, endurance: 90 } })));
  };
  const FRACTURE = { uid: 't', label: 'Fracture', location: 'brasG', recoveryDays: 30, ops: [] };
  /** Ce que porte la bande d'Anna, posé au monde avant son départ. */
  const BANDES: [string, (o: PartieAuGroupe, bande: string) => void][] = [
    ['le ventre vide', () => {}],
    ['des vivres pour trois jours, un membre à gages et de quoi le payer', (_o, bande) => {
      pourvoir('anna', 3, 24000);
      garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({
        compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.map((m) => (m.heros.id === 'garde' ? { ...m, heros: { ...m.heros, gages: { payeeJusqua: semainesCompletes(dayIndex(s.gameTime)) } } } : m)) } : c)),
      }));
    }],
    ['un détenu et un membre en convalescence', (_o, bande) => {
      garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({
        compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.flatMap((m) => (m.heros.id === 'garde' ? [] : [{ ...m, heros: { ...m.heros, traumas: [FRACTURE as never] } }])) } : c)),
        detenus: [{ heros: { ...membreParId(s, 'garde')!, traumas: [FRACTURE as never] }, compagnie: bande, lieu: { lieu: C }, geole: 'poste', gravite: 'mineur', depuis: s.gameTime } as unknown as Jeu['detenus'][number]],
      }));
    }],
    ['une bête sans soigneur', () => {
      for (const id of ['anna', 'garde']) pourvoir(id, 20);
      garanti(jeuBranche(), 'jeu', 'partie branchée').set({ possessions: [{ uid: 'pos-1', ownerId: 'anna', nature: 'bete', ref: { id: 'cheval' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as never] });
    }],
    ['un soigneur au chevet d’un malade', (_o, bande) => {
      garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({
        compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: m.heros.id === 'garde'
          ? { ...m.heros, skills: [...(m.heros.skills ?? []), { id: 'guerison', advances: 30, characteristic: 'intelligence' } as never] }
          : { ...m.heros, diseases: [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 20 * MINUTES_PER_DAY, durationMinutes: 20 * MINUTES_PER_DAY } as never] } })) } : c)),
      }));
    }],
  ];
  /** Le monde de la bande `preparer`, `nuits` nuits passées chez elle : sa partie, gardée pour le solo, et le monde où elle
   *  est rendue. */
  const partir = (preparer: (o: PartieAuGroupe, bande: string) => void, nuits: number) => {
    const { o, bande } = session(E, [], () => {}, SEMAINE);
    endurcir(o);
    preparer(o, bande);
    jouerLesGestesAttendus(o, [], {}, () => null);
    const { partie, refus } = o.partie.envoyerLaBande(bande);
    expect(refus).toBeUndefined();
    const seule = relire(JSON.parse(JSON.stringify(partie)) as SaveGame, SEMAINE);
    if (nuits) passer(seule, nuits);
    expect(o.partie.rendreLaBande(renvoyee(seule)).refus).toBeUndefined();
    expect(vie(o, bande), 'rendue telle quelle').toEqual(vie(seule, bande));
    return { o, seule, bande };
  };

  it.each(BANDES.flatMap(([quoi, preparer]) => [0, 3].map((nuits) => [quoi, nuits, preparer] as const)))('%s, %i nuits passées chez elle avant le tour', (_quoi, nuits, preparer) => {
    const { o, seule, bande } = partir(preparer, nuits);
    const avant = vie(o, bande);
    aux(seule, () => tourDeTenue(seule));
    aux(o, () => tourDeTenue(o));
    expect(vie(o, bande)).toEqual(vie(seule, bande));
    expect(vie(o, bande), 'prémisse : la semaine lui coûte').not.toEqual(avant);
  }, 60_000);

  it.each(BANDES)('%s, neuf nuits chez elle, au-delà du tour : rendue, le tour ne lui en recompte aucune, et le suivant lui compte les jours qui restent', (_quoi, preparer) => {
    const { o, seule, bande } = partir(preparer, 9);
    const rendue = vie(o, bande);
    aux(o, () => tourDeTenue(o));
    expect(vie(o, bande)).toEqual(rendue);
    aux(o, () => tourDeTenue(o));
    passer(seule, 2 * JOURS - 9);
    expect(vie(o, bande)).toEqual(vie(seule, bande));
  }, 60_000);

  /** Change le héros `id` de `o`, engagé. */
  const changer = (o: PartieAuGroupe, id: string, patch: object) => {
    o.partie.etat();
    garanti(jeuBranche(), 'jeu', 'partie branchée').set((s: Jeu) => ({ party: s.party.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
  };
  /** Ce qui s'ouvre au milieu de l'entretien du héros `id` et de son compagnon `autre`, et l'étape qui le prouve joué. */
  const INCIDENTS: [string, string | null, (o: PartieAuGroupe, id: string, autre: string) => void][] = [
    ['rien d’autre', null, () => {}],
    ['une bête négligée qui contracte une maladie', 'maladieDeFinDeCombat', (o, id) => {
      o.partie.etat();
      garanti(jeuBranche(), 'jeu', 'partie branchée').set({ possessions: [{ uid: 'pos-1', ownerId: id, nature: 'bete', ref: { id: 'cheval' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as never] });
    }],
    ['une maladie au Test quotidien, une autre à sa fin de Durée', 'maladie-persistance', (o, id) => changer(o, id, {
      diseases: [
        { id: 'infection-de-test', phase: 'active', symptoms: [{ symptom: 'blesse' }], minutesLeft: 20 * MINUTES_PER_DAY, durationMinutes: 20 * MINUTES_PER_DAY },
        { id: 'purulence-de-test', phase: 'active', symptoms: [{ symptom: 'persistant' }], minutesLeft: 4 * MINUTES_PER_DAY, durationMinutes: 4 * MINUTES_PER_DAY, persistDifficulty: 'intermediaire' },
      ],
    })],
    ['un poison', null, (o, id) => changer(o, id, { conditions: [{ id: 'empoisonne', value: 2, roundsLeft: 30 }] })],
    ['les gages d’un membre', null, (o, id, autre) => {
      pourvoir(id, 0, 24000);
      changer(o, autre, { gages: { payeeJusqua: semainesCompletes(dayIndex(o.partie.etat().gameTime)) } });
    }],
    ['une fracture qui se consolide', 'convalescence-fracture', (o, id) => changer(o, id, { traumas: [{ ...FRACTURE, traumaId: 'fracture-bras-majeure', kind: 'fracture', severity: 'majeur', recoveryDays: 4 }] })],
  ];
  /** La partie d'un seul joueur, deux engagés au groupe. */
  const seul = () => {
    const { o } = campagne(E, [], SEMAINE);
    o.partie.etat().recruterLeHeros(engage('tiers'));
    return { o, affame: 'meneur', nourri: 'tiers' };
  };
  /** La partie de la bande d'Anna chez elle. */
  const invitee = () => {
    const { o, bande } = session(E, [], () => {}, SEMAINE);
    return { o: relire(JSON.parse(JSON.stringify(o.partie.envoyerLaBande(bande).partie)) as SaveGame, SEMAINE), affame: 'anna', nourri: 'garde' };
  };

  it.each(INCIDENTS.flatMap(([quoi, etape, poserLIncident]) => [['seul', seul, true], ['chez elle', invitee, true], ['chez elle, toute la bande affamée', invitee, false]]
    .map(([ou, ouvrir, nourrie]) => [quoi, ou, etape, poserLIncident, ouvrir, nourrie] as [string, string, string | null, (typeof INCIDENTS)[number][2], typeof seul, boolean])),
  )('entretien de deux semaines, %s, %s : aucune étape due ne se perd', (_quoi, _ou, etape, poserLIncident, ouvrir, nourrie) => {
    const { o, affame, nourri } = ouvrir();
    endurcir(o);
    // Des rations au sac du compagnon nourriraient la table (`runDailyUpkeep`) : c'est un effet qui l'exempte de la faim.
    if (nourrie) effet({ type: 'ops', on: 'heros', ops: [{ op: 'noHunger' }] } as unknown as Effect, nourri);
    poserLIncident(o, affame, nourri);
    passer(o, 9);
    passer(o, 5);
    const s = o.partie.etat();
    const h = s.party.find((x) => x.id === affame)!;
    expect([s.partyWiped, s.pendingCascade, h.hunger]).toMatchObject([false, null, { days: 14, tests: 7 }]);
    if (etape) expect(etapes).toContain(etape);
  }, 60_000);

  it('seul et le groupe entier hors d’action, l’entretien s’arrête sur la défaite', () => {
    const { o } = seul();
    passer(o, 9);
    passer(o, 1);
    expect(o.partie.etat()).toMatchObject({ partyWiped: true, pendingCascade: null, suspendedCascades: [] });
  });
});

describe('ce que le monde refuse d’une bande', () => {
  it('au départ : la bande de l’hôte, une compagnie sans joueur, et un lieu qu’une autre bande tient encore', () => {
    const { o, carl, groupe } = sessionDeTrois();
    expect(o.partie.envoyerLaBande(groupe).refus).toEqual({ motif: 'compagnieHorsDeLaPartie' });
    expect(o.partie.envoyerLaBande(carl).refus, 'à l’hôte').toEqual({ motif: 'compagnieHorsDeLaPartie' });
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: B } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    expect(o.partie.envoyerLaBande(carl).refus).toEqual({ motif: 'lieuOccupe' });
    o.partie.envoyer({ type: 'ordonner', args: [groupe, TENIR] } as never);
    expect(o.partie.envoyerLaBande(carl).refus, 'l’hôte a donné son ordre').toBeUndefined();
  });

  it('deux bandes au même lieu : la seconde part quand la première est rendue', () => {
    const { o, bande, carl } = sessionDeTrois();
    duMonde({ op: 'deplacerCompagnie', compagnie: { id: carl }, vers: { lieu: { id: C } } });
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    const { chez } = chezElle(o, bande);
    expect(o.partie.envoyerLaBande(carl).refus).toEqual({ motif: 'lieuOccupe' });
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toBeUndefined();
    expect(o.partie.envoyerLaBande(carl).refus).toBeUndefined();
  });

  /** La partie d'Anna rendue, `changer` l'ayant altérée. */
  const REFUS: [string, string, (save: SaveGame, bande: string, groupe: string) => void][] = [
    ['un lieu changé hors d’un ordre', 'lieuChange', ({ data }, bande) => { data.compagnies = data.compagnies.map((c) => (c.id === bande ? { ...c, position: { lieu: D } } : c)); }],
    ['un membre d’une autre compagnie', 'autresMembres', ({ data }) => {
      const ia = data.compagnies.find((c) => c.pilotage)!;
      data.party = [...data.party, ia.reserve[0].heros];
      data.compagnies = data.compagnies.map((c) => (c === ia ? { ...c, reserve: c.reserve.slice(1) } : c));
    }],
    ['un membre de l’hôte', 'horsDeSaPlage', ({ data }) => { data.party = [...data.party, { ...data.party[0], id: 'hero-1' }]; }],
    ['un id au-delà de sa plage', 'horsDeSaPlage', ({ data }) => { data.party = [...data.party, { ...data.party[0], id: `hero-${data.prochainId + PLAGE_D_IDS}` }]; }],
    ['un autre départ', 'partieNonAttendue', ({ data }) => { data.compagnies = data.compagnies.map((c) => (c.sortie ? { ...c, sortie: c.sortie - 1 } : c)); }],
    ['une bande jamais partie', 'partieNonAttendue', ({ data }) => { data.compagnies = data.compagnies.map(({ sortie: _s, ...c }) => c); }],
    ['une partie qui ne se lit pas', 'partieIllisible', ({ data }) => { data.compagnieDuGroupe = 'inconnue'; }],
  ];
  it('au départ et au retour : une partie sans tour de campagne', () => {
    const { o, bande } = session();
    const save = renvoyee(chezElle(o, bande).chez);
    const seule = tenue(ouvrirLeLancement(ENTREES, { ...JEU_A_RESERVE, reglageDuTour: undefined } as never, () => lancementDuProjet({ scenes: [sceneDu(A)], worldMap: carte(), narratif: emptyNarratif() }, [], `scene-${A}`, null), () => {}));
    expect([seule.partie.envoyerLaBande(seule.partie.etat().compagnieDuGroupe).refus, seule.partie.rendreLaBande(save).refus]).toEqual([{ motif: 'aucunTour' }, { motif: 'aucunTour' }]);
  });

  it.each(REFUS)('au retour : %s', (_quoi, motif, changer) => {
    const { o, bande, groupe } = session();
    const { chez } = chezElle(o, bande);
    const save = renvoyee(chez);
    changer(save, bande, groupe);
    const avant = monde(o);
    expect(o.partie.rendreLaBande(save).refus).toEqual({ motif });
    expect(monde(o), 'rien n’est écrit').toEqual({ ...avant, refus: monde(o).refus });
  });

  it('au départ : un tour révélé', () => {
    const { o, bande } = session(B);
    tourDeTenue(o);
    expect(o.partie.envoyerLaBande(bande).refus).toEqual({ motif: 'tourRevele' });
  });

  it('au retour : un butin ouvert, un combat en cours', () => {
    const { o, bande } = session(C);
    const { chez } = chezElle(o, bande);
    chez.partie.etat();
    aLaBande({ op: 'money', montant: { brass: 240 } } as GameOp);
    expect(o.partie.rendreLaBande(renvoyee(chez)).refus).toEqual({ motif: 'mainTenue' });
    const auCombat = chezElle(o, bande).chez;
    auCombat.partie.entrer({ scene: sceneAuteurDuRegistre(`scene-${C}`)!, combat: { rencontre: REGLAGE.rencontre, camps: { groupe: [{ compagnie: bande, membres: ['anna', 'garde'] }], adverses: [[{ compagnie: auCombat.partie.etat().compagnies.find((c) => c.pilotage)!.id, membres: ['g1'] }]] } } });
    expect(auCombat.partie.etat().battle, 'prémisse').not.toBeNull();
    expect(o.partie.rendreLaBande(renvoyee(auCombat)).refus).toEqual({ motif: 'tourApresLeCombat' });
  });

  it('au retour : la possession d’un membre de l’hôte', () => {
    const { o, bande } = session();
    const bete = (ownerId: string) => ({ uid: 'pos-1', ownerId, nature: 'bete', ref: { id: 'cheval' }, location: { kind: 'avec-son-proprietaire' }, items: [] }) as never;
    garanti(jeuBranche(), 'jeu', 'partie branchée').set({ possessions: [bete('meneur')] });
    const { chez } = chezElle(o, bande);
    const save = renvoyee(chez);
    expect(o.partie.rendreLaBande({ ...save, data: { ...save.data, possessions: [bete('anna')] } }).refus).toEqual({ motif: 'autrePossession' });
  });

  it('au retour : une partie déjà rendue, ou d’un tour passé, que le monde a continué sans son joueur', () => {
    const { o, bande } = session();
    const { chez } = chezElle(o, bande);
    const save = renvoyee(chez);
    expect([o.partie.rendreLaBande(save).refus, o.partie.rendreLaBande(save).refus]).toEqual([undefined, { motif: 'partieNonAttendue' }]);
    const tardive = renvoyee(chezElle(o, bande).chez);
    o.partie.etat().poserLeReseau(initialNet());
    tenirAuSiege(o, 0);
    resoudre(o);
    expect(o.partie.rendreLaBande(tardive).refus).toEqual({ motif: 'partieNonAttendue' });
  });
});

describe('ce qu’une bataille rend à sa bande', () => {
  it('le drapeau, l’objectif et la minuterie posés pendant la bataille de l’hôte se retrouvent au monde', () => {
    const { o, bande, groupe } = session(B);
    tourDeTenue(o);
    const derivee = ouvrirLaRencontre(o, JEU_A_RESERVE);
    const { issue } = jouerLeCombat(derivee, [derivee.lancement]);
    derivee.partie.etat();
    poser('vu-en-bataille');
    effet(objectif('venger'));
    effet({ type: 'delayedEffect', afterMinutes: 60, flow: lever('plus-tard') } as unknown as Effect);
    rendreEtFinirLeTour(o, derivee, issue);
    const s = o.partie.etat();
    expect([s.compagnieDuGroupe, s.flags['vu-en-bataille'], s.objectives.map((x) => [x.id, x.porteur]), s.scheduledEffects.map((e) => e.participant)]).toEqual([groupe, true, [['venger', undefined]], [0]]);
    expect(drapeaux(o, bande)).toEqual({});
  }, 120_000);

  it('celle d’Anna se joue sa bande au groupe, et rentre d’elle-même à sa réserve : corps et drapeaux, le groupe de l’hôte intact', () => {
    const { o, bande, groupe } = session(C);
    tourDeTenue(o);
    const [avant, siens] = [[corps(o, groupe), engages(o)], corps(o, bande)];
    const save = partieDeLAffaire(o.partie.etat(), bande);
    for (const sien of ['"meneur"', '"second"']) expect(JSON.stringify(save), sien).not.toContain(sien);
    const chez = relire(JSON.parse(JSON.stringify(save)) as SaveGame);
    expect([chez.partie.etat().compagnieDuGroupe, engages(chez)]).toEqual([bande, ['anna', 'garde']]);
    aLaBande({ op: 'px', amount: 40 } as GameOp);
    poser('vu-en-bataille');
    const rapport = rapportDeLaRencontre({ ...chez.partie.etat(), journal: [chronique('anna', 1)] }, 'defaite');
    const journalDeLHote = o.partie.etat().journal;
    expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapport)).refus).toBeUndefined();
    draineLeTour(o);
    expect([corps(o, bande).map((h) => h.xp ?? 0), drapeaux(o, bande), [corps(o, groupe), engages(o)], o.partie.etat().tourDeCampagne!.rencontres]).toEqual([siens.map((h) => h.xp! + 40), { 'vu-en-bataille': true }, avant, []]);
    const { journal, reperesDuJournal } = compagnieParId(o.partie.etat(), bande)!.memoire!;
    expect([journal, reperesDuJournal.map(({ heure }) => heure)], 'à elle, à l’heure du monde').toEqual([[chronique('anna', 1)], [o.partie.etat().gameTime]]);
    expect(o.partie.etat().journal.slice(0, journalDeLHote.length), 'au monde').toEqual(journalDeLHote);
    expect(o.partie.etat().journal).not.toContainEqual(chronique('anna', 1));
  });

  /** MUTATION : `poses` lu contre les drapeaux du groupe (`rendreLaBandeDeLAffaire`, `noyau/tourDeCampagne/bataille.ts`) — rouge. */
  it('deux joueurs face à face : l’autre ne reçoit que les drapeaux posés pendant la bataille, jamais ceux que la bande avait (MyEdO/game#7122)', () => {
    const { o, bande, carl } = sessionDeTrois(C);
    expect(geste(o, 'affecterLaCompagnieAuSiege', carl, 2)).toBeNull();
    poser('commun');
    poser('secret-d-Anna', 'anna');
    tourDeTenue(o);
    const { set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    set((s) => ({ tourDeCampagne: { ...s.tourDeCampagne!, rencontres: s.tourDeCampagne!.rencontres.map((r) => ({ ...r, camps: [[bande], [carl]] }) as typeof r) } }));
    const chez = relire(JSON.parse(JSON.stringify(partieDeLAffaire(o.partie.etat(), bande))) as SaveGame);
    chez.partie.etat();
    poser('commun');
    const rapport = rapportDeLaRencontre(chez.partie.etat(), 'defaite');
    expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapport)).refus).toBeUndefined();
    expect([o.partie.etat().flags, drapeaux(o, bande), drapeaux(o, carl)]).toEqual([{ commun: true }, { 'secret-d-Anna': true, commun: true }, { commun: true }]);
  });
});
