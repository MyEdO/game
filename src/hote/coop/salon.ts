/**
 * LE SALON COOP (#3005, #3556) : la politique de session d'une partie à plusieurs, sur le relay (`relay.ts`) et la
 * session (`session.ts`), modèle hôte-autoritaire (spec coop §3).
 *  - HÔTE : crée une room sur le Worker (code de 6 caractères à partager) ; chaque écriture de l'état arme une
 *    diffusion lissée (`DIFFUSION_MS`) d'un instantané complet, différée tant que l'envoi est saturé (`BUFFER_MAX`) :
 *    seul le DERNIER état part.
 *  - INVITÉ : rejoint par code ; ses actions de l'allowlist partent en intention vers l'hôte
 *    (`transmettreLesIntentions`, `noyau/reseau.ts`), l'état local n'est que le reflet des instantanés reçus.
 *  - CAMPAGNE À BANDES (`EtatDeJeu.reglageDuTour`, déclaré par le jeu) : l'hôte tient seul le monde. Aucun siège n'en
 *    reçoit l'instantané ; chacun reçoit de la table (`table.ts`) sa partie, et la rend. Il n'y joue d'intention que dans
 *    la fenêtre du monde ou la bataille que la table lui a donnée (sortes `jet` et `bataille`), lue par `appliquer` ; la
 *    même diffusion lissée porte à chacun ce qui a changé de sa bataille (`Salon.diffuser`). L'hôte qui s'y bat reçoit la
 *    sienne de la même table, relue de son texte.
 *    MyEdO/game#5325
 * Reconnexion (spec v2 §6) : coupure d'un invité → son siège est réservé `GRACE_MS` (présence `absent` chez l'hôte), il
 * reprend par token (persisté par room, `cleDuJeton`) ; passé la grâce, ses héros reviennent à l'hôte (`fermerLeSiege`).
 *
 * La plateforme s'injecte (`PortsDuSalon`) : la socket, la minuterie, la compression, l'URL et le `fetch` du relay, le
 * stockage du jeton et l'abonnement aux écritures de l'état. Le salon lit l'état par `get` et l'écrit par la machinerie
 * du noyau (`poserLeReseau`, `transmettreLesIntentions`, `restaurerLesIntentions`), chez l'hôte par le rappel
 * `appliquer` que reçoit `heberger` et, chez l'invité, par le rappel `appliquerSnapshot` que reçoit `rejoindre`.
 * Le refus rendu par `appliquer` est livré au rappel `refuserLIntention` de l'invité auteur. Ses avis de session (siège
 * fermé, lien perdu, session close par le relais ou par l'hôte) vont au rappel `aviser` de la session qui les reçoit,
 * jamais au journal de la partie.
 * Une ouverture à la fois (`heberger` avant sa session posée, `rejoindre` avant `seated`), que `quitter` achève.
 */
import {
  buildDeLaCoop, fermerLeSiege, initialNet, instantaneDeLaCoop, nomDuSiege, sansParticipantDuSiege, verbesDInvite, vueDuSiege, withActingSeat,
  type Get,
  type JeuDeLHote,
} from '../../noyau/index';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { gesteDuVerbe, SANS_PISTE, type Geste } from '../geste';
import { ErreurDeGeste } from '../partie';
import {
  parseMessage,
  serializeMessage,
  type EtatDeLaTable,
  type MessageDeLaTable,
  type MondeGarde,
  type PartieEnvoyee,
  type PartieRendue,
  type SorteDePartie,
  type VueEnvoyee,
} from './protocol';
import { MessageTropVolumineux, RoomGuest, RoomHost, type MotifDeFin, type PortsDuRelais } from './relay';
import { GuestSession, HostSession } from './session';
import { tenirLaTable, type MondeDeLaTable, type Table } from './table';

