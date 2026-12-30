/** Ce qui meuble une maison selon le train de vie de ses habitants, pièce par pièce. MyEdO/game#7949 */
import type { GenreDeMaison, MetierDeMaison } from '../../../data/schemas/grammaire/bati';
import { METIERS } from './metiers';

export type Usage = 'rez' | 'etage' | 'comble';
/** Un besoin d'une pièce : le décor s'y tire parmi `choix`, contre un mur, n'importe où et de tout cap (`auSol`), ou `autour` fois au bord du dernier meuble posé, tourné vers lui ; `une` fois par pièce, si grande soit-elle. */
export interface Besoin { choix: readonly string[]; auSol?: true; autour?: number; une?: true }
export interface TrainDeVie { label: string; part: number; besoins: Record<Usage, readonly Besoin[]> }

/** Les étages et le comble d'une maison naine, au-dessus d'un logis comme d'un atelier. */
const LOGIS_NAIN = {
  etage: [
    { choix: ['lit-nain'] }, { choix: ['chandelle-au-clou'] }, { choix: ['coffre-nain'] }, { choix: ['armoire-naine'] }, { choix: ['tapis-nain'], auSol: true }, { choix: ['lit-nain'] },
    { choix: ['ratelier-a-haches', 'autel-des-ancetres', 'niche-de-l-aieul'] }, { choix: ['tabouret-nain'], auSol: true }, { choix: ['trophee-de-piques', 'cuirs-pendus'] },
  ],
  comble: [{ choix: ['coffre-nain'], auSol: true }, { choix: ['lit-nain'], auSol: true }, { choix: ['caisse', 'tonneau'], auSol: true }, { choix: ['tabouret-nain'], auSol: true }],
} as const;
/** Les trains de vie d'une maison ; `part`, la part du sol d'une pièce que ses meubles couvrent au plus. */
export const TRAINS_DE_VIE = {
  misere: {
    label: 'Misère', part: 0.34, besoins: {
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
    label: 'Modeste', part: 0.32, besoins: {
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
    label: 'Aisance', part: 0.28, besoins: {
      rez: [
        { choix: ['table-dressee', 'table-a-balustres'], auSol: true, une: true }, { choix: ['chaise-a-haut-dossier'], autour: 4, une: true }, { choix: ['applique-murale'] }, { choix: ['vaisselier', 'buffet-a-la-carafe'] },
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
    label: 'Logis nain', part: 0.36, besoins: {
      rez: [
        { choix: ['table-naine'], auSol: true, une: true }, { choix: ['tabouret-nain'], autour: 4, une: true }, { choix: ['niche-de-l-aieul', 'chandelle-au-clou'] }, { choix: ['vaisselier-nain'] }, { choix: ['tonnelets-des-trois-bieres'] },
        { choix: ['autel-des-ancetres', 'ratelier-a-haches', 'armoire-naine'] }, { choix: ['jambons-pendus', 'trophee-de-piques'] }, { choix: ['coffre-nain'] }, { choix: ['tapis-nain'], auSol: true }, { choix: ['tonneau', 'tas-de-bois'] },
      ],
      ...LOGIS_NAIN,
    },
  },
  atelierNain: {
    label: 'Atelier nain', part: 0.34, besoins: {
      rez: [
        { choix: ['etabli-nain'] }, { choix: ['tabouret-nain'], autour: 1 }, { choix: ['chandelle-au-clou'] }, { choix: ['enclume'], auSol: true }, { choix: ['outils-muraux'] }, { choix: ['etabli-nain'] }, { choix: ['poulies-pendues', 'cuirs-pendus'] }, { choix: ['tonnelets-des-trois-bieres'] }, { choix: ['meule-de-remouleur', 'bac-de-trempe'], auSol: true },
        { choix: ['caisse', 'tonneau'] }, { choix: ['coffre-nain', 'tas-de-charbon'] },
      ],
      ...LOGIS_NAIN,
    },
  },
} as const satisfies Record<string, TrainDeVie>;
export type TrainDeVieId = keyof typeof TRAINS_DE_VIE;

/** Le train de vie d'une maison que personne n'a décrite, par le genre de sa rue. */
const TRAIN_DU_GENRE: Readonly<Record<GenreDeMaison, TrainDeVieId>> = { taudis: 'misere', quais: 'modeste', artisan: 'modeste', bastion: 'modeste', roc: 'modeste', place: 'aise', marchand: 'aise', villas: 'aise', dawi: 'nain' };
/** Ce qui meuble une maison que personne n'a décrite : le train de vie de sa rue, et au rez-de-chaussée l'atelier ou la boutique de son métier ; si
 *  elle n'a que lui (`dUnNiveau`), on y dort. */
export function trainDOffice({ genre, metier }: { genre: GenreDeMaison; metier?: MetierDeMaison }, dUnNiveau: boolean): TrainDeVie {
  const train: TrainDeVie = TRAINS_DE_VIE[TRAIN_DU_GENRE[genre]];
  if (!metier || metier === 'logis') return dUnNiveau ? { ...train, besoins: { ...train.besoins, rez: [train.besoins.etage[0], ...train.besoins.rez] } } : train;
  const { dedans, devant } = METIERS[metier];
  return { ...train, besoins: { ...train.besoins, rez: [...dedans.map((id) => ({ choix: [id] })), { choix: devant }, ...train.besoins.rez.slice(0, 3)] } };
}
/** Les types de décor que demandent les trains de vie et les métiers. */
export const MEUBLES_D_OFFICE: ReadonlySet<string> = new Set([
  ...Object.values<TrainDeVie>(TRAINS_DE_VIE).flatMap(({ besoins }) => Object.values(besoins).flatMap((l) => l.flatMap(({ choix }) => choix))),
  ...Object.values(METIERS).flatMap(({ devant, dedans }) => [...devant, ...dedans]),
]);
