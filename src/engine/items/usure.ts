import type { Combatant, ItemInstance, HitLocation, Weapon } from '../types';
import { blessuresReconciliees } from '../characteristics';
import { damageWeapon, isImprovised } from '../weaponDamage';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { armureOtee } from '../suspension';
import { attachMutation, localisationsDeLaMutation, mutationArmourBonus, nonDeviatableMutationAP, userLePADeMutation } from '../corruption';
import type { Mutation } from '../corruption';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { matiereDuGroupe, stratesDeLaBande } from '../../data/schemas/catalogue/objets';
import type { MatiereDArmure, MatiereDObjet, MetalOuGemme } from '../../data/schemas/grammaire/valeurs/armure';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import type { NomDeDonnee } from '../../i18n/playerText';
import { LOCALISATIONS_DE_COUP } from '../localisations';
import { critTableKeyFor } from '../../data/schemas/catalogue/criticals';
import { encDeLObjet, qualiteACapacite, estMagique, estUnObjetMagique, isUnbreakable, resolveQualities } from '../qualities/dispatch';
import type { QualityCarrier } from '../qualities/dispatch';
import { armureUtilisableA, paDeLaPiece, paNette, pieceEtendue, piecesPorteesA } from '../pieceDArmure';
import { toBrass } from '../money';
import { garanti } from '../../lib/garanti';
import { itemCapability, objetsAuMonde } from '../capabilities';
import type { CapaciteDObjet } from '../capabilities';
import { objetSourceDeLArme, traitSourceDeLArme, modifierEtatDArmeDuTrait } from '../weaponLoad';
import { tableTotale } from '../../lib/tableTotale';
import { armesDuProfil } from '../creatureEquip';
import { armourPhysiqueAt, sourcesDuTraitA, userLePADuTrait } from '../armourBypass';
import { passifsDesObjetsPortes } from '../passifsDObjet';
import { reconcilierLesBlessures } from '../conditions';
import type { SourceDuFait } from '../journal';
import { entreeDeFait, faitDObjet, faitDePieceMenacee } from '../faits';
import type { Applique, DureeDuFait, FaitDObjet } from '../faits';
import { dataLabel } from '../../data/schemas/dataLabel';
import { campOf } from '../relations';
import { recomputeLoadout, ajouterLesArmesSansObjet, armesAlterees, mainsNuesDe, estUneVraieArme } from './armesDuPorteur';
import { unitesDeLObjet, retirerLesUnites, valeurDeLObjet } from './inventaire';
import { avantagesDuModele } from './mecanisme';
import { objetTenu, gabaritDObjet } from './gabarit';
import { wornArmourPoints } from './armure';
import { weaponFromItem } from './lots';
import { isUnarmed } from './arme';
import { rederiverLArmeTenue, lacherLArme } from './lacher';
import type { GabaritDObjet } from './gabarit';

/** `changer` attache ou détache des mutations de `c`, qui se rapproche ensuite de ce qu'elles dérivent : son loadout
 *  s'il porte des objets (`recomputeLoadout`), sinon ses armes sans objet (`ajouterLesArmesSansObjet`, les mains nues
 *  s'il n'en a aucune) et son armure plate à l'écart de PA de mutation (`mutationArmourBonus`) ; puis ses Blessures :
 *  en jeu, une baisse est une perte, dite dans `a` (`reconcilierLesBlessures`) ; `a` nul, la fiche se dérive hors du jeu, et ses
 *  Blessures se recalent sans perte (`blessuresReconciliees`). Rend ce que rend `changer`. LDB 85 l.245 */
export function rapprocherDesMutations<T>(c: Combatant, changer: () => T, a: Applique | null, cat: Catalogue = catalogueDuProcessus()): T {
  const paAvant = LOCALISATIONS_DE_COUP.map((loc) => mutationArmourBonus(c, loc));
  const change = changer();
  if (c.items?.length || armureDerivee(c)) recomputeLoadout(c, cat);
  else {
    const armes: Weapon[] = [];
    ajouterLesArmesSansObjet(c, armes, armesDuProfil(c.traits ?? [], c.size, cat), cat);
    c.weapons = armes.length ? armesAlterees(c, armes, cat) : [mainsNuesDe(c, cat)];
    LOCALISATIONS_DE_COUP.forEach((loc, i) => {
      c.armour[loc] = Math.max(0, (c.armour[loc] ?? 0) + mutationArmourBonus(c, loc) - paAvant[i]);
    });
  }
  if (a) reconcilierLesBlessures(c, a, cat);
  else c.wounds = blessuresReconciliees(c, cat);
  return change;
}

/** `c` porte la mutation `m` aux Cibles tirées `cibles`, une par table de `tablesDeCiblesDe` (`attachMutation`), le dit dans `a`
 *  par le fait `mutation` (de durée `duree` si elle est temporaire), sauf si la fiche se dérive (`a` nul), puis s'y rapproche (`rapprocherDesMutations`). Rend l'instance attachée. LDB 85 l.245 ; LDB 19 l.76 */
export function attacherLaMutation(
  c: Combatant, m: Mutation, cibles: readonly string[], a: Applique | null, cat: Catalogue = catalogueDuProcessus(), duree?: DureeDuFait,
): Mutation {
  return rapprocherDesMutations(c, () => {
    const inst = attachMutation(c, m, cibles, cat);
    const lieux = localisationsDeLaMutation(inst);
    a?.push(entreeDeFait(c, { genre: 'mutation', cible: c.id, camp: campOf(c), id: inst.id, ...(lieux ? { lieux, ...(c.bodyShape ? { forme: c.bodyShape } : {}) } : {}), valeur: 1, ...(duree ? { duree } : {}) }));
    return inst;
  }, a, cat);
}