/** Siège réservé pendant la reconnexion d'un invité (spec v2 §6). */
export const GRACE_MS = 120_000;
/** Backpressure : au-delà, on diffère l'instantané (seul le DERNIER état partira). */
export const BUFFER_MAX = 256 * 1024;
/** Lissage de la diffusion : une rafale d'écritures (tour d'IA) = un instantané. */
const DIFFUSION_MS = 120;
/** Délai au-delà duquel rejoindre échoue. */
const DELAI_DE_CONNEXION_MS = 15_000;
/** Le code d'une room. */
const FORMAT_DU_CODE = /^[A-Z0-9]{6}$/;
/** Token de reprise persisté par room : un reload reprend le même siège. */
export const cleDuJeton = (code: string) => `wfrp4.coop.token.${code}`;

/** La réponse du relay à la création d'une room. */
export interface ReponseDuRelais {
  ok: boolean;
  json(): Promise<unknown>;
}

/** Le stockage du jeton de reprise. */
export interface StockageDuJeton {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
}

/** Ce qu'un jeu à bandes branche au salon : son monde, quand il héberge, et ce que la table lui dit. */
export interface RappelsDesBandes extends MondeDeLaTable {
  /** La table a changé, chez l'hôte comme chez l'invité. */
  recevoirLaTable(table: EtatDeLaTable): void;
  /** Sa partie à jouer, chez l'invité, et chez l'hôte la bataille où il se bat ; la même, au même id, à chaque reprise du lien. */
  recevoirLaPartie(partie: PartieEnvoyee): void;
  /** Ce qui a changé de la bataille reçue. */
  recevoirLaVue(vue: VueEnvoyee): void;
  /** La partie `id` qu'il a rendue est au monde, ou la fenêtre du monde ou la bataille qu'il tenait est close. Un refus va à `refuserLIntention`. */
  cloreLaPartie(id: string): void;
  /** INVITÉ : le monde au début d'une semaine, à garder pour un autre soir. */
  garderLeMonde(monde: MondeGarde): void;
  /** HÔTE : la partie du siège `siege`, trop grosse pour le relay, n'est pas partie. */
  partieTropGrosse(siege: number): void;
}

/** La plateforme du salon, injectée par l'hôte. */
export interface PortsDuSalon extends PortsDuRelais {
  /** L'URL HTTP du relay, relue à chaque connexion. */
  relais: () => string;
  fetch: (url: string, init: { method: 'POST' }) => Promise<ReponseDuRelais>;
  /** Le stockage du jeton, relu à chaque accès ; null s'il est indisponible. */
  stockage: () => StockageDuJeton | null;
  /** Abonne `ecouteur` à chaque écriture de l'état ; rend le désabonnement. */
  abonner: (ecouteur: () => void) => () => void;
  /** Absent : le jeu n'a pas de campagne à bandes en ligne. */
  bandes?: RappelsDesBandes;
}

/** L'avis d'une session que le relais finit pour `motif`. */
const texteDeLaFin = (motif: MotifDeFin): string => t('coop.reason', { reason: t(`coop.relais.${motif}`) });

/** HÔTE : siège FERMÉ (départ définitif, fin de grâce) — `fermerLeSiege` (spec §6), dit à `aviser`. */
function siegeFerme(get: Get<JeuDeLHote>, seat: number, aviser: (texte: string) => void): void {
  const { net, reglageDuTour } = get();
  get().poserLeReseau(fermerLeSiege(net, seat));
  aviser(reglageDuTour === null ? t('coop.seatClosed') : t('coop.table.siegeQuitte', { nom: nomDuSiege(net, seat) }));
}

/** L'intention d'un invité, chez l'hôte : `action(...args)` au nom de `siege`, dont le refus éventuel lui revient. */
export type AppliquerLIntention = (action: string, args: unknown[], siege: number) => string | void;

/** Une ouverture en vol ; `finir` la clôt une fois, par une seule voie, et rend si c'était la sienne. */
interface Ouverture {
  vive(): boolean;
  finir(issue: string | null): boolean;
}

/** Un salon : au plus une session à la fois, hôte ou invité. Ses objets réseau vivants (sessions, sockets) restent
 *  dans sa fermeture, jamais dans l'état (non sérialisables, jamais dans les instantanés). */
