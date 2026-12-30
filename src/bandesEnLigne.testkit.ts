/** Les sessions de bandes des essais. */
import { afterAll, afterEach, beforeAll, expect } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from './hote/partie';
import { bibliothequeDeLHote, composerLeJeu, remplacerLaBibliotheque } from './hote/catalogue';
import { rendreLeRapport, type RencontreJouee } from './hote/tour';
import { BIBLIOTHEQUE } from './data/_racines-vivantes.generated';
import { FACTIONS_DES_CRANS, GUILDE, LIGUE, LIVRE_DES_FACTIONS } from './engine/factionsDeTest.testkit';
import type { GameOp } from './data/schemas/grammaire/mecanique/typesDesOps';
import type { ClotureBlock } from './data/schemas/defs-scenes/narratif';
import type { Effect } from './data/schemas/defs-scenes/effets';
import type { RaisonDuRefus } from './engine/raisonsDuRefus';
import { initialNet, type EtatDeJeu } from './noyau/etat';
import { appliquerLInstantane, instantaneDeLaCoop } from './noyau/coop';
import { FakeTransport } from './hote/coop/transport.testkit';
import { GuestSession, HostSession } from './hote/coop/session';
import { lancementDuProjet } from './noyau/lancementDeScenario';
import { emptyNarratif } from './noyau/monde/campaignNarratif';
import { engage } from './noyau/creation/engagement.testkit';
import { garanti } from './lib/garanti';
import { jeuBranche } from './noyau/branchement';
import { runFlow, relireLesConditionsDEtat } from './noyau/effets/effets';
import { compagnieParId, effectifDeLaCompagnie } from './noyau/compagnies';
import { bandesDesJoueurs } from './noyau/sieges';
import { lireSave, snapshotSave } from './noyau/persistance/save';
import { type SaveGame } from './noyau/persistance/formeDeLaSave';
import { ordresDuSiege } from './noyau/tourDeCampagne/sieges';
import { B, C, CONQUERANTS, E, ENTREES, JEU, LIEUX, carte, jouerLesOps, poserSous, sceneDu } from './noyau/tourDeCampagne.testkit';
import { avecSesReprises, draineLeTour } from './tourAuSiege.testkit';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;

/** Le profil aux ordres sans but : la compagnie de l'IA tient son lieu, et reste une rivale. */
const TENEURS = { ...CONQUERANTS, ordres: { buts: {}, portee: 10 } };
export const JEU_A_RESERVE = { ...JEU, profilsDeCompagnie: { teneurs: TENEURS } };
export const TENIR = { verbe: 'tenir' } as const;
export const QUAND = '2026-12-23T00:00:00.000Z';

/** Les parties ouvertes par le test, fermées à sa fin. */
let ouvertes: PartieAuGroupe[] = [];
export const tenue = <P extends PartieAuGroupe>(o: P): P => { ouvertes.push(o); return o; };
/** Ferme la partie `o` avant la fin du test. */
export const fermer = (o: PartieAuGroupe) => { ouvertes = ouvertes.filter((x) => x !== o); o.partie.fermer(); };

