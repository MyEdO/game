/**
 * CE QUE PORTE UN COMBATTANT (#2972 J5, #3253, #3456) : un autre producteur des `Portee` d'une composition
 * (`porteeDeComposition`), lu sur son état : sa race de rendu, sa tête, ses armes tenues puis rangées, ses objets
 * équipés qui revêtent des pièces, son armure (`armuresDuCombattant`), chacun par le seul assembleur d'objet
 * (`porteesDesObjets`), sa tenue, son emblème et sa palette ; ou, véhicule ou engin, sa fiche, son
 * empreinte, son cap, sa palette et les pièces de ses postes à un bord (`vehiculeDuCombattant`, #2987).
 */
import type { Combatant, FireArc, HitLocation, Weapon } from '../../engine/types';
import type { Dir8 } from '../../geometry/dir8';
import { LOCALISATIONS_DE_COUP } from '../../engine/types';
import { localisationsDeLoc } from '../../engine/classementDeTrait';
import { factionDe } from '../../engine/groups';
import { priestCult } from '../../engine/canauxDeMagie';
import { apparencesCandidates, formeResolue } from '../../engine/items/apparence';
import type { EntityAppearance } from '../../engine/authoringAppearance';
import { isShieldItem } from '../../engine/items/arme';
import { estUneVraieArme } from '../../engine/items/armesDuPorteur';
import { weaponHands } from '../../engine/items/maniement';
import { armourPhysiqueAt, sommeDesPA, sourcesDuTraitA } from '../../engine/armourBypass';
import { findTierEntry } from '../../engine/tables';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { piecesDeLObjet, tenueDeLaCarriere } from '../../data/schemas/catalogue/garde-robe';
import type { CorpsId } from '../../data/schemas/defs/apparence/garde-robe';
import { couleurTiree } from '../../data/schemas/catalogue/creation';
import type { Couleurs } from '../../data/schemas/grammaire/valeurs/objets';
import { sexeDuPorteur } from '../../data/schemas/catalogue/libelles';
import { planDeLEspece } from '../../data/schemas/catalogue/planDeBestiaire';
import { maniementDeLaForme } from '../../engine/items/maniement';
import type { Maniement } from '../../data/schemas/grammaire/valeurs/enums';
import { armesDuCombattant, emblemeDe } from '../equipementDessine';
import { definitionDeVehicule } from './cleDElement';
import {
  emplacementsDeRangement,
  facteursDeComposition,
  groupeDArmureDe,
  coiffuresDeLaTenue,
  porteesDeLaTenue,
  porteesDesObjets,
  sansLesPiecesMasquees,
  teinteDeLObjet,
  type ObjetPorte,
  type Portee,
  type PorteeDeComposition,
} from './composition';
import { dessinDeLaPiece, emblemeDuPorteur, ligneDeGardeRobe, paletteDesCouleurs, pieceRacine, type EmblemeResolu, type LigneDeGardeRobe } from './gardeRobe';
import { footprintN } from '../monde/footprint';
import { profilDuPorteur } from '../../engine/statblock';
import { hullNavalTraits } from '../../engine/navalTraits';
import { isObjet } from '../../engine/structures';

/** L'apparence d'auteur de `c` : celle de sa créature, sous la sienne (`appearanceOverride`), dont la tenue de métier retire
 *  l'habit de cette créature. */
const apparenceDAuteur = (c: Combatant, cat: Catalogue): EntityAppearance => {
  const { habit, ...creature } = entreeDe('creatures', c.creatureId, cat)?.appearance ?? {}, sienne = c.appearanceOverride;
  return { ...creature, ...(habit && !sienne?.tenue ? { habit } : {}), ...sienne };
};

/** Le plan de l'espèce que montre `c` : celle que nomme son apparence, sinon la sienne. VDM 82 l.112-179 */
const planMontre = (c: Combatant, cat: Catalogue) => planDeLEspece(c.appearanceOverride?.species ?? c.species, cat);

