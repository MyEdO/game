import { conditionGating } from '../porteeDUnTest';
import type { Combatant, ItemInstance, Weapon } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDuCoeurDe, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { TrappingData, TrappingResolver } from '../../data/schemas/trappings.types';
import { apparencesAdmissiblesDObjet, messageDApparenceDObjet } from '../../data/schemas/catalogue/apparences';
import { sourceDeLieux } from '../../data/schemas/grammaire/sourcesDeSpecs';
import { tailleALaNaissance, versionnable } from '../size';
import type { SizeCategory } from '../size';
import { itemCapability } from '../capabilities';
import { objetSourceDeLArme } from '../weaponLoad';
import { arcaneDomainOf } from '../combatFeatures/dispatch';
import { classesDeCarriere } from '../groups';
import type { GabaritDObjet } from './gabarit';
import { choisirApparenceDObjet } from './apparence';

/** Le résolveur d'objets par id, sur les entrées effectives de `cat`. */
export const trappingDuCatalogue = (cat: Catalogue): TrappingResolver => (id) => entreeDe('trappings', id, cat);
/** Le résolveur d'objets par id, sur les entrées du cœur de règles de `cat`. */
export const trappingDuCoeurDuCatalogue = (cat: Catalogue): TrappingResolver => (id) => entreeDuCoeurDe('trappings', id, cat);

/** Fiche d'un objet déjà né pour les règles qui la consultent à l'usage. #2967 */
export function ficheDObjetPorte(objet: { trappingId?: string }, resolveTrapping: TrappingResolver): TrappingData | undefined {
  return objet.trappingId ? resolveTrapping(objet.trappingId) : undefined;
}

/** L'objet dont `c` tient l'arme `w` : l'objet possédé (`objetSourceDeLArme`), sinon la fiche de son trapping. */
export function objetDeLaTenue(c: Combatant, w: Weapon, resolveTrapping: TrappingResolver): ItemInstance | TrappingData | undefined {
  return objetSourceDeLArme(c, w) ?? ficheDObjetPorte(w, resolveTrapping);
}

/** L'arme tenue `w` est-elle fixée à la main de `c`, qui ne peut en être désarmé : par l'objet (`disarmImmune`), ou par le porteur
 *  (`gating.desarmement`). ADE II 12 l.93 ; CRB 021 l.195 ; EDOC 084 l.20 */
export function fixeeALaMain(c: Combatant, w: Weapon, resolveTrapping: TrappingResolver, cat: Catalogue): boolean {
  const objet = objetDeLaTenue(c, w, resolveTrapping);
  return (!!objet && itemCapability(objet, 'disarmImmune')) || conditionGating(c, cat).indesarmable;
}

/** Contexte explicite de la naissance d’un objet (#2948) : l'espèce, la classe et la Taille du destinataire, le Domaine de
 *  l'objet de sorcier qui naît pour lui (`domaineDeLObjet`), et le trajet où il naît, sa route et le jour de campagne (`dayIndex`), ensemble : sujet et date d'un objet dont le trapping déclare une
 *  source de lieux (`SourceDeLieux`). VDM 72 l.19 ; EDOC 053 l.35 ; MDG 80 l.27 ; ADE II 12 l.106 ; MyEdO/game#7023 ; #4091 */
export interface ContexteDeNaissanceDObjet {
  espece?: string;
  classe?: string;
  taille?: SizeCategory;
  domaine?: string;
  trajet?: { route: string; jour: number };
}

/** Contexte du destinataire au moment de la naissance, sans lecture d’état global : sa Taille de naissance (`size`), jamais
 *  celle qu'une forme du moment lui prête ; son Domaine d'Arcane (`arcaneDomainOf`). */
export function contexteDeNaissanceDObjet(
  porteur: Pick<Combatant, 'species' | 'career' | 'size' | 'talents'>,
  cat: Catalogue = catalogueDuProcessus(),
): ContexteDeNaissanceDObjet {
  const [classe] = classesDeCarriere(porteur, undefined, cat);
  const domaine = arcaneDomainOf(porteur, cat);
  return { espece: porteur.species, classe, ...(porteur.size ? { taille: porteur.size } : {}), ...(domaine ? { domaine } : {}) };
}

/** Ce que le contexte `contexte` fixe à la naissance de `objet` : son destinataire (`objetDuDestinataire`), puis son apparence. Un grimoire
 *  y naît vierge : son dé l'écrit (`ecrireLeGrimoire`). VDM 76 l.21-29 */
