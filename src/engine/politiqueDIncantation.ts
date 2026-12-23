import { entreeDe, entreeOfferteDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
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
  testDeContact: ['incantation', (r) => r.testDeContact],
  influenceCorruptrice: ['incantation', (r) => r.influenceCorruptrice],
  reserve: ['focalisation-etendue', (r) => r.reserve],
  etatInterrompt: ['interruption-de-focalisation', (r) => r.etatInterrompt],
  tables: ['incantation-imparfaite', (r) => r.tables],
  drDeSonPropreSort: ['dissipation', (r) => r.drDeSonPropreSort],
} as const satisfies { [K in keyof Regle]?: Lecture<K> };

/** Ce que perd une Focalisation interrompue ou maladroite ; `undefined` : l'interruption vide la réserve, la Maladresse la
 *  laisse. LDB 46 l.140, l.144 ; CRB 070 l.63, l.65 */
export const perteDeFocalisation = (cat: Catalogue): Regle['perteDeFocalisation'] => entreeDe('regles', 'focalisation-etendue', cat)?.perteDeFocalisation;

/** Une réserve de Focalisation se garde-t-elle par un Test à la fin d'un Tour sans Focalisation ? CRB 070 l.59 */
export const reserveGardeeParTest = (cat: Catalogue): boolean => !!entreeOfferteDe('regles', 'garde-de-la-focalisation', cat);

/** Le réglage `champ` en vigueur sous `cat`, lu sur l'entrée effective de sa fiche. */
export function politiqueDIncantation<K extends keyof typeof LECTURES>(champ: K, cat: Catalogue): NonNullable<Regle[K]> {
  const [fiche, lire] = LECTURES[champ] as unknown as Lecture<K>;
  const regle = garanti(entreeDe('regles', fiche, cat), fiche, `règle d’incantation « ${champ} »`);
  return garanti(lire(regle), fiche, `réglage d’incantation « ${champ} »`) as NonNullable<Regle[K]>;
}

/** Le Test opposé par lequel `spell`, de Contact, touche un adversaire au combat ; `undefined` : il n'en demande pas.
 *  LDB 46 l.103-105 ; CRB 067 l.11-13 ; CRB 070 l.35 */
export function testDeContactDe(spell: Pick<EntreeDuDataset<'spells'>, 'family' | 'range'>, cat: Catalogue): NonNullable<Regle['testDeContact']> | undefined {
  if (spell.range?.kind !== 'touch') return undefined;
  const contact = politiqueDIncantation('testDeContact', cat);
  return contact.familles.includes(spell.family) ? contact : undefined;
}
