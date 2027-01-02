/** Ce qui meuble une maison selon le train de vie de ses habitants, pièce par pièce. MyEdO/game#7949 */
import type { GenreDeMaison, MetierDeMaison } from '../../../data/schemas/grammaire/bati';
import { METIERS } from './metiers';

/** Ce que sert une pièce ; `arriere`, celle du rez-de-chaussée où la rue n'entre pas. */
export type Usage = 'rez' | 'arriere' | 'etage' | 'comble';
/** Un besoin d'une pièce : le décor s'y tire parmi `choix`, contre un mur, n'importe où et de tout cap (`auSol`), ou `autour` fois au bord du dernier meuble posé, tourné vers lui ; `une` fois par pièce, si grande soit-elle. */
export interface Besoin { choix: readonly string[]; auSol?: true; autour?: number; une?: true }
/** Un train de vie : `part`, la part du sol d'une pièce que ses meubles couvrent au plus ; `parTeteM2`, le sol (m²) que tient une personne, absent là où nul n'habite ; `foyerM2`, celui qu'occupe un foyer, là où une maison se partage. */
export interface TrainDeVie { label: string; part: number; parTeteM2?: number; foyerM2?: number; besoins: Record<Exclude<Usage, 'arriere'>, readonly Besoin[]> & { arriere?: readonly Besoin[] } }