/** Enc des objets portant la capacité `cap` dans les inventaires de `porteurs`, à l'Enc du catalogue de chaque objet. */
export function encDeLaCapacite(porteurs: readonly Pick<Combatant, 'items'>[], cap: CapaciteDObjet): number {
  return porteurs.reduce((s, c) => s + (c.items ?? []).filter((i) => itemCapability(i, cap)).reduce((e, i) => e + i.enc, 0), 0);
}

/** Retire des inventaires de `porteurs`, dans leur ordre, des objets entiers portant la capacité `cap` jusqu'à `enc` Enc
 *  au moins (`retirerLesUnites`), dits dans `a` sous `source`. Mute les porteurs. */
export function consommerLaCapacite(
  porteurs: readonly Combatant[],
  cap: CapaciteDObjet,
  enc: number,
  a: Applique,
  source: SourceDuFait,
  cat: Catalogue,
): void {
  let reste = enc;
  for (const c of porteurs) {
    if (reste <= 0) return;
    const pris: Record<string, number> = {};
    for (const i of c.items ?? []) {
      if (reste <= 0) break;
      if (!itemCapability(i, cap)) continue;
      pris[i.uid] = unitesDeLObjet(i);
      reste -= i.enc;
    }
    if (Object.keys(pris).length) retirerLesUnites(c, pris, a, source, cat);
  }
}

/** Les PA nets de la pièce `it` à `loc` par matière : par strate d'une armure d'une pièce (`stratesDeLaBande`), de
 *  l'intérieure à l'extérieure, les Dégâts pris d'abord à l'extérieure ; sinon la matière de son type. Une strate de
 *  matières mêlées n'en a aucune. CRB 070 l.143 ; CRB 087 l.89 ; LDB 63 l.19 ; #6986 */
export function paParMatiereA(
  it: QualityCarrier & Pick<ItemInstance, 'pa' | 'usure' | 'trappingId' | 'subType'>,
  loc: HitLocation,
  cat: Catalogue = catalogueDuProcessus(),
): { matiere: MatiereDArmure | undefined; pa: number }[] {
  const strates = it.trappingId ? stratesDeLaBande(it.trappingId, cat) : [];
  let reste = paNette(it, loc, cat);
  if (strates.length < 2) return [{ matiere: matiereDuGroupe(it.subType, cat), pa: reste }];
  return strates.map((s, i) => {
    const pa = i === strates.length - 1 ? reste : Math.min(s.pa, reste);
    reste -= pa;
    const [premiere, ...autres] = s.types.map((t) => matiereDuGroupe(t, cat));
    return { matiere: autres.every((m) => m === premiere) ? premiere : undefined, pa };
  });
}

/** L'objet est-il fragilisé par un enchantement ? VDM 33 l.179 */
const estFragile = (it: ItemInstance): boolean => !!it.enchants?.some((e) => e.fragile);

/** 1 Dégât à la pièce d'armure `it` de `c`, à l'Emplacement `loc`, et son fait ; brisée, son mécanisme ne la retient plus.
 *  L'appelant re-dérive. LDB 63 l.19, l.21 ; ADE3 27 l.28 */
export function userLaPieceA(c: Combatant, it: ItemInstance, loc: HitLocation, cat: Catalogue): FaitDObjet {
  return faitDObjet(c, { armure: loc }, degatALaPiece(c.items, it, loc, cat));
}

/** 1 Dégât à la pièce d'armure `it`, portée parmi `items`, à l'Emplacement `loc`. */
function degatALaPiece(items: readonly ItemInstance[] | undefined, it: ItemInstance, loc: HitLocation, cat: Catalogue): 'usee' | 'brisee' {
  if (estFragile(it)) it.destroyed = true;
  it.usure = { ...it.usure, [loc]: (it.usure?.[loc] ?? 0) + 1 };
  const tient = armureUtilisableA(pieceEtendue(items, it, cat), loc, cat);
  if (!tient) delete it.mecanismeBloque;
  return tient ? 'usee' : 'brisee';
}

/** 1 Dégât que ni l'Incassable ni une autre parade n'évite, à l'objet `it` porté parmi `items` : une armure à son premier
 *  Emplacement encore protégé, une arme comme au combat (`degatALArme`), tout autre objet comme une pièce à 1 PA (*maison*).
 *  L'appelant re-dérive. DPG 33 l.60 ; DPG 34 l.167 */
export function degatSansRempart(items: readonly ItemInstance[], it: ItemInstance, cat: Catalogue): 'usee' | 'brisee' {
  if (it.kind === 'melee' || it.kind === 'distance') return degatALArme(it, cat);
  const locs = it.kind === 'armor' && it.pa ? it.locs ?? [] : [];
  const loc = locs.find((l) => armureUtilisableA(pieceEtendue(items, it, cat), l, cat));
  if (loc) {
    degatALaPiece(items, it, loc, cat);
    return locs.some((l) => armureUtilisableA(pieceEtendue(items, it, cat), l, cat)) ? 'usee' : 'brisee';
  }
  it.damageTaken = (it.damageTaken ?? 0) + 1;
  if (it.damageTaken > 1) it.destroyed = true;
  return it.destroyed ? 'brisee' : 'usee';
}

