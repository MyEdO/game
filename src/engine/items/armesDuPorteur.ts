/**
 * Système d'objets / équipement. Les objets portent les stats des `trappings`
 * (Dégâts, PA, qualités, encombrement). Les armes/armures ACTIVES en combat
 * (`Combatant.weapons` / `armour`) sont DÉRIVÉES de l'équipement via
 * recomputeLoadout : équiper une hache ou une armure change donc le combat.
 */
import type { Combatant, ItemInstance, Weapon, WeaponLoadout, EffectSource, Main, ActiveEffect } from '../types';
import { MAINS, estLigneDeDR, montantDe } from '../types';
import { applyEnchants } from '../weaponDamage';
import { caracDuCombattant, evaluer } from '../formule';
import type { Formula } from '../ops/formules';
import type { OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { cannotWieldTwoHanded, passiveMods } from '../trauma';
import { mutationArmourBonus } from '../corruption';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDuCoeurDe, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../../data/schemas/catalogue/objets';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { messageDApparenceDObjet } from '../../data/schemas/catalogue/apparences';
import type { EntityAppearance } from '../authoringAppearance';
import { partiePerdue } from '../bras';
import { brasDeLaMain, LOCALISATIONS_DE_COUP } from '../localisations';
import { dansLaSousListe } from '../../data/schemas/grammaire/lectures-d-ids';
import { INSTANCIABLE_PAR_ID } from '../../data/schemas/grammaire/sousListes';
import { bouclierSangle, estDefensive, maniementAvecSangle, peutSeSangler } from '../qualities/dispatch';
import { qualitesDArtisanatDe } from '../qualities/craftEconomy';
import { attackModesFor } from '../combatFeatures/dispatch';
import { paDeLaPiece } from '../pieceDArmure';
import { garanti } from '../../lib/garanti';
import { objetsAuMonde } from '../capabilities';
import { isWeaponActive } from '../weaponLoad';
import { ligneDeRegle } from '../reglesChiffrees';
import { applyActiveEffect } from '../effetsActifs';
import { nextEntityId } from '../../lib/entityId';
import type { FabriqueDId } from '../fabriqueDId';
import type { TraitInstance } from '../statEntry';
import { armeSuspendue } from '../suspension';
import { armesDuProfil, profilDArmeDuTrait, uidDeLArmeDuTrait } from '../creatureEquip';
import { synchroniserLesTraitsConferes } from '../traitsConferes';
import { conditionGating } from '../porteeDUnTest';
import { finDEffet, removeActiveEffects } from '../conditions';
import type { RaisonDuRefus } from '../raisonsDuRefus';
import { nomDe } from '../nom';
import { entreeDeFait } from '../faits';
import type { Applique, OpAppliquee } from '../faits';
import { campOf } from '../relations';
import { voieSansProtection } from '../advancement';
import type { InventaireDAuteur } from '../../data/schemas/defs-scenes/scene';
import type { ContexteDeNaissanceDObjet } from './naissance';
import { trappingDuCoeurDuCatalogue, deciderALaNaissance, trappingDuCatalogue } from './naissance';
import { fichePourLeGabarit, gabaritDObjet, gabaritDuCatalogue, instanceDuGabarit, estPorte, gabaritDeLaRef, objetsDuTrapping } from './gabarit';
import type { GabaritDObjet } from './gabarit';
import { seSuperpose, remplaceLArmure, isCapeItem, isWearable, sePorteAReception } from './port';
import { estUnGanteletVerrouille, estUneRetenue, RETENUE, roundsDeRetenue } from './retenue';
import { isUnarmed, weaponIdentity, isShieldItem, damageScore } from './arme';
import { unarmedWeapon, armeNaturelleAccordee } from './mainsNues';
import { estUneArmureDuPorteur } from './dotations';
import type { ContexteDeManiement } from './maniement';
import {
  weaponFromItem,
  requiresCrewedPoste,
  deuxMainsUtilisables,
  casesDeMain,
  loadoutSetSlot,
  activeLoadout,
  profilsAjoutes,
  estUnProfilAjoute,
  newLoadoutId,
  PREFIXE_DE_SET,
  profilDArmeDuGabarit,
} from './lots';
import { mannedPosteWeapon } from './postes';
import { contexteDuPorteur, weaponHands, mainsDuPorteur, maniementDeLaForme, isOffHandEligible } from './maniement';
import type { ProfilDArmePorte } from './profilEffectif';
import { objetAuProfilEffectif } from './profilEffectif';
import { deciderApparencesDesArmes } from './apparence';
import { wornArmourPoints, armureEnVigueur } from './armure';
import { totalEncumbrance } from './charge';
import { canStow } from './contenants';
import type { DotationResolue } from './dotations';
import { fondreLesArmures } from './fonte';
import { refusDOter } from './mecanisme';
import { loadWeapon, mecheAuPlus, munitionDuCoup } from './munitions';
import { tuSi } from '../ruleRefs';

/** Projection des objets possédables de l'inventaire d'auteur, sous `uid(trappingId)`, port et apparence admissible :
 *  la somme qu'il tient sur le premier exemplaire ; son nombre, en unités d'une munition, sinon en exemplaires, chacun
 *  sous `uid(trappingId)-<rang>` après le premier, porté comme lui sans conflit de port (`equipConflicts`), comme une
 *  dotation (`inventaireDesDotations`).
 *  #3684 ; #4257 ; MyEdO/game#5816 */
export function objetsDeLInventaire(
  inventaire: InventaireDAuteur,
  uid: (trappingId: string) => string,
  apparences: EntityAppearance['apparencesObjets'] = {},
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance[] {
  const resoudre = resolveTrapping ?? trappingDuCoeurDuCatalogue(cat);
  return Object.entries(inventaire).flatMap(([id, v]) => {
    const fiche = fichePourLeGabarit(id, resolveTrapping, cat);
    if (!fiche || !dansLaSousListe(INSTANCIABLE_PAR_ID, fiche)) return [];
    const choix = apparences[id];
    const apparence = choix && !messageDApparenceDObjet(id, choix.id, resoudre, cat) ? choix : undefined;
    const gabarit = deciderALaNaissance(gabaritDuCatalogue(fiche), contexte, resoudre, apparence, cat);
    const { count: nombre, money } = typeof v === 'object' ? v : {};
    if (nombre === 0) return [];
    const premier: ItemInstance = { ...instanceDuGabarit(gabarit, uid(id)), equipped: estPorte(v), ...(money ? { money: { ...money } } : {}) };
    if (premier.kind === 'ammo') return [nombre === undefined ? premier : { ...premier, qty: nombre }];
    const exemplaires = [premier];
    for (let k = 2; k <= (nombre ?? 1); k++) {
      const copie: ItemInstance = { ...instanceDuGabarit(gabarit, `${uid(id)}-${k}`), equipped: false };
      copie.equipped = premier.equipped && !equipConflicts({ items: exemplaires }, copie, cat).length;
      exemplaires.push(copie);
    }
    return exemplaires;
  });
}

/** Objets ÉQUIPÉS en conflit de port avec `it` : armure qui ne s'y superpose pas (`seSuperpose`), ou qu'une armure d'une
 *  pièce de l'un remplace chez l'autre, sur ≥1 localisation commune (pas deux justaucorps de cuir l'un sur l'autre), autre cape déjà portée, ou autre contenant au même endroit du corps. Équiper `it` doit
 *  d'abord les retirer (échange façon jeu vidéo). */
export function equipConflicts(
  c: Pick<Combatant, 'items'> & Partial<Pick<Combatant, 'loadouts'>>,
  it: GabaritDObjet & { uid?: string },
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance[] {
  const others = (c.items ?? []).filter((o) => o.uid !== it.uid && o.equipped);
  if (it.kind === 'armor' && it.locs?.length) {
    return others.filter(
      (o) => o.kind === 'armor' && (!(seSuperpose(it, o, cat) || seSuperpose(o, it, cat)) || remplaceLArmure(it, o, cat) || remplaceLArmure(o, it, cat)) && (o.locs ?? []).some((l) => it.locs!.includes(l)),
    );
  }
  if (isCapeItem(it)) return others.filter(isCapeItem);
  if (it.container?.porte) return others.filter((o) => o.container?.porte === it.container!.porte);
  if (peutSeSangler(it, cat)) return others.filter((o) => peutSeSangler(o, cat));
  if (estUnGanteletVerrouille(it)) {
    const { tenus, portes } = ganteletsAuxMains(c, it, cat);
    return portes.slice(0, Math.max(0, tenus + portes.length + 1 - MAINS.length));
  }
  return [];
}

/** Les gantelets verrouillés aux mains de `c`, `sauf` excepté : les portés, et le plus de gantelets que tient l'un de ses
 *  sets (`peutEtreTenu` rend porté et tenu exclusifs). Chacun couvre une main, quel que soit le set pris. AA 55 l.13 */
export function ganteletsAuxMains(
  c: Pick<Combatant, 'items'> & Partial<Pick<Combatant, 'loadouts'>>,
  sauf: { uid?: string } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { tenus: number; portes: ItemInstance[] } {
  const gantelets = (c.items ?? []).filter((g) => g.uid !== sauf?.uid && estUnGanteletVerrouille(g));
  const tenus = (c.loadouts ?? []).map((lo) => MAINS.filter((m) => gantelets.some((g) => g.uid === lo[m] && peutEtreTenu(g, cat))).length);
  return { tenus: Math.max(0, ...tenus), portes: gantelets.filter((g) => g.equipped) };
}

/** Le gantelet verrouillé qui couvre chaque main de `c` : un gantelet tenu couvre sa main, les portés couvrent les mains
 *  restantes, main d'arme d'abord (convention droitier de l'op `disarm`). AA 55 l.13 */
function mainsGantelees(c: Combatant, cat: Catalogue): Map<Main, ItemInstance> {
  const couvertes = new Map<Main, ItemInstance>();
  for (const w of c.weapons) {
    const tenu = (c.items ?? []).find((g) => g.uid === w.uid && estUnGanteletVerrouille(g));
    if (tenu) couvertes.set(w.hand ?? 'main', tenu);
  }
  const { portes } = ganteletsAuxMains(c, undefined, cat);
  let suivant = 0;
  for (const main of MAINS) if (!couvertes.has(main) && suivant < portes.length) couvertes.set(main, portes[suivant++]);
  return couvertes;
}

/** Le gantelet verrouillé de `c` retient-il `tenue` ? Sur retenue, `a` reçoit le fait `effet` de l'op posée (`testMod`, ou `charDRBonus` en DR),
 *  sans durée : `lierLaRetenue` la fixe après coup. Un second évènement pendant la retenue la lève, sa fin dite à `a`, et rend
 *  `false`.
 *  AA 55 l.15 */
export function ganteletRetient(c: Combatant, tenue: Weapon, a: Applique, cat: Catalogue = catalogueDuProcessus()): boolean {
  const couvertes = mainsGantelees(c, cat);
  const gantelet = (tenue.hands === 2 ? MAINS : [tenue.hand ?? 'main']).map((m) => couvertes.get(m)).find((g) => g != null);
  if (!gantelet) return false;
  const main = tenue.hand ?? 'main';
  const source: EffectSource = tuSi(gantelet.nomTu !== undefined, { kind: 'objet', id: garanti(gantelet.trappingId, gantelet.uid, 'gantelet verrouillé sans trapping') });
  const courante = (c.activeEffects ?? []).find((e) => estUneRetenue(e, cat) && e.testModHand === main);
  if (courante) {
    const portes: Applique = [];
    const echus = removeActiveEffects(c, (e) => e === courante, portes, cat);
    a.push(...echus.map((e) => finDEffet(c, e)), ...portes);
    return false;
  }
  const testModChar = tenue.type === 'distance' ? 'capacite-de-tir' : 'capacite-de-combat';
  const ligne = garanti(ligneDeRegle(RETENUE, 'retenue', undefined, cat), RETENUE, 'rangée en vigueur de la retenue');
  const retenue: ActiveEffect = {
    label: gantelet.label, bonus: 0, duration: { scale: 'rounds', left: roundsDeRetenue(cat) },
    ...(estLigneDeDR(ligne) ? { testModDR: ligne.dr } : { testMod: montantDe(ligne) }),
    testModChar, testModHand: main, source,
  };
  applyActiveEffect(c, retenue, a, cat);
  const op: OpAppliquee = estLigneDeDR(ligne)
    ? { op: 'charDRBonus', characteristic: testModChar, bonus: ligne.dr }
    : { op: 'testMod', amount: montantDe(ligne), characteristic: testModChar, weaponHand: main };
  a.push(entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op, valeur: 1 }, { entite: source }));
  return true;
}

/** La clé d'une INSTANCE de trait : son id, sa provenance (`TraitInstance.src`) et son argument. Deux instances d'un
 *  même trait ne la partagent que si rien ne les distingue. #2907 */
export function cleDInstanceDeTrait(t: Pick<TraitInstance, 'id' | 'src' | 'arg'>): string {
  return [t.id, t.src ? `${t.src.kind}:${t.src.id}` : null, t.arg ?? null].filter((x) => x != null).join('@');
}

/** L'uid qu'une arme dérivée de la source de clé `cle` prend dans la liste d'armes `armes` d'un porteur : `cle`,
 *  départagée par `nextEntityId` sur les uids déjà pris. Le même d'une dérivation à l'autre tant que sa source
 *  demeure. PUR. #2907 */
export function uidDArme(cle: string, armes: readonly Pick<Weapon, 'uid'>[]): string {
  const pris = new Set(armes.flatMap((w) => (w.uid == null ? [] : [w.uid])));
  return pris.has(cle) ? nextEntityId(cle, pris) : cle;
}

/** Une VRAIE arme tenue : ni attaque NATURELLE (`Weapon.natural`), ni Mains nues (`isUnarmed`). */
export function estUneVraieArme(w: Weapon): boolean {
  return !w.natural && !isUnarmed(w);
}

/** Une arme de statbloc, sans latéralité propre (`hands` à son défaut), se tient à deux quand sa forme dessinée est lourde. */
const tenueParSaForme = (w: Weapon, cat: Catalogue): boolean =>
  w.trappingId === undefined && w.shape !== undefined && maniementDeLaForme(w.shape.id, cat) === 'lourde2m';

/** Une arme tenue : à sa main, de ses mains. */
export type ArmeTenue = { arme: Weapon; hand: Main; mains: 1 | 2 };

/** Les armes tenues, chacune à sa main, et le surplus, chacun dans l'ordre relatif de `weapons` : la seule attribution
 *  des mains. Les mains explicites passent d'abord ; une arme naturelle ou les mains nues (`estUneVraieArme`) ne
 *  réservent aucune main ; une seconde arme sans main explicite ne se tient que Défensive ou avec `deuxArmes`, l'usage
 *  de ses deux armes. */
export function mainsDesArmes(weapons: readonly Weapon[], maniement: ContexteDeManiement, cat: Catalogue, deuxArmes = false): { tenues: ArmeTenue[]; surplus: Weapon[] } {
  const libres = new Set<Main>(MAINS);
  const tenues: (ArmeTenue & { position: number })[] = [];
  const surplus: { position: number; arme: Weapon }[] = [];
  /** Seul de son set, un bouclier est à la main principale ; il la cède à l'arme que son porteur a sans l'y ranger. */
  const cedeLaMain = (w: Weapon) => isShieldItem(w) && w.hand === 'main' && weapons.some((a) => a.hand === undefined && !isShieldItem(a) && estUneVraieArme(a));
  const priorites = weapons.map((w, position) => ({ w, position })).sort((a, b) => Number(a.w.hand === undefined) - Number(b.w.hand === undefined));
  for (const { w, position } of priorites) {
    const mains = tenueParSaForme(w, cat) ? 2 : weaponHands(w, maniement, cat);
    const vraie = estUneVraieArme(w);
    const hand = (cedeLaMain(w) ? undefined : w.hand) ?? (isShieldItem(w) ? 'secondaire' : !vraie || libres.has('main') ? 'main' : 'secondaire');
    if (!vraie) { tenues.push({ position, arme: w, hand, mains }); continue; }
    const seconde = hand === 'secondaire' && w.hand === undefined && !isShieldItem(w) && !estDefensive(w, cat);
    if (!libres.has(hand) || (mains === 2 && libres.size !== 2) || (seconde && !deuxArmes)) { surplus.push({ position, arme: w }); continue; }
    tenues.push({ position, arme: w, hand, mains });
    libres.delete(hand);
    if (mains === 2) libres.clear();
  }
  const parPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
  return { tenues: tenues.sort(parPosition).map(({ arme, hand, mains }) => ({ arme, hand, mains })), surplus: surplus.sort(parPosition).map((s) => s.arme) };
}

/** La vraie arme que `c` tient de la main `main`, une arme à deux mains comprise. */
export const armeDeLaMain = (c: Pick<Combatant, 'weapons'>, main: Main): Weapon | undefined =>
  (c.weapons ?? []).find((w) => estUneVraieArme(w) && w.derivedFromItem == null && (w.hands === 2 || (w.hand === 'secondaire') === (main === 'secondaire')));

/** Le combattant tient-il une VRAIE arme (`estUneVraieArme`) ? */
export function tientUneArme(weapons: Weapon[]): boolean {
  return weapons.some(estUneVraieArme);
}

/** Mains nues (`LDB 62 l.28`) du combattant qui PERD son arme (`lacherLArme`) ou dont le set n'en tient
 *  aucune (`recomputeLoadout`). `tenue` : le prédicat, évalué par l'appelant sur les armes TENUES. */
export function mainsNuesSiDesarme(c: Combatant, weapons: Weapon[], tenue: boolean = tientUneArme(weapons), cat: Catalogue = catalogueDuProcessus()): void {
  if (!tenue && !weapons.some(isUnarmed)) weapons.push(mainsNuesDe(c, cat));
}

/** Les Mains nues de `c`, sous les altérations qu'il porte (`armesAlterees`). LDB 62 l.28 ; HEPG 29 l.11 */
export const mainsNuesDe = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon => armesAlterees(c, [unarmedWeapon(undefined, cat)], cat)[0];

/** Une de ces ops altère-t-elle les armes du porteur, ou lui prête-t-elle un Trait, qui en porte (`synchroniserLesTraitsConferes`) ? */
const altereLesArmes = (ops: readonly OpPassive[] | undefined): boolean => !!ops?.some((o) => o.op === 'augmentWeapon' || o.op === 'grantTrait' || (o.op === 'suspendreLObjet' && !!o.enMain));

/** Le Talent `talentId` altère-t-il les armes ou les Traits de qui le possède ? */
export const talentAltereLesArmes = (talentId: string, cat: Catalogue): boolean => altereLesArmes(entreeDe('talents', talentId, cat)?.passive);

/** Poser ou retirer l'effet `e` change-t-il les armes du porteur, à re-dériver (`recomputeLoadout`) ? */
export const effetChangeLesArmes = (e: Pick<ActiveEffect, 'naturalWeapon' | 'passive' | 'grantedTalent'>, cat: Catalogue): boolean =>
  !!e.naturalWeapon || altereLesArmes(e.passive) || (!!e.grantedTalent && talentAltereLesArmes(e.grantedTalent.talentId, cat));

/** Les armes `armes` de `c` sous les `augmentWeapon` passifs qu'il porte (`passiveMods`) : chacun altère l'arme qu'il
 *  nomme (`arme`) ou de la forme qu'il exige (`requiresWeapon`), toute arme sans l'un ni l'autre. HEPG 29 l.11 */
export function armesAlterees(c: Combatant, armes: Weapon[], cat: Catalogue): Weapon[] {
  const ops = passiveMods(c, cat).flatMap(({ op }) => (op.op === 'augmentWeapon' ? [op] : []));
  if (!ops.length) return armes;
  const valeur = (f: Formula): number => evaluer<unknown>(f, caracDuCombattant(c, cat), () => 0, undefined, undefined, undefined, undefined, cat);
  return armes.map((w) => applyEnchants(w, ops
    .filter((o) => (!o.armes || o.armes.some((id) => id === weaponIdentity(w))) && (!o.requiresWeapon || o.requiresWeapon.some((id) => id === w.shape?.id)))
    .map(({ damage, damageBonus, severiteDesCritiques, ...o }) => ({ ...o, ...(damage != null ? { damage: valeur(damage) } : {}), ...(damageBonus != null ? { damageBonus: valeur(damageBonus) } : {}), ...(severiteDesCritiques != null ? { severiteDesCritiques: valeur(severiteDesCritiques) } : {}) }))));
}

/** Objet qu'un slot `main`/`secondaire` d'un set désigne par `uid`, s'il peut y être : présent dans l'inventaire,
 *  non DÉTRUIT (LDB 14/62), hors contenant (`inside`), arme de mêlée ou à distance, sans Équipe
 *  (`requiresCrewedPoste`, ADE II 29 l.124). Lu par l'amorce des sets (`ensureDefaultLoadout`), leur auto-élagage,
 *  les mains du set actif (`recomputeLoadout`) et les armes RANGÉES d'un combattant (`armesRangees`). */
export function objetDeSlot(c: Combatant, uid: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): ItemInstance | undefined {
  return uid == null ? undefined : (c.items ?? []).find((i) => i.uid === uid && peutEtreTenu(i, cat) && !refusDeProtection(c, i, cat));
}

/** Le refus que `c` oppose à la protection `it` : sa voie lui interdit armure et bouclier (`voieSansProtection`), ou un
 *  statut porté lui interdit toute armure ou celle des Localisations de la pièce (`gating.armure`). DPG 20 l.231-237 ; EDOC 084 l.64, l.70 */
export function refusDeProtection(c: Combatant, it: ItemInstance, cat: Catalogue): RaisonDuRefus | null {
  const armure = estUneArmureDuPorteur(it);
  const par = armure || isShieldItem(it) ? voieSansProtection(c, cat) : undefined;
  if (par) return { motif: 'protectionInterdite', qui: nomDe(c), par };
  const interdite = armure ? conditionGating(c, cat).armuresInterdites.find(({ lieux }) => !lieux || lieux.some((l) => it.locs?.includes(l))) : undefined;
  if (!interdite) return null;
  const { lieux, source } = interdite;
  return lieux ? { motif: 'armureInterditeLa', qui: nomDe(c), lieux: [...lieux], source } : { motif: 'armureInterdite', qui: nomDe(c), source };
}

/** Les armes RANGÉES de `c` : les objets de ses sets (`objetDeSlot`) qu'il ne tient pas (`isWeaponActive`). Un objet
 *  porté au fourreau n'est pas manié : aucun veto de maniement. */
export function armesRangees(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon[] {
  const maniement: ContexteDeManiement = { mounted: !!c.mountId };
  const uids = new Set((c.loadouts ?? []).flatMap((lo) => [lo.main, lo.secondaire]));
  return [...uids].filter((uid) => !isWeaponActive(c, uid)).flatMap((uid) => {
    const it = objetDeSlot(c, uid, cat);
    return it ? [weaponFromItem(it, undefined, maniement, undefined, cat)] : [];
  });
}

/** L'objet peut-il occuper un slot de set (`objetDeSlot`) : non détruit, hors contenant, dans le monde, non porté sur le corps, arme de
 *  mêlée ou à distance, sans Équipe. LDB 14 ; LDB 62 ; ADE II 29 l.124 ; AA 55 l.13 */
export const peutEtreTenu = (i: GabaritDObjet, cat: Catalogue = catalogueDuProcessus()): boolean =>
  !i.destroyed && !i.inside && !i.horsDuMonde && !(i.equipped && isWearable(i, cat)) && (i.kind === 'melee' || i.kind === 'distance') && !requiresCrewedPoste(i, cat);

/** Ajoute à `weapons` les armes de `c` qu'aucun de ses objets ne porte : `profil`, celles de ses Traits
 *  (`armesDuProfil`), puis les armes naturelles de ses mutations et de ses effets actifs, et la pièce du poste qu'il sert
 *  en chef. Une arme à deux mains du profil n'y entre que pour qui a l'usage de ses deux mains (`deuxMainsUtilisables`). LDB 18 l.261 */
export function ajouterLesArmesSansObjet(c: Combatant, weapons: Weapon[], profil: readonly Weapon[], cat: Catalogue): void {
  weapons.push(...profil.filter((w) => !estUneVraieArme(w) || w.hands !== 2 || deuxMainsUtilisables(c, cat)));
  for (const mutation of c.mutations ?? []) for (const op of mutation.passive ?? []) {
    if (op.op !== 'grantNaturalWeapon') continue;
    const flat = typeof op.damage === 'number' ? op.damage : 0;
    weapons.push({
      hand: 'main',
      ...armeNaturelleAccordee(op, flat, {
        uid: uidDArme(`nat-${mutation.id}`, weapons),
        source: { kind: 'mutation', id: mutation.id },
      }),
    });
  }
  // LDB 43 l.164 ; LDB 48 l.29
  for (const e of c.activeEffects ?? []) {
    if (e.naturalWeapon) weapons.push({ ...e.naturalWeapon, hand: 'main' });
  }
  // MDG 54-70
  if (c.mannedPoste && c.mannedPoste.crewIds?.[0] === c.id) {
    const w = mannedPosteWeapon(c, c.mannedPoste, cat);
    if (w) weapons.push(w);
  }
}

/** Traits d'arme de fiche de `c` dont l'objet est porté, par uid d'objet. PUR. */
function armesDeFicheDe(c: Combatant): Map<string, TraitInstance> {
  const portees = new Set((c.items ?? []).map((i) => i.uid));
  const armes = new Map<string, TraitInstance>();
  for (const t of c.traits ?? []) {
    const uid = uidDeLArmeDuTrait(t);
    if (uid && portees.has(uid)) armes.set(uid, t);
  }
  return armes;
}

/** Armes que le set `lo` donne à son porteur `c`, actif ou non : main d'abord, puis secondaire. PUR. LDB 18 l.261 */
export function armesDuSet(c: Combatant, lo: WeaponLoadout, cat: Catalogue = catalogueDuProcessus()): Weapon[] {
  const armesDeFiche = armesDeFicheDe(c);
  // `uneSeuleMain` : l'autre main tient un objet ; l'amputation (LDB 18 l.261) en laisse une seule aussi.
  const toWeapon = (it: ItemInstance, hand: Main, uneSeuleMain = false): Weapon | null => {
    if (armeSuspendue(c, it.uid)) return null;
    const ctx = contexteDuPorteur(c, it, uneSeuleMain || cannotWieldTwoHanded(c, cat), cat);
    if (weaponHands(it, ctx, cat) === 2 && !deuxMainsUtilisables(c, cat)) return null;
    const t = armesDeFiche.get(it.uid);
    return weaponFromItem(it, hand, ctx, t && profilDArmeDuTrait(t, cat), cat);
  };
  const cases = casesDeMain(c, cat);
  const mainIt = cases.main ? objetDeSlot(c, lo.main, cat) : undefined;
  const offIt = cases.secondaire ? objetDeSlot(c, lo.secondaire, cat) : undefined;
  const mainW = mainIt ? toWeapon(mainIt, 'main', !!offIt) : null;
  const offW = mainW?.hands !== 2 && offIt ? toWeapon(offIt, 'secondaire') : null;
  return [mainW, offW].filter((w): w is Weapon => w != null);
}

/** Les mains du set après une éventuelle prise en main, y compris d'un objet hors inventaire ou rangé.
 *  `loadoutSetSlot` travaille sur une copie de la panoplie et de l'objet. CRB 087 l.38 */
export function setCompatibleAvecSangle(
  c: Combatant, lo: WeaponLoadout, cat: Catalogue, prise?: { main: Main; objet: ItemInstance },
): boolean {
  const sangle = bouclierSangle(c, cat);
  if (!sangle) return true;
  const futur = { ...lo };
  const porteur = { ...c, loadouts: [futur], ...(prise && { items: [...(c.items ?? []).filter((i) => i.uid !== prise.objet.uid), { ...prise.objet }] }) };
  if (prise) {
    loadoutSetSlot(porteur, futur.id, prise.main, prise.objet.uid, cat);
  }
  return maniementAvecSangle({ ...porteur, weapons: armesDuSet(porteur, futur, cat) }, sangle, cat);
}

/** L'arme que l'objet `i` est aussi (`derivedWeapon`) : son profil propre, ou celui de l'arme du catalogue qu'il vaut. */
export function armeDeriveeDe(i: Pick<ItemInstance, 'derivedWeapon'>, cat: Catalogue): Weapon | undefined {
  const { derivedWeapon: derivee } = i;
  if (!derivee || !('id' in derivee)) return derivee;
  return profilDArmeDuGabarit(garanti(gabaritDObjet(derivee.id, undefined, undefined, cat), derivee.id, 'arme dérivée du catalogue'), cat);
}

/** Recalcule armes actives, PA des pièces et des mutations, et encombrement depuis leurs sources. #3684, #3693 */
export function recomputeLoadout(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  const items = c.items ?? [];
  if (c.traits) {
    const portees = new Set(items.map((i) => i.uid));
    c.traits = c.traits.filter((t) => {
      const uid = uidDeLArmeDuTrait(t);
      return !uid || portees.has(uid);
    });
  }
  for (const i of items) if (i.equipped && refusDeProtection(c, i, cat)) i.equipped = false;
  const armesDeFiche = armesDeFicheDe(c);
  const profilDe = (it: ItemInstance): ProfilDArmePorte | undefined => {
    const t = armesDeFiche.get(it.uid);
    return t && profilDArmeDuTrait(t, cat);
  };
  // Auto-prune : un slot dont l'objet ne peut plus y être (`objetDeSlot`) est vidé, sur TOUS les loadouts.
  const slotDead = (uid?: string) => uid != null && !objetDeSlot(c, uid, cat);
  for (const lo of c.loadouts ?? []) {
    if (slotDead(lo.main)) lo.main = undefined;
    if (slotDead(lo.secondaire)) lo.secondaire = undefined;
  }

  // UN SEUL modèle : tout combattant porteur d'armes passe par un loadout (auto-généré si absent).
  if (!activeLoadout(c)) ensureDefaultLoadout(c, cat);
  const lo = activeLoadout(c);
  // Pas de resync `it.equipped` sur les ARMES : « équipé » d'une arme = « tenue dans ce set actif », ce que
  // `c.weapons` (dérivé ici) exprime déjà → les lecteurs passent par `isWeaponActive`. `it.equipped` ne sert
  // qu'au port (`isWearable`).
  const weapons: Weapon[] = lo ? armesDuSet(c, lo, cat) : [];
  // Le SET ACTIF tient-il une arme ? (mesuré ICI : seules les armes issues des slots main/secondaire comptent —
  // les armes naturelles/dérivées/de poste ajoutées plus bas ne « désarment » ni n'« arment » un set.)
  const setHoldsWeapon = tientUneArme(weapons);
  const tenues = new Map(weapons.map((w) => [w.uid, w]));
  for (const w of tenues.values()) weapons.push(...profilsAjoutes(w, cat));

  // LDB 73 l.19 ; LDB 60 l.50
  const mainsPerdues = MAINS.filter((m) => c.traumas?.some((t) => t.location === brasDeLaMain(m) && partiePerdue(t, cat) === 'main'));
  for (const i of items) {
    if (i.destroyed) continue;
    const tenue = tenues.get(i.uid);
    const dw = tenue || i.equipped ? armeDeriveeDe(i, cat) : undefined;
    if (!dw) continue;
    // AA 62 l.11, l.40 ; CRB 086 l.64
    if (tenue) {
      weapons.push({
        ...applyEnchants(dw, i.enchants ?? []),
        uid: uidDArme(`${i.uid}-arme`, weapons),
        label: `${tenue.label} (${dw.label})`, hands: tenue.hands, hand: tenue.hand, derivedFromItem: i.uid,
        qualities: [...dw.qualities, ...qualitesDArtisanatDe(i, cat).map((q) => q.instance)], ...(i.sizeFor ? { sizeFor: i.sizeFor } : {}),
        ...(i.damageTaken ? { damageTaken: i.damageTaken } : {}),
        ...(i.trappingId ? { source: { kind: 'objet' as const, id: i.trappingId } } : {}),
      });
      continue;
    }
    const remplacee = i.prosthesisTraining && mainsPerdues.shift();
    const objet: ItemInstance = {
      ...i, ...dw, trappingId: undefined, kind: dw.type, qualities: [...dw.qualities, ...i.qualities],
      ...(i.shape ? { shape: i.shape } : {}), // #5409
      damageTaken: i.damageTaken, uid: uidDArme(`${i.uid}-arme`, weapons), // #2907
    };
    weapons.push({
      ...weaponFromItem(objet, remplacee ?? 'main', undefined, profilDe(i), cat),
      derivedFromItem: i.uid,
      ...(i.trappingId ? { source: tuSi(i.nomTu !== undefined, { kind: 'objet' as const, id: i.trappingId }) } : {}),
    });
  }
  const profil = armesDuProfil(c.traits ?? [], c.size, cat, weapons);
  deciderApparencesDesArmes(trappingDuCatalogue(cat), profil, c.appearanceOverride, c.creatureId, undefined, cat);
  ajouterLesArmesSansObjet(c, weapons, profil, cat);
  const profilTientUneArme = tientUneArme(profil.filter((w) => weapons.includes(w)));

  weapons.splice(0, weapons.length, ...armesAlterees(c, weapons, cat));
  // LDB 62 l.28 · LDB 85 l.31 · #1348
  mainsNuesSiDesarme(c, weapons, setHoldsWeapon || profilTientUneArme, cat);

  const armour = wornArmourPoints(items, undefined, cat);
  // LDB 19
  for (const loc of LOCALISATIONS_DE_COUP) armour[loc] += mutationArmourBonus(c, loc);

  c.weapons = weapons;
  c.armour = armour;
  synchroniserLesTraitsConferes(c, cat);
  c.encumbrance = totalEncumbrance(c, cat);
}

/** AA 04 l.7, l.11 ; AA 48 l.53 */
export function armementDuPorteurVariable(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const set = activeLoadout(c);
  return (c.items ?? []).some((it) => {
    if (it.kind !== 'melee' && it.kind !== 'distance') return false;
    if (set && set.main !== it.uid && set.secondaire !== it.uid) return false;
    const variante = entreeDuCoeurDe('trappings', it.trappingId, cat)?.variants?.some((v) =>
      v.when.rule === 'combat-aa-armement' && (v.qualities !== undefined || v.damage !== undefined || v.manieAussi !== undefined));
    return variante || entreeDuCoeurDe('weaponGroups', groupeDeLArme(it, cat), cat)?.variants?.some((v) =>
      v.when.rule === 'combat-aa-armement' && v.manieAussi !== undefined);
  });
}

/** Le porteur reprojeté `c`, ses Traits conférés rapprochés de ce qu'il porte et tient. Mute et rend `c`. */
function avecLesTraitsConferes(c: Combatant, cat: Catalogue): Combatant {
  synchroniserLesTraitsConferes(c, cat);
  return c;
}

/** Rejoue les mains du set sans recréer les instances que le porteur détient. AA 04 l.7, l.11 ; AA 48 l.53 */
export function porteurAvecArmementEffectif(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant {
  if (!armementDuPorteurVariable(c, cat)) return c;
  const calcul = { ...c, loadouts: c.loadouts?.map((set) => ({ ...set })) };
  recomputeLoadout(calcul, cat);
  const objetsPortes = new Set((c.items ?? []).map((it) => it.uid));
  const enMain = calcul.weapons.filter((w) => (w.uid != null && objetsPortes.has(w.uid)) || estUnProfilAjoute(w, calcul.weapons));
  const synthetiques = c.weapons.filter((w) => (w.uid == null || !objetsPortes.has(w.uid)) && !isUnarmed(w) && !estUnProfilAjoute(w, c.weapons));
  const mainsNues = calcul.weapons.find(isUnarmed);
  return avecLesTraitsConferes({
    ...c,
    weapons: [...enMain, ...synthetiques, ...(mainsNues ? [c.weapons.find(isUnarmed) ?? mainsNues] : [])],
    ...(!c.loadouts?.length ? { loadouts: calcul.loadouts, activeLoadoutId: calcul.activeLoadoutId } : {}),
  }, cat);
}

/** Le porteur `c` sous les règles optionnelles d'équipement : ses armures (`armuresSousLesRegles`), ses PA
 *  re-dérivés, puis son armement (`porteurAvecArmementEffectif`) ; `c` quand rien ne change. #4208 ; AA 04 l.7 */
export function porteurALEquipementEffectif(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const avant = c.items ?? [];
  const items = armuresSousLesRegles(avant, cat);
  if (items === avant) return porteurAvecArmementEffectif(c, cat);
  const calcul: Combatant = { ...c, items, loadouts: c.loadouts?.map((set) => ({ ...set })) };
  recomputeLoadout(calcul, cat);
  return porteurAvecArmementEffectif(avecLesTraitsConferes({ ...c, items, armour: calcul.armour, encumbrance: calcul.encumbrance }, cat), cat);
}

/** Génère les DEUX sets d'armes par défaut d'un héros qui n'en a pas, parmi ses objets qui peuvent occuper
 *  un slot (`objetDeSlot`, seul filtre) : le 1er = meilleure arme de mêlée, un bouclier à défaut de toute autre, et sous une arme à 1 main un
 *  bouclier en secondaire, sinon une arme éligible (`isOffHandEligible`) Défensive, ou toute autre s'il attaque de ses
 *  deux armes (`attackModesFor`) ; le 2nd = 1re arme à distance (sinon vide) et, sous elle éligible à la paire et tenue
 *  à 1 main, une autre arme à distance éligible en secondaire à la même condition. Sans aucune arme, un seul set, vide.
 *  LDB 14 l.134-138 ; LDB 10 l.763-769
 *  Chaque arme restante nommée par le profil reçoit son propre set. Idempotent. */
export function ensureDefaultLoadout(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  if (c.loadouts?.length) return;
  const set1: WeaponLoadout = { id: newLoadoutId(c) };
  const sangle = bouclierSangle(c, cat);
  const items = (c.items ?? []).filter((i) => objetDeSlot(c, i.uid, cat) === i
    && (!sangle || setCompatibleAvecSangle(c, { ...set1, main: i.uid }, cat)));
  const melee = items.filter((i) => i.kind === 'melee');
  const ranged = items.filter((i) => i.kind === 'distance');
  const deSesDeuxArmes = attackModesFor(c, cat).includes('dual-wield');

  if (melee.length) {
    const horsBouclier = melee.filter((i) => !isShieldItem(i));
    const main = (horsBouclier.length ? horsBouclier : [...melee]).sort((a, b) => damageScore(objetAuProfilEffectif(b, cat).damage) - damageScore(objetAuProfilEffectif(a, cat).damage))[0];
    set1.main = main.uid;
    if (mainsDuPorteur(c, main, undefined, cat) === 1) {
      const secondaires = items.filter((i) => i.uid !== main.uid && isOffHandEligible(i, cat, sangle));
      set1.secondaire = (secondaires.find(isShieldItem) ?? secondaires.find((i) => estDefensive(i, cat)) ?? (deSesDeuxArmes ? secondaires[0] : undefined))?.uid;
    }
  }
  const tir = ranged[0];
  const set2: WeaponLoadout = { id: nextEntityId(PREFIXE_DE_SET, [set1.id]), main: tir?.uid };
  if (tir && deSesDeuxArmes && mainsDuPorteur(c, tir, undefined, cat) === 1 && isOffHandEligible(tir, cat)) {
    const secondaire = ranged.find((i) => i.uid !== tir.uid && isOffHandEligible(i, cat, sangle));
    if (secondaire) set2.secondaire = secondaire.uid;
  }
  c.loadouts = set1.main || set2.main ? [set1, set2] : [set1];
  c.activeLoadoutId = (set1.main ? set1 : set2.main ? set2 : set1).id;

  const armesDeFiche = new Set(c.traits?.map(uidDeLArmeDuTrait));
  const dejaEnSet = new Set([set1.main, set1.secondaire, set2.main, set2.secondaire]);
  for (const arme of items) {
    if (armesDeFiche.has(arme.uid) && !dejaEnSet.has(arme.uid)) {
      c.loadouts.push({ id: newLoadoutId(c), main: arme.uid });
    }
  }
}

/** Donne son set à chaque arme de `c` qu'aucun de ses sets ne tient. LDB 14 l.136 */
export function panoplierChaqueArme(c: Combatant, cat: Catalogue): void {
  for (const { uid } of c.items ?? []) {
    if (objetDeSlot(c, uid, cat) && !c.loadouts?.some((set) => set.main === uid || set.secondaire === uid)) c.loadouts = [...c.loadouts ?? [], { id: newLoadoutId(c), main: uid }];
  }
}

/** L'inventaire de dotations à compte résolu, sans tirage : une ref `{id}` à stats devient un objet ; son `n`
 *  donne la quantité d'une munition, sinon autant d'objets, comme l'achat (`merchantFlow`). `idNeuf` forge
 *  l'uid de chaque objet (#2907). Un objet dont la ref dit la `place` naît dans le dernier contenant de ce nom, de ce lot
 *  sinon de `porteur`, s'il y tient (`canStow`), et n'est porté qu'hors de lui. LDB 06 l.238-252 ; LDB 64 */
export function inventaireDesDotations(
  dotations: readonly DotationResolue[],
  idNeuf: FabriqueDId,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  porteur: Pick<Combatant, 'items'> = {},
): ItemInstance[] {
  const items: ItemInstance[] = [];
  for (const { ref, n, valeur } of dotations) {
    const objet = (): ItemInstance | null => {
      const g = gabaritDeLaRef(ref, resolveTrapping, contexte, cat);
      return g ? { ...instanceDuGabarit(g, idNeuf('it')), ...(valeur ? { valeurDeMarche: { ...valeur } } : {}) } : null;
    };
    const naitre = (it: ItemInstance): void => {
      const tous = [...(porteur.items ?? []), ...items];
      const contenants = ref.place && !('type' in ref.place) ? objetsDuTrapping({ items: tous }, ref.place.id) : [];
      const contenant = contenants[contenants.length - 1];
      if (contenant && canStow({ items: tous }, it, contenant.uid, cat)) it.inside = contenant.uid;
      items.push(it);
    };
    const it = objet();
    if (!it) continue;
    if (it.kind === 'ammo') {
      if (n != null) it.qty = n;
      naitre(it);
      continue;
    }
    naitre(it);
    for (let i = 1; i < (n ?? 1); i++) naitre(garanti(objet(), ref.id, 'unité de dotation'));
  }
  // LDB 63 l.58, l.72
  porterLesArmures({ items }, items.filter((it) => !it.inside && estUneArmureDuPorteur(it)), cat);
  // LDB 61 l.21
  for (const it of items) if (it.kind !== 'armor' && !it.inside && sePorteAReception(it) && !equipConflicts({ items }, it, cat).length) it.equipped = true;
  return items;
}

/** Porte chaque armure de `candidates` sans conflit de port chez `tenant` (`equipConflicts`), meilleure PA d'abord.
 *  LDB 63 l.58, l.72 */
function porterLesArmures(tenant: Pick<Combatant, 'items'>, candidates: readonly ItemInstance[], cat: Catalogue): void {
  for (const a of [...candidates].sort((x, y) => paDeLaPiece(y, cat) - paDeLaPiece(x, cat))) if (!equipConflicts(tenant, a, cat).length) a.equipped = true;
}

/** Les objets `items`, leurs armures sous les règles en vigueur : chaque pièce sous sa fiche (`armureEnVigueur`), les pièces
 *  fondues dans leur armure d'une pièce (`fondreLesArmures`), et les armures portées reportées (`porterLesArmures`) quand
 *  deux ne se superposent plus. Idempotente ; même référence quand rien ne change. LDB 63 l.58, l.72, l.93-101 ;
 *  ADE3 25 l.52-64 ; ADE3 26 l.5-33 */
export function armuresSousLesRegles(items: readonly ItemInstance[], cat: Catalogue = catalogueDuProcessus()): readonly ItemInstance[] {
  const auMonde = objetsAuMonde({ items });
  if (auMonde.length < items.length) {
    const sous = armuresSousLesRegles(auMonde, cat);
    return sous === auMonde ? items : [...sous, ...items.filter((i) => i.horsDuMonde)];
  }
  const enVigueur = items.map((i) => armureEnVigueur(i, cat));
  const fondues = fondreLesArmures(enVigueur.some((it, k) => it !== items[k]) ? enVigueur : items, cat);
  const portees = new Set(fondues.filter((i) => i.equipped && estUneArmureDuPorteur(i)));
  if (![...portees].some((p) => equipConflicts({ items: fondues }, p, cat).length)) return fondues;
  const resultat = fondues.map((i) => (portees.has(i) && !refusDOter(i, cat) ? { ...i, equipped: false } : i));
  porterLesArmures({ items: resultat }, resultat.filter((_, k) => portees.has(fondues[k])), cat);
  return resultat;
}

/** Entrée en rencontre : CHARGE chaque arme à distance de `c`, tenue ou rangée (`armesRangees`). Une arme servie en
 *  poste n'en est pas : sa pièce suit `serveChef`. Mute en place. #6095 */
export function chargerLesArmesDuCombattant(
  resolveTrapping: TrappingResolver,
  c: Combatant,
  cat: Catalogue = catalogueDuProcessus(),
): void {
  for (const arme of [...c.weapons, ...armesRangees(c, cat)]) {
    // AA 64 l.13
    if (arme.type === 'distance' && !mecheAuPlus(munitionDuCoup(resolveTrapping, c, arme, cat), cat)) loadWeapon(resolveTrapping, c, arme, undefined, cat);
  }
}
