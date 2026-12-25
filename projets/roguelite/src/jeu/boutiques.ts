/**
 * La forge et l'hospice : équipement, potions et remèdes.
 */
import {
  refusDUsage,
  refusEmplacementDeMain,
  qualitesDesPieces,
  gesteDeLObjet,
  gesteDeLaMain,
  gesteDePrendreLaPanoplie,
  articleDuCatalogue,
  armureRapideDe,
  DISPONIBILITES,
  drPerdusSousLesPieces,
  encombrementDesPieces,
  equipConflicts,
  gabaritDObjet,
  isWearable,
  leDieuReprouveLePort,
  maniement,
  objetsEnRayon,
  progression,
  protectionDesPieces,
  tenableEnMainSecondaire,
  achatALEchoppe,
  opsSurUnMembre,
  prixDAchat,
  humanizeRefus,
  refusDuMontant,
  fromBrass,
  toBrass,
  unitesDeLObjet,
  unitesDuTrapping,
  HAMEAU,
  type ArticleDuCatalogue,
  type Catalogue,
  type Echoppe,
  type Geste,
  type GabaritDObjet,
  type ItemInstance,
  type Money,
  type ObjetEnRayon,
  type Qualite,
} from '../noyau';

import {
  ARMES_DE_LA_FORGE,
  ARMURES_DE_LA_FORGE,
  ECHELLE_DES_PRIX,
  GROUPE_DES_REMEDES,
  GROUPES_SANS_COMPETENCE,
  MAIN_SECONDAIRE,
  MUNITIONS,
  REMEDES_DE_L_HOSPICE,
  VIVRES_DU_DEPART,
  disponibilitesDuPalier,
  type ArmureDeLaForge,
  type GroupeDeLaForge,
} from './valeurs';
import { PartieDuRoguelite, Heros } from './etat';
import { enRuine } from './village';
import { auComptoir, auNoyau, heros, jouerDesGestes } from './outils';
import { constater, FAIT } from './quete';

/** Le prix de l'objet `id` au hameau : son prix d'achat au marchand du noyau, à l'échelle des prix du hameau
 *  (`prixDAchat`). */
const prixAuHameau = (id: string): Money => prixDAchat(id, ECHELLE_DES_PRIX)!;

/** Où se tient une arme : une main du set de mêlée, ou le set de tir (une arme à distance). */
export type Tenue = 'main' | 'secondaire' | 'tir';
const enMainSecondaire = (a: ArticleDuCatalogue, id: string): boolean =>
  !!a.bouclier || MAIN_SECONDAIRE.armes.has(id) || (MAIN_SECONDAIRE.groupes.has(a.groupe ?? '') && (a.mains ?? 1) === 1);
const tenueDe = (a: ArticleDuCatalogue, id: string): Tenue => (enMainSecondaire(a, id) ? 'secondaire' : a.categorie === 'distance' ? 'tir' : 'main');
/** Un objet en vente : ce que le catalogue en dit, son prix au hameau (`prixAuHameau`), et où il se tient (arme). */
export interface Article extends ArticleDuCatalogue { id: string; prix: Money; tenue: Tenue }
export const article = (id: string): Article => { const a = articleDuCatalogue(id); return { ...a, id, prix: prixAuHameau(id), tenue: tenueDe(a, id) }; };

/** Les objets `ids` que le catalogue vend (`objetsEnRayon`), rangés par Disponibilité puis par prix. */
const rayon = (ids: readonly string[]): ObjetEnRayon[] =>
  objetsEnRayon().filter((o) => ids.includes(o.id)).sort((a, b) => DISPONIBILITES.indexOf(a.disponibilite) - DISPONIBILITES.indexOf(b.disponibilite) || toBrass(prixAuHameau(a.id)) - toBrass(prixAuHameau(b.id)));