/** La race de rendu de `c` : celle que nomme son auteur (`rendu`), sinon sa tenue `tenue`, sinon celle du plan de son espèce (`planMontre`) ; aucune
 *  si l'espèce n'y porte pas la base humanoïde. */
const raceDeRendu = (c: Combatant, tenue: LigneDeGardeRobe<'tenue'> | undefined, cat: Catalogue) => entreeDe('raceAppearance', (apparenceDAuteur(c, cat).rendu ?? tenue?.rendu)?.id ?? planMontre(c, cat)?.race?.id, cat);

/** La forme du corps d'un combattant, lue du plan de son espèce (#5410) : son échelle d'art, et le corps de la
 *  garde-robe qu'il porte, s'il n'a pas la base humanoïde (#6433) ; d'un objet, le corps de son id (#7418). */
export interface FormeDuCombattant {
  readonly echelle: number;
  readonly corps?: { readonly id: CorpsId } & Pick<PorteeDeComposition, 'palette'>;
}

/** La forme du corps de `c` (`FormeDuCombattant`) ; `null` si son espèce n'a aucun plan ou y est omise, ou si la
 *  garde-robe n'a pas le corps de l'objet qu'il est. */
export function formeDuCombattant(c: Combatant, cat: Catalogue = catalogueDuProcessus()): FormeDuCombattant | null {
  if (isObjet(c)) {
    const corps = ligneDeGardeRobe('corps', c.creatureId, cat);
    return corps ? { echelle: 1, corps: { id: corps.id } } : null;
  }
  const plan = planMontre(c, cat);
  if (plan?.echelle === undefined) return null;
  const echelle = plan.echelle;
  if (plan.corps === undefined) return { echelle };
  return { echelle, corps: { id: plan.corps.id, ...paletteDuCombattant(c, undefined, undefined, cat) } };
}

type GroupeDArmure = Extract<EntreeDuDataset<'weaponGroups'>, { kind: 'armour' }>;

/** Le Groupe d'armure dont l'armure de statbloc a `pa` PA : son palier atteint (`findTierEntry`), le schéma de
 *  `weaponGroups.json` en exigeant un au seuil 0 (#2948). */
function groupeDuPalier(pa: number, cat: Catalogue): GroupeDArmure {
  const paliers = collectionDuCatalogue('weaponGroups', cat)
    .filter((g): g is GroupeDArmure & { seuil: number } => g.kind === 'armour' && g.seuil !== undefined);
  return findTierEntry(paliers, pa)!;
}

/** La teinte d'un objet (`teinteDeLObjet`), à étaler dans son `ObjetPorte`. */
const saTeinte = (o: { teinte?: string; subType?: string }, cat: Catalogue): Pick<ObjetPorte, 'teinte'> => {
  const teinte = teinteDeLObjet(o, cat);
  return teinte ? { teinte } : {};
};

/** Le rangement de l'arme rangée `w` de `c` : celui que son porteur a choisi (`ItemInstance.rangement`), sinon, sans
 *  trapping, le premier de sa forme (`emplacementsDeRangement`). #5409 #3441 */
function rangementDe(c: Combatant, w: Weapon, cat: Catalogue): Pick<ObjetPorte, 'rangement'> {
  const forme = w.trappingId === undefined ? formeResolue(w, cat) : undefined;
  const choisi = w.uid === undefined ? undefined : c.items?.find((i) => i.uid === w.uid)?.rangement;
  const rangement = choisi ?? (forme === undefined ? undefined : emplacementsDeRangement(forme, cat)[0]);
  return rangement ? { rangement } : {};
}

/** Un objet de l'armure : l'objet porté et la couche de son Groupe, -1 sans Groupe d'armure. */
type Armure = { objet: ObjetPorte; couche: number };

