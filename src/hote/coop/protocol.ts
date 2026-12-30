/**
 * Protocole coop — messages typés du transport, modèle hôte-autoritaire : les invités envoient
 * des INTENTS (action de store rejouable), l'hôte renvoie des SNAPSHOTS (état complet, mêmes
 * données JSON-sûres que la sauvegarde, `instantaneDeLaCoop`, `noyau/coop.ts`). `parseMessage` valide
 * la FORME de chaque message : le réseau est une entrée non fiable → null, jamais d'exception.
 * Un `intent-refused` porte le verdict de l'hôte au seul transport qui a émis l'intent.
 *
 * Une campagne à bandes ne diffuse pas d'instantané : l'hôte envoie à un siège sa partie (`partie`), le siège la rend
 * (`rendue`) et l'hôte la clôt (`partie-close`) ou dit son refus (`intent-refused`) ; d'une fenêtre du monde (sorte `jet`) ou
 * d'une bataille entre joueurs (sorte `bataille`, que chaque `vue` met à jour), le siège ne rend rien : ses gestes partent en
 * intentions. `choix` demande une faction, `table` dit à tous les places, les
 * règles et le moment, `monde` donne à un joueur la campagne qu'il peut rouvrir un autre soir. Le contenu d'une `save` se juge chez qui l'ouvre (`lireSave`). MyEdO/game#5325
 *
 * `hello.build` : le format de l'état et l'empreinte des registres que nomme un snapshot
 * (`buildDeLaCoop`, `noyau/coop.ts`), comparée par l'hôte au hello.
 *
 * `error` : envoyé par l'hôte AVANT de fermer le transport (mismatch de protocole ou de format au hello)
 * pour distinguer une fermeture VOLONTAIRE d'une coupure réseau banale côté invité, qui en affiche
 * le motif précis.
 */
