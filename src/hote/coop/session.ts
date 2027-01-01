/**
 * Session coop — modèle HÔTE-AUTORITAIRE sur Transport injecté (transports du relay en prod,
 * `transport.testkit.ts` en test). L'hôte seul applique les intents des sièges et diffuse l'état : les
 * invités envoient des intents, l'hôte les rejoue puis diffuse un snapshot d'état complet
 * (mêmes données JSON-sûres que la sauvegarde — cf. spec coop §3). Les sièges sont attribués
 * par la room (Durable Object) et injectés via `addGuest`. Le refus d'un intent revient par ce même transport.
 *
 * Cette couche ignore TOUT du store : `applyIntent`/`getSnapshot`/`applySnapshot` sont
 * injectés — testable sans réseau ni navigateur. Les messages de la table (`table.ts`) passent tels quels.
 */
import type { Transport } from './transport';
import { PROTOCOL_VERSION, parseMessage, serializeMessage, type MessageDeLaTable, type MessageDUnSiege, type NetMessage } from './protocol';

export interface Seat {
  label: string;
  transport: Transport;
}

export class HostSession {
  /** Sièges CONNECTÉS (handshake accompli), indexés par numéro (1..3 — 0 = l'hôte). */
  readonly seats: Record<number, Seat> = {};

  constructor(
    private readonly opts: {
      build: string;
      applyIntent: (action: string, args: unknown[], seat: number) => string | void;
      /** L'instantané que reçoit le siège `seat` ; `null` : il n'en reçoit pas. */
      getSnapshot: (seat: number) => Record<string, unknown> | null;
      /** Le siège `seat` a accompli son handshake, à son arrivée comme à chaque reprise. */
      onHello?: (seat: number) => void;
      /** Ce qu'un siège assis dit à la table ; le texte rendu est son refus. */
      onTable?: (m: MessageDUnSiege, seat: number) => string | null;
      onSeatClosed?: (seat: number) => void;
    },
  ) {}

  /** Branche le transport d'un invité sur le siège attribué par la room (DO). */
  addGuest(transport: Transport, seat: number): void {
    let joined = false;
    transport.onMessage((raw) => {
      const m = parseMessage(raw);
      if (!m) return;
      if (m.kind === 'hello') {
        if (m.protocol !== PROTOCOL_VERSION) {
          // Motif typé AVANT la fermeture (cf. protocol.ts) : l'invité distingue « versions
          // incompatibles » d'une coupure réseau banale au lieu du chemin onClose générique.
          transport.send(serializeMessage({ kind: 'error', reason: 'protocol-mismatch', expected: PROTOCOL_VERSION, got: m.protocol }));
          transport.close();
          return;
        }
        if (m.build !== this.opts.build) {
          transport.send(serializeMessage({ kind: 'error', reason: 'format-mismatch', expected: this.opts.build, got: m.build }));
          transport.close();
          return;
        }
        this.seats[seat] = { label: m.label, transport };
        joined = true;
        transport.send(serializeMessage({ kind: 'hello', protocol: PROTOCOL_VERSION, build: this.opts.build, label: 'hôte' }));
        this.envoyerLInstantane(seat);
        this.opts.onHello?.(seat);
        return;
      }
      if (!joined) return; // tout sauf hello avant le handshake : ignoré
      if (m.kind === 'intent') {
        const texte = this.opts.applyIntent(m.action, m.args, seat);
        if (texte !== undefined) transport.send(serializeMessage({ kind: 'intent-refused', texte }));
        return;
      }
      if (m.kind === 'choix' || m.kind === 'semaineZero' || m.kind === 'rendue') {
        const texte = this.opts.onTable?.(m, seat) ?? null;
        if (texte !== null) transport.send(serializeMessage({ kind: 'intent-refused', texte }));
        return;
      }
      if (m.kind === 'bye') transport.close();
    });
    transport.onClose(() => {
      if (this.seats[seat]) {
        delete this.seats[seat];
        this.opts.onSeatClosed?.(seat);
      }
    });
  }