/** L'armure `o` couvrant `locs` : son Groupe d'armure (`subType`) et sa teinte (`teinteDeLObjet`). */
function armureDeLObjet(o: { nom: string; trappingId?: string; subType?: string; teinte?: string }, locs: readonly HitLocation[], cat: Catalogue): Armure {
  const groupe = groupeDArmureDe(o.subType, cat);
  return {
    objet: { nom: o.nom, trappingId: o.trappingId, candidats: [], locs, ...(groupe ? { groupeDArmure: groupe.id } : {}), ...saTeinte(o, cat) },
    couche: groupe?.couche ?? -1,
  };
}

/** Les armures équipées de `c` qui revêtent des pièces, hors ses armes, chacune sur ses localisations. */
const armuresEquipees = (c: Combatant, armes: ReadonlySet<string>, cat: Catalogue): Armure[] =>
  (c.items ?? [])
    .filter((i) => i.equipped && i.kind === 'armor' && !armes.has(i.uid) && piecesDeLObjet(i.trappingId, i.locs, cat).length > 0)
    .map((i) => armureDeLObjet({ ...i, nom: i.trappingId ?? i.label }, i.locs ?? localisationsDeLoc(entreeDe('trappings', i.trappingId, cat)?.localisation), cat));

/** Les pièces que le profil de `c` (`profilDuPorteur`) décrit par son Trait Armure (`decritLeTraitArmure`) et qui revêtent
 *  des pièces, chacune sur les localisations de son trapping. HCVM p.265 ; LDB 84 l.7 */
const armuresDecritesParLeTrait = (c: Combatant, cat: Catalogue): Armure[] =>
  (profilDuPorteur(c.porteurDeFiche, cat)?.trappings ?? []).flatMap((r) => {
    const t = 'decritLeTraitArmure' in r ? entreeDe('trappings', r.id, cat) : undefined;
    return t && piecesDeLObjet(t.id, undefined, cat).length > 0
      ? [armureDeLObjet({ nom: t.id, trappingId: t.id, subType: t.subType?.id }, localisationsDeLoc(t.localisation), cat)]
      : [];
  });

/** L'armure de statbloc est-elle portée : comme le déclare l'apparence d'auteur, sinon celle de sa créature
 *  (`armurePortee`, #774) ; sans déclaration, quand son Trait Armure est porté (`SourceDArmure.portee`). LDB 85 l.39 */
const armureDeStatblocPortee = (c: Combatant, cat: Catalogue): boolean =>
  c.appearanceOverride?.armurePortee ?? entreeDe('creatures', c.creatureId, cat)?.appearance?.armurePortee ?? LOCALISATIONS_DE_COUP.some((loc) => sourcesDuTraitA(c, loc, cat).some((s) => s.portee));

/** L'armure de statbloc portée regroupe ses Localisations par palier de PA nets. #774 */
function armureDeStatbloc(c: Combatant, cat: Catalogue): Armure[] {
  if (!armureDeStatblocPortee(c, cat)) return [];
  const parGroupe = new Map<GroupeDArmure, HitLocation[]>();
  for (const loc of LOCALISATIONS_DE_COUP) {
    const duTrait = sourcesDuTraitA(c, loc, cat);
    const pa = duTrait.length ? sommeDesPA(duTrait.filter((s) => s.matiere !== 'peau')) : armourPhysiqueAt(c, loc, cat);
    if (pa <= 0) continue;
    const groupe = groupeDuPalier(pa, cat);
    parGroupe.set(groupe, [...(parGroupe.get(groupe) ?? []), loc]);
  }
  return [...parGroupe].map(([groupe, locs]) => ({ objet: { nom: groupe.label, candidats: [], locs, groupeDArmure: groupe.id, ...(groupe.teinte ? { teinte: groupe.teinte.id } : {}) }, couche: groupe.couche }));
}

/** L'armure de `c` : ses armures équipées qui revêtent des pièces, sinon les pièces que son profil décrit par son Trait
 *  Armure, sinon son armure de statbloc portée ; de la couche la plus haute à la plus basse, pour qu'une pièce que
 *  revêtent deux armures soit celle du dessus. */
