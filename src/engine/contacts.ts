/**
 * LES CONTACTS D'UN HÉROS (`Combatant.contacts`), en fonctions pures : leurs deux qualités, leur présence et leur
 * évolution. DSLF 052, 053 ; MyEdO/game#7420
 */
import { relationDuContactSchema, serviceDuContactSchema, type RelationDuContact, type ServiceDuContact } from '../data/schemas/grammaire/contacts';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { MINUTES_PER_DAY } from './clock';

/** Un Contact d'un héros. `lieu` : là où il l'a établi, d'où il sert toute la ville (`memeVille`) ; `absentJusqua` :
 *  l'horloge de son retour ; `suiviJusqua` : l'horloge jusqu'où son évolution est tirée ; `recel` : la valeur des biens qu'il a écoulés dans le mois `mois` (`rangDuMois`), en sous de
 *  cuivre. Un seul de chaque sorte par lieu. DSLF 050 ; DSLF 052 ; DSLF 053 */
export interface Contact {
  sorte: string;
  lieu: IdDeLieu;
  service: ServiceDuContact;
  relation: RelationDuContact;
  absentJusqua?: number;
  suiviJusqua: number;
  recel?: { mois: number; brass: number };
}

/** Le Contact que désigne sa sorte et son lieu. */
export type RefDeContact = Pick<Contact, 'sorte' | 'lieu'>;
/** Les deux références désignent-elles le même contact, par sa sorte et son lieu ? */
export const memeContact = (a: RefDeContact, b: RefDeContact): boolean => a.sorte === b.sorte && a.lieu === b.lieu;

const rangDuJet = (jet: number, cat: Catalogue): number =>
  garanti(entreeDe('regles', 'qualite-des-contacts', cat)?.seuilsDeQualite, 'qualite-des-contacts', 'seuils du D10').findIndex((s) => jet <= s);
/** La qualité que donne le D10 `jet`. DSLF 052 l.13-18 */
export const serviceDuJet = (jet: number, cat: Catalogue): ServiceDuContact => serviceDuContactSchema.options[rangDuJet(jet, cat)];
/** La relation avec un contact que donne le jet `jet`, au rang de `rangDuJet`. */
export const relationDuJet = (jet: number, cat: Catalogue): RelationDuContact => relationDuContactSchema.options[rangDuJet(jet, cat)];

/** La valeur à `pas` crans de `v` dans `options`, bornée à ses extrémités. */
const decalee = <T>(options: readonly T[], v: T, pas: number): T => options[Math.max(0, Math.min(options.length - 1, options.indexOf(v) + pas))];
/** Le Contact `c` dont le service et la relation montent ou baissent d'autant de crans. DSLF 052 l.9 ; DSLF 053 l.16, l.24, l.26 */
export const contactAuxCrans = (c: Contact, { service = 0, relation = 0 }: { service?: number; relation?: number }): Contact => ({
  ...c, service: decalee(serviceDuContactSchema.options, c.service, service), relation: decalee(relationDuContactSchema.options, c.relation, relation),
});

/** Le Contact `c` est-il là à l'horloge `gameTime`. DSLF 053 l.15 */
export const contactPresent = (c: Contact, gameTime: number): boolean => c.absentJusqua === undefined || c.absentJusqua <= gameTime;

/** Ce qui sépare deux tirages de l'évolution d'un Contact, en minutes de jeu. DSLF 053 l.9 */
const evolution = (cat: Catalogue): number =>
  garanti(entreeDe('regles', 'evolution-des-contacts', cat)?.evolutionJours, 'evolution-des-contacts', 'jours d’une évolution à la suivante') * MINUTES_PER_DAY;
/** L'évolution du Contact `c` reste-t-elle à tirer pour un trimestre échu à l'horloge `gameTime`. DSLF 053 l.9 */
export const trimestreEchu = (c: Contact, gameTime: number, cat: Catalogue): boolean => c.suiviJusqua + evolution(cat) <= gameTime;
/** Le Contact `c`, son évolution tirée pour un trimestre de plus, sans dépasser l'horloge `gameTime`. DSLF 053 l.9 */
export const contactSuivi = (c: Contact, gameTime: number, cat: Catalogue): Contact => ({ ...c, suiviJusqua: Math.min(gameTime, c.suiviJusqua + evolution(cat)) });

/** Le Contact `c` a-t-il au moins le service et la relation que nomme `lu`. */
export const contactPorte = (c: Contact, lu: { service?: ServiceDuContact; relation?: RelationDuContact }): boolean =>
  (lu.service === undefined || serviceDuContactSchema.options.indexOf(c.service) >= serviceDuContactSchema.options.indexOf(lu.service))
  && (lu.relation === undefined || relationDuContactSchema.options.indexOf(c.relation) >= relationDuContactSchema.options.indexOf(lu.relation));