/** Les rayons se lisent à l'appel, sous le catalogue de la partie branchée : l'offre suit son cœur (#6981). */
const rayonDeLaForge = (): ObjetEnRayon[] => rayon(Object.values(ARMES_DE_LA_FORGE).flat());
const rayonDeLHospice = (): ObjetEnRayon[] => rayon(REMEDES_DE_L_HOSPICE);
/** Les potions et remèdes du catalogue que l'hospice reconnaît au sac d'un héros, vendus ou non. */
const remedes = (): Set<string> => new Set(objetsEnRayon().filter((o) => o.consommable && articleDuCatalogue(o.id).groupe === GROUPE_DES_REMEDES).map((o) => o.id));
/** Les objets du rayon `r` de Disponibilité ouverte au palier `palier`. */
const auPalier = (r: readonly ObjetEnRayon[], palier: number): string[] => {
  const ouvertes = disponibilitesDuPalier(palier);
  return r.filter((o) => ouvertes.includes(o.disponibilite)).map((o) => o.id);
};
/** Le héros manie-t-il l'arme `id` : un Groupe proposé à tous (`GROUPES_SANS_COMPETENCE`), ou que couvre pleinement
 *  (`maniement`) une Compétence de Corps à corps ou de Projectiles de sa fiche ou de sa carrière (`progression`). */
function manie(h: Pick<Heros, 'c'>, id: string, cat: Catalogue): boolean {
  if (GROUPES_SANS_COMPETENCE.has(articleDuCatalogue(id).groupe as GroupeDeLaForge)) return true;
  const deCarriere = progression(h.c, cat).competences.filter((k) => k.ref.id === 'corps-a-corps' || k.ref.id === 'projectiles');
  const skills = [...h.c.skills, ...deCarriere.filter((k) => !h.c.skills.some((s) => s.id === k.ref.id && s.spec === k.ref.spec)).map((k) => ({ ...k.ref, characteristic: k.ref.id === 'projectiles' ? 'capacite-de-tir' as const : 'capacite-de-combat' as const, advances: 0 }))];
  return maniement({ ...h.c, skills }, id, cat).maitrise;
}
/** Les armes que la forge vend au héros `h` à son palier : celles qu'il manie (`manie`), hors celles que son dieu
 *  réprouve (`leDieuReprouveLePort`). LDB 40 l.25-31 */
export const armesEnVente = (e: PartieDuRoguelite, h: Pick<Heros, 'c'>): Article[] => auPalier(rayonDeLaForge(), e.niveaux.forge)
  .filter((id) => manie(h, id, e.etat.catalogue) && !leDieuReprouveLePort(h.c, gabaritDObjet(id)!, e.etat.catalogue)).map(article);

/** Les armures d'une pièce que le héros porte (`armureRapideDe`). */
const armuresRapidesPortees = (h: Pick<Heros, 'c'>): ItemInstance[] =>
  (h.c.items ?? []).filter((i) => i.kind === 'armor' && i.equipped && !!i.trappingId && armureRapideDe(i.trappingId) === i.trappingId);
/** Les armures que le héros garde en revêtant `neuve` : celles d'une pièce qu'il porte sans conflit de couche avec elle
 *  (`equipConflicts`), une armure Flexible sous une autre qui ne l'est pas ; le reste de son armure est laissé au forgeron.
 *  LDB 63 l.74 ; CRB 087 l.26 ; MyEdO/game#4208 */
function gardeesSous(h: Pick<Heros, 'c'>, neuve: GabaritDObjet): ItemInstance[] {
  const portees = armuresRapidesPortees(h);
  const conflits = new Set(equipConflicts({ items: portees }, neuve).map((i) => i.uid));
  return portees.filter((i) => !conflits.has(i.uid));
}
/** Une armure en vente (`ARMURES_DE_LA_FORGE`) : son prix, et ce que le héros porterait l'ayant revêtue sur ce qu'il garde
 *  (`gardeesSous`) : son Encombrement (`encombrementDesPieces`), ses PA par zone (`protectionDesPieces`) et ses qualités,
 *  Défauts et pénalités de port totales compris (`qualitesDesPieces`, LDB 63). */