/** L'issue du premier Dégât du jour qu'ignore `it`, `intacte` d'une magie que le groupe ne connaît pas ; l'use alors
 *  (`premierDegatDuJour`), `null` s'il porte. ADE II 21 l.347, l.374 */
function ignorerLePremierDegat(it: ItemInstance, cat: Catalogue): 'epargnee' | 'intacte' | null {
  const magies = it.premierDegatDuJour ? [] : resolveQualities(it, cat).filter((q) => q.caps?.premierDegatDuJourIgnore);
  if (!magies.length) return null;
  it.premierDegatDuJour = true;
  return magies.some((q) => !q.instance.tue) ? 'epargnee' : 'intacte';
}

/** 1 Dégât qui menace la pièce d'armure `it` de `c` à `loc` : `userLaPieceA`, sauf le premier du jour qu'elle ignore
 *  (`ignorerLePremierDegat`), et une pièce dont le modèle tire son usure (`avantagesDuModele`), que son fait `menacee` laisse
 *  intacte ; le noyau en ouvre le dé. ADE3 27 l.21 ; ADE II 21 l.347 */
function endommagerLaPieceA(c: Combatant, it: ItemInstance, loc: HitLocation, cat: Catalogue): FaitDObjet {
  const ignore = ignorerLePremierDegat(it, cat);
  if (ignore) return faitDObjet(c, { armure: loc }, ignore);
  return avantagesDuModele(it, cat)?.usure ? faitDePieceMenacee(c, { ...objetTenu(it), uid: it.uid }, loc) : userLaPieceA(c, it, loc, cat);
}

/** Brise la pièce d'armure `it` des `items` de son porteur à tous ses Emplacements ; son mécanisme ne la retient plus. L'appelant re-dérive.
 *  LDB 60 l.50 ; LDB 63 l.21 ; ADE3 27 l.28 */
export function briserLaPiece(items: Combatant['items'], it: ItemInstance, cat: Catalogue): void {
  it.usure = tableTotale(it.locs ?? [], () => paDeLaPiece(pieceEtendue(items, it, cat), cat) + 1);
  delete it.mecanismeBloque;
}

/** Un emplacement de la fiche : la pièce qui l'occupe, et celles qui peuvent l'occuper. */
export interface EmplacementPorte {
  porte?: ItemInstance;
  candidats: ItemInstance[];
}

/** Les Blessures d'une Blessure critique à `loc` que l'armure de `c` retranche (`avantagesDuModele`). ADE3 27 l.34 */
export const blessuresDeCritiqueEnMoins = (c: Combatant, loc: HitLocation, cat: Catalogue): number =>
  Math.max(0, ...piecesPorteesA(c, loc, cat).map((i) => avantagesDuModele(i, cat)?.blessuresDeCritiqueEnMoins ?? 0));

/** Le dommage `endommager` subi par la pièce portée `piece`, sauf si un objet porté se brise à sa place
 *  (`briseALaPlaceDeLArmure`) : rend le fait de ce qui l'a pris. ADE II 21 l.478 */
function subirLeDommage(c: Combatant, piece: ItemInstance, endommager: () => FaitDObjet, cat: Catalogue): FaitDObjet {
  const protecteur = passifsDesObjetsPortes(c, cat).find(({ objet, ops }) => objet !== piece && ops.some((o) => o.op === 'briseALaPlaceDeLArmure'))?.objet;
  if (!protecteur) return endommager();
  protecteur.destroyed = true;
  protecteur.equipped = false;
  return faitDObjet(c, objetTenu(protecteur), 'brisee');
}

/** Les pièces portées à `loc` qu'un dommage peut user : toutes, hors les Incassables. LDB 63 l.19 ; DPG 34 l.167 */
const piecesUsablesA = (c: Combatant, loc: HitLocation, cat: Catalogue): ItemInstance[] =>
  piecesPorteesA(c, loc, cat).filter((i) => !isUnbreakable(pieceEtendue(c.items, i, cat), cat));

/** Les pièces d'armure de `c` à `loc` que `sorte` désigne, métalliques ou sans magie, hors les Incassables. TOS 28 l.57 */
export const piecesADetruire = (c: Combatant, loc: HitLocation, sorte: 'metal' | 'nonMagic', cat: Catalogue): ItemInstance[] =>
  piecesUsablesA(c, loc, cat).filter((i) => (sorte === 'nonMagic' ? !estUnObjetMagique(i, cat) : matiereDuGroupe(i.subType, cat) === 'metal'));

/** Détruit ces pièces, un fait chacune. TOS 28 l.57 */
export function detruireLesPieces(c: Combatant, loc: HitLocation, sorte: 'metal' | 'nonMagic', cat: Catalogue): FaitDObjet[] {
  const faits = piecesADetruire(c, loc, sorte, cat).map((piece) => subirLeDommage(c, piece, () => { briserLaPiece(c.items, piece, cat); return faitDObjet(c, { armure: loc }, 'brisee'); }, cat));
  if (faits.length) recomputeLoadout(c, cat);
  return faits;
}