function armuresDuCombattant(c: Combatant, armes: ReadonlySet<string>, cat: Catalogue): ObjetPorte[] {
  let armures = armuresEquipees(c, armes, cat);
  if (!armures.length) armures = armuresDecritesParLeTrait(c, cat);
  if (!armures.length) armures = armureDeStatbloc(c, cat);
  return armures.sort((a, b) => b.couche - a.couche).map((a) => a.objet);
}

/** `portees` où chaque pièce n'est portée qu'une fois, à sa première occurrence (par sa pièce racine, `cle.racine`). */
function uneFoisParPiece(portees: readonly Portee[]): Portee[] {
  const vues = new Set<string>();
  return portees.filter(({ cle }) => {
    if (cle.champ !== 'piece') return true;
    const racine = cle.racine ?? cle.id;
    if (vues.has(racine)) return false;
    vues.add(racine);
    return true;
  });
}

/** Le rôle dans le couvre-chef de l'emplacement de la pièce portée, lu sur sa pièce racine. */
function couvreChefDeLaPiece({ cle }: Portee, cat: Catalogue) {
  if (cle.champ !== 'piece') return undefined;
  const emplacement = pieceRacine(cle.id, cat)?.emplacement;
  return ligneDeGardeRobe('emplacement', emplacement?.id, cat)?.couvreChef;
}

/** La pièce portée occupe-t-elle la tête : une pièce d'armure qui la couvre (`localisations`), ou un couvre-chef principal. */
function occupeLaTete(portee: Portee, cat: Catalogue): boolean {
  return (portee.cle.champ === 'piece' && pieceRacine(portee.cle.id, cat)?.localisations?.includes('tete') === true) || couvreChefDeLaPiece(portee, cat) === 'principal';
}

/** Les couleurs que `c` a tirées (`HeroDetails`), au nuancier de leur rangée (#5415) : ses cheveux, et la première de ses
 *  couleurs d'yeux, la palette n'ayant qu'un emplacement `yeux`. LDB 06 l.400, l.428-452 */
export function couleursTirees(c: Pick<Combatant, 'details'>, cat: Catalogue): Couleurs {
  const cheveux = couleurTiree('cheveux', c.details?.cheveux, cat);
  const yeux = couleurTiree('yeux', c.details?.yeux?.[0], cat);
  return { ...(cheveux ? { cheveux } : {}), ...(yeux ? { yeux } : {}) };
}

/** La palette de `c` (`paletteDesCouleurs`) : les couleurs de sa `race` de rendu (#4379), chacune remplacée par celle qu'il
 *  a tirée (`couleursTirees`), puis par celle de sa tenue, de la livrée de sa faction, de sa créature et de son apparence d'auteur (`appearanceOverride`). */
const paletteDuCombattant = (
  c: Combatant,
  race: EntreeDuDataset<'raceAppearance'> | undefined,
  tenue: LigneDeGardeRobe<'tenue'> | undefined,
  cat: Catalogue,
): Pick<PorteeDeComposition, 'palette'> =>
  paletteDesCouleurs({ ...race?.couleurs, ...couleursTirees(c, cat), ...tenue?.couleurs, ...entreeDe('factions', factionDe(c), cat)?.livree, ...entreeDe('creatures', c.creatureId, cat)?.appearance?.couleurs, ...c.appearanceOverride?.couleurs }, cat);

/** Les formes de la tête de `c` : celles de chacune de ses Mutations, lues au catalogue par son id (#4413), au plus fort
 *  des poids qui nomment une même forme ; absentes si aucune n'en donne. */
function formesDeTeteDuCombattant(c: Combatant, cat: Catalogue): Pick<PorteeDeComposition, 'formesDeTete'> {
  const formes: NonNullable<PorteeDeComposition['formesDeTete']> = {};
  for (const m of c.mutations ?? []) {
    for (const [nom, poids] of Object.entries(entreeDe('mutations', m.id, cat)?.formesDeTete ?? {}) as [keyof typeof formes, number][]) formes[nom] = Math.max(formes[nom] ?? 0, poids);
  }
  return Object.keys(formes).length ? { formesDeTete: formes } : {};
}