import type { Coeur, IssueDuGroupe, SaveGame } from '../../noyau/index';
import { coeurSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { estObjet } from '../../lib/objet.mjs';

export const PROTOCOL_VERSION = 8;

const SORTES_DE_PARTIE = ['fondation', 'semaine', 'affaire', 'jet', 'bataille'] as const;
/** Ce que joue un siège dans la partie qu'il reçoit : la fondation de sa bande, sa semaine, une affaire du tour, une
 *  fenêtre du monde que sa bande tient, ou la bataille qu'elle livre à un autre joueur. MyEdO/game#6356 ; MyEdO/game#6358 */
export type SorteDePartie = (typeof SORTES_DE_PARTIE)[number];

const ETATS_DE_PLACE = ['choisit', 'apprend', 'fonde', 'ensuite', 'joue', 'affaire', 'bataille', 'pret', 'fini', 'absent', 'attendu', 'parti'] as const;

/** Une place de la table : le siège, son joueur, la faction qu'il tient et où il en est ; `apprend`, il joue sa semaine 0 chez lui, `fini`, sa bande a fini la
 *  campagne, `absent`, elle attend son retour, `attendu`, sa bataille aussi, `parti`, sa faction est à qui la prend. */
export interface PlaceDeLaTable {
  siege: number;
  nom: string;
  faction?: string;
  etat: (typeof ETATS_DE_PLACE)[number];
}

/** Une partie envoyée à un siège. */
export interface PartieEnvoyee {
  id: string;
  sorte: SorteDePartie;
  save: SaveGame;
}

/** La mise à jour de la bataille `id` que voit un siège : les clés de son instantané qui ont changé. MyEdO/game#6358 */
export interface VueEnvoyee { id: string; data: Record<string, unknown> }

/** Une partie qu'un siège rend, et l'issue de la rencontre qu'il y a jouée. */
export interface PartieRendue {
  id: string;
  save: SaveGame;
  issue?: IssueDuGroupe;
}

const ISSUES = Object.keys({ victoire: true, defaite: true, fuite: true } satisfies Record<IssueDuGroupe, true>) as IssueDuGroupe[];

/** Le monde au début d'une semaine, et le participant qu'y est le joueur qui le reçoit. MyEdO/game#5325 */
export interface MondeGarde { save: SaveGame; participant: number }

/** Où en est la table : ses joueurs choisissent leur faction, fondent leur bande, ou jouent la semaine de ce numéro. */
export type MomentDeLaTable = 'factions' | 'fondation' | number;
/** Ce que la table dit à tous : ses places, le cœur de règles de la partie, son niveau de difficulté (`Guide.niveaux`), `null` d'un jeu qui n'en a pas, et son moment. */
export interface EtatDeLaTable { places: PlaceDeLaTable[]; coeur: Coeur; niveau: string | null; moment: MomentDeLaTable }

/** Ce qu'un siège dit à la table. */
export type MessageDUnSiege = { kind: 'choix'; faction: string } | { kind: 'semaineZero'; enCours: boolean } | ({ kind: 'rendue' } & PartieRendue);
/** Ce que la table dit à un siège. */
export type MessageDeLaTable = ({ kind: 'partie' } & PartieEnvoyee) | ({ kind: 'vue' } & VueEnvoyee) | { kind: 'partie-close'; id: string } | ({ kind: 'monde' } & MondeGarde) | ({ kind: 'table' } & EtatDeLaTable);

export type NetMessage =
  | { kind: 'hello'; protocol: number; build: string; label: string }
  | { kind: 'intent'; action: string; args: unknown[]; seat: number }
  | { kind: 'snapshot'; data: Record<string, unknown> }
  | { kind: 'intent-refused'; texte: string }
  | MessageDUnSiege
  | MessageDeLaTable
  | { kind: 'error'; reason: 'protocol-mismatch'; expected: number; got: number }
  | { kind: 'error'; reason: 'format-mismatch'; expected: string; got: string }
  | { kind: 'bye' };

export function serializeMessage(m: NetMessage): string {
  return JSON.stringify(m);
}

/** La place `v` reçue ; null si malformée. */
function lirePlace(v: unknown): PlaceDeLaTable | null {
  if (!estObjet(v)) return null;
  const { siege, nom, faction } = v;
  const etat = ETATS_DE_PLACE.find((e) => e === v.etat);
  if (typeof siege !== 'number' || typeof nom !== 'string' || etat === undefined) return null;
  if (faction === undefined) return { siege, nom, etat };
  return typeof faction === 'string' ? { siege, nom, faction, etat } : null;
}

export function parseMessage(raw: string): NetMessage | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!estObjet(v)) return null;
  const m = v;
  switch (m.kind) {
    case 'hello':
      return typeof m.protocol === 'number' && typeof m.build === 'string' && typeof m.label === 'string'
        ? { kind: 'hello', protocol: m.protocol, build: m.build, label: m.label }
        : null;
    case 'intent':
      return typeof m.action === 'string' && Array.isArray(m.args) && typeof m.seat === 'number'
        ? { kind: 'intent', action: m.action, args: m.args, seat: m.seat }
        : null;
    case 'snapshot':
      return estObjet(m.data)
        ? { kind: 'snapshot', data: m.data }
        : null;
    case 'intent-refused':
      return typeof m.texte === 'string' ? { kind: 'intent-refused', texte: m.texte } : null;
    case 'choix':
      return typeof m.faction === 'string' ? { kind: 'choix', faction: m.faction } : null;
    case 'semaineZero':
      return typeof m.enCours === 'boolean' ? { kind: 'semaineZero', enCours: m.enCours } : null;
    case 'partie': {
      const sorte = SORTES_DE_PARTIE.find((s) => s === m.sorte);
      return typeof m.id === 'string' && sorte !== undefined && estObjet(m.save)
        ? { kind: 'partie', id: m.id, sorte, save: m.save as unknown as SaveGame }
        : null;
    }
    case 'vue':
      return typeof m.id === 'string' && estObjet(m.data) ? { kind: 'vue', id: m.id, data: m.data } : null;
    case 'rendue': {
      if (typeof m.id !== 'string' || !estObjet(m.save)) return null;
      const rendue = { kind: 'rendue' as const, id: m.id, save: m.save as unknown as SaveGame };
      if (m.issue === undefined) return rendue;
      const issue = ISSUES.find((i) => i === m.issue);
      return issue === undefined ? null : { ...rendue, issue };
    }
    case 'partie-close':
      return typeof m.id === 'string' ? { kind: 'partie-close', id: m.id } : null;
    case 'monde':
      return typeof m.participant === 'number' && estObjet(m.save) ? { kind: 'monde', save: m.save as unknown as SaveGame, participant: m.participant } : null;
    case 'table': {
      if (!Array.isArray(m.places)) return null;
      const places = m.places.map(lirePlace);
      const coeur = coeurSchema.options.find((c) => c === m.coeur);
      const { moment, niveau } = m;
      return coeur !== undefined && (niveau === null || typeof niveau === 'string') && places.every((p) => p !== null) && (moment === 'factions' || moment === 'fondation' || typeof moment === 'number')
        ? { kind: 'table', places, coeur, niveau, moment } : null;
    }
    case 'error':
      if (m.reason === 'protocol-mismatch' && typeof m.expected === 'number' && typeof m.got === 'number')
        return { kind: 'error', reason: 'protocol-mismatch', expected: m.expected, got: m.got };
      return m.reason === 'format-mismatch' && typeof m.expected === 'string' && typeof m.got === 'string'
        ? { kind: 'error', reason: 'format-mismatch', expected: m.expected, got: m.got }
        : null;
    case 'bye':
      return { kind: 'bye' };
    default:
      return null;
  }
}
