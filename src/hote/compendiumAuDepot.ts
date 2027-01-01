/** Le Compendium hors de toute partie : consulté seul, ou écrit par son atelier sur le dépôt que sert le poste.
 *  MyEdO/game#5004 */
import type { Manifeste } from '../data/schemas/source/chapitres';
import type { PaquetLu } from '../data/schemas/catalogue/atelier';
import type { Livre, Modifications } from '../data/schemas/catalogue/composition';
import { hash32 } from '../lib/hash';
import { transactionDemandee, type GesteDuCompendium, type SessionDuCompendium } from '../noyau/index';
import { composerLeJeu } from './catalogue';
import {
  compendiumOuvert, confirmerLaTransaction, gesteDesZones, jouerAuCompendium, jouerLaTransaction, zonesDeConsultation, zonesDuCompendium,
  type ZonesDuCompendium,
} from './compendium';
import { ligne, type Jeu } from './elements';
import { ErreurDeGeste } from './partie';

/** Le dépôt où l'atelier écrit : l'index et les chapitres de son `Source/`, et ses fichiers de données. */
export interface Depot {
  manifeste: Manifeste;
  /** Ses projets livrés, où une suppression cherche qui désigne l'entrée ; ceux du projet, sans leur livre, sous sa `composition`. */
  paquets: readonly PaquetLu[];
  /** La composition du projet dont l'atelier écrit le livre ; absente : l'atelier écrit la base. MyEdO/game#5218 */
  composition?: { modifications?: Modifications; livre: Livre };
  /** Le texte du chapitre `ch` du livre `book` ; `null` s'il ne se lit pas. */
  chapitre(book: string, ch: string): Promise<string | null>;
  /** Écrit `texte` à la place du fichier de données `fichier`, tant que son empreinte est `avant` ; rend pourquoi il ne
   *  s'écrit pas, `null` s'il s'écrit. */
  ecrire(fichier: string, texte: string, avant: number): Promise<string | null>;
}

/** Le Compendium ouvert, son atelier sur `depot` (`null` : la consultation seule) : `montrer` reçoit ses zones à
 *  l'ouverture, puis après chaque geste joué. Rend le joueur de ses gestes, et si un atelier ouvert tient une saisie. */
export function compendiumAuDepot(depot: Depot | null, montrer: (zones: ZonesDuCompendium) => void): { jouer: (jeu: Jeu) => void; saisieOuverte: () => boolean } {
  const zones = (s: SessionDuCompendium) => (depot ? zonesDuCompendium(s) : zonesDeConsultation(s));
  let livre = depot?.composition?.livre;
  const catalogue = () => composerLeJeu({ regles: {}, modifications: depot?.composition?.modifications, livre });
  let session = compendiumOuvert(depot?.manifeste ?? null, depot?.paquets ?? [], undefined, catalogue(), null);
  // L'écriture en cours : les gestes attendent son issue.
  let ecriture = false;

  /** Pose la session après le geste `g`, écrit au dépôt ce qu'elle demande, et charge le chapitre qu'elle attend. */
  const suivre = (g: GesteDuCompendium): void => {
    const attendait = session.source.chapitreEnAttente;
    session = jouerAuCompendium(session, g);
    if (transactionDemandee(session)) void ecrire();
    const attendu = session.source.chapitreEnAttente;
    if (attendu && (attendu.book !== attendait?.book || attendu.ch !== attendait.ch)) void charger(attendu);
    montrer(zones(session));
  };
  const charger = async ({ book, ch }: { book: string; ch: string }) => suivre({ geste: 'chapitre', book, ch, texte: await depot!.chapitre(book, ch) });
  const ecrire = async () => {
    ecriture = true;
    const issue = jouerLaTransaction(session);
    const refus = issue.ok ? await depot!.ecrire(issue.fichier, issue.texte, hash32(issue.avant)) : issue.erreurs.join(' ; ');
    ecriture = false;
    if (issue.ok && refus === null) {
      confirmerLaTransaction(issue);
      livre = issue.livre;
      session = { ...session, catalogue: catalogue() };
    }
    suivre({ geste: 'enregistrement', reussi: refus === null, ...(refus === null ? {} : { refus }) });
  };
  montrer(zones(session));
  return { saisieOuverte: () => session.atelier !== null, jouer: (jeu) => {
    if (ecriture || !('type' in jeu || 'compendium' in jeu)) return;
    try {
      suivre(gesteDesZones(zones(session), session, jeu));
    } catch (e) {
      if (!(e instanceof ErreurDeGeste)) throw e;
      montrer({ ...zones(session), 'compendium.etat': [ligne('refus', e.message, 'alerte')] });
    }
  } };
}