export interface ArmureEnVente { id: ArmureDeLaForge; label: string; prix: Money; enc: number; pa: { zone: string; pa: number }[]; qualites: Qualite[] }
/** Les armures que la forge vend au héros `h` : celles dont la Disponibilité est ouverte à son palier, hors de celle qu'il porte. */
export function armuresEnVente(e: PartieDuRoguelite, h: Pick<Heros, 'c'>): ArmureEnVente[] {
  const portees = new Set(armuresRapidesPortees(h).map((i) => i.trappingId));
  return auPalier(rayon(ARMURES_DE_LA_FORGE), e.niveaux.forge).filter((id) => !portees.has(id)).map((id) => {
    const neuve = gabaritDObjet(id)!;
    const revetues = [...gardeesSous(h, neuve), neuve];
    return {
      id: id as ArmureDeLaForge, label: articleDuCatalogue(id).label, prix: prixAuHameau(id), enc: encombrementDesPieces(revetues),
      pa: protectionDesPieces(revetues), qualites: qualitesDesPieces(revetues),
    };
  });
}
/** Les potions et remèdes de l'hospice, rien tant qu'il est en ruine. */
export const provisionsEnVente = (e: PartieDuRoguelite): Article[] => (enRuine(e.niveaux, 'hospice') ? [] : auPalier(rayonDeLHospice(), e.niveaux.hospice).map(article));
/** Les vivres que le départ vend pour la route. */
export const vivresEnVente = (): Article[] => VIVRES_DU_DEPART.map(article);

const objetDe = (h: Pick<Heros, 'c'>, uid?: string) => (uid ? h.c.items?.find((i) => i.uid === uid) : undefined);

/** Les deux sets d'armes du héros, reconnus à ce qu'ils tiennent et non au set en main, que le combat change : le
 *  set de tir tient une arme à distance (à défaut, le second set, vide) ; l'autre est le set de mêlée. */
function sets(h: Pick<Heros, 'c'>) {
  const tous = h.c.loadouts ?? [];
  const tir = tous.find((l) => objetDe(h, l.main)?.kind === 'distance') ?? tous.find((l, i) => i > 0 && !l.main);
  return { melee: tous.find((l) => l !== tir), tir };
}

/** Une pièce portée, décrite : son nom, son article au catalogue (`id`), son Encombrement, et ce que le catalogue ou
 *  la pièce en disent (Dégâts, mains, allonge, portée, qualités) ; pour une arme de tir, les `munitions` qui restent.
 *  Les PA d'une armure se lisent par zone au héros. */
export interface PieceDecrite {
  label: string;
  id?: string;
  forme?: string;
  bouclier?: boolean;
  enc: number;
  degats?: string;
  mains?: number;
  allonge?: string;
  portee?: number;
  qualites: Qualite[];
  munitions?: { label: string; nombre: number };
}
/** L'équipement du héros : ses deux mains (set de mêlée), son arme à distance (set de tir) et son armure portée. */
export function panoplie(h: Heros): { main?: PieceDecrite; secondaire?: PieceDecrite; tir?: PieceDecrite; armure?: PieceDecrite } {
  const { melee, tir } = sets(h);
  const arme = (uid?: string): PieceDecrite | undefined => {
    const it = objetDe(h, uid);
    if (!it) return undefined;
    const a = it.trappingId ? articleDuCatalogue(it.trappingId) : undefined;
    const munition = MUNITIONS[it.trappingId ?? ''];
    return {
      label: it.label, enc: Number(it.enc ?? 0), qualites: a?.qualites ?? [], ...(it.trappingId ? { id: it.trappingId } : {}), ...(a?.degats ? { degats: a.degats } : {}), ...(a?.mains ? { mains: a.mains } : {}), ...(a?.allonge ? { allonge: a.allonge } : {}), ...(a?.portee ? { portee: a.portee } : {}),
      forme: it.shape?.id, bouclier: it.shield ?? a?.bouclier,
      ...(munition ? { munitions: { label: articleDuCatalogue(munition).label, nombre: unitesDuTrapping([h.c], munition) } } : {}),
    };
  };
  const portees = (h.c.items ?? []).filter((i) => i.kind === 'armor' && i.equipped);
  return {
    main: arme(melee?.main), secondaire: arme(melee?.secondaire), tir: arme(tir?.main),
    ...(portees.length ? { armure: {
      label: portees.map((i) => i.label).join(', '), enc: encombrementDesPieces(portees), qualites: qualitesDesPieces(portees),
    } } : {}),
  };
}

