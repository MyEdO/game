import type { Combatant, ItemInstance, HitLocation, ArmourPoints, Weapon } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDuCoeurDe, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { qualitesImprimees } from '../../data/schemas/catalogue/objets';
import type { CoucheDArmure } from '../../data/schemas/grammaire/valeurs/armure';
import { qualiteACapacite, resolveQualities } from '../qualities/dispatch';
import { armureUtilisableA, paDeLaPiece, paNette, pieceEtendue, qualitesEnVigueur } from '../pieceDArmure';
import { reverseRoll } from '../tests';
import { garanti } from '../../lib/garanti';
import { memeJsonCanonique } from '../../lib/jsonCanonique.mjs';
import { tableTotale } from '../../lib/tableTotale';
import type { EmplacementPorte } from './usure';
import { armourLayer, isCapeItem, COUCHES_D_ARMURE, typesDArmure } from './port';
import type { GabaritDObjet } from './gabarit';
import { emptyArmour } from './charge';
import { avantagesDuModele } from './mecanisme';
import { gabaritDuCatalogue } from './gabarit';
import { usureDeLaFonte } from './fonte';

const emplacementDe = (pieces: ItemInstance[]): EmplacementPorte =>
  ({ porte: pieces.find((i) => i.equipped), candidats: pieces.filter((i) => !i.equipped) });

/** L'emplacement d'armure de la couche `couche` sur les localisations `locs` : les armures de `items`
 *  qui couvrent l'une d'elles dans cette couche. LDB 63 l.58, l.72 */
export function emplacementDArmure(
  items: readonly ItemInstance[],
  locs: readonly HitLocation[],
  couche: CoucheDArmure,
  cat: Catalogue = catalogueDuProcessus(),
): EmplacementPorte {
  return emplacementDe(items.filter((i) => i.kind === 'armor' && (i.locs ?? []).some((l) => locs.includes(l)) && armourLayer(i, cat) === couche));
}

/** L'emplacement Cape : une seule cape portée à la fois (`isCapeItem`). */
export function emplacementDeCape(items: readonly ItemInstance[]): EmplacementPorte {
  return emplacementDe(items.filter(isCapeItem));
}

/** Les PA portés par `items`, ceux que `retenus` garde de chaque pièce à chaque Localisation (`paNette` par défaut).
 *  LDB 63 l.58, l.72 ; DPG 34 l.119 ; #4820 */