/** Les maniements des formes qui tirent sans frapper. */
const DE_TIR: ReadonlySet<Maniement | undefined> = new Set<Maniement>(['arc', 'arbalete', 'arme_feu', 'fronde']);
/** Les maniements dont la forme occupe les deux mains. */
const A_DEUX_MAINS: ReadonlySet<Maniement | undefined> = new Set<Maniement>(['lourde2m', 'hampe', 'arc', 'arbalete']);

/** L'arme `w` sous la forme que son métier lui donne (`arme` de la tenue `tenue`), tenue à deux mains si cette forme est lourde
 *  (`maniementDeLaForme`) : une arme dont personne n'a choisi la forme, ou que sa seule classe a choisie (`classes`), si c'est une arme
 *  simple et cette forme de celles qui frappent, une arme de statbloc à la forme commune, ou une arme de même racine ; elle-même sinon, ou si la forme se tient à deux
 *  mains (`A_DEUX_MAINS`) et qu'un bouclier tient l'autre (`auBouclier`). */
function armeDuMetier(w: Weapon, tenue: LigneDeGardeRobe<'tenue'> | undefined, auBouclier: boolean, cat: Catalogue): Weapon {
  const libre = w.apparence === undefined || entreeDe('apparences', w.apparence, cat)?.classes !== undefined;
  const forme = libre ? entreeDe('apparences', tenue?.arme?.id, cat) : undefined, racine = forme?.shape?.id ?? forme?.id;
  const simple = w.shape?.id === entreeDe('trappings', 'arme-simple', cat)?.shape?.id && (w.trappingId === undefined || entreeDe('trappings', w.trappingId, cat)?.formChoices !== undefined);
  const maniement = racine && maniementDeLaForme(racine, cat) || undefined;
  if (!forme || !racine || !(w.shape?.id === racine || (simple && !DE_TIR.has(maniement)))) return w;
  return auBouclier && A_DEUX_MAINS.has(maniement) ? w : { ...w, shape: { id: racine }, apparence: forme.id, ...(maniement === 'lourde2m' ? { hands: 2 } : {}) };
}

/** Ce que porte `c`, ses armes au poing (`auPoing`) ou toutes rangées, `null` si son espèce n'a aucune race de rendu (#2993) : sa tête, ses armes tenues puis rangées,
 *  ses objets équipés qui revêtent des pièces (`piecesDeLObjet`), son armure (`armuresDuCombattant`), puis la tenue
 *  que son engagement a fixée (`Appearance.tenue`), sinon son `habit` d'auteur, sinon celle de sa faction pour sa carrière (`tenues`), sinon celle de
 *  sa carrière, à défaut celle que nomme son auteur, et de son culte, chaque pièce sous la variante qu'en porte cette tenue (`variantesPieces`, #6434), hors les pièces qu'elle masque (`sansLesPiecesMasquees`). Une pièce n'est portée qu'une fois, par le premier qui la revêt, et le couvre-chef de
 *  la tenue cède devant une pièce portée, masque appliqué, qui occupe la tête (`occupeLaTete`), sauf son ornement si cette pièce offre un cimier. Son emblème est celui du porteur (`emblemeDe`), sinon celui de sa tenue. Les formes de la tête viennent des Mutations. */