/** Les échoppes du hameau, chacune son archétype de marchand du noyau (`merchants.json`) et ce qu'elle vend au palier
 *  de son bâtiment, à l'échelle des prix du hameau. Valeurs d'adaptation, MyEdO/game#5219. */
const echoppe = (archetype: string, rayon: readonly string[]): Echoppe => ({ archetype, rayon, majoration: ECHELLE_DES_PRIX });
const forge = (e: PartieDuRoguelite): Echoppe => echoppe('armurier', auPalier([...rayonDeLaForge(), ...rayon(ARMURES_DE_LA_FORGE)], e.niveaux.forge));
const hospice = (e: PartieDuRoguelite): Echoppe => echoppe('herboriste', provisionsEnVente(e).map((a) => a.id));
const DEPART = echoppe('avitailleur', VIVRES_DU_DEPART);

/** Pourquoi le héros ne peut pas acheter ce qui coûte `prix` : il est en expédition, ou les bourses de la compagnie ne
 *  le couvrent pas (`refusDuMontant`) ; `null` s'il le peut. */
function refusDAchat(e: PartieDuRoguelite, h: Heros, prix: Money): string | null {
  if (e.expedition && e.etat.party.some((c) => c.id === h.c.id)) return 'Ce héros est en expédition.';
  return humanizeRefus(refusDuMontant(e.etat, prix, 'compagnie'));
}

/** Le geste que `geste` fait sur l'objet neuf de l'acheteur, lu dans la partie au moment de le jouer (`neuf`). */
type SurLeNeuf = (geste: (uid: string) => Geste) => Geste;
/** L'objet livré à son bénéficiaire et le dernier message de l'échoppe. */
interface Achat { neuf: ItemInstance | undefined; ligne: string }

function acheter(e: PartieDuRoguelite, h: Heros, ou: Echoppe, id: string, ceder: readonly string[] = [], suite: (surLeNeuf: SurLeNeuf) => Geste[] = () => []): Achat {
  const avant = new Set((h.c.items ?? []).map((i) => i.uid));
  const neuf = () => e.heros(h.c.id)?.c.items?.find((i) => i.trappingId === id && !avant.has(i.uid));
  const surLeNeuf: SurLeNeuf = (geste) => (s) => { const n = neuf(); return n ? geste(n.uid)(s) : null; };
  const achat = achatALEchoppe(ou, id, h.c.id, ceder);
  const r = jouerDesGestes(e, [...achat.gestes, ...suite(surLeNeuf)], { ...HAMEAU, entites: achat.entites });
  return { neuf: neuf(), ligne: r.journal[r.journal.length - 1] ?? '' };
}

/** Le héros sait-il se battre à deux armes (Talent Maniement de deux armes) ? Sinon, la main secondaire ne tient qu'un
 *  bouclier ou ce qu'il portait déjà. */
export const manieDeuxArmes = (h: Heros): boolean => (h.c.talents ?? []).some((t) => t.talentId === 'maniement-de-deux-armes');
const estUnBouclier = (armeId: string) => !!articleDuCatalogue(armeId).bouclier;

/** Ce que la forge prépare pour mettre l'arme `armeId` en main du héros : son prix, le set et la main qui la tiendront,
 *  et le set qu'il garde en main hors du combat ; ou pourquoi elle ne la lui vend pas, son prix à part. */