/** Le geste `type` de l'hôte, et le refus qu'il dit. */
export function geste(o: PartieAuGroupe, type: string, ...args: unknown[]): RaisonDuRefus | null {
  const avant = o.partie.etat().refus;
  avecSesReprises(o, o.partie.envoyer({ type, args } as never));
  const { refus } = o.partie.etat();
  return refus && refus !== avant ? refus.raison : null;
}
/** Joue l'effet `e` au contexte du groupe, ou porté par le héros `heroId`, et relit le monde. */
export const effet = (e: Effect, heroId?: string) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  runFlow(get, set, { kind: 'effet', effet: e }, 'Effet', heroId === undefined ? undefined : { heroId });
  relireLesConditionsDEtat(get, set);
};
export const engages = (o: PartieAuGroupe) => o.partie.etat().party.map((h) => h.id);
/** Joue les ops du monde `ops`. */
export const duMonde = (...ops: object[]) => effet({ type: 'ops', ops } as Effect);
/** Joue l'op `op` sur chaque héros du groupe engagé, ou de la bande du héros `heroId`. */
export const aLaBande = (op: GameOp, heroId?: string) => effet({ type: 'ops', on: 'groupe', ops: [op] } as Effect, heroId);
export const lever = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
/** Pose le drapeau `flag` à la bande du groupe, ou à celle du héros `heroId`. */
export const poser = (flag: string, heroId?: string) => effet(lever(flag).effet as Effect, heroId);
/** Les drapeaux de la bande `id`. */
export const drapeaux = (o: PartieAuGroupe, id: string) => compagnieParId(o.partie.etat(), id)!.flags ?? {};
/** Tranche chaque fenêtre de Destin par la survie, et joue les séquences qu'elle rouvre. LDB 17 l.31 */
function survivreAuDestin(o: PartieAuGroupe): void {
  while (o.partie.etat().pendingFateSave) {
    expect(geste(o, 'fenetreChoisir', 'destin', 'issue', 'survivre')).toBeNull();
    draineLeTour(o);
  }
}

/** Rend au monde le rapport de la rencontre jouée dans `derivee`, puis joue ce que le tour ouvre encore, une mort due survécue. */
export function rendreEtFinirLeTour(o: PartieAuGroupe, derivee: PartieAuGroupe, issue: RencontreJouee['rapport']['issues'][number]): RencontreJouee['rapport'] {
  const { rapport } = rendreLeRapport(o, derivee, issue);
  draineLeTour(o);
  survivreAuDestin(o);
  return rapport;
}

/** Résout le tour, joue les séquences qu'il ouvre jusqu'à la dernière, et relit le monde comme à la fin de chaque geste. */
export function resoudre(o: PartieAuGroupe): void {
  expect(geste(o, 'resoudreLeTour')).toBeNull();
  draineLeTour(o);
  survivreAuDestin(o);
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  relireLesConditionsDEtat(get, set);
}
/** Donne à chaque compagnie que tient le siège `siege` et qui en attend un l'ordre de tenir, au nom de ce siège. */
export function tenirAuSiege(o: PartieAuGroupe, siege: number): void {
  for (const x of ordresDuSiege(o.partie.etat(), siege)) {
    if (!x.ordre && x.offre.length) expect(o.partie.envoyer({ type: 'ordonner', args: [x.compagnie, TENIR], siege } as never).issue).toBe('appliquee');
  }
}
/** Chaque siège donne ses ordres de tenir, puis l'hôte résout le tour. */
export function tourDeTenue(o: PartieAuGroupe): void {
  for (const { siege } of bandesDesJoueurs(o.partie.etat())) tenirAuSiege(o, siege);
  resoudre(o);
}
/** Ce que porte chaque membre de la compagnie `id`. */
export const corps = (o: PartieAuGroupe, id: string) => structuredClone(effectifDeLaCompagnie(o.partie.etat(), id));

/** L'enquête de la campagne : un indice par bande. */
const AFFAIRE = { id: 'enquete', titre: 'Enquête' };
const INDICES = ['marc', 'anna'].map((id) => ({ id: `indice-de-${id}`, affaireId: AFFAIRE.id, kind: 'indice' as const, titre: id, stades: [{ id: 's', prose: 'Une trace.' }] }));
/** Le groupe (« meneur », « second » en réserve) à l'écran du lieu B, la bande d'Anna (« anna », « garde ») en C, une
 *  compagnie de l'IA de la guilde en `adversaire` ; la campagne finit par `clotures`, sous le jeu `jeu`. */