export function porteeDuCombattant(c: Combatant, cat: Catalogue = catalogueDuProcessus(), auPoing = true): PorteeDeComposition | null {
  const tenuesDeLaFaction: Readonly<Partial<Record<string, { id: string }>>> = entreeDe('factions', factionDe(c), cat)?.tenues ?? {};
  const dAuteur = apparenceDAuteur(c, cat), carriere = c.career ?? dAuteur.tenue;
  const tenue = ligneDeGardeRobe('tenue', c.appearance?.tenue ?? dAuteur.habit?.id ?? tenuesDeLaFaction[carriere ?? '']?.id, cat)
    ?? tenueDeLaCarriere(carriere, priestCult(c, cat), cat);
  const race = raceDeRendu(c, tenue, cat);
  if (!race) return null;
  const tete = ligneDeGardeRobe('tete', race.id, cat);
  const duMetier = new Set<Weapon>(), auBouclier = c.weapons?.some(isShieldItem) ?? false;
  const lues = armesDuCombattant({ ...c, weapons: c.weapons?.map((w) => { const arme = armeDuMetier(w, tenue, auBouclier, cat); if (arme !== w) duMetier.add(arme); return arme; }) }, cat);
  const variantes = tenue?.variantesPieces, piecesDeTenue = tenue ? porteesDeLaTenue(tenue.id, variantes, cat) : [];
  /** Ce que l'habit de son auteur lui met en main gauche l'emporte sur la seconde arme de son jeu d'armes. */
  const cedee = (t: (typeof lues.tenues)[number]) => dAuteur.habit?.id === tenue?.id && t.hand === 'secondaire' && !isShieldItem(t.arme) && piecesDeTenue.some(({ point }) => point === 'main_libre');
  const quittees = auPoing ? lues.tenues.filter(cedee) : lues.tenues;
  const { tenues, rangees } = { tenues: lues.tenues.filter((t) => !quittees.includes(t)), rangees: [...quittees.map((t) => t.arme), ...lues.rangees] };
  const armes = new Set([...tenues.map((t) => t.arme), ...rangees].flatMap((w) => (w.uid ? [w.uid] : [])));
  const armures = armuresDuCombattant(c, armes, cat);
  /** Les formes des armes tenues que son métier a choisies, et celles qu'il tient des deux mains : la même arme ne se range pas en plus sur lui. */
  const formesTenues: ReadonlySet<string | undefined> = new Set(tenues.flatMap(({ arme, mains }) => (mains === 2 || duMetier.has(arme) ? [arme.shape?.id] : [])));
  /** Une arme rangée que son métier changerait en celle qu'il tient garde sa forme. */
  const rangee = (w: Weapon): Weapon => { const arme = armeDuMetier(w, tenue, auBouclier, cat); return formesTenues.has(arme.shape?.id) ? w : arme; };
  const objets: ObjetPorte[] = [
    ...tenues.filter(({ arme }) => estUneVraieArme(arme)).map(({ arme, hand, mains }) => ({ nom: arme.trappingId ?? arme.label, trappingId: arme.trappingId, candidats: apparencesCandidates(arme, cat), prise: hand, mains, ...saTeinte(arme, cat) })),
    ...rangees.filter((w) => estUneVraieArme(w) && !formesTenues.has(w.shape?.id)).map(rangee).map((w) => ({ nom: w.trappingId ?? w.label, trappingId: w.trappingId, candidats: apparencesCandidates(w, cat), mains: weaponHands(w, undefined, cat), ...rangementDe(c, w, cat), ...saTeinte(w, cat) })),
    ...(c.items ?? [])
      .filter((i) => i.equipped && i.kind !== 'armor' && !armes.has(i.uid) && i.trappingId !== undefined && piecesDeLObjet(i.trappingId, undefined, cat).length > 0)
      .map((i) => ({ nom: i.trappingId!, trappingId: i.trappingId, candidats: [], ...saTeinte(i, cat) })),
    ...armures,
  ];
  const { portees: apportees, rapport } = porteesDesObjets(objets, variantes, cat);
  const portees = sansLesPiecesMasquees(apportees, tenue);
  const sex = sexeDuPorteur(c, cat) ?? 'M'; // #3253
  const { build, stature } = apparenceDAuteur(c, cat);
  const teteOccupee = portees.some((p) => occupeLaTete(p, cat));
  const offreUnCimier = portees.some(({ cle }) => cle.champ === 'piece' && dessinDeLaPiece(cle, cat).points?.cimier !== undefined);
  const embleme = emblemeDe(c, cat) ?? emblemeDuPorteur(tenue?.embleme, cat);
  return {
    portees: sansLesPiecesMasquees(uneFoisParPiece([
      ...(tete ? [{ cle: { champ: 'tete', id: tete.id }, label: tete.label } satisfies Portee] : []),
      ...coiffuresDeLaTenue(tenue, race, sex, cat),
      ...portees,
      ...piecesDeTenue.filter((p) => { const role = couvreChefDeLaPiece(p, cat); return !teteOccupee || role === undefined || (role === 'ornement' && offreUnCimier); }),
    ]), tenue),
    rapport,
    ...(embleme ? { embleme } : {}),
    ...(build === undefined ? {} : { build }),
    ...(stature === undefined ? {} : { stature }),
    ...paletteDuCombattant(c, race, tenue, cat),
    ...formesDeTeteDuCombattant(c, cat),
    facteurs: facteursDeComposition(undefined, race, undefined, cat),
    sex,
  };
}