function essaiDeLArme(e: PartieDuRoguelite, h: Heros, armeId: string) {
  if (!armesEnVente(e, h).some((a) => a.id === armeId)) return 'La forge ne la lui vend pas.';
  const { tenue, prix } = article(armeId);
  if (tenue === 'secondaire' && !estUnBouclier(armeId) && !manieDeuxArmes(h)) return 'Une arme en main secondaire demande le Talent Maniement de deux armes.';
  const { melee, tir } = sets(h);
  const lo = tenue === 'tir' ? tir : melee;
  // Hors du combat il garde en main son set de mêlée ; sans arme de mêlée, son set de tir.
  const enMain = tenue !== 'main' && !melee?.main && (tenue === 'tir' || tir?.main) ? tir : melee;
  if (!lo || !enMain) return 'Ce héros n’a pas de panoplie.';
  const essai = { ...gabaritDObjet(armeId)!, uid: '' };
  const slot: 'main' | 'secondaire' = tenue === 'secondaire' || (tenue === 'tir' && secondeArmeDeTir(h, lo.main, essai)) ? 'secondaire' : 'main';
  const avecLArme = { ...h.c, items: [essai, ...(h.c.items ?? [])] };
  return humanizeRefus(refusEmplacementDeMain(e.etat, avecLArme, lo.id, slot, essai.uid)) ?? { tenue, prix, lo, enMain, slot };
}

/** La forge joint au héros `id` un lot de la munition `munition` d'une arme de tir, sans prix. */
function munir(e: PartieDuRoguelite, id: string, munition: string): void {
  auComptoir(e, opsSurUnMembre(id, [{ op: 'giveTrapping', objet: { id: munition } }]));
}

/** Achète l'arme `armeId` au héros et la lui fait tenir (`essaiDeLArme`) : une arme à distance au set de tir, avec sa
 *  munition s'il n'en a pas (`munir`), les autres au set de mêlée, qu'il garde en main hors du combat ; l'objet qu'elle
 *  remplace est laissé au forgeron si `cederLAncienne`, gardé au sac sinon. L'achat et la prise en main se jouent dans
 *  la même partie ; une arme qu'il ne tient pas n'est pas achetée. */
export function acheterUneArme(e: PartieDuRoguelite, id: string, armeId: string, cederLAncienne = true): string | null {
  const h = heros(e, id);
  if (!h) return 'Héros introuvable.';
  const essai = essaiDeLArme(e, h, armeId);
  if (typeof essai === 'string') return essai;
  const { tenue, prix, lo, enMain, slot } = essai;
  const refus = refusDAchat(e, h, prix);
  if (refus) return refus;
  const ancien = lo[slot];
  const munition = MUNITIONS[armeId];
  let refusDeLaMain: string | null = null;
  const achat = acheter(e, h, forge(e), armeId, ancien && cederLAncienne ? [ancien] : [], (surLeNeuf) => [
    surLeNeuf((uid) => (s) => { const g = gesteDeLaMain(h.c.id, lo.id, slot, uid)(s); refusDeLaMain = humanizeRefus(g?.refus ?? null, e.etat.catalogue); return g; }),
    gesteDePrendreLaPanoplie(h.c.id, enMain.id),
  ]);
  const neuve = achat.neuf;
  if (!neuve || !(e.heros(id)?.c.loadouts ?? []).some((l) => l[slot] === neuve.uid)) return refusDeLaMain ?? (neuve ? 'Le forgeron ne peut pas lui mettre cette arme en main.' : achat.ligne);
  if (munition && !e.heros(id)?.c.items?.some((it) => it.trappingId === munition)) munir(e, id, munition);
  if (tenue !== 'tir') reprendreLaMainSecondaire(e, e.heros(id)!, lo.id, armeId);
  return null;
}

/** L'arme de tir `neuve` va-t-elle en main secondaire du set de tir, à côté de celle que tient sa main principale
 *  (`tenue`) ? Seulement pour qui manie deux armes, les deux tenables d'une main (`tenableEnMainSecondaire`). LDB 14 l.138 */
function secondeArmeDeTir(h: Heros, tenue: string | undefined, neuve: ItemInstance): boolean {
  const principale = objetDe(h, tenue);
  return !!principale && manieDeuxArmes(h) && tenableEnMainSecondaire(principale) && tenableEnMainSecondaire(neuve);
}