/** Les pièces de `sorte` que porte `c`, avec les Localisations où elles ont plus d'un PA, celles dont `reduireDeMoitie` retire. MDG 34 l.13 */
const piecesAReduire = (c: Combatant, sorte: 'metal' | 'nonMagic', cat: Catalogue): { piece: ItemInstance; locs: HitLocation[] }[] => {
  const pieces = new Set(LOCALISATIONS_DE_COUP.flatMap((loc) => piecesADetruire(c, loc, sorte, cat)));
  return [...pieces].flatMap((piece) => {
    const locs = (piece.locs ?? []).filter((loc) => paNette(pieceEtendue(c.items, piece, cat), loc, cat) > 1);
    return locs.length ? [{ piece, locs }] : [];
  });
};

/** Les Localisations où une armure de `sorte` que portent les Traits de `c` a plus d'un PA. LDB 85 l.39 */
const traitsAReduire = (c: Combatant, sorte: 'metal' | 'nonMagic', cat: Catalogue): { loc: HitLocation; matiere: MatiereDArmure; perte: number }[] => (armureOtee(c) ? [] : LOCALISATIONS_DE_COUP.flatMap((loc) =>
  sourcesDuTraitA(c, loc, cat).flatMap(({ matiere, portee, pa }) => (portee && matiere && pa > 1 && (sorte === 'nonMagic' || matiere === 'metal') ? [{ loc, matiere, perte: Math.floor(pa / 2) }] : []))));

/** Reste-t-il à `c` une armure de `sorte` que `reduireDeMoitie` entame ? */
export const armureAReduire = (c: Combatant, sorte: 'metal' | 'nonMagic', cat: Catalogue): boolean => piecesAReduire(c, sorte, cat).length > 0 || traitsAReduire(c, sorte, cat).length > 0;

/** Réduit de moitié, arrondis au supérieur, les PA de chaque pièce de `sorte` que porte `c`, à toutes ses Localisations ; un fait chacune. MDG 34 l.13 */
export function reduireDeMoitie(c: Combatant, sorte: 'metal' | 'nonMagic', cat: Catalogue): FaitDObjet[] {
  const usee = (loc: HitLocation): FaitDObjet => faitDObjet(c, { armure: loc }, 'usee');
  const faits = piecesAReduire(c, sorte, cat).flatMap(({ piece, locs }) => locs.map((loc) => subirLeDommage(c, piece, () => {
    piece.usure = { ...piece.usure, [loc]: (piece.usure?.[loc] ?? 0) + Math.floor(paNette(pieceEtendue(c.items, piece, cat), loc, cat) / 2) };
    return usee(loc);
  }, cat)));
  for (const { loc, matiere, perte } of traitsAReduire(c, sorte, cat)) {
    for (let i = 0; i < perte; i++) userLePADuTrait(c, loc, cat, matiere);
    faits.push(usee(loc));
  }
  if (faits.length) recomputeLoadout(c, cat);
  return faits;
}

/** Rend le fait de la pièce Bâclée brisée à `loc`. LDB 60 l.50 ; LDB 63 l.21. */
export function casserLaPieceBaclee(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): FaitDObjet | null {
  const piece = piecesUsablesA(c, loc, cat).find((i) => qualiteACapacite(i, 'casseSurMaladresse', cat));
  if (!piece) return null;
  const fait = subirLeDommage(c, piece, () => { briserLaPiece(c.items, piece, cat); return faitDObjet(c, { armure: loc }, 'brisee'); }, cat);
  recomputeLoadout(c, cat);
  return fait;
}

/** LDB 63 l.19, l.21, l.30 · EDO 82 l.27 ; DPG 34 l.167 */
export function deviatableArmourAt(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): boolean {
  return piecesUsablesA(c, loc, cat).length > 0 || armourPhysiqueAt(c, loc, cat) - nonDeviatableMutationAP(c, loc) - wornArmourPoints(armureOtee(c) ? [] : c.items ?? [], undefined, cat)[loc] > 0;
}

/** 1 Dégât à l'armure de `c` à `loc`, à sa pièce la plus protectrice ; `usee` : au 1-5 du dé d'une pièce menacée
 *  (`endommagerLaPieceA`). LDB 63 l.19-21 ; ADE3 27 l.25 */
export function damageArmour(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus(), usee = false): FaitDObjet | null {
  const pieces = piecesUsablesA(c, loc, cat);
  if (pieces.length) {
    const pa = (i: ItemInstance): number => paNette(pieceEtendue(c.items, i, cat), loc, cat);
    const piece = pieces.sort((a, b) => pa(b) - pa(a))[0];
    const fait = usee ? userLaPieceA(c, piece, loc, cat) : subirLeDommage(c, piece, () => endommagerLaPieceA(c, piece, loc, cat), cat);
    recomputeLoadout(c, cat);
    return fait;
  }
  return userLArmureSansPiece(c, loc, cat) ? faitDObjet(c, { armure: loc }, 'usee') : null;
}

/** `c.armour` est-elle re-dérivée par `recomputeLoadout` (pièces portées + PA de mutation) ? Vrai dès que `c` a
 *  un set d'armes : `recomputeLoadout` en pose toujours un (`ensureDefaultLoadout`). */
function armureDerivee(c: Combatant): boolean {
  return !!c.loadouts?.length;
}

function userLArmurePlate(c: Combatant, loc: HitLocation, cat: Catalogue): boolean {
  if ((c.armour?.[loc] ?? 0) <= wornArmourPoints(c.items ?? [], undefined, cat)[loc]) return false;
  c.armour[loc] -= 1;
  return true;
}

