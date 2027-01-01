/**
 * L'argument d'INSTANCE d'un objet (`ArgumentDInstance`) : ce que désigne sa spécialisation, que lisent les gabarits de
 * ses `passive`, `effects` et `consumable`.
 */
import type { Combatant, ItemInstance } from './types';
import type { ArgumentDInstance } from './marcheDuFlux';
import type { TrappingData } from '../data/schemas/trappings.types';
import { difficultySchema } from '../data/schemas/grammaire/valeurs/difficulte';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { arcaneDomainIdOf, chaosDomainOf } from './combatFeatures/dispatch';
import { domaineAssocie, domaineDeLaFamille } from './grimoire';
import { sujetDeLObjet } from './remedesDuCommerce';

/** L'argument de l'objet `item` de la fiche `fiche`, porté par `porteur`. Un objet lié à un Domaine sans spécialisation
 *  prend celui du lancement (`domaine`), sinon le premier de son porteur (VDM 73 l.9). CRB 097 l.37 ; CRB 039 l.207-215 ;
 *  LSS 42 l.50 */
export function argumentDeLObjet(
  item: Pick<ItemInstance, 'spec'> & Partial<Pick<ItemInstance, 'uid'>>, fiche: Pick<TrappingData, 'id' | 'specsSource'> | undefined, cat: Catalogue, porteur?: Combatant, domaine?: string,
): ArgumentDInstance {
  const difficulte = fiche?.specsSource === 'difficulties' ? difficultySchema.safeParse(item.spec).data : sujetDeLObjet(fiche, item.spec, cat)?.difficulty;
  const arg = item.spec ?? (fiche?.specsSource === 'arcaneDomains' && porteur ? domaine ?? domaineDuPorteur(porteur, cat) : undefined);
  return { ...(item.uid !== undefined ? { exemplaire: item.uid } : {}), ...(arg !== undefined ? { arg } : {}), ...(difficulte ? { difficulty: difficulte } : {}), ...domaineDesigne(fiche, arg, cat) };
}

const domaineDuPorteur = (c: Combatant, cat: Catalogue): string | undefined =>
  arcaneDomainIdOf(c, cat) ?? (chaosDomainOf(c, cat) !== undefined ? domaineDeLaFamille('chaos', cat) : undefined);

function domaineDesigne(fiche: Pick<TrappingData, 'specsSource'> | undefined, arg: string | undefined, cat: Catalogue): Pick<ArgumentDInstance, 'domaine'> {
  if (arg === undefined) return {};
  const sort = fiche?.specsSource === 'sorts' ? entreeDe('spells', arg, cat) : undefined;
  const domaine = fiche?.specsSource === 'arcaneDomains' ? arg : sort && domaineAssocie(sort, cat);
  return domaine ? { domaine } : {};
}
