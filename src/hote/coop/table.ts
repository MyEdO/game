/**
 * LA TABLE D'UNE CAMPAGNE À BANDES, tenue par l'hôte du salon (MyEdO/game#5325) : qui est assis, la faction de chacun, et
 * la partie que chaque siège joue chez lui. Le monde s'injecte (`MondeDeLaTable`) : la table ignore ce que porte une
 * partie, et le monde ignore qui est en ligne.
 */
import type { SaveGame } from '../../noyau/index';
import { t } from '../../i18n';
import type { EtatDeLaTable, MessageDeLaTable, PartieEnvoyee, PartieRendue, PlaceDeLaTable, SorteDePartie } from './protocol';

/** Le monde que l'hôte tient, vu de la table. */
export interface MondeDeLaTable {
  /** Donne la faction `faction` au siège `siege`, ou dit son refus ; celle qu'il tient déjà se redemande : sa bande à
   *  retoucher. */
  choisir(siege: number, faction: string): string | null;
  /** Ce que le monde attend encore du siège `siege` qui tient la faction `faction` ; `null` : rien. */
  attendu(siege: number, faction: string): SorteDePartie | null;
  /** Ce que la table dit à tous du monde. */
  dit(): Omit<EtatDeLaTable, 'places'>;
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
  /** Le siège `siege` a perdu son lien : absent, sa partie gardée jusqu'à son retour ou sa fermeture. */
  couper(siege: number): void;
  /** Ferme le siège `siege` : parti, sa partie caduque, sa faction gardée tant qu'un autre ne la prend pas ;
   *  tant que les factions se choisissent, sa place se libère. */
  fermer(siege: number): void;
  choisir(siege: number, faction: string): string | null;
  envoyer(siege: number, sorte: SorteDePartie): string | null;
  rendre(siege: number, rendue: PartieRendue): string | null;
  /** La sorte de la partie que joue le siège `siege` ; `null` : aucune, ou il est absent. */
  joue(siege: number): SorteDePartie | null;
  /** Clôt la fenêtre du monde que tenait le siège `siege` (sorte `jet`). */
  clore(siege: number): void;
  /** Redit la table à tous quand le monde l'a changée. */
  redire(): void;
}

interface Place { nom: string; faction?: string; lien: 'present' | 'absent' | 'parti'; partie: PartieEnvoyee | null }

/** Où en est la place : absente ou partie, à son choix, à la partie qu'elle joue ou que le monde attend d'elle (`attendu`), sinon prête. */
function etatDeLaPlace({ lien, partie, faction }: Place, attendu: (faction: string) => SorteDePartie | null): PlaceDeLaTable['etat'] {
  if (lien !== 'present') return lien;
  const sorte = partie?.sorte ?? (faction === undefined ? null : attendu(faction));
  if (sorte) return sorte === 'fondation' ? 'fonde' : 'joue';
  return faction === undefined ? 'choisit' : 'pret';
}

/** Tient la table, encore vide, de la room `room`. `dire` porte un message au siège donné, à tous sans siège. */
export function tenirLaTable(room: string, monde: MondeDeLaTable, dire: (m: MessageDeLaTable, siege?: number) => void): Table {
  const places = new Map<number, Place>();
  let envoyees = 0;
  let dite = '';

  const laTable = (): MessageDeLaTable => ({
    kind: 'table',
    places: [...places].sort(([a], [b]) => a - b).map(([siege, p]) => ({ siege, nom: p.nom, ...(p.faction === undefined ? {} : { faction: p.faction }), etat: etatDeLaPlace(p, (faction) => monde.attendu(siege, faction)) })),
    ...monde.dit(),
  });
  const redire = (): void => {
    const table = laTable(), texte = JSON.stringify(table);
    if (texte === dite) return;
    dite = texte;
    dire(table);
  };
  const poser = (siege: number, place: Place): void => {
    places.set(siege, place);
    redire();
  };
  /** La place assise du siège `siege` ; absente ou inconnue, aucune. */
  const assise = (siege: number): Place | undefined => {
    const place = places.get(siege);
    return place?.lien === 'present' ? place : undefined;
  };

  return {
    asseoir: (siege, nom, nouveau) => {
      const connue = nouveau ? undefined : places.get(siege);
      poser(siege, { ...(connue ?? { partie: null }), nom, lien: 'present' });
    },
    saluer: (siege) => {
      dire(laTable(), siege);
      const partie = places.get(siege)?.partie;
      if (partie) dire({ kind: 'partie', ...partie }, siege);
    },
    redire,
    couper: (siege) => {
      const place = places.get(siege);
      if (place) poser(siege, { ...place, lien: 'absent' });
    },
    fermer: (siege) => {
      const place = places.get(siege);
      if (place && monde.dit().moment !== 'factions') return poser(siege, { ...place, lien: 'parti', partie: null });
      places.delete(siege);
      redire();
    },
    choisir: (siege, faction) => {
      const place = assise(siege);
      if (!place) return t('coop.table.siegeFerme');
      const [autre, tenant] = [...places].find(([s, p]) => s !== siege && p.faction === faction) ?? [];
      if (tenant && tenant.lien !== 'parti') return t('coop.table.factionPrise', { nom: tenant.nom });
      const refus = monde.choisir(siege, faction);
      if (refus !== null) return refus;
      if (tenant) places.set(autre!, { ...tenant, faction: undefined });
      poser(siege, { ...place, faction });
      return null;
    },
    envoyer: (siege, sorte) => {
      const place = assise(siege);
      if (!place) return t('coop.table.siegeFerme');
      if (place.partie && !(place.partie.sorte === 'jet' && sorte === 'jet')) return t('coop.table.partieEnCours', { nom: place.nom });
      const save = monde.envoyer(siege, sorte);
      if ('refus' in save) return save.refus;
      const partie: PartieEnvoyee = { id: `${room}/${++envoyees}`, sorte, save };
      dire({ kind: 'partie', ...partie }, siege);
      poser(siege, { ...place, partie });
      return null;
    },
    joue: (siege) => assise(siege)?.partie?.sorte ?? null,
    clore: (siege) => {
      const place = places.get(siege);
      if (place?.partie?.sorte !== 'jet') return;
      dire({ kind: 'partie-close', id: place.partie.id }, siege);
      poser(siege, { ...place, partie: null });
    },
    rendre: (siege, { id, save, issue }) => {
      const place = assise(siege);
      if (!place?.partie || place.partie.id !== id || place.partie.sorte === 'jet') return t('refus.partieNonAttendue');
      const refus = monde.rendre(siege, place.partie.sorte, { save, issue });
      if (refus !== null) return refus;
      dire({ kind: 'partie-close', id }, siege);
      poser(siege, { ...place, partie: null });
      return null;
    },
  };
}
