import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';

type Regle = EntreeDuDataset<'regles'>;
type Lecture<K extends keyof Regle> = readonly [fiche: string, lire: (r: Regle) => Regle[K]];

/** Chaque réglage d'incantation : la fiche de `regles.json` qui le porte et sa lecture. LDB 46 ; VDM 02 ; CRB 070 */
const LECTURES = {
  puissanceTotale: ['incantation', (r) => r.puissanceTotale],
  forceIneluctableExigeLeNi: ['incantation', (r) => r.forceIneluctableExigeLeNi],
  magieMineureSimple: ['incantation', (r) => r.magieMineureSimple],
  composant: ['incantation', (r) => r.composant],
  malepierreEpuisable: ['incantation', (r) => r.malepierreEpuisable],
  armureDuChaosExempte: ['incantation', (r) => r.armureDuChaosExempte],
  drApresContreSort: ['incantation', (r) => r.drApresContreSort],
  niDuGrimoire: ['incantation', (r) => r.niDuGrimoire],
  grimoireSurincante: ['incantation', (r) => r.grimoireSurincante],
  influenceCorruptrice: ['incantation', (r) => r.influenceCorruptrice],
  reserve: ['focalisation-etendue', (r) => r.reserve],
  tables: ['incantation-imparfaite', (r) => r.tables],
  drDeSonPropreSort: ['dissipation', (r) => r.drDeSonPropreSort],
} as const satisfies { [K in keyof Regle]?: Lecture<K> };

/** Le réglage `champ` en vigueur sous `cat`, lu sur l'entrée effective de sa fiche. */
export function politiqueDIncantation<K extends keyof typeof LECTURES>(champ: K, cat: Catalogue): NonNullable<Regle[K]> {
  const [fiche, lire] = LECTURES[champ] as unknown as Lecture<K>;
  const regle = garanti(entreeDe('regles', fiche, cat), fiche, `règle d’incantation « ${champ} »`);
  return garanti(lire(regle), fiche, `réglage d’incantation « ${champ} »`) as NonNullable<Regle[K]>;
}