export interface Salon {
  /** Devient HÔTE : crée la room sur le Worker → code court, attend les invités et lit leurs arguments par
   *  `gesteDuVerbe` avant `appliquer`, qui les lit lui-même dans une campagne à bandes. Résout null s'il héberge, sinon le message d'erreur ; une levée en chemin va aussi à `panne`.
   *  `aviser` reçoit les avis de la session : un siège fermé, le lien au relais perdu. */
  heberger(get: Get<JeuDeLHote>, appliquer: AppliquerLIntention, name: string, aviser: (texte: string) => void): Promise<string | null>;
  /** INVITÉ : rejoint une room par son code. Résout null si connecté, sinon le message d'erreur ; une levée en chemin
   *  va aussi à `panne`. Un token stocké (reload) reprend le MÊME siège tant que la room vit. `aviser` reçoit les avis
   *  de la session assise : sa fin par le relais, un protocole ou un format autre que celui de l'hôte. */
  rejoindre(
    get: Get<JeuDeLHote>, appliquerSnapshot: (data: Record<string, unknown>) => void, codeRaw: string, name: string,
    aviser: (texte: string) => void, refuserLIntention?: (texte: string) => void,
  ): Promise<string | null>;
  /** Quitte la session (les deux rôles) — retour au mode local, actions restaurées. Une ouverture en vol se résout
   *  dans l'appel (`coop.ouvertureAbandonnee`). */
  quitter(get: Get<JeuDeLHote>): void;
  /** Choisit la faction `faction` pour ce joueur. HÔTE : rend le refus de la table. INVITÉ : la demande part, son refus
   *  revient à `refuserLIntention`. */
  choisirLaFaction(faction: string): string | null;
  /** Dit à la table que ce joueur joue sa semaine 0 chez lui, ou en revient. */
  direLaSemaineZero(enCours: boolean): void;
  /** HÔTE : envoie au siège `siege` sa partie `sorte` (`MondeDeLaTable.envoyer`) ; rend le refus de la table ou du monde. */
  envoyerLaPartie(siege: number, sorte: SorteDePartie): string | null;
  /** HÔTE : clôt la fenêtre du monde ou la bataille que tenait le siège `siege` ; rien s'il n'en tient pas. */
  cloreLaFenetre(siege: number): void;
  /** HÔTE : arme la diffusion lissée de la bataille en cours ; `siege`, dont un geste vient de s'y jouer, en reçoit une vue
   *  même inchangée. */
  diffuser(siege?: number): void;
  /** HÔTE : donne au siège `siege` le monde à garder. */
  donnerLeMonde(siege: number, monde: MondeGarde): void;
  /** HÔTE : redit la table à tous quand le monde l'a changée. */
  direLaTable(): void;
  /** HÔTE : ferme le siège `siege` sans attendre la fin de son délai de reprise ; un joueur encore assis se lit absent. */
  fermerLeSiege(siege: number): void;
  /** INVITÉ : joue au monde de l'hôte le geste `action` ; son refus revient à `refuserLIntention`. */
  jouerAuMonde(action: string, args: unknown[]): void;
  /** INVITÉ : rend à l'hôte la partie reçue, jouée. */
  rendreLaPartie(rendue: PartieRendue): void;
}