/** Une arme à une main libère la main secondaire : la dague ou le bouclier resté au sac y revient. */
function reprendreLaMainSecondaire(e: PartieDuRoguelite, h: Heros, loadout: string, armeId: string): void {
  if (article(armeId).tenue === 'secondaire' || articleDuCatalogue(armeId).mains === 2) return;
  const lo = (h.c.loadouts ?? []).find((l) => l.id === loadout);
  if (!lo || lo.secondaire) return;
  const tenus = new Set((h.c.loadouts ?? []).flatMap((l) => [l.main, l.secondaire]));
  const libre = (h.c.items ?? []).find((i) => i.trappingId && estUneArme(i) && article(i.trappingId).tenue === 'secondaire' && !tenus.has(i.uid));
  if (libre) auNoyau(e, h, [gesteDeLaMain(h.c.id, loadout, 'secondaire', libre.uid)]);
}

const estUneArme = (i: ItemInstance): boolean => !!i.trappingId && (i.kind === 'melee' || i.kind === 'distance');

/** Met en main les armes de départ déjà remises par la création, puis choisit la meilleure arme de mêlée. */
export function armerLaRecrue(e: PartieDuRoguelite, h: Heros): void {
  const { melee, tir } = sets(h);
  const armes = (h.c.items ?? []).filter((it) => estUneArme(it) && !isWearable(it));
  const mobiles = new Set((h.c.loadouts ?? []).flatMap((l) => [l.main, l.secondaire]));
  const libre = armes.filter((i) => !mobiles.has(i.uid));
  const gestes: Geste[] = [];
  if (tir && !tir.main) {
    const arme = libre.find((i) => article(i.trappingId!).tenue === 'tir');
    if (arme) gestes.push(gesteDeLaMain(h.c.id, tir.id, 'main', arme.uid));
  }
  if (melee && !melee.main) {
    const arme = libre.find((i) => article(i.trappingId!).tenue === 'main');
    if (arme) gestes.push(gesteDeLaMain(h.c.id, melee.id, 'main', arme.uid));
  }
  const bouclier = libre.find((i) => !!article(i.trappingId!).bouclier);
  if (melee && bouclier) gestes.push(gesteDeLaMain(h.c.id, melee.id, 'secondaire', bouclier.uid));
  if (gestes.length) auNoyau(e, h, gestes);
  prendreSesArmes(e, e.heros(h.c.id)!);
}

const degatsDe = (i: ItemInstance): number => (i.damage as { flat?: number } | undefined)?.flat ?? 0;

/** Le héros prend ses armes de mêlée : en main principale, l'arme que sa carrière nomme (`spec`) plutôt que son
 *  double générique ; s'il manie deux armes (`manieDeuxArmes`), sa meilleure autre arme à une main en main secondaire,
 *  à la place d'une arme moindre. */
export function prendreSesArmes(e: PartieDuRoguelite, h: Heros): void {
  const lo = sets(h).melee;
  if (!lo) return;
  const items = h.c.items ?? [];
  const tenue = objetDe(h, lo.main);
  const nommee = tenue && !tenue.spec ? items.find((i) => i.trappingId === tenue.trappingId && i.spec && i.uid !== tenue.uid) : undefined;
  const main = nommee?.uid ?? lo.main;
  const gestes: Geste[] = nommee ? [gesteDeLaMain(h.c.id, lo.id, 'main', nommee.uid)] : [];
  const secondaire = objetDe(h, lo.secondaire);
  if (manieDeuxArmes(h) && !(secondaire?.trappingId && estUnBouclier(secondaire.trappingId))) {
    const tenus = new Set((h.c.loadouts ?? []).flatMap((l) => (l.id === lo.id ? [main] : [l.main, l.secondaire])));
    const meilleure = items.filter((i) => i.kind === 'melee' && (i.hands ?? 1) === 1 && !tenus.has(i.uid)).sort((a, b) => degatsDe(b) - degatsDe(a))[0];
    if (meilleure && (!secondaire || secondaire.uid === main || degatsDe(meilleure) > degatsDe(secondaire))) gestes.push(gesteDeLaMain(h.c.id, lo.id, 'secondaire', meilleure.uid));
  }
  if (gestes.length) auNoyau(e, h, gestes);
}