/** Les étages et le comble d'une maison naine, au-dessus d'un logis comme d'un atelier. */
const LOGIS_NAIN = {
  etage: [
    { choix: ['lit-nain'] }, { choix: ['chandelle-au-clou'] }, { choix: ['coffre-nain'] }, { choix: ['armoire-naine'] }, { choix: ['tapis-nain'], auSol: true }, { choix: ['lit-nain'] },
    { choix: ['ratelier-a-haches', 'autel-des-ancetres', 'niche-de-l-aieul'] }, { choix: ['tabouret-nain'], auSol: true }, { choix: ['trophee-de-piques', 'cuirs-pendus'] },
  ],
  comble: [{ choix: ['coffre-nain'], auSol: true }, { choix: ['lit-nain'], auSol: true }, { choix: ['caisse', 'tonneau'], auSol: true }, { choix: ['tabouret-nain'], auSol: true }],
} as const;
/** La chambrée d'une garde, la réserve d'une remise, la sellerie d'une écurie où couche son palefrenier. */
const CHAMBREE = [
  { choix: ['lits-superposes'] }, { choix: ['chandelle-au-clou'] }, { choix: ['coffre', 'coffre-de-planches'] }, { choix: ['ratelier-d-arbaletes', 'rack-lances'] }, { choix: ['lits-superposes'] }, { choix: ['tabouret'], auSol: true },
  { choix: ['tonneau', 'seaux-et-balai'] }, { choix: ['natte-de-jonc'], auSol: true },
] as const, RESERVE = [
  { choix: ['caisse', 'tonneaux-pile'] }, { choix: ['chandelle-au-clou'] }, { choix: ['etagere-de-planches', 'outils-muraux'] }, { choix: ['ballots-sous-scelles', 'pile-de-sacs'] }, { choix: ['caisse-a-claire-voie', 'tonneau'] },
  { choix: ['tas-de-bois', 'rouleau-de-cordage'] }, { choix: ['seaux-et-balai', 'tonneau-ouvert'] }, { choix: ['caisse', 'coffre-de-planches'], auSol: true },
] as const, GRAIN = [
  { choix: ['sacs-de-grain', 'pile-de-sacs'] }, { choix: ['chandelle-au-clou'] }, { choix: ['bac-a-grain'] }, { choix: ['pile-de-sacs'] }, { choix: ['sacs-de-grain'], auSol: true }, { choix: ['etagere-de-planches', 'outils-muraux'] }, { choix: ['chat', 'seaux-et-balai'], auSol: true, une: true },
] as const, SALLE_DES_MALADES = [
  { choix: ['lit-de-dispensaire'] }, { choix: ['chandelle-au-clou'] }, { choix: ['lit-de-dispensaire'] }, { choix: ['etagere-a-fioles'], une: true }, { choix: ['tabouret'], auSol: true }, { choix: ['lit-de-dispensaire'] }, { choix: ['rayonnage-a-linge', 'seaux-et-balai'] },
] as const, SALLE_D_ARMES = [
  { choix: ['heaumes-empanaches', 'vitrine-d-histoire-naturelle'] }, { choix: ['applique-murale'] }, { choix: ['trophee-de-piques', 'ecu-a-l-epee'] }, { choix: ['portrait-d-ancien', 'portrait-de-dame'] }, { choix: ['buste-sur-gaine'], auSol: true }, { choix: ['banc-a-dossier'], une: true }, { choix: ['etendard', 'trophee-de-cerf'] },
] as const, SELLERIE = [
  { choix: ['porte-selles'] }, { choix: ['chandelle-au-clou'] }, { choix: ['harnais-au-mur'] }, { choix: ['lit-de-planches'], une: true }, { choix: ['sacs-de-grain', 'bac-a-grain'] }, { choix: ['tas-foin'] }, { choix: ['coffre-de-planches'] },
] as const;
/** Les trains de vie d'une maison. */
export const TRAINS_DE_VIE = {
  misere: {
    label: 'Misère', part: 0.34, parTeteM2: 4.5, foyerM2: 16, besoins: {
      rez: [
        { choix: ['grabat', 'couchettes-de-paille'] }, { choix: ['table-de-rebut', 'caisse-eventree'], une: true }, { choix: ['escabeau-de-rebut'], autour: 2, une: true }, { choix: ['ballots-de-hardes', 'pile-de-sacs'] }, { choix: ['chandelle-au-clou', 'racines-pendues'] },
        { choix: ['tonneau-creve', 'baquets-de-ruelle'] }, { choix: ['tas-de-bois', 'caisse-a-claire-voie'] }, { choix: ['detritus', 'natte-rapiecee'], auSol: true },
      ],
      etage: [
        { choix: ['grabat', 'couchettes-de-paille', 'paillasse'] }, { choix: ['ballots-de-hardes', 'coffre-de-planches'] }, { choix: ['natte-rapiecee', 'paillasse'], auSol: true }, { choix: ['grabat', 'couchettes-de-paille'] },
        { choix: ['seau-sous-la-fuite', 'escabeau-de-rebut'], auSol: true }, { choix: ['table-de-rebut', 'caisse-a-claire-voie', 'etagere-de-planches'] }, { choix: ['tonneau-creve', 'caisse-eventree'] },
      ],
      comble: [{ choix: ['paillasse', 'grabat'], auSol: true }, { choix: ['ballots-de-hardes'], auSol: true }, { choix: ['seau-sous-la-fuite'], auSol: true }, { choix: ['natte-rapiecee', 'detritus'], auSol: true }],
    },
  },
  modeste: {
    label: 'Modeste', part: 0.32, parTeteM2: 8, foyerM2: 32, besoins: {
      rez: [
        { choix: ['table', 'table-a-treteaux'], auSol: true, une: true }, { choix: ['tabouret', 'tabouret-a-trois-pieds'], autour: 3, une: true }, { choix: ['chandelle-au-clou'] }, { choix: ['etagere', 'etagere-de-planches'] }, { choix: ['banc'] },
        { choix: ['bouquets-au-clou', 'jambons-pendus', 'racines-pendues'] }, { choix: ['tonneau', 'caisse'] }, { choix: ['tas-de-bois', 'sacs-de-grain'] }, { choix: ['seaux-et-balai'] }, { choix: ['coffre'] },
      ],
      etage: [
        { choix: ['lit-de-planches', 'lit'] }, { choix: ['chandelle-au-clou'] }, { choix: ['coffre', 'coffre-de-planches'] }, { choix: ['tabouret', 'chaise-paillee'] }, { choix: ['natte-de-jonc'], auSol: true },
        { choix: ['armoire-de-planches', 'etagere'] }, { choix: ['lits-superposes', 'lit-de-planches'] }, { choix: ['table-a-treteaux'] },
      ],
      comble: [{ choix: ['caisse', 'caisse-a-claire-voie'], auSol: true }, { choix: ['paillasse'], auSol: true }, { choix: ['coffre'], auSol: true }, { choix: ['sacs-de-grain', 'tonneau'], auSol: true }],
    },
  },
  aise: {
    label: 'Aisance', part: 0.28, parTeteM2: 14, foyerM2: 56, besoins: {
      rez: [
        { choix: ['table-dressee', 'table-a-balustres'], auSol: true, une: true }, { choix: ['chaise-a-haut-dossier'], autour: 4, une: true }, { choix: ['applique-murale'] }, { choix: ['vaisselier', 'armoire-a-corniche'] },
        { choix: ['portrait-au-mur', 'paysage-au-mur', 'nature-morte-au-mur'] }, { choix: ['banc-a-dossier'] }, { choix: ['coffre-sculpte', 'coffre-peint'] }, { choix: ['tapis-raye'], auSol: true },
      ],
      etage: [
        { choix: ['lit-double-a-colonnettes', 'lit-a-colonnettes'] }, { choix: ['applique-murale', 'applique-au-miroir'] }, { choix: ['armoire-a-corniche', 'bibliotheque-a-fronton'] }, { choix: ['coffre-sculpte', 'coffre-peint'] }, { choix: ['tapis-raye', 'tapis'], auSol: true },
        { choix: ['chaise-a-haut-dossier', 'tabouret-de-velours'] }, { choix: ['miroir-dore', 'table-a-balustres'] }, { choix: ['paysage-au-mur', 'nature-morte-au-mur'] },
      ],
      comble: [{ choix: ['malles-et-draps', 'coffre'], auSol: true }, { choix: ['caisse'], auSol: true }, { choix: ['lit-de-planches'], auSol: true }],
    },
  },
  nain: {
    label: 'Logis nain', part: 0.36, parTeteM2: 8, foyerM2: 40, besoins: {
      rez: [
        { choix: ['table-naine'], auSol: true, une: true }, { choix: ['tabouret-nain'], autour: 4, une: true }, { choix: ['niche-de-l-aieul', 'chandelle-au-clou'] }, { choix: ['vaisselier-nain'] }, { choix: ['tonnelets-des-trois-bieres'] },
        { choix: ['autel-des-ancetres', 'ratelier-a-haches', 'armoire-naine'] }, { choix: ['jambons-pendus', 'trophee-de-piques'] }, { choix: ['coffre-nain'] }, { choix: ['tapis-nain'], auSol: true }, { choix: ['tonneau', 'tas-de-bois'] },
      ],
      ...LOGIS_NAIN,
    },
  },
  atelierNain: {
    label: 'Atelier nain', part: 0.34, parTeteM2: 10, besoins: {
      rez: [
        { choix: ['etabli-nain'] }, { choix: ['tabouret-nain'], autour: 1 }, { choix: ['chandelle-au-clou'] }, { choix: ['enclume'], auSol: true }, { choix: ['outils-muraux'] }, { choix: ['etabli-nain'] }, { choix: ['poulies-pendues', 'cuirs-pendus'] }, { choix: ['tonnelets-des-trois-bieres'] }, { choix: ['meule-de-remouleur', 'bac-de-trempe'], auSol: true },
        { choix: ['caisse', 'tonneau'] }, { choix: ['coffre-nain', 'tas-de-charbon'] },
      ],
      ...LOGIS_NAIN,
    },
  },
  garde: {
    label: 'Corps de garde', part: 0.32, parTeteM2: 5, besoins: {
      rez: [
        { choix: ['table', 'table-a-treteaux'], auSol: true, une: true }, { choix: ['tabouret', 'tabouret-a-trois-pieds'], autour: 4, une: true }, { choix: ['chandelle-au-clou'] }, { choix: ['ratelier-de-hallebardes', 'rack-lances'] }, { choix: ['banc'] },
        { choix: ['ratelier-d-arbaletes', 'rack-armes'] }, { choix: ['tonneau', 'seaux-et-balai'] }, { choix: ['tas-de-bois', 'caisse'] }, { choix: ['coffre'] },
      ],
      arriere: CHAMBREE, etage: CHAMBREE,
      comble: [{ choix: ['caisse', 'tonneau'], auSol: true }, { choix: ['paillasse'], auSol: true }, { choix: ['coffre'], auSol: true }, { choix: ['caisse-a-claire-voie'], auSol: true }],
    },
  },
  bureau: {
    label: 'Bureau', part: 0.3, parTeteM2: 25, besoins: {
      rez: [
        { choix: ['pupitre-de-copiste', 'bureau-2x1'] }, { choix: ['tabouret', 'chaise'], autour: 1, une: true }, { choix: ['chandelle-au-clou'] }, { choix: ['casier-a-plis'] }, { choix: ['table-de-copiste'], auSol: true, une: true }, { choix: ['chaise'], autour: 2, une: true },
        { choix: ['grande-bibliotheque', 'caisse-de-livres'] }, { choix: ['coffre'] }, { choix: ['banc-a-dossier', 'banc'] }, { choix: ['meuble-a-tiroirs'] },
      ],
      etage: [
        { choix: ['casier-a-plis', 'grande-bibliotheque'] }, { choix: ['chandelle-au-clou'] }, { choix: ['pupitre-de-copiste'] }, { choix: ['tabouret', 'chaise'], autour: 1, une: true }, { choix: ['caisse-de-livres'] }, { choix: ['lit'], une: true }, { choix: ['coffre'] }, { choix: ['natte-de-jonc'], auSol: true },
      ],
      comble: [{ choix: ['caisse-de-livres'], auSol: true }, { choix: ['caisse', 'coffre'], auSol: true }, { choix: ['caisse-a-claire-voie'], auSol: true }],
    },
  },
  dispensaire: {
    label: 'Dispensaire', part: 0.32, parTeteM2: 6, besoins: {
      rez: [{ choix: ['table-de-chirurgien'], auSol: true, une: true }, { choix: ['etagere-a-fioles', 'rayonnage-de-simples'] }, ...SALLE_DES_MALADES], etage: SALLE_DES_MALADES,
      comble: [{ choix: ['malles-et-draps', 'coffre'], auSol: true }, { choix: ['paillasse'], auSol: true }, { choix: ['caisse'], auSol: true }],
    },
  },
  musee: {
    label: 'Musée', part: 0.24, besoins: { rez: SALLE_D_ARMES, etage: SALLE_D_ARMES, comble: [{ choix: ['malles-et-draps', 'caisse'], auSol: true }, { choix: ['tableaux-emballes'], auSol: true }] },
  },
  grenier: { label: 'Grenier à grain', part: 0.42, besoins: { rez: GRAIN, etage: GRAIN, comble: [{ choix: ['sacs-de-grain', 'pile-de-sacs'], auSol: true }] } },
  remise: {
    label: 'Remise', part: 0.4, besoins: { rez: [{ choix: ['charrette', 'brouette-du-fossoyeur', 'diable-de-debardeur'], auSol: true, une: true }, ...RESERVE], etage: RESERVE, comble: RESERVE },
  },
  ecurie: {
    label: 'Écurie', part: 0.42, parTeteM2: 30, besoins: {
      rez: [
        { choix: ['ratelier-et-mangeoire'] }, { choix: ['chandelle-au-clou'] }, { choix: ['voiture-de-maitre', 'charrette', 'stalle-ecurie'], auSol: true, une: true }, { choix: ['harnais-au-mur'] }, { choix: ['stalle-ecurie'] }, { choix: ['ratelier-et-mangeoire'] }, { choix: ['tas-foin'] },
        { choix: ['porte-selles'] }, { choix: ['bac-a-grain', 'auge'] }, { choix: ['brouette-a-fumier', 'seaux-et-balai'] },
      ],
      arriere: SELLERIE, etage: SELLERIE, comble: [{ choix: ['tas-foin', 'meule-de-foin'], auSol: true }, { choix: ['sacs-de-grain'], auSol: true }, { choix: ['tas-foin'], auSol: true }, { choix: ['paillasse'], auSol: true }],
    },
  },
} as const satisfies Record<string, TrainDeVie>;
export type TrainDeVieId = keyof typeof TRAINS_DE_VIE;