export function campagne(adversaire: string, clotures: ClotureBlock[] = [], jeu = JEU_A_RESERVE) {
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
export const ouvrirLaSession = (o: PartieAuGroupe, ...noms: string[]) =>
  o.partie.etat().poserLeReseau({
    ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: Object.fromEntries(noms.entries()),
    presence: Object.fromEntries(noms.slice(1).map((_nom, i) => [i + 1, 'present'])),
  });
/** Le joueur du siège `siege` rejoint la session de `o` : ses intentions, le refus que l'hôte lui rend, et l'état qu'il
 *  reçoit. */
export function rejoindre(o: PartieAuGroupe, siege: number) {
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
export function session(adversaire: string = E, clotures: ClotureBlock[] = [], avant: () => void = () => {}, jeu = JEU_A_RESERVE) {
  const c = campagne(adversaire, clotures, jeu);
  avant();
  ouvrirLaSession(c.o, 'Marc', 'Anna');
  expect(geste(c.o, 'affecterLaCompagnieAuSiege', c.bande, 1)).toBeNull();
  return { ...c, anna: rejoindre(c.o, 1) };
}
/** La campagne à trois joueurs, la bande de Carl (« carl ») créée avant la session de Marc, Anna et Carl. */
export function sessionDeTrois(adversaire: string = E, jeu = JEU_A_RESERVE) {
  const { o, bande, groupe } = campagne(adversaire, [], jeu);
  o.partie.etat().creerLaCompagnie('Bande de Carl', undefined);
  const carl = o.partie.etat().compagnies.slice(-1)[0].id;
  o.partie.etat().recruterLeHeros(engage('carl'), carl);
  ouvrirLaSession(o, 'Marc', 'Anna', 'Carl');
  geste(o, 'affecterLaCompagnieAuSiege', bande, 1);
  return { o, bande, carl, groupe };
}
export const relire = (save: SaveGame, jeu = JEU_A_RESERVE): PartieAuGroupe => {
  const lue = lireSave(JSON.stringify(save), null, composerLeJeu({ regles: {} }));
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return tenue(rouvrirLaSauvegarde(lue, jeu, () => {}));
};
export const recap = (o: PartieAuGroupe) => o.partie.etat().pendingChapterRecap?.titre ?? null;

/** La bande `compagnie` partie chez son joueur, sa partie telle qu'il la reçoit, ouverte. */
export function chezElle(o: PartieAuGroupe, compagnie: string): { save: SaveGame; chez: PartieAuGroupe } {
  const { partie, refus } = o.partie.envoyerLaBande(compagnie);
  expect(refus).toBeUndefined();
  const save = JSON.parse(JSON.stringify(garanti(partie, compagnie, 'partie de la bande'))) as SaveGame;
  return { save, chez: relire(save) };
}
/** La partie `chez` telle que son joueur la renvoie. */
export const renvoyee = (chez: PartieAuGroupe): SaveGame => JSON.parse(JSON.stringify(snapshotSave(chez.partie.etat(), QUAND))) as SaveGame;
export const objectif = (id: string) => ({ type: 'setObjective', id, titre: `Titre ${id}`, desc: `Récit ${id}`, when: { kind: 'flag', expr: `fini-${id}` } }) as unknown as Effect;
/** L'état du monde de `o`, hors des dés. */
export const monde = (o: PartieAuGroupe) => snapshotSave(o.partie.etat(), QUAND).data;

/** Une ligne de journal qui nomme `nom`, de rang `ligne`. */
export const chronique = (nom: string, ligne: number) => ({ sorte: 'texte', texte: `${nom}-${ligne}` }) as never;

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], ...FACTIONS_DES_CRANS] });
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));
  afterEach(() => { for (const o of ouvertes.splice(0)) o.partie.fermer(); });
}

/** Tue les héros `ids`, où qu'ils se tiennent, leur Destin dépensé d'abord, par le Flow que chacun porte. */
export const tuer = (o: PartieAuGroupe, ...ids: string[]) => {
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  for (const heroId of ids) runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'gainResource', resource: 'fate', amount: -10 }, { op: 'kill' }] } as Effect }, 'Mort', { heroId });
  draineLeTour(o);
  relireLesConditionsDEtat(get, set);
};