/** La pièce d'un poste à un bord d'un véhicule (`Combatant.postes`, MDG 54-58) : l'id de sa fiche (`item.trappingId`), son
 *  bord et sa teinte (`teinteDeLObjet`). */
export interface PosteDuVehicule {
  readonly definition: string;
  readonly bord: FireArc;
  readonly teinte?: string;
}

/** Un véhicule ou un engin de siège au combat : l'id de sa fiche, que nomme la clé `definition` d'un élément 3D
 *  `vehicule`, le côté N de son empreinte (`footprintN`), sa taille, son cap (`Jeu.facing`, le nord sans cap, comme au
 *  combat), la palette de son apparence d'auteur, les pièces de ses postes à un bord, dans leur ordre, et les
 *  Améliorations de sa coque (`hullNavalTraits`, MDG 56), sans ses Traits, et son emblème (`emblemeDe`), que reçoivent
 *  les surfaces `blason` de son élément, ses voiles et son pavillon. Un
 *  engin de siège a sa taille réelle ; une coque remplit son empreinte, sa taille réelle à terre étant le plateau de son
 *  pont (arbitrage de Clément du 2026-11-08, #2987). */
export interface VehiculeDuCombattant extends Pick<PorteeDeComposition, 'palette'> {
  readonly definition: string;
  readonly empreinte: number;
  readonly taille: 'reelle' | 'empreinte';
  readonly cap: Dir8;
  readonly postes: readonly PosteDuVehicule[];
  readonly ameliorations: readonly string[];
  readonly embleme?: EmblemeResolu;
}

/** Le véhicule que `c`, au cap `cap`, est, si sa fiche est une coque ou un engin de siège (#2987),
 *  sinon `null`. */
export function vehiculeDuCombattant(c: Combatant, cap: Dir8 | undefined, cat: Catalogue = catalogueDuProcessus()): VehiculeDuCombattant | null {
  if (c.creatureId === undefined) return null;
  const fiche = definitionDeVehicule(c.creatureId, cat);
  if (!fiche) return null;
  const postes = (c.postes ?? []).flatMap(({ item, side }) => (side && item.trappingId ? [{ definition: item.trappingId, bord: side, ...saTeinte(item, cat) }] : []));
  const taille = 'hull' in fiche && fiche.hull ? 'empreinte' : 'reelle';
  const ameliorations = hullNavalTraits(c, cat).flatMap(({ id }) => (entreeDe('navalTraits', id, cat)?.kind === 'amelioration' ? [id] : []));
  const embleme = emblemeDe(c, cat);
  return { definition: c.creatureId, empreinte: footprintN(c), taille, cap: cap ?? 'N', ...paletteDuCombattant(c, undefined, undefined, cat), postes, ameliorations, ...(embleme ? { embleme } : {}) };
}