/** Le train de vie d'une maison que personne n'a décrite, par le genre de sa rue. */
const TRAIN_DU_GENRE: Readonly<Record<GenreDeMaison, TrainDeVieId>> = { taudis: 'misere', quais: 'modeste', artisan: 'modeste', bastion: 'modeste', roc: 'modeste', place: 'aise', marchand: 'aise', villas: 'aise', dawi: 'nain' };
/** Ce qui dit le dedans d'une maison que personne n'a décrite : le genre de sa rue, et son métier. */
export interface Tenue { genre: GenreDeMaison; metier?: MetierDeMaison }
/** Le train de vie d'un bâtiment tenu ainsi : celui de son métier, à défaut celui de sa rue. */
export const trainDuBati = ({ genre, metier }: Tenue): TrainDeVieId => (metier && metier !== 'logis' && METIERS[metier].train) || TRAIN_DU_GENRE[genre];
/** Le train de vie d'une maison que personne n'a décrite : les `couchages` de ses habitants, la `table` et les sièges où ils s'attablent, et le reste de ses besoins, sans lit. */
export interface TrainDOffice extends TrainDeVie { couchages: readonly string[]; table: readonly [Besoin, Besoin] }
/** La table d'un train de vie et ses sièges, dressés une fois. */
const tableDe = ({ besoins: { rez } }: TrainDeVie): readonly [Besoin, Besoin] | undefined => { const n = rez.findIndex(({ une, autour }) => une && autour); return n > 0 ? [rez[n - 1], rez[n]] : undefined; };
/** Ce qui meuble une maison que personne n'a décrite : le train de vie de sa rue, et au rez-de-chaussée l'atelier ou la boutique de son métier, qu'éclaire
 *  la lumière de son logis, la table dans l'arrière-boutique ; `onYDort` dit un décor où l'on se couche. */