/** Ce que la forge prépare pour faire revêtir l'armure `armureId` au héros : son offre (`armuresEnVente`) et les armures
 *  d'une pièce qu'il garde dessous ou dessus (`gardeesSous`) ; ou pourquoi elle ne la lui vend pas, son prix à part. */
function essaiDeLArmure(e: PartieDuRoguelite, h: Heros, armureId: string) {
  if (armuresRapidesPortees(h).some((i) => i.trappingId === armureId)) return 'Il la porte déjà.';
  const offre = armuresEnVente(e, h).find((a) => a.id === armureId);
  if (!offre) return 'La forge ne la vend pas encore.';
  const essai = gabaritDObjet(armureId)!;
  const gardees = gardeesSous(h, essai);
  const dr = drPerdusSousLesPieces(h.c, [...gardees, essai]);
  if (dr) return `${offre.label} : −${dr} DR à ses Tests d’Incantation.`; // LDB 46 l.150-152 ; CRB 070 l.143
  return { offre, gardees };
}

/** Achète l'armure `armureId` au héros (`essaiDeLArmure`) : il garde les armures d'une pièce qui s'y superposent, laisse
 *  le reste de son armure au forgeron, sans reprise, et le noyau la lui fait revêtir. */
export function acheterUneArmure(e: PartieDuRoguelite, id: string, armureId: string): string | null {
  const h = heros(e, id);
  if (!h) return 'Héros introuvable.';
  const essai = essaiDeLArmure(e, h, armureId);
  if (typeof essai === 'string') return essai;
  const refus = refusDAchat(e, h, essai.offre.prix);
  if (refus) return refus;
  const ceder = (h.c.items ?? []).filter((i) => i.kind === 'armor' && !essai.gardees.includes(i)).map((i) => i.uid);
  const achat = acheter(e, h, forge(e), armureId, ceder, (surLeNeuf) => [surLeNeuf((uid) => gesteDeLObjet(h.c.id, uid, 'porter'))]);
  if (!achat.neuf) return achat.ligne;
  return null;
}

/** Achète au héros les vivres `objetId` du départ, ou la potion ou le remède `objetId` de l'hospice. */
export function acheterUneProvision(e: PartieDuRoguelite, id: string, objetId: string): string | null {
  const h = heros(e, id);
  if (!h) return 'Héros introuvable.';
  if (![...vivresEnVente(), ...provisionsEnVente(e)].some((a) => a.id === objetId)) return 'L’hospice n’en vend pas encore.';
  const refus = refusDAchat(e, h, prixAuHameau(objetId));
  if (refus) return refus;
  const vivres = VIVRES_DU_DEPART.includes(objetId);
  const achat = acheter(e, h, vivres ? DEPART : hospice(e), objetId);
  if (!achat.neuf) return achat.ligne;
  return vivres ? constater(e, FAIT.vivres) : null;
}

/** Un objet qu'une échoppe du hameau tient. */
export type ObjetDuHameau = { genre: 'arme' | 'armure' | 'munition' | 'remede'; id: string };
const ARMES = new Set(Object.values(ARMES_DE_LA_FORGE).flat());
const MUNITIONS_TIREES = new Set(Object.values(MUNITIONS));
/** Ce que le hameau tient pour l'objet du catalogue `id` : une arme de la forge (`ARMES_DE_LA_FORGE`) ; pour une pièce
 *  d'armure, l'armure d'une pièce de la forge qui la remplace (`armureRapideDe`) ; la munition d'une arme de tir
 *  (`MUNITIONS`), que la forge joint à l'arme (`munir`) ; un remède de l'hospice (`REMEDES_DE_L_HOSPICE`) ; `undefined`
 *  si aucune échoppe ne le tient. Valeurs d'adaptation, MyEdO/game#5601. */
export function objetDuHameau(id: string): ObjetDuHameau | undefined {
  if (ARMES.has(id)) return { genre: 'arme', id };
  const armure = armureRapideDe(id);
  if (armure && (ARMURES_DE_LA_FORGE as readonly string[]).includes(armure)) return { genre: 'armure', id: armure };
  if (MUNITIONS_TIREES.has(id)) return { genre: 'munition', id };
  if (REMEDES_DE_L_HOSPICE.includes(id)) return { genre: 'remede', id };
  return undefined;
}