export function wornArmourPoints<I extends GabaritDObjet>(
  items: readonly I[],
  retenus: ((it: I, loc: HitLocation) => number) | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ArmourPoints {
  const pa = retenus ?? ((it: I, loc: HitLocation) => paNette(it, loc, cat));
  const couches = tableTotale(COUCHES_D_ARMURE, () => emptyArmour());
  for (const it of items) {
    if (!it.equipped || it.kind !== 'armor' || !it.pa || !it.locs || it.destroyed) continue;
    const couche = couches[armourLayer(it, cat)];
    const piece = pieceEtendue(items, it, cat);
    for (const l of it.locs) couche[l] = Math.max(couche[l], pa(piece, l));
  }
  const armour = emptyArmour();
  for (const l of Object.keys(armour) as HitLocation[]) armour[l] = COUCHES_D_ARMURE.reduce((n, c) => n + couches[c][l], 0);
  return armour;
}

/** Le jet pour toucher d'une touche, tel que l'armure le lit. LDB 63 l.84, l.88 ; CRB 087 l.48, l.52 */
export interface JetPourToucher {
  roll: number;
  critical: boolean;
  /** Le numéro de la Localisation : celui du dé qui l'a tirée, `null` quand la règle la désigne ; absent, le jet inversé.
   *  CRB 036 l.19 ; AA 79 l.49-50 ; LDB 14 l.34 */
  numeroDeLocalisation?: number | null;
  /** Les Défauts d'armure que l'attaquant ignore (`defautsIgnoresDe`). CRB 021 l.676 */
  defautsIgnores?: readonly string[];
  tirDeFace?: boolean;
}

/** Les PA de `c` à `loc` qu'ignore une touche de `arme` au jet `jet` (`ignoredArmourAP`). */
export const paIgnoresParLaTouche = (c: Combatant, loc: HitLocation, arme: Weapon | undefined, jet: JetPourToucher, cat: Catalogue): number =>
  ignoredArmourAP(c, loc, { ...jet, empaleuse: !!arme && !!qualiteACapacite(arme, 'empale', cat) }, cat);

/**
 * PA portés à `loc` IGNORÉS par cette touche, selon les capacités des qualités de chaque pièce ; une pièce utilisable à
 * `loc` y comble les points faibles des types qu'elle nomme (`combleLesPointsFaibles`). Différence entre les PA dérivés
 * avec et sans les pièces ignorées ; négatif quand le modèle d'une pièce utilisable ajoute des PA à un tir venu de face
 * (`avantagesDuModele`). LDB 63 l.84, l.88 ; CRB 087 l.48, l.52 ; CRB 036 l.19 ; CRB 021 l.676 ; ADE3 25 l.30 ; ADE3 27 l.15 ; DPG 34 l.167
 */
export function ignoredArmourAP(
  c: Combatant,
  loc: HitLocation,
  hit: JetPourToucher & { empaleuse: boolean },
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const items = c.items ?? [];
  if (!items.length) return 0;
  const even = hit.roll % 2 === 0;
  const numero = hit.numeroDeLocalisation === undefined ? reverseRoll(hit.roll) : hit.numeroDeLocalisation;
  const localisationPaire = numero !== null && numero % 2 === 0;
  const combles = new Set<string>(items.filter((d) => d.equipped && d.kind === 'armor' && d.locs?.includes(loc) && armureUtilisableA(pieceEtendue(items, d, cat), loc, cat))
    .flatMap((d) => resolveQualities(d, cat).flatMap(({ caps }) => caps?.combleLesPointsFaibles ?? [])));
  const ignored = (it: ItemInstance): boolean => !qualitesEnVigueur(c, it, cat).some(({ caps }) => caps?.paIrreductibles) && qualitesEnVigueur(c, it, cat).some(({ id, caps }) => !!hit.defautsIgnores?.includes(id) || (!!caps && (
    (caps.apIgnoredOnEven && even) || (caps.apIgnoredOnEvenLocation && localisationPaire) || (caps.apIgnoredOnCrit && hit.critical)
    || (caps.apIgnoredOnImpaleCrit && hit.critical && hit.empaleuse && !typesDArmure(it, cat).some((t) => combles.has(t))))));
  const ajoutes = (it: ItemInstance): number => (hit.tirDeFace && armureUtilisableA(pieceEtendue(items, it, cat), loc, cat) ? avantagesDuModele(it, cat)?.paDeFaceAuTir ?? 0 : 0);
  if (!items.some((it) => it.equipped && it.kind === 'armor' && it.locs?.includes(loc) && (ignored(it) || ajoutes(it)))) return 0;
  return wornArmourPoints(items, undefined, cat)[loc] - wornArmourPoints(items, (it, l) => (ignored(it) ? 0 : paNette(it, l, cat) + ajoutes(it)), cat)[loc];
}

/** La pièce d'armure `it` sous la fiche en vigueur : PA, Encombrement, pénalités de port et Qualités imprimées, celles que
 *  la fiche n'imprime sous aucune règle gardées, et ses Dégâts sous ces PA (`usureDeLaFonte`). Même référence quand rien ne
 *  change. LDB 63 l.21 ; ADE3 26 l.5-33 */
export function armureEnVigueur(it: ItemInstance, cat: Catalogue): ItemInstance {
  const fiche = it.kind === 'armor' ? entreeDuCoeurDe('trappings', it.trappingId, cat) : undefined;
  if (!fiche?.variants?.some((v) => v.when.rule)) return it;
  const { pa, enc, penalitesDePort, qualities } = gabaritDuCatalogue(garanti(entreeDe('trappings', fiche.id, cat), fiche.id, 'fiche d’armure'));
  const imprimees = qualitesImprimees(fiche);
  const portees = new Set(it.qualities.filter((q) => imprimees.has(q.id)).map((q) => q.id));
  const memesQualites = portees.size === qualities.length && qualities.every((q) => portees.has(q.id));
  if (it.pa === pa && it.enc === enc && memesQualites && memeJsonCanonique(it.penalitesDePort ?? [], penalitesDePort ?? [])) return it;
  const neuve: ItemInstance = {
    ...it, pa, enc, penalitesDePort,
    ...(memesQualites ? {} : { qualities: [...qualities, ...it.qualities.filter((q) => !imprimees.has(q.id))] }),
  };
  const paNeuve = paDeLaPiece(neuve, cat);
  return paDeLaPiece(it, cat) === paNeuve ? neuve : { ...neuve, usure: usureDeLaFonte(paNeuve, [{ ...it, destroyed: undefined }], cat) };
}