export function creerLeSalon(ports: PortsDuSalon): Salon {
  let host: HostSession | null = null;
  let guest: GuestSession | null = null;
  let table: Table | null = null;
  let roomHost: RoomHost | null = null;
  let roomGuest: RoomGuest | null = null;
  let desabonner: (() => void) | null = null;
  let annulerLaDiffusion: (() => void) | null = null;
  let ouverture: Ouverture | null = null;
  /** Les sièges à qui une vue est due. */
  const dus = new Set<number>();
  const graces = new Map<number, () => void>();

  /** Les ports du relay d'une session : un message trop gros pour lui est un avis au joueur, toute autre levée une panne. */
  const portsDeLaSession = (aviser: (texte: string) => void): PortsDuRelais => ({
    ...ports,
    panne: (erreur) => {
      if (erreur instanceof MessageTropVolumineux) {
        if (table && erreur.siege !== null) ports.bandes?.partieTropGrosse(erreur.siege);
        else aviser(t('coop.messageTropVolumineux'));
      }
      else ports.panne(erreur);
    },
  });

  /** Pose l'ouverture en vol ; sa fin `annule` ce qu'elle a armé puis `resolve` son issue. */
  function commencer(resolve: (issue: string | null) => void, annuler: () => void = () => {}): Ouverture {
    const o: Ouverture = {
      vive: () => ouverture === o,
      finir: (issue) => {
        if (ouverture !== o) return false;
        ouverture = null;
        annuler();
        resolve(issue);
        return true;
      },
    };
    ouverture = o;
    return o;
  }

  /** L'échec `issue` de l'ouverture `o`, puis le ménage de ce qu'elle a posé. */
  function echouer(get: Get<JeuDeLHote>, o: Ouverture, issue: string): void {
    if (o.finir(issue)) quitter(get);
  }

  /** Le refus d'ouvrir : déjà en session ou en ouverture, ou nom vide. */
  function refusDOuvrir(get: Get<JeuDeLHote>, name: string): string | null {
    if (get().net.mode !== 'local' || ouverture) return t('coop.alreadyInSession');
    if (!name.trim()) return t('coop.nomRequis');
    return null;
  }

  /** La room créée sur le Worker ; null si le service est injoignable. */
  async function creerLaRoom(): Promise<{ code: string; hostToken: string } | null> {
    try {
      const res = await ports.fetch(`${ports.relais()}/rooms`, { method: 'POST' });
      if (!res.ok) return null;
      return (await res.json()) as { code: string; hostToken: string };
    } catch {
      return null;
    }
  }

  function diffuser(): void {
    if (!host || annulerLaDiffusion != null) return;
    annulerLaDiffusion = ports.minuterie.programmer(() => {
      annulerLaDiffusion = null;
      if (!host) return;
      if ((roomHost?.relay.buffered() ?? 0) > BUFFER_MAX) {
        diffuser();
        return;
      }
      host.broadcastSnapshot();
      table?.diffuser(dus);
      dus.clear();
    }, DIFFUSION_MS);
  }

  function presente(get: Get<JeuDeLHote>, seat: number, gname: string, nouveau = false): void {
    const courant = get().net;
    const net = nouveau ? sansParticipantDuSiege(courant, seat) : courant;
    get().poserLeReseau({ ...net, seatNames: { ...net.seatNames, [seat]: gname }, presence: { ...net.presence, [seat]: 'present' } });
  }

  function quitter(get: Get<JeuDeLHote>): void {
    ouverture?.finir(t('coop.ouvertureAbandonnee'));
    desabonner?.();
    desabonner = null;
    annulerLaDiffusion?.();
    annulerLaDiffusion = null;
    for (const annuler of graces.values()) annuler();
    graces.clear();
    dus.clear();
    host?.close();
    host = null;
    table = null;
    guest?.close();
    guest = null;
    roomHost?.close();
    roomHost = null;
    roomGuest?.close();
    roomGuest = null;
    get().restaurerLesIntentions();
    get().poserLeReseau(initialNet());
  }

  function heberger(get: Get<JeuDeLHote>, appliquer: AppliquerLIntention, name: string, aviser: (texte: string) => void): Promise<string | null> {
    const refus = refusDOuvrir(get, name);
    if (refus) return Promise.resolve(refus);
    return new Promise((resolve) => {
      const o = commencer(resolve);
      void creerLaRoom().then((room) => {
        if (!room) o.finir(t('coop.hote.erreur'));
        else if (o.vive()) {
          try {
            poserLHote(get, appliquer, name, room, aviser);
          } catch (erreur) {
            echouer(get, o, t('coop.hote.erreur'));
            ports.panne(erreur);
            return;
          }
          o.finir(null);
        }
      });
    });
  }

  function poserLHote(
    get: Get<JeuDeLHote>, appliquer: AppliquerLIntention, name: string, room: { code: string; hostToken: string }, aviser: (texte: string) => void,
  ): void {
    const rh = new RoomHost(ports.relais(), room.code, room.hostToken, portsDeLaSession(aviser));
    const aBandes = () => get().reglageDuTour !== null;
    roomHost = rh;
    host = new HostSession({
      build: buildDeLaCoop(),
      applyIntent: (action, args, siege) => {
        const bandes = aBandes();
        if (!verbesDInvite().has(action)) return;
        if (bandes) {
          const sorte = table?.joue(siege);
          return sorte === 'jet' || sorte === 'bataille' ? appliquer(action, args, siege) : undefined;
        }
        let geste: Geste;
        try {
          geste = withActingSeat(siege, () => gesteDuVerbe(get(), { type: action, args }, SANS_PISTE));
        } catch (erreur) {
          if (erreur instanceof ErreurDeGeste && erreur.categorie === 'validation') return t('refus.jetFerme.horsSiege');
          throw erreur;
        }
        return appliquer(geste.type, geste.args, siege);
      },
      getSnapshot: (seat) => (aBandes() ? null : instantaneDeLaCoop(vueDuSiege(get(), seat))),
      onHello: (seat) => table?.saluer(seat),
      onTable: (m, seat) => {
        if (m.kind !== 'semaineZero') return !table ? null : m.kind === 'choix' ? table.choisir(seat, m.faction) : table.rendre(seat, m);
        table?.apprendre(seat, m.enCours);
        return null;
      },
      onSeatClosed: (seat) => {
        table?.fermer(seat);
        siegeFerme(get, seat, aviser);
      },
    });
    rh.onFatal = (motif) => {
      aviser(texteDeLaFin(motif));
      quitter(get);
    };
    const finirLaGrace = (seat: number): void => {
      graces.get(seat)?.();
      graces.delete(seat);
    };
    rh.onJoin = (seat, gname) => {
      finirLaGrace(seat);
      table?.asseoir(seat, gname, true);
      presente(get, seat, gname, true);
      host?.addGuest(rh.seatTransport(seat), seat);
    };
    rh.onResume = (seat, gname) => {
      finirLaGrace(seat);
      table?.asseoir(seat, gname, false);
      // Revenu APRÈS la grace : son siège a été fermé → re-join sur le même siège.
      if (!host?.seats[seat]) host?.addGuest(rh.seatTransport(seat), seat);
      presente(get, seat, gname);
    };
    rh.onGone = (seat) => {
      table?.couper(seat);
      get().poserLeReseau({ ...get().net, presence: { ...get().net.presence, [seat]: 'absent' } });
      graces.set(seat, ports.minuterie.programmer(() => {
        graces.delete(seat);
        rh.closeSeat(seat); // → onClose du transport virtuel → onSeatClosed (héros à l'hôte)
      }, GRACE_MS));
    };
    get().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: room.code, seatNames: { 0: name } });
    const { bandes } = ports;
    if (bandes) {
      table = tenirLaTable(room.code, bandes, (m, siege) => {
        if (siege === 0) recevoirDeLaTable(parseMessage(serializeMessage(m)) as MessageDeLaTable);
        else host?.envoyer(m, siege);
        if (m.kind === 'table' && siege === undefined) bandes.recevoirLaTable(m);
      });
      table.asseoir(0, name, true);
    }
    desabonner = ports.abonner(diffuser);
  }

  /** Ce que la table dit à ce joueur, invité ou hôte qui se bat. */
  function recevoirDeLaTable(m: MessageDeLaTable): void {
    if (m.kind === 'table') ports.bandes?.recevoirLaTable(m);
    else if (m.kind === 'partie') ports.bandes?.recevoirLaPartie({ id: m.id, sorte: m.sorte, save: m.save });
    else if (m.kind === 'vue') ports.bandes?.recevoirLaVue({ id: m.id, data: m.data });
    else if (m.kind === 'monde') ports.bandes?.garderLeMonde({ save: m.save, participant: m.participant });
    else ports.bandes?.cloreLaPartie(m.id);
  }

  function rejoindre(
    get: Get<JeuDeLHote>, appliquerSnapshot: (data: Record<string, unknown>) => void, codeRaw: string, name: string,
    aviser: (texte: string) => void, refuserLIntention?: (texte: string) => void,
  ): Promise<string | null> {
    const refus = refusDOuvrir(get, name);
    if (refus) return Promise.resolve(refus);
    const code = codeRaw.trim().toUpperCase();
    if (!FORMAT_DU_CODE.test(code)) return Promise.resolve(t('coop.badCode'));
    return new Promise((resolve) => {
      const o = commencer(resolve, ports.minuterie.programmer(() => echouer(get, o, t('coop.joinFailed')), DELAI_DE_CONNEXION_MS));
      let rg: RoomGuest;
      try {
        rg = new RoomGuest(ports.relais(), code, name, portsDeLaSession(aviser), ports.stockage()?.getItem(cleDuJeton(code)) ?? undefined);
      } catch (erreur) {
        echouer(get, o, t('coop.joinFailed'));
        ports.panne(erreur);
        return;
      }
      roomGuest = rg;
      rg.onFatal = (motif) => {
        if (o.vive()) {
          echouer(get, o, t(`coop.relais.${motif}`));
          return;
        }
        aviser(texteDeLaFin(motif));
        quitter(get);
      };
      rg.onHostAway = (away) => {
        if (get().net.mode === 'invite') get().poserLeReseau({ ...get().net, hoteAbsent: away });
      };
      rg.onConnState = (s) => {
        if (get().net.mode === 'invite') get().poserLeReseau({ ...get().net, connection: s === 'connecte' ? 'connecte' : 'reconnexion' });
      };
      rg.onReconnected = () => guest?.rejoin();
      rg.onSeated = (seat) => {
        ports.stockage()?.setItem(cleDuJeton(code), rg.token);
        if (!o.vive()) return; // reprise en cours de partie : déjà câblé
        guest = new GuestSession({
          build: buildDeLaCoop(),
          label: name,
          applySnapshot: appliquerSnapshot,
          onIntentRefused: refuserLIntention,
          onTable: recevoirDeLaTable,
          // Motif typé de l'hôte : un avis, distinct du onClose générique qui suit juste après (silencieux, cf. session.ts).
          onProtocolMismatch: (expected, got) => aviser(t('coop.protocolMismatch', { got, expected })),
          onFormatMismatch: () => aviser(t('coop.formatMismatch')),
          onClosed: () => quitter(get),
        });
        get().poserLeReseau({ ...initialNet(), mode: 'invite', mySeat: seat, roomCode: code, seatNames: { [seat]: name } });
        get().transmettreLesIntentions((action, args) => guest?.sendIntent(action, args));
        guest.connect(rg);
        o.finir(null);
      };
    });
  }

  return {
    heberger,
    rejoindre,
    quitter,
    choisirLaFaction: (faction) => {
      if (table) return table.choisir(0, faction);
      guest?.envoyer({ kind: 'choix', faction });
      return null;
    },
    direLaSemaineZero: (enCours) => {
      if (table) table.apprendre(0, enCours);
      else guest?.envoyer({ kind: 'semaineZero', enCours });
    },
    envoyerLaPartie: (siege, sorte) => garanti(table, 'table', 'table du salon hôte').envoyer(siege, sorte),
    cloreLaFenetre: (siege) => table?.clore(siege),
    diffuser: (siege) => {
      if (siege !== undefined) dus.add(siege);
      diffuser();
    },
    donnerLeMonde: (siege, monde) => host?.envoyer({ kind: 'monde', ...monde }, siege),
    direLaTable: () => table?.redire(),
    fermerLeSiege: (siege) => {
      graces.get(siege)?.();
      graces.delete(siege);
      table?.fermer(siege);
      roomHost?.closeSeat(siege);
    },
    jouerAuMonde: (action, args) => guest?.sendIntent(action, args),
    rendreLaPartie: (rendue) => guest?.envoyer({ kind: 'rendue', ...rendue }),
  };
}