/** Pourquoi le hameau ne remet pas au héros l'objet du catalogue `id`, traduit (`objetDuHameau`), son prix à part : la
 *  forge ou l'hospice ne le lui vend pas à son palier (`essaiDeLArme`, `essaiDeLArmure`, `provisionsEnVente`), une munition
 *  qu'aucune de ses armes ne tire ; `null` s'il le remet. */
export function refusDeLObjet(e: PartieDuRoguelite, h: Heros, id: string): string | null {
  const objet = objetDuHameau(id);
  if (!objet) return 'Aucune échoppe du hameau ne le tient.';
  switch (objet.genre) {
    case 'arme': { const essai = essaiDeLArme(e, h, objet.id); return typeof essai === 'string' ? essai : null; }
    case 'armure': { const essai = essaiDeLArmure(e, h, objet.id); return typeof essai === 'string' ? essai : null; }
    case 'munition': return (h.c.items ?? []).some((i) => i.trappingId && MUNITIONS[i.trappingId] === objet.id) ? null : 'Aucune de ses armes ne la tire.';
    case 'remede': return provisionsEnVente(e).some((a) => a.id === objet.id) ? null : 'L’hospice n’en vend pas encore.';
  }
}

/** Le prix de l'objet du catalogue `id` que le hameau remet au héros (`objetDuHameau`), celui de son échoppe
 *  (`prixAuHameau`), la munition jointe sans prix (`munir`), et pourquoi le héros ne le paierait pas (`refusDAchat`). */
export function devisDeLObjet(e: PartieDuRoguelite, h: Heros, id: string): { prix: Money; refus: string | null } {
  const objet = objetDuHameau(id)!;
  const prix = objet.genre === 'munition' ? fromBrass(0) : prixAuHameau(objet.id);
  return { prix, refus: refusDAchat(e, h, prix) };
}

/** Achète au héros `heroId` l'objet du catalogue `id` traduit (`objetDuHameau`), s'il le lui remet (`refusDeLObjet`) :
 *  l'arme à la forge, qui la lui fait tenir et laisse au sac celle qu'elle déplace (valeur d'adaptation,
 *  MyEdO/game#5601), l'armure à la forge, qui la lui fait revêtir, la munition jointe à son arme, le remède à l'hospice. */
export function acheterUnObjet(e: PartieDuRoguelite, heroId: string, id: string): string | null {
  const h = heros(e, heroId);
  if (!h) return 'Héros introuvable.';
  const refus = refusDeLObjet(e, h, id);
  if (refus) return refus;
  const objet = objetDuHameau(id)!;
  switch (objet.genre) {
    case 'arme': return acheterUneArme(e, heroId, objet.id, false);
    case 'armure': return acheterUneArmure(e, heroId, objet.id);
    // Valeur d'adaptation, MyEdO/game#5601 : la munition est jointe sans prix, comme à l'achat de l'arme (`munir`).
    case 'munition': munir(e, heroId, objet.id); return null;
    case 'remede': return acheterUneProvision(e, heroId, objet.id);
  }
}

/** Les vivres, potions et remèdes qu'un héros porte, regroupés : une entrée par objet du catalogue, avec un uid à
 *  utiliser. */
export function provisionsPortees(e: PartieDuRoguelite, h: Heros): { id: string; label: string; nombre: number; uid: string; refus: string | null }[] {
  const out = new Map<string, { id: string; label: string; nombre: number; uid: string; refus: string | null }>();
  const reconnus = remedes();
  for (const i of h.c.items ?? []) {
    if (!i.trappingId || !(reconnus.has(i.trappingId) || VIVRES_DU_DEPART.includes(i.trappingId))) continue;
    const prev = out.get(i.trappingId);
    if (prev) prev.nombre += unitesDeLObjet(i);
    else out.set(i.trappingId, { id: i.trappingId, label: i.label, nombre: unitesDeLObjet(i), uid: i.uid, refus: refusDUsage(e.etat, h.c, i.uid) });
  }
  return [...out.values()];
}
