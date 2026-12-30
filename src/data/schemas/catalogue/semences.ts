import { collectionDuCatalogue, type Catalogue } from './catalogue';
import type { Id } from '../grammaire/ref';
import { trappingsInstanciables } from './trappingsInstanciables';
import { rangeesNommees } from './effectTables';

/** Ce qu'un pinceau ou un effet neuf porte avant tout choix d'auteur (#877, #1882). */
export const premierOffert = <E extends { readonly id: string }>(catalogue: readonly E[], quoi: string): E['id'] => {
  const premier = catalogue[0];
  if (!premier) throw new Error(`${quoi} : le catalogue est VIDE — l’outil n’a plus de pinceau dérivable.`);
  return premier.id;
};

/** Les champs d’un brouillon restent à saisir si le catalogue ne fournit aucune semence. */
export const objetSeme = (cat: Catalogue): string => trappingsInstanciables(cat)[0]?.id ?? '';
export const actionSemee = (cat: Catalogue) => collectionDuCatalogue('actions', cat)[0]?.id;
/** Le Trait d'une Condition `beteAuTrait` neuve. */
export const traitSeme = (cat: Catalogue) => collectionDuCatalogue('traits', cat)[0]?.id;
export const activiteSemee = (cat: Catalogue) => collectionDuCatalogue('activities', cat)[0]?.id;
export const factionSemee = (cat: Catalogue) => collectionDuCatalogue('factions', cat)[0]?.id;
/** Le Groupe visé d'une Condition `abattu` neuve. */
export const groupeSeme = (cat: Catalogue) => collectionDuCatalogue('groups', cat)[0]?.id;
/** La sorte d'établissement d'une Condition `etablissements` neuve. */
export const sorteSemee = (cat: Catalogue) => collectionDuCatalogue('lieuxServices', cat)[0]?.id;
/** La marque d'une op `marquer` ou `demarquer` neuve, et la sorte qui la déclare. */
export const marqueSemee = (cat: Catalogue) =>
  collectionDuCatalogue('lieuxServices', cat).flatMap((s) => (s.marques ?? []).map((m) => ({ sorte: s.id, marque: m.id })))[0];
/** La sorte d'une op `adherer` ou `quotaAcquitte` neuve : la première qui fixe un quota. */
export const sorteAQuotaSemee = (cat: Catalogue) => collectionDuCatalogue('lieuxServices', cat).find((s) => s.quotaParNiveau)?.id;
/** La croissance d'une Condition `croissance` neuve. */
export const croissanceSemee = (cat: Catalogue) => collectionDuCatalogue('croissances', cat)[0]?.id;
/** La jauge d'une op ou d'une Condition `jaugeDeCampagne` neuve. */
export const jaugeDeCampagneSemee = (cat: Catalogue) => collectionDuCatalogue('jauges', cat).find((j): j is typeof j & { id: Id<'jauge', 'campagne'> } => j.porteur === 'campagne');
/** L'astre d'une Condition `astreVisible` neuve. */
export const astreSeme = (cat: Catalogue) => collectionDuCatalogue('astres', cat)[0]?.id;
/** Le dieu d'une Condition `respectDesExigences` neuve. */
export const dieuSeme = (cat: Catalogue) => collectionDuCatalogue('gods', cat)[0]?.id;
/** La sorte de Contact d'une Condition `contact` ou d'une op `etablirUnContact` neuve. */
export const contactSeme = (cat: Catalogue) => collectionDuCatalogue('contacts', cat)[0]?.id;
/** La sorte d'une op d'Ambition neuve. */
export const sorteDAmbitionSemee = (cat: Catalogue) => collectionDuCatalogue('sortesDAmbition', cat)[0]?.id;
/** La règle optionnelle d'une Condition `rule` neuve. */
export const regleSemee = (cat: Catalogue) => collectionDuCatalogue('reglesOptionnelles', cat)[0];
/** La marchandise d'une op `apporterDuFret` neuve. */
export const marchandiseSemee = (cat: Catalogue) => collectionDuCatalogue('cargoes', cat)[0]?.id;
/** La rangée d'une op `suiteDEvenement` ou `suiteLevee` neuve. */
export const rangeeSemee = (cat: Catalogue) => rangeesNommees(cat)[0]?.rangee.id;
/** La Classe de carrière d'une Condition `classeDeCarriere` neuve. */
export const classeSemee = (cat: Catalogue) => collectionDuCatalogue('classes', cat)[0]?.id;