export function trainDOffice({ genre, metier }: Tenue, onYDort: (prop: string) => boolean): TrainDOffice {
  const train: TrainDeVie = TRAINS_DE_VIE[trainDuBati({ genre, metier })], { comble } = train.besoins, tous = Object.values(train.besoins).flatMap((l) => l.flatMap(({ choix }) => choix));
  const sansLit = (liste: readonly Besoin[]) => liste.flatMap((b) => { const choix = b.choix.filter((id) => !onYDort(id)); return !choix.length ? [] : choix.length < b.choix.length ? [{ ...b, choix }] : [b]; });
  const rez = sansLit(train.besoins.rez), etage = sansLit(train.besoins.etage), arriere = train.besoins.arriere && sansLit(train.besoins.arriere);
  const dit = { ...train, couchages: [...new Set(tous.filter(onYDort))], table: tableDe(train) ?? tableDe(TRAINS_DE_VIE.modeste)! };
  if (!metier || metier === 'logis') return { ...dit, besoins: { rez, etage, comble, arriere: etage } };
  const { dedans, devant } = METIERS[metier];
  // Les lits d'une salle où l'on entre de la rue sont ceux de ses malades.
  if (!dedans) return { ...dit, besoins: { rez: train.besoins.rez, etage, comble, ...(arriere && { arriere }) } };
  return { ...dit, besoins: { etage, comble, rez: [...dedans.map((id) => ({ choix: [id] })), { choix: devant }, rez.find(({ une, autour }) => !une && !autour)!], arriere: rez } };
}
/** Les types de décor que demandent les trains de vie et les métiers. */
export const MEUBLES_D_OFFICE: ReadonlySet<string> = new Set([
  ...Object.values<TrainDeVie>(TRAINS_DE_VIE).flatMap(({ besoins }) => Object.values(besoins).flatMap((l) => l.flatMap(({ choix }) => choix))),
  ...Object.values(METIERS).flatMap(({ devant, dedans }) => [...devant, ...dedans ?? []]),
]);
