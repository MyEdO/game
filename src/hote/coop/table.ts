/**
 * LA TABLE D'UNE CAMPAGNE À BANDES, tenue par l'hôte du salon (MyEdO/game#5325) : qui est assis, la faction de chacun, et
 * la partie que chaque siège joue chez lui. Le monde s'injecte (`MondeDeLaTable`) : la table ignore ce que porte une
 * partie, et le monde ignore qui est en ligne.
 */
import type { SaveGame } from '../../noyau/index';
import { t } from '../../i18n';
import type { MessageDeLaTable, PartieEnvoyee, PartieRendue, PlaceDeLaTable, SorteDePartie } from './protocol';

/** Le monde que l'hôte tient, vu de la table. */
export interface MondeDeLaTable {
  /** Le refus du monde de donner la faction `faction` au siège `siege`. */
  refusDeLaFaction(siege: number, faction: string): string | null;
  /** La partie `sorte` que le monde donne au siège `siege`, ou son refus. */
  envoyer(siege: number, sorte: SorteDePartie): SaveGame | { refus: string };
  /** Rend au monde la partie `sorte` jouée par le siège `siege`, ou dit son refus. */
  rendre(siege: number, sorte: SorteDePartie, rendue: Omit<PartieRendue, 'id'>): string | null;
}

/** La table : chaque geste rend le texte de son refus, `null` s'il est admis. */
export interface Table {
  /** Assoit `nom` au siège `siege` : un `nouveau` joueur à une place vierge, un joueur qui revient à la sienne. */
  asseoir(siege: number, nom: string, nouveau: boolean): void;
  /** Dit au siège `siege`, qui vient de se connecter, la table et la partie qu'il joue encore. */
  saluer(siege: number): void;
  /** Ferme le siège `siege` : absent, sa partie caduque, sa faction gardée. */
  fermer(siege: number): void;
  choisir(siege: number, faction: string): string | null;
  envoyer(siege: number, sorte: SorteDePartie): string | null;
  rendre(siege: number, rendue: PartieRendue): string | null;
}

interface Place { nom: string; faction?: string; absent: boolean; partie: PartieEnvoyee | null }

/** Où en est la place : absente, à sa partie, prête une fois sa faction choisie, sinon à son choix. */
function etatDeLaPlace({ absent, partie, faction }: Place): PlaceDeLaTable['etat'] {
  if (absent) return 'absent';
  if (partie) return partie.sorte === 'fondation' ? 'fonde' : 'joue';
  return faction === undefined ? 'choisit' : 'pret';
}

/** Tient la table, encore vide, de la room `room`. `dire` porte un message au siège donné, à tous sans siège. */
export function tenirLaTable(room: string, monde: MondeDeLaTable, dire: (m: MessageDeLaTable, siege?: number) => void): Table {
  const places = new Map<number, Place>();
  let envoyees = 0;

  const laTable = (): MessageDeLaTable => ({
    kind: 'table',
    places: [...places].sort(([a], [b]) => a - b).map(([siege, p]) => ({ siege, nom: p.nom, ...(p.faction === undefined ? {} : { faction: p.faction }), etat: etatDeLaPlace(p) })),
  });
  const poser = (siege: number, place: Place): void => {
    places.set(siege, place);
    dire(laTable());
  };
  /** La place assise du siège `siege` ; absente ou inconnue, aucune. */
  const assise = (siege: number): Place | undefined => {
    const place = places.get(siege);
    return place?.absent ? undefined : place;
  };

  return {
    asseoir: (siege, nom, nouveau) => {
      const connue = nouveau ? undefined : places.get(siege);
      poser(siege, { ...(connue ?? { partie: null }), nom, absent: false });
    },
    saluer: (siege) => {
      dire(laTable(), siege);
      const partie = places.get(siege)?.partie;
      if (partie) dire({ kind: 'partie', ...partie }, siege);
    },
    fermer: (siege) => {
      const place = places.get(siege);
      if (place) poser(siege, { ...place, absent: true, partie: null });
    },
    choisir: (siege, faction) => {
      const place = assise(siege);
      if (!place) return t('coop.table.siegeFerme');
      const tenant = [...places].find(([autre, p]) => autre !== siege && p.faction === faction)?.[1];
      if (tenant) return t('coop.table.factionPrise', { nom: tenant.nom });
      const refus = monde.refusDeLaFaction(siege, faction);
      if (refus !== null) return refus;
      poser(siege, { ...place, faction });
      return null;
    },
    envoyer: (siege, sorte) => {
      const place = assise(siege);
      if (!place) return t('coop.table.siegeFerme');
      if (place.partie) return t('coop.table.partieEnCours', { nom: place.nom });
      const save = monde.envoyer(siege, sorte);
      if ('refus' in save) return save.refus;
      const partie: PartieEnvoyee = { id: `${room}/${++envoyees}`, sorte, save };
      dire({ kind: 'partie', ...partie }, siege);
      poser(siege, { ...place, partie });
      return null;
    },
    rendre: (siege, { id, save, issue }) => {
      const place = assise(siege);
      if (!place?.partie || place.partie.id !== id) return t('refus.partieNonAttendue');
      const refus = monde.rendre(siege, place.partie.sorte, { save, issue });
      if (refus !== null) return refus;
      dire({ kind: 'partie-close', id }, siege);
      poser(siege, { ...place, partie: null });
      return null;
    },
  };
}