export function deciderALaNaissance<T extends GabaritDObjet>(
  objet: T,
  contexte: ContexteDeNaissanceDObjet | undefined,
  resolveTrapping: TrappingResolver | undefined,
  auteur: { id: string } | undefined,
  cat: Catalogue,
): T {
  const resoudre = resolveTrapping ?? trappingDuCoeurDuCatalogue(cat);
  const ne = contexte ? objetDuDestinataire(objet, contexte, resoudre, cat) : objet;
  return deciderApparenceALaNaissance(ne, contexte, resoudre, auteur, cat);
}

/** Ce que son destinataire fixe de l'objet `objet`, à sa naissance chez lui ou à la remise d'un achat né sans propriétaire :
 *  son sujet (`sujetALaNaissance`) et sa Taille (`objetALaTaille`). ADE II 12 l.106 ; VDM 72 l.19 ; #4091 */
export const objetDuDestinataire = <T extends GabaritDObjet>(objet: T, contexte: ContexteDeNaissanceDObjet, resoudre: TrappingResolver, cat: Catalogue): T =>
  objetALaTaille(sujetALaNaissance(objet, contexte, resoudre), contexte.taille, resoudre, cat);

/** L'objet `objet` sans Taille propre, fait pour un porteur de Taille `taille`, prend la Taille de sa version pour lui
 *  (`tailleALaNaissance`). SEULE décision de la Taille d'un objet. ADE II 12 l.5, l.106 ; CRB 087 l.56 ; #4091 */
function objetALaTaille<T extends GabaritDObjet>(objet: T, taille: SizeCategory | undefined, resoudre: TrappingResolver, cat: Catalogue): T {
  const fiche = objet.sizeFor === undefined && objet.trappingId ? resoudre(objet.trappingId) : undefined;
  const sizeFor = fiche && tailleALaNaissance(versionnable(fiche), taille, cat);
  return sizeFor ? { ...objet, sizeFor } : objet;
}

/** L'objet `objet` sans sujet qui naît en route prend pour sujet la route du trajet (`ContexteDeNaissanceDObjet.trajet`)
 *  et pour date son jour (`ItemInstance.jourDuSujet`) quand son trapping déclare une source de lieux ; l'objet de sorcier
 *  prend le Domaine de son destinataire. EDOC 053 l.35 ; MDG 80 l.27 ; VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9 ; MyEdO/game#7023 */
function sujetALaNaissance<T extends GabaritDObjet>(objet: T, { trajet, domaine }: ContexteDeNaissanceDObjet, resoudre: TrappingResolver): T {
  if (objet.spec !== undefined || !objet.trappingId) return objet;
  const source = resoudre(objet.trappingId)?.specsSource;
  if (domaine && source === 'arcaneDomains') return { ...objet, spec: domaine };
  return trajet && sourceDeLieux(source) ? { ...objet, spec: trajet.route, jourDuSujet: trajet.jour } : objet;
}

function deciderApparenceALaNaissance<T extends GabaritDObjet>(
  objet: T,
  contexte: ContexteDeNaissanceDObjet | undefined,
  resoudre: TrappingResolver,
  auteur: { id: string } | undefined,
  cat: Catalogue,
): T {
  if (auteur) {
    if (!choisirApparenceDObjet(objet, auteur.id, resoudre, cat))
      throw new Error(messageDApparenceDObjet(objet.trappingId, auteur.id, resoudre, cat));
    return objet;
  }
  if (!contexte || !objet.trappingId) return objet;
  const forme = objet.shape?.id;
  const qualites = objet.qualities.map((q) => q.id);
  const candidates = apparencesAdmissiblesDObjet(objet, resoudre, cat).flatMap((a) => {
    if (!a.shape || a.shape.id !== forme) return [];
    const criteres: [string[] | undefined, readonly string[]][] = [
      [a.species, contexte.espece ? [contexte.espece] : []],
      [a.classes, contexte.classe ? [contexte.classe] : []],
      [a.qualities, qualites],
    ];
    const axes = criteres.filter(([etiquettes]) => etiquettes?.length);
    if (!axes.length || !axes.every(([etiquettes, valeurs]) => etiquettes!.some((id) => valeurs.includes(id)))) return [];
    return [{ id: a.id, specificite: axes.length }];
  });
  candidates.sort((a, b) => b.specificite - a.specificite || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (candidates[0]) choisirApparenceDObjet(objet, candidates[0].id, resoudre, cat);
  return objet;
}
