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
  /** Ce que le monde attend encore du siège `siege`, sous la faction `faction` s'il en tient une ; `fini` : sa bande a fini
   *  la campagne ; `null` : rien. */
  attendu(siege: number, faction: string | undefined): SorteDePartie | 'fini' | null;
  /** Ce que la table dit à tous du monde. */
  dit(): Omit<EtatDeLaTable, 'places'>;
  /** La partie `sorte` que le monde donne au siège `siege`, ou son refus. */
  envoyer(siege: number, sorte: SorteDePartie): SaveGame | { refus: string };
  /** Ce que le siège `siege` voit de la bataille qu'il livre. */
  vue(siege: number): Record<string, unknown>;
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
  /** Le siège `siege` joue sa semaine 0 chez lui, ou en revient. */
  apprendre(siege: number, enCours: boolean): void;
  envoyer(siege: number, sorte: SorteDePartie): string | null;
  rendre(siege: number, rendue: PartieRendue): string | null;
  /** La sorte de la partie que joue le siège `siege` ; `null` : aucune, ou il est absent. */
  joue(siege: number): SorteDePartie | null;
  /** Clôt la fenêtre du monde ou la bataille que tenait le siège `siege` (sortes `jet` et `bataille`). */
  clore(siege: number): void;
  /** Dit à chaque siège présent ce qui a changé de la bataille qu'il voit ; au siège `du`, même rien : l'accusé de son geste. */
  diffuser(du: ReadonlySet<number>): void;
  /** Redit la table à tous quand le monde l'a changée. */
  redire(): void;
}

/** Une place ; `dites` : le JSON de chaque clé de la bataille que son siège a déjà reçue. */
interface Place { nom: string; faction?: string; lien: 'present' | 'absent' | 'parti'; apprend?: boolean; partie: PartieEnvoyee | null; dites?: Map<string, string> }

/** Les clés de `data` dont le JSON n'est plus celui que garde `dites`, qui le retient. */
export function clesChangees(dites: Map<string, string>, data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(data).filter(([cle, valeur]) => {
    const texte = JSON.stringify(valeur);
    if (dites.get(cle) === texte) return false;
    dites.set(cle, texte);
    return true;
  }));
}

/** L'état d'une place qui joue la partie de cette sorte. */
const ETAT_DE_LA_SORTE = { fondation: 'fonde', semaine: 'joue', affaire: 'affaire', jet: 'affaire', bataille: 'bataille' } as const satisfies Record<SorteDePartie, PlaceDeLaTable['etat']>;

/** Où en est la place du siège `siege` : absente, sa bataille l'attendant ou non, ou partie, à son choix, à la partie qu'elle joue ou que le monde attend d'elle (`attendu`), en attente d'une semaine que le monde retient encore, au terme de sa campagne, sinon prête. */
function etatDeLaPlace(siege: number, { lien, partie, faction, apprend }: Place, attendu: ReturnType<MondeDeLaTable['attendu']>): PlaceDeLaTable['etat'] {
  if (lien === 'absent' && partie?.sorte === 'bataille') return 'attendu';
  if (lien !== 'present') return lien;
  if (apprend) return 'apprend';
  const sorte = partie?.sorte ?? attendu;
  if (sorte === 'fini') return sorte;
  if (siege !== 0 && !partie && sorte === 'semaine') return 'ensuite';
  if (sorte) return ETAT_DE_LA_SORTE[sorte];
  return faction === undefined ? 'choisit' : 'pret';
}

/** Tient la table, encore vide, de la room `room`. `dire` porte un message au siège donné, à tous sans siège. */
export function tenirLaTable(room: string, monde: MondeDeLaTable, dire: (m: MessageDeLaTable, siege?: number) => void): Table {
  const places = new Map<number, Place>();
  let envoyees = 0;
  let dite = '';

  const laTable = (): MessageDeLaTable => ({
    kind: 'table',
    places: [...places].sort(([a], [b]) => a - b).map(([siege, p]) => ({ siege, nom: p.nom, ...(p.faction === undefined ? {} : { faction: p.faction }), etat: etatDeLaPlace(siege, p, monde.attendu(siege, p.faction)) })),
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

  /** Donne au siège `siege`, de place `place`, la partie `sorte` du monde sous l'id `id` ; rend son refus. */
  const donner = (siege: number, place: Place, sorte: SorteDePartie, id: string): string | null => {
    const save = monde.envoyer(siege, sorte);
    if ('refus' in save) return save.refus;
    const partie: PartieEnvoyee = { id, sorte, save };
    dire({ kind: 'partie', ...partie }, siege);
    const dites = sorte === 'bataille' ? new Map<string, string>() : undefined;
    if (dites) clesChangees(dites, save.data as unknown as Record<string, unknown>);
    poser(siege, { ...place, partie, dites });
    return null;
  };

  return {
    asseoir: (siege, nom, nouveau) => {
      const connue = nouveau ? undefined : places.get(siege);
      poser(siege, { ...(connue ?? { partie: null }), nom, lien: 'present', apprend: false });
    },
    saluer: (siege) => {
      dire(laTable(), siege);
      const place = assise(siege);
      if (place?.partie?.sorte === 'bataille') donner(siege, place, 'bataille', place.partie.id);
      else if (place?.partie) dire({ kind: 'partie', ...place.partie }, siege);
    },
    redire,
    couper: (siege) => {
      const place = places.get(siege);
      if (place) poser(siege, { ...place, lien: 'absent' });
    },
    fermer: (siege) => {
      const place = places.get(siege);
      if (place && monde.dit().moment !== 'factions') return poser(siege, { ...place, lien: 'parti', partie: null, dites: undefined });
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
    apprendre: (siege, enCours) => {
      const place = assise(siege);
      if (place) poser(siege, { ...place, apprend: enCours });
    },
    envoyer: (siege, sorte) => {
      const place = assise(siege);
      if (!place) return t('coop.table.siegeFerme');
      if (place.partie && !(place.partie.sorte === 'jet' && sorte === 'jet')) return t('coop.table.partieEnCours', { nom: place.nom });
      return donner(siege, place, sorte, `${room}/${++envoyees}`);
    },
    joue: (siege) => assise(siege)?.partie?.sorte ?? null,
    clore: (siege) => {
      const place = places.get(siege);
      if (place?.partie?.sorte !== 'jet' && place?.partie?.sorte !== 'bataille') return;
      dire({ kind: 'partie-close', id: place.partie.id }, siege);
      poser(siege, { ...place, partie: null, dites: undefined });
    },
    diffuser: (du) => {
      for (const [siege, { lien, partie, dites }] of places) {
        if (lien !== 'present' || !partie || !dites) continue;
        const data = clesChangees(dites, monde.vue(siege));
        if (du.has(siege) || Object.keys(data).length) dire({ kind: 'vue', id: partie.id, data }, siege);
      }
    },
    rendre: (siege, { id, save, issue }) => {
      const place = assise(siege);
      if (!place?.partie || place.partie.id !== id || place.partie.sorte === 'jet' || place.partie.sorte === 'bataille') return t('refus.partieNonAttendue');
      const refus = monde.rendre(siege, place.partie.sorte, { save, issue });
      if (refus !== null) return refus;
      dire({ kind: 'partie-close', id }, siege);
      poser(siege, { ...place, partie: null, dites: undefined });
      return null;
    },
  };
}