/** LDB 63 l.19-21, l.30 ; LDB 85 l.39 ; EDO 82 l.27 */
function userLArmureSansPiece(c: Combatant, loc: HitLocation, cat: Catalogue): boolean {
  const derivee = armureDerivee(c);
  if (derivee && userLePADeMutation(c, loc, 'deviable')) {
    recomputeLoadout(c, cat);
    return true;
  }
  if (userLePADuTrait(c, loc, cat)) return true;
  if (!derivee) return userLArmurePlate(c, loc, cat);
  if (!userLePADeMutation(c, loc)) return false;
  recomputeLoadout(c, cat);
  return true;
}

/** Rend un fait par pièce d'armure et par Localisation endommagées, par objet brisé à leur place, par Localisation usée d'une mutation ou d'un Trait,
 *  par arme portée entamée ou brisée, et les `uids` des objets usés. LDB 85 l.325, l.447 ; TOS 27 l.42 */
export function endommagerLEquipementPorte(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { faits: FaitDObjet[]; uids: string[] } {
  const faits: FaitDObjet[] = [];
  const uids = new Set<string>();
  const locs = LOCALISATIONS_DE_COUP;
  const portees = locs.map((loc) => ({ loc, pieces: piecesPorteesA(c, loc, cat) }));
  for (const { loc } of portees) {
    for (const piece of piecesUsablesA(c, loc, cat)) {
      const fait = subirLeDommage(c, piece, () => endommagerLaPieceA(c, piece, loc, cat), cat);
      faits.push(fait);
      if (fait.issue === 'usee') uids.add(piece.uid);
    }
  }
  const pieces = new Set(portees.flatMap((x) => x.pieces));
  const enSet = new Set((c.loadouts ?? []).flatMap((lo) => [lo.main, lo.secondaire]));
  const objets = objetsAuMonde(c).filter((i) => (i.kind === 'melee' || i.kind === 'distance') && !i.inside && !i.destroyed && (i.equipped || enSet.has(i.uid)));
  for (const it of objets) {
    const issue = endommagerLObjetArme(it, cat);
    if (issue !== 'intacte') faits.push(faitDObjet(c, objetTenu(it), issue));
    if (issue === 'usee') uids.add(it.uid);
  }
  for (const arme of c.weapons.filter((x) => estUneVraieArme(x) && !objetSourceDeLArme(c, x))) {
    const objet = objetTenu(arme);
    const issue = endommagerLArmeTenue(c, arme, cat);
    if (issue !== 'intacte') faits.push(faitDObjet(c, objet, issue));
  }

  const derivee = armureDerivee(c);
  let mutationUsee = false;
  for (const { loc, pieces: aCetteLoc } of portees) {
    const traitPorteUse = sourcesDuTraitA(c, loc, cat).some((s) => s.portee && s.pa > 0) && userLePADuTrait(c, loc, cat);
    if (traitPorteUse) faits.push(faitDObjet(c, { armure: loc }, 'usee'));
    else if (aCetteLoc.length) continue;
    else if (derivee && userLePADeMutation(c, loc)) {
      mutationUsee = true;
      faits.push(faitDObjet(c, { armure: loc }, 'usee'));
    } else if (userLePADuTrait(c, loc, cat) || (!derivee && userLArmurePlate(c, loc, cat))) {
      faits.push(faitDObjet(c, { armure: loc }, 'usee'));
    }
  }
  if (pieces.size || objets.length || mutationUsee) recomputeLoadout(c, cat);
  return { faits, uids: [...uids] };
}

/** 1 Dégât à l'objet d'arme `it` (LDB 62 l.133, l.260). L'appelant re-dérive les armes tenues. */
function endommagerLObjetArme(it: ItemInstance, cat: Catalogue): 'intacte' | 'epargnee' | 'usee' | 'brisee' {
  if (isUnbreakable(it, cat)) return 'intacte';
  return ignorerLePremierDegat(it, cat) ?? degatALArme(it, cat);
}

/** 1 Dégât à l'arme `it`, qui se brise en dessous d'une arme improvisée. LDB 62 l.133, l.260 */
function degatALArme(it: ItemInstance, cat: Catalogue): 'usee' | 'brisee' {
  const deja = !!it.destroyed;
  if (estFragile(it) || it.improvised || isImprovised({ ...weaponFromItem(it, undefined, undefined, undefined, cat), damageTaken: it.damageTaken ?? 0 }, cat)) it.destroyed = true;
  it.damageTaken = (it.damageTaken ?? 0) + 1;
  return !deja && it.destroyed ? 'brisee' : 'usee';
}

/** LDB 62 l.133, l.260 ; LDB 14 l.153 */
export function endommagerLArmeTenue(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): 'intacte' | 'epargnee' | 'usee' | 'brisee' {
  if (weapon.natural || isUnarmed(weapon)) return 'intacte';
  const it = objetSourceDeLArme(c, weapon);
  if (it) {
    const issue = endommagerLObjetArme(it, cat);
    if (issue !== 'intacte') rederiverLArmeTenue(c, weapon, cat);
    return issue;
  }
  const actif = weapon.uid === undefined ? weapon : (c.weapons ?? []).find((w) => w.uid === weapon.uid) ?? weapon;
  const trait = traitSourceDeLArme(c, weapon);
  if (!trait) return damageWeapon(actif, cat) ? 'usee' : 'intacte';
  if (trait.etatDArme?.lachee) return 'intacte';
  const usee = { ...actif, damageTaken: trait.etatDArme?.damageTaken };
  if (!damageWeapon(usee, cat)) return 'intacte';
  modifierEtatDArmeDuTrait(c, trait).damageTaken = usee.damageTaken;
  actif.damageTaken = usee.damageTaken;
  return 'usee';
}

type UsureDArmure = Extract<GameOp, { op: 'damageArmour' }>;

/** Les Localisations où l'op `visee` userait l'armure de `c` (`armureAUser`). VDM 69 l.269 */
export const armuresAUser = (c: Combatant, visee: UsureDArmure, cat: Catalogue): HitLocation[] => LOCALISATIONS_DE_COUP.filter((loc) => armureAUser(c, visee, cat, undefined, loc));

/** L'armure que l'op `visee` userait chez `c` : l'exemplaire porteur de l'effet, même rangé, sinon la première pièce portée, qui protège
 *  encore une Localisation, sinon, pour le cuir, la Localisation de son armure de Trait, à la seule `lieu` si elle est dite ; `undefined` sans rien à user.
 *  LDB 47 l.236 ; TOS 20 l.9 ; VDM 69 l.269 */
export function armureAUser(c: Combatant, visee: UsureDArmure, cat: Catalogue = catalogueDuProcessus(), exemplaire?: string, lieu = visee.localisation === 'toutes' ? undefined : visee.localisation): { loc: HitLocation; piece?: ItemInstance } | undefined {
  for (const piece of c.items ?? []) {
    if (piece.kind !== 'armor' || (exemplaire === undefined || !visee.objet ? !piece.equipped : piece.uid !== exemplaire)) continue;
    if ((visee.objet ? piece.trappingId !== visee.objet.id : matiereDuGroupe(piece.subType, cat) !== 'leather') || isUnbreakable(pieceEtendue(c.items, piece, cat), cat)) continue;
    const loc = (piece.locs ?? []).find((l) => (lieu === undefined || l === lieu) && armureUtilisableA(piece, l, cat) && paNette(piece, l, cat) > 0);
    if (loc) return { loc, piece };
  }
  if (visee.objet) return undefined;
  const loc = LOCALISATIONS_DE_COUP.find((l) => (lieu === undefined || l === lieu) && sourcesDuTraitA(c, l, cat).some((s) => s.matiere === 'leather' && s.pa > 0));
  return loc ? { loc } : undefined;
}

/** Un objet qu'un sort peut viser, et où il est : l'arme tenue, la pièce d'armure portée, le reste de ses
 *  possessions, au sol, ou un décor de la scène. CRB 071 l.444 ; LDB 47 l.53 */
export interface ObjetVise {
  uid: string;
  label: NomDeDonnee;
  lieu: 'tenu' | 'surLui' | 'sac' | 'auSol' | 'decor';
}
type FiltreDObjet = NonNullable<EntreeDuDataset<'spells'>['cibleObjet']>;

/** L'objet `it` est-il de la nature `visee` : ce que dit sa fiche, un vêtement, ou, `sauvage`, un aliment cueilli ou chassé (`ItemInstance.sauvage`) ?
 *  DSLF 079 l.25 ; LRCC 23 l.399 */
export function deLaNatureVisee(it: Pick<ItemInstance, 'trappingId' | 'sauvage' | 'subType'>, visee: NonNullable<FiltreDObjet['nature']>, cat: Catalogue): boolean {
  if (visee === 'alimentOuVetement' && it.subType === 'vetements-et-accessoires') return true;
  return !!entreeDe('trappings', it.trappingId, cat)?.[visee === 'liquide' ? visee : 'aliment'] && (visee !== 'sauvage' || !!it.sauvage);
}

/** L'objet ou l'arme `it` est-il de la matière que vise un sort, `undefined` les admettant toutes ? Le cuir et la peau sont organiques.
 *  LDB 47 l.236 ; VDM 33 l.96, l.177 */
export function deLaMatiereVisee(it: { matiere?: MatiereDObjet; subType?: ItemInstance['subType'] }, visee: FiltreDObjet['matiere'], cat: Catalogue): boolean {
  const m = it.matiere ?? matiereDuGroupe(it.subType, cat);
  return visee === undefined || (visee === 'nonMetal' ? m !== 'metal' : m === visee || (visee === 'organique' && (m === 'leather' || m === 'peau')));
}

/** Les métaux et les gemmes de l'objet `it` : ceux que nomment sa fiche (`metauxEtGemmes`) et ses Qualités (`capabilities.alliage`), ceux des pièces d'une
 *  bourse, à défaut l'acier d'un objet de métal. LDB 65 l.12 ; ISS 10 l.55 ; DPG 34 l.289 */
export function metauxEtGemmesDe(it: Pick<ItemInstance, 'trappingId' | 'matiere' | 'subType' | 'money'> & { qualities: readonly { id: string }[] }, cat: Catalogue): MetalOuGemme[] {
  const nommes = [
    ...(entreeDe('trappings', it.trappingId, cat)?.metauxEtGemmes ?? []),
    ...it.qualities.flatMap((q) => entreeDe('qualities', q.id, cat)?.capabilities?.alliage ?? []),
    ...(it.money ? [...(it.money.gold ? ['or' as const] : []), ...(it.money.silver ? ['argent' as const] : []), ...(it.money.brass ? ['laiton' as const] : [])] : []),
  ];
  return nommes.length || it.money || !deLaMatiereVisee(it, 'metal', cat) ? [...new Set(nommes)] : ['acier'];
}

/** Ce qu'un objet tient de sa matière, que change sa version métallique (`enVersionMetallique`). ISS 10 l.31-33 */
export const CHAMPS_DE_LA_MATIERE = ['matiere', 'kind', 'subType', 'pa', 'damage', 'reach', 'hands', 'bladed', 'qualities', 'enc'] as const satisfies readonly (keyof ItemInstance)[];
/** Un champ de `CHAMPS_DE_LA_MATIERE`. */
export type ChampDeLaMatiere = (typeof CHAMPS_DE_LA_MATIERE)[number];
/** Ce que l'objet `it` tient de sa matière (`CHAMPS_DE_LA_MATIERE`), pour le lui rendre. ISS 10 l.31-33 */
export const champsDeLaMatiere = (it: Pick<ItemInstance, ChampDeLaMatiere>): Pick<ItemInstance, ChampDeLaMatiere> =>
  tableTotale(CHAMPS_DE_LA_MATIERE, (k) => it[k]) as Pick<ItemInstance, ChampDeLaMatiere>;

/** Ce que l'objet `it` tient de sa version métallique : celle d'une armure est la pièce de sa couverture, de plate si elle avait une matière, sinon de
 *  mailles, la plus proche par ses Qualités ; hors armure, l'objet que sa fiche nomme (`enMetal`), sinon sa matière seule. ISS 10 l.31-33 */
export function enVersionMetallique(it: ItemInstance, resolveTrapping: TrappingResolver | undefined, cat: Catalogue): Partial<Pick<ItemInstance, ChampDeLaMatiere>> {
  if (it.kind !== 'armor') {
    const enMetal = entreeDe('trappings', it.trappingId, cat)?.enMetal;
    const version = enMetal && gabaritDObjet(enMetal.id, resolveTrapping, undefined, cat);
    return { ...(version ? champsDeLaMatiere(version) : {}), matiere: 'metal' };
  }
  const groupes = collectionDuCatalogue('weaponGroups', cat).flatMap((g) => (g.kind === 'armour' && g.matiere === 'metal' ? [{ id: g.id as string, couche: g.couche ?? 0 }] : [])).sort((a, b) => a.couche - b.couche);
  const groupe = garanti(matiereDuGroupe(it.subType, cat) === undefined ? groupes[0] : groupes[groupes.length - 1], it.uid, 'Groupe d’armure métallique');
  const couvre = new Set(it.locs);
  const note = (p: GabaritDObjet): number[] => {
    const communs = (p.locs ?? []).filter((l) => couvre.has(l)).length;
    return [communs ? 1 : 0, communs - (p.locs ?? []).length, communs, (p.qualities ?? []).filter((q) => it.qualities?.some((x) => x.id === q.id)).length - Math.abs((p.qualities?.length ?? 0) - (it.qualities?.length ?? 0))];
  };
  const [piece] = collectionDuCatalogue('trappings', cat)
    .flatMap((f) => (f.subType && 'id' in f.subType && f.subType.id === groupe.id ? [gabaritDObjet(f.id, resolveTrapping, undefined, cat)].flatMap((g) => (g ? [{ g, rang: note(g) }] : [])) : []))
    .sort((a, b) => a.rang.reduce((d, n, i) => d || b.rang[i] - n, 0));
  return { matiere: 'metal', subType: groupe.id, ...(piece ? { pa: piece.g.pa, qualities: piece.g.qualities, enc: piece.g.enc } : {}) };
}

/** Les objets de `c` qu'admet le filtre `vise` d'un sort : tenus, puis portés, puis ses autres possessions, les plus
 *  précieuses d'abord ; les deux bras, ou les deux jambes, sont une seule partie du corps. `encMax` : l'Encombrement que le
 *  lanceur atteint, sans limite avant son jet ; `brises` : les objets détruits aussi. Un contenant pèse ce qu'il pèse vide,
 *  comme un seul objet. La Bourse pleine est de valeur (DSLF 018 l.49). LDB 48 l.421 ; VDM 33 l.84, l.177 ; VDM 51 l.244 ; CRB 071 l.444 */
export function objetsVisables(c: Combatant, vise: FiltreDObjet, cat: Catalogue, { encMax = Infinity, brises = false }: { encMax?: number; brises?: boolean } = {}): ObjetVise[] {
  const parties = (it: ItemInstance): number => new Set((it.locs ?? []).map(critTableKeyFor)).size;
  const duGroupe = (it: { subType?: string }): boolean => vise.groupe === undefined || it.subType === vise.groupe.id;
  const admis = (it: ItemInstance): boolean => duGroupe(it) && (brises || !it.destroyed) && (it.money === undefined || (!!vise.deValeur && toBrass(it.money) > 0)) && !it.horsDuMonde
    && deLaMatiereVisee(it, vise.matiere, cat) && (vise.nature === undefined || deLaNatureVisee(it, vise.nature, cat))
    && (!vise.deValeur || it.money !== undefined || valeurDeLObjet(it, cat) > 0) && (vise.magique === undefined || estMagique(it, cat) === vise.magique) && (vise.enEtat === undefined || it.etat?.id === vise.enEtat.id) && (vise.sousEffet === undefined || !!it.effetsDurables?.includes(vise.sousEffet))
    && (!vise.unePartie || parties(it) <= 1) && encDeLObjet(it, cat) <= encMax;
  const tenus = c.weapons.filter((w) => {
    if (!estUneVraieArme(w) || w.uid === undefined || w.derivedFromItem != null) return false;
    const it = objetSourceDeLArme(c, w);
    return it ? admis(it) : vise.nature === undefined && vise.enEtat === undefined && vise.sousEffet === undefined && duGroupe(w) && !vise.deValeur && deLaMatiereVisee({ matiere: w.matiere }, vise.matiere, cat) && (vise.magique === undefined || estMagique(w, cat) === vise.magique);
  }).map((w): ObjetVise => ({ uid: w.uid!, label: dataLabel(w.label), lieu: 'tenu' }));
  const vus = new Set(tenus.map((o) => o.uid));
  const dOu = (lieu: 'surLui' | 'sac') => (it: ItemInstance): ObjetVise => ({ uid: it.uid, label: dataLabel(it.label), lieu });
  const portees = LOCALISATIONS_DE_COUP.flatMap((loc) => piecesPorteesA(c, loc));
  const portes = [...new Set([...portees, ...(brises ? (c.items ?? []).filter((it) => it.kind === 'armor' && it.equipped) : [])])].filter((it) => admis(it) && !vus.has(it.uid));
  for (const it of portes) vus.add(it.uid);
  const autres = vise.dans === 'tenus' ? [] : (c.items ?? []).filter((it) => admis(it) && !vus.has(it.uid)).sort((a, b) => valeurDeLObjet(b, cat) - valeurDeLObjet(a, cat));
  return [...tenus, ...portes.map(dOu('surLui')), ...autres.map(dOu('sac'))];
}

/** L'objet visé d'office parmi `objets` : l'armure dont la frappe `abat` la cible, sinon le premier. CRB 071 l.444 */
export const objetViseDOffice = (objets: readonly ObjetVise[], abat: boolean): ObjetVise | undefined =>
  (abat ? objets.find((o) => o.lieu === 'surLui') : undefined) ?? objets[0];

/** Détruit l'objet `uid` de `c` : une arme tenue tombe, une pièce d'armure ne protège plus. L'objet reste à l'inventaire,
 *  détruit. CRB 071 l.444 */
export function detruireLObjetVise(c: Combatant, uid: string, cat: Catalogue = catalogueDuProcessus()): FaitDObjet | null {
  const arme = c.weapons.find((w) => w.uid === uid);
  const it = arme ? objetSourceDeLArme(c, arme) : (c.items ?? []).find((i) => i.uid === uid);
  if (!arme && !it) return null;
  const objet = objetTenu(garanti(arme ?? it, uid, 'objet visé'));
  if (it) it.destroyed = true;
  if (arme) lacherLArme(c, arme, cat);
  else recomputeLoadout(c, cat);
  return faitDObjet(c, objet, 'brisee');
}

/** Une unité de l'objet `uid` de `c` se consume ou se détruit, dite dans `a` sous `source` : elle sort (`retirerLesUnites`) ; habitée, elle reste, brisée. VDM 77 l.26, l.29 */
export function consumerLObjet(c: Combatant, uid: string, a: Applique, source: SourceDuFait | undefined, cat: Catalogue): void {
  const brise = c.items?.some((i) => i.uid === uid && i.etat?.esprit !== undefined) ? detruireLObjetVise(c, uid, cat) : null;
  if (brise) a.push(entreeDeFait(c, brise, source));
  else retirerLesUnites(c, { [uid]: 1 }, a, source, cat);
}

/** Les uids de tous les objets de `c` que retient `vise`, hors l'armure portée. VDM 69 l.269 */
export const objetsDissous = (c: Combatant, vise: FiltreDObjet, cat: Catalogue): string[] =>
  objetsVisables(c, vise, cat).flatMap((o) => (o.lieu === 'surLui' ? [] : [o.uid]));

/** Vide les contenants `uids` de `c` de ce qui n'est pas détruit : il tombe (`tombe`), quitte `c` et se rend, ou reste à `c`, en vrac.
 *  VDM 69 l.269 */
export function viderLesContenants(c: Combatant, uids: readonly string[], tombe: boolean, cat: Catalogue): ItemInstance[] {
  const contenu = (c.items ?? []).filter((it) => it.inside !== undefined && uids.includes(it.inside) && !uids.includes(it.uid));
  for (const it of contenu) it.inside = undefined;
  if (!tombe || !contenu.length) return [];
  c.items = c.items!.filter((it) => !contenu.includes(it));
  recomputeLoadout(c, cat);
  return contenu;
}

/** À la seule `lieu` si elle est dite : VDM 69 l.269. LDB 47 l.236 ; TOS 20 l.9 */
export function userLArmure(c: Combatant, visee: UsureDArmure, cat: Catalogue = catalogueDuProcessus(), exemplaire?: string, lieu?: HitLocation): FaitDObjet | null {
  const armure = armureAUser(c, visee, cat, exemplaire, lieu);
  if (!armure) return null;
  const { piece, loc } = armure;
  if (!piece) {
    userLePADuTrait(c, loc, cat, 'leather');
    return faitDObjet(c, { armure: loc }, 'usee');
  }
  const fait = subirLeDommage(c, piece, () => {
    if (!visee.entiere) return endommagerLaPieceA(c, piece, loc, cat);
    piece.usure = tableTotale(piece.locs ?? [], () => paDeLaPiece(piece, cat)); // CCF 06 l.21
    return faitDObjet(c, { armure: loc }, 'usee');
  }, cat);
  recomputeLoadout(c, cat);
  return fait;
}