  private envoyerLInstantane(seat: number): void {
    const data = this.opts.getSnapshot(seat);
    if (data !== null) this.envoyer({ kind: 'snapshot', data }, seat);
  }

  /** Diffuse l'état autoritaire à chaque siège connecté qui en reçoit un. */
  broadcastSnapshot(): void {
    for (const seat of Object.keys(this.seats)) this.envoyerLInstantane(Number(seat));
  }

  /** Envoie `m` au siège `seat`, s'il est connecté ; sans siège, à tous. */
  envoyer(m: NetMessage, seat?: number): void {
    const texte = serializeMessage(m);
    for (const s of seat === undefined ? Object.values(this.seats) : [this.seats[seat]]) s?.transport.send(texte);
  }

  /** L'hôte part : ses sièges se ferment sans `onSeatClosed`, qui dit le départ d'un invité. */
  close(): void {
    const sieges = Object.values(this.seats);
    for (const seat of Object.keys(this.seats)) delete this.seats[Number(seat)];
    for (const s of sieges) s.transport.close();
  }
}

export class GuestSession {
  joined = false;
  private transport: Transport | null = null;

  constructor(
    private readonly opts: {
      build: string;
      label: string;
      applySnapshot: (data: Record<string, unknown>) => void;
      onIntentRefused?: (texte: string) => void;
      /** Ce que la table de l'hôte dit à ce siège. */
      onTable?: (m: MessageDeLaTable) => void;
      /** Fermeture VOLONTAIRE de l'hôte pour incompatibilité de protocole (message `error` reçu
       *  AVANT le `onClose` du transport) — distinct d'une coupure réseau banale. */
      onProtocolMismatch?: (expected: number, got: number) => void;
      /** Même chose pour une forme d'état (`build`) différente de celle de l'hôte. */
      onFormatMismatch?: () => void;
      onClosed?: () => void;
    },
  ) {}

  connect(transport: Transport): void {
    this.transport = transport;
    transport.onMessage((raw) => {
      const m = parseMessage(raw);
      if (!m) return;
      if (m.kind === 'hello') {
        this.joined = true;
        return;
      }
      if (m.kind === 'snapshot') {
        this.opts.applySnapshot(m.data);
        return;
      }
      if (m.kind === 'intent-refused' && this.joined) this.opts.onIntentRefused?.(m.texte);
      if ((m.kind === 'partie' || m.kind === 'vue' || m.kind === 'partie-close' || m.kind === 'monde' || m.kind === 'table') && this.joined) this.opts.onTable?.(m);
      if (m.kind === 'error' && m.reason === 'protocol-mismatch') this.opts.onProtocolMismatch?.(m.expected, m.got);
      if (m.kind === 'error' && m.reason === 'format-mismatch') this.opts.onFormatMismatch?.();
    });
    transport.onClose(() => {
      this.joined = false;
      this.opts.onClosed?.();
    });
    this.sayHello();
  }

  private sayHello(): void {
    this.transport?.send(serializeMessage({ kind: 'hello', protocol: PROTOCOL_VERSION, build: this.opts.build, label: this.opts.label }));
  }

  /** Reprise après reconnexion : re-handshake — l'hôte répond hello, puis l'instantané ou la partie du siège. */
  rejoin(): void {
    this.sayHello();
  }

  /** Demande à l'hôte de rejouer une action de store (il filtrera par allowlist). */
  sendIntent(action: string, args: unknown[]): void {
    this.transport?.send(serializeMessage({ kind: 'intent', action, args, seat: 0 }));
  }

  /** Dit `m` à la table de l'hôte. */
  envoyer(m: MessageDUnSiege): void {
    this.transport?.send(serializeMessage(m));
  }

  close(): void {
    this.transport?.send(serializeMessage({ kind: 'bye' }));
    this.transport?.close();
  }
}
