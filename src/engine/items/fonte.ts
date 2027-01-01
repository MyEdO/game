import type { ItemInstance, HitLocation } from '../types';
import { entreeDuCoeurDe, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { bandesDe, qualitesImprimees, qualitesDesPiecesDuLivre } from '../../data/schemas/catalogue/objets';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { LOCALISATIONS_DE_COUP } from '../localisations';
import { armureUtilisableA, paDeLaPiece } from '../pieceDArmure';
import { garanti } from '../../lib/garanti';
import { jsonCanonique } from '../../lib/jsonCanonique.mjs';
import { instanceDuGabarit, gabaritDObjet } from './gabarit';
import { choisirApparenceDObjet } from './apparence';
import { trappingDuCoeurDuCatalogue } from './naissance';
import { tableDEssayage } from './charge';
import { typesDArmure } from './port';

/** Dégâts de l'armure d'une pièce de PA `pa` née de la fonte de `pieces`. #4208 */
export function usureDeLaFonte(pa: number, pieces: readonly ItemInstance[], cat: Catalogue): ItemInstance['usure'] {
  const usure: Partial<Record<HitLocation, number>> = {};
  for (const loc of LOCALISATIONS_DE_COUP) {
    const la = pieces.filter((p) => p.locs?.includes(loc));
    const perdus = la.some((p) => !armureUtilisableA(p, loc, cat)) ? pa + 1 : Math.min(pa, Math.max(0, ...la.map((p) => p.usure?.[loc] ?? 0)));
    if (perdus) usure[loc] = perdus;
  }
  return Object.keys(usure).length ? usure : undefined;
}

/** L'armure d'une pièce `id` qui fond `fondues` sous l'uid de `reprise` (`fondues[0]`) : les qualités qu'aucune pièce
 *  de son livre ne porte à leur type (`qualitesDesPiecesDuLivre`), ni la fiche d'une pièce propre à une règle,
 *  l'état d'identification d'une pièce non identifiée. LDB 63 l.95 ; ADE3 26 l.8-33 ; #4208 */
function armureDeLaFonte(id: string, fondues: readonly [ItemInstance, ...ItemInstance[]], cat: Catalogue): ItemInstance {
  const [reprise] = fondues;
  const bande = instanceDuGabarit(garanti(gabaritDObjet(id, undefined, undefined, cat), id, 'armure d’une pièce'), reprise.uid);
  const livre = garanti(entreeDe('trappings', id, cat), id, 'armure d’une pièce').source.book;
  const qualites = new Set(bande.qualities.map((q) => q.id));
  for (const p of fondues) {
    const communes = qualitesDesPiecesDuLivre(livre, p.subType, cat);
    const fiche = entreeDuCoeurDe('trappings', p.trappingId, cat);
    const imprimees = fiche?.gatedByRule ? qualitesImprimees(fiche) : undefined;
    for (const q of p.qualities) if (!qualites.has(q.id) && !communes.has(q.id) && !imprimees?.has(q.id)) {
      qualites.add(q.id);
      bande.qualities.push({ ...q });
    }
  }
  const usure = usureDeLaFonte(paDeLaPiece(bande, cat), fondues, cat);
  const { sizeFor } = reprise;
  const inconnue = fondues.find((p) => p.identified === false);
  const resultat: ItemInstance = {
    ...bande,
    equipped: fondues.some((p) => p.equipped),
    ...(reprise.inside ? { inside: reprise.inside } : {}),
    ...(reprise.source ? { source: reprise.source } : {}),
    ...(reprise.possessionDeDepart && fondues.every((p) => p.possessionDeDepart === reprise.possessionDeDepart) ? { possessionDeDepart: reprise.possessionDeDepart } : {}),
    ...(reprise.teinte ? { teinte: reprise.teinte } : {}),
    ...(sizeFor ? { sizeFor } : {}),
    ...(reprise.mesures ? { mesures: reprise.mesures } : {}),
    ...(usure ? { usure } : {}),
    ...(inconnue ? { identified: false } : {}),
    ...(fondues.some((p) => p.particularitesTues) ? { particularitesTues: true } : {}),
    ...(inconnue?.magicKnown ? { magicKnown: true } : {}),
    ...(inconnue?.detectTriedBy ? { detectTriedBy: [...inconnue.detectTriedBy] } : {}),
    ...(inconnue?.appraiseTriedDay != null ? { appraiseTriedDay: inconnue.appraiseTriedDay } : {}),
    ...(inconnue?.suspectedQualities ? { suspectedQualities: [...inconnue.suspectedQualities] } : {}),
  };
  if (reprise.apparence) choisirApparenceDObjet(resultat, reprise.apparence, trappingDuCoeurDuCatalogue(cat), cat);
  return resultat;
}

/** Les objets `items`, chaque pièce d'armure fondue dans une armure d'une pièce de sa Taille qui peut l'absorber (`bandesDe`) : pour
 *  chaque objet, celle qui remplace le plus des types d'armure du porteur, à égalité la plus petite. Le kit compte la
 *  première armure d'une pièce de chaque id, portée d'abord, qui reste la reprise de sa fonte et peut fondre dans une plus
 *  grande ; les autres restent à part. Même référence sans pièce à fondre. LDB 63 l.93-101 ; CRB 087 l.89 ;
 *  CRB 087 l.56 ; #4208 ; #4091 */
export function fondreLesArmures(items: readonly ItemInstance[], cat: Catalogue): readonly ItemInstance[] {
  const premiere = (l: readonly ItemInstance[]): ItemInstance => l.find((i) => i.equipped) ?? l[0];
  const estUneBande = (i: ItemInstance): boolean => !!i.trappingId && !!entreeDe('trappings', i.trappingId, cat)?.remplace;
  // Seules des pièces d'une même Taille et des mêmes mesures fondent ensemble. ADE II 12 l.106 ; CRB 087 l.56 ; #4091 ;
  // ADE3 22 l.11-33
  const cle = (id: string, i: ItemInstance): string =>
    `${id}|${i.sizeFor ?? ''}|${i.mesures && tableDEssayage(i, cat) ? jsonCanonique(i.mesures) : ''}`;
  const bandesDuKit = new Map<string, ItemInstance>();
  for (const i of items) if (estUneBande(i) && !bandesDuKit.has(cle(i.trappingId!, i))) bandesDuKit.set(cle(i.trappingId!, i), premiere(items.filter((x) => !!x.trappingId && cle(x.trappingId, x) === cle(i.trappingId!, i))));
  const membres = items.flatMap((it) => {
    const bandes = it.trappingId ? bandesDe(it.trappingId, cat) : [];
    return bandes.length && (!estUneBande(it) || bandesDuKit.get(cle(it.trappingId!, it)) === it) ? [{ it, bandes }] : [];
  });
  const types = new Set(membres.flatMap(({ it }) => typesDArmure(it, cat)));
  const couverts = (b: TrappingData): number => (b.remplace as readonly string[]).filter((t) => types.has(t)).length;
  const pieces = new Map<string, ItemInstance[]>();
  for (const { it, bandes } of membres) {
    const meilleure = bandes.reduce((m, b) => (couverts(b) > couverts(m) ? b : m));
    if (meilleure.id !== it.trappingId) pieces.set(cle(meilleure.id, it), [...(pieces.get(cle(meilleure.id, it)) ?? []), it]);
  }
  if (!pieces.size) return items;
  const remplacees = new Map<string, ItemInstance>();
  const fondues = new Set<string>();
  for (const [cleDeFonte, liste] of pieces) {
    const reprise = bandesDuKit.get(cleDeFonte) ?? premiere(liste);
    const id = cleDeFonte.slice(0, cleDeFonte.indexOf('|'));
    const fonte: [ItemInstance, ...ItemInstance[]] = [reprise, ...liste.filter((p) => p !== reprise)];
    remplacees.set(reprise.uid, armureDeLaFonte(id, fonte, cat));
    for (const p of fonte) fondues.add(p.uid);
  }
  return items.flatMap((i) => remplacees.get(i.uid) ?? (fondues.has(i.uid) ? [] : [i]));
}
