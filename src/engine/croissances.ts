/**
 * LA CROISSANCE D'UN LIEU (MyEdO/game#5480, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : la Taille et la Richesse
 * que l'auteur écrit sur un lieu de la carte, la croissance qui vaut pour lui (`croissances.json`), ses établissements
 * bâtis, leur vacance et son ravitaillement, que lisent les Conditions `etablissements`, `croissance` et `ravitaillement`
 * et la valeur en jeu (`tailleDuLieu`, `richesseDuLieu`, `src/noyau/worldMap.ts`). PURES. Lustria 86 l.5, l.30, l.37, l.64,
 * l.98
 */
import { collectionDuCatalogue, entreeDe, regle, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import type { Id, RefDesignee } from '../data/schemas/grammaire/ref';
import type { ApportDuNiveau, MarqueDeSorte, NiveauDEtablissement, SourceDeRevenu } from '../data/schemas/grammaire/etablissement';
import { conscienceDe } from './gages';
import { statusMeets } from './social';
import type { Status } from './money';
import type { IdDEtablissement, IdDeLieu } from '../lib/idDeLieu';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

/** Un établissement d'un lieu, tel qu'une lecture de croissance le compte : son id, sa sorte, son niveau atteint et le
 *  ravitaillement qu'il apporte en plus de son niveau (`ravitaillementEnPlus`), son dieu, ses marques et ses membres.
 *  LDB 40 l.50 ; Lustria 87 l.127 ; DSLF 060 ; DSLF 061 */
export interface EtablissementCompte extends Pick<EtatDeLEtablissement, 'marques' | 'membres' | 'ordre'> { readonly id: IdDEtablissement; readonly kind: { readonly id: string }; readonly niveau?: number; readonly ravitaillementEnPlus?: 1; readonly dieu?: { readonly id: string } }

/** Ce que la partie seule écrit d'un établissement de sa carte (`PlaceService`), jamais le document d'auteur : ses
 *  `marques`, que ses Événements ont posées ; `dernierCout`, le dernier coût payé pour le bâtir ou le développer, en sous
 *  de cuivre ; `membres`, les héros qui lui doivent un quota sans le tenir ; `recels`, ce que son receleur a écoulé dans le
 *  mois pour chacun des siens ; `exploitation`, ce que son exploitation a noté depuis son dernier règlement ; `tiragesDus`,
 *  les Événements échus qu'il reste à tirer (`evenementDInterlude.tousLes`) ; `ordre`, ses gens mis au travail jusqu'à la
 *  clôture de l'interlude (op `mettreAuTravail`) ; `miracle`, le Miracle de son dieu qu'il ouvre. ADE3 13 l.27 ; DSLF 060 ; DSLF 061 l.11 ; DSLF 066 l.31-35 ; Salzenmund 65 l.74-95 ;
 *  AA 74 l.203 */
export interface EtatDeLEtablissement {
  readonly marques?: readonly MarquePosee[]; readonly dernierCout?: number; readonly membres?: readonly Membre[]; readonly recels?: readonly Recel[];
  readonly exploitation?: readonly CompteDExploitation[]; readonly tiragesDus?: number; readonly ordre?: true; readonly miracle?: { readonly id: Id<'spell'> };
}

/** Ce qu'a noté la ligne `ligne` de la marque `marque` (`LigneDExploitation`) sous la part du profit `part` : ses `unites`,
 *  leur taux `pct` en centièmes, et
 *  leur montant tiré, en sous de cuivre, une fois le dé tombé. Salzenmund 65 l.74-90 */
export interface CompteDExploitation { readonly marque: string; readonly ligne: string; readonly part?: number; readonly pct?: number; readonly unites: number; readonly brass?: number }

/** Une marque posée sur un établissement (`EtatDeLEtablissement.marques`) : son compte, ce qui en reste, `attente` tant qu'elle
 *  n'agit pas, et la rangée de Conscience professionnelle qu'ont tirée les gens d'un poste ; ceux d'un même poste se comptent
 *  à part sous chacune, et absents (`attente`) ; `recrue` : ils remplacent des perdus depuis le dernier appel, auquel ils ne
 *  répondent pas ; `competence` : la Compétence d'une Source qu'ils ont apprise, ou celle que sert l'atelier d'un aménagement.
 *  Un aménagement (`amenagements`) dit le choix `origine` qui l'a posé et les investisseurs qui ont reçu ses pièces (`servis`).
 *  DSLF 060 ; AA 74 l.186-206 ; ADE3 06 l.42 ; ADE3 09 l.91 */
export interface MarquePosee {
  id: string; compte?: number; reste?: number; attente?: true; conscience?: string; recrue?: true; competence?: RefDesignee;
  origine?: OrigineDAmenagement; servis?: string[];
}

/** Le choix `choix` (`amenagements`) du niveau `niveau` qui a posé un aménagement. ADE3 10 l.19-27 */
export interface OrigineDAmenagement { niveau: number; choix: string }

/** Un héros membre d'un établissement (`EtatDeLEtablissement.membres`), `quota` : le rang du mois jusqu'où son quota est
 *  payé (`rangDuMois`). DSLF 061 l.11 */
export interface Membre { id: string; quota: number }

/** Ce que le receleur d'un établissement a écoulé pour un des siens (`EtatDeLEtablissement.recels`) : la valeur des biens
 *  passés au mois `mois` (`rangDuMois`), en sous de cuivre. DSLF 066 l.31-35 */
export interface Recel { id: string; mois: number; brass: number }

/** La marque `id` que déclare la sorte `sorte`. */
export const marqueDeLaSorte = (sorte: string, id: string, cat: Catalogue): MarqueDeSorte | undefined =>
  entreeDe('lieuxServices', sorte, cat)?.marques?.find((m) => m.id === id);

/** Les marques de l'établissement `s` qui agissent. DSLF 060 */
export const marquesActives = (s: Pick<EtablissementCompte, 'marques'>): readonly MarquePosee[] => (s.marques ?? []).filter((m) => !m.attente);

/** L'établissement `s` a-t-il des gens à l'un de ses postes (`MarqueDeSorte.poste`) ? PUR. ADE3 06 l.42 */
export const aDesGens = (s: Pick<EtablissementCompte, 'kind' | 'marques'>, cat: Catalogue): boolean =>
  (s.marques ?? []).some((m) => marqueDeLaSorte(s.kind.id, m.id, cat)?.poste);

/** Les places de l'établissement `s` aux avantages du niveau `niveau` : celles du dernier niveau atteint qui en ouvre, et
 *  celles de chaque unité de ses marques agissantes (`places`) ; `undefined` : aucun niveau n'en compte. PUR. Salzenmund 65 l.57-66 */
function placesDeLEtablissement(s: Pick<EtablissementCompte, 'kind' | 'marques'>, niveau: number, cat: Catalogue): number | undefined {
  const places = (entreeDe('lieuxServices', s.kind.id, cat)?.niveaux ?? []).slice(0, niveau).flatMap((n) => n.places ?? []).slice(-1)[0];
  return places === undefined ? undefined : marquesActives(s).reduce((n, m) => n + (marqueDeLaSorte(s.kind.id, m.id, cat)?.places ?? 0) * (m.compte ?? 1), places);
}

/** Le compte de la marque `id` parmi les `marques`, 1 sans compte, sous toutes les Consciences professionnelles. PUR. */
export const compteDeLaMarque = (marques: readonly MarquePosee[], id: string): number => marques.reduce((n, m) => (m.id === id ? n + (m.compte ?? 1) : n), 0);

/** Un des postes agissants de l'établissement `s` garde-t-il à l'œuvre les gens du poste `poste` (`tient`) ? PUR. Salzenmund 65 l.77 */
export const tenuALOeuvre = (s: Pick<EtablissementCompte, 'kind' | 'marques'>, poste: string, cat: Catalogue): boolean =>
  marquesActives(s).some((m) => marqueDeLaSorte(s.kind.id, m.id, cat)?.poste?.tient?.includes(poste));

/** Les unités de la marque `m` de l'établissement `s` sont-elles à l'œuvre : celles d'un poste que leur Conscience
 *  professionnelle rend oisifs ne le sont que tenues (`tenuALOeuvre`), sur ordre si elle en attend un (`ordre`), sinon sous
 *  l'œil du patron (`presence` au lieu, ou une marque du poste). PUR. AA 74 l.203-206 ; Salzenmund 65 l.77 */
export function estALOeuvre(s: Pick<EtablissementCompte, 'kind' | 'marques' | 'ordre'>, m: MarquePosee, cat: Catalogue, presence = false): boolean {
  const bacle = conscienceDe(m.conscience, cat)?.bacle;
  if (!bacle || tenuALOeuvre(s, m.id, cat)) return true;
  if (bacle.ordre) return s.ordre === true;
  const sous = marqueDeLaSorte(s.kind.id, m.id, cat)?.poste?.presence;
  return presence || marquesActives(s).some((x) => sous?.includes(x.id));
}

/** Les marques agissantes de l'établissement `s`, chacune à son compte, 1 sans compte ; celles qui occupent une place
 *  (`occupe`) s'en partagent les siennes dans l'ordre où elles y sont posées, le surnombre sans place. `libres` : les places
 *  restantes, `undefined` sans places comptées. PUR. Salzenmund 65 l.57-72 */
export function effectifsEnPlace(s: Pick<EtablissementCompte, 'kind' | 'marques' | 'niveau'>, cat: Catalogue): { enPlace: readonly (MarquePosee & { compte: number })[]; libres: number | undefined } {
  let libres = placesDeLEtablissement(s, niveauSousLesMarques(s, s.niveau ?? 0, cat), cat);
  const enPlace = marquesActives(s).map((m) => {
    const compte = m.compte ?? 1;
    const placee = libres !== undefined && marqueDeLaSorte(s.kind.id, m.id, cat)?.occupe ? Math.min(compte, libres) : undefined;
    if (libres !== undefined && placee !== undefined) libres -= placee;
    return { ...m, compte: placee ?? compte };
  });
  return { enPlace, libres };
}

/** Le niveau `niveau` de l'établissement `s` sous l'écart de ses marques agissantes : celles de tout son niveau, ou celles
 *  de la seule Activité `pour` ; jamais sous 1 pour un établissement bâti. PUR. DSLF 060 l.11, l.25 */
export function niveauSousLesMarques(s: Pick<EtablissementCompte, 'kind' | 'marques'>, niveau: number, cat: Catalogue, pour?: string): number {
  const ecart = marquesActives(s).reduce((n, { id }) => {
    const effet = marqueDeLaSorte(s.kind.id, id, cat)?.niveau;
    return effet && (pour === undefined ? !effet.pour : effet.pour?.some((a) => a === pour)) ? n + effet.ecart : n;
  }, 0);
  return niveau <= 0 || ecart === 0 ? niveau : Math.max(1, niveau + ecart);
}

/** Un lieu dont le ravitaillement se compte : son id et ses établissements. */
type LieuCompte = Pick<LieuQuiCroit, 'id' | 'services'>;

/** Ce que lit le ravitaillement d'un lieu hors de sa carte : le catalogue de la partie (l'ordre de vacance), ce que chaque lieu
 *  reçoit d'ailleurs que de ses structures (`ravitaillementApporte`, `noyau/recoltes.ts`), signé, et les lieux d'une même colonie. */
export interface VueDuRavitaillement {
  readonly cat: Catalogue;
  /** Les lieux d'une même colonie que le lieu, lui compris : ceux de sa ville (`lieuxDeLaVille`), dont le ravitaillement se compte ensemble. Lustria 86 l.19, l.30 */
  readonly colonie: (lieu: IdDeLieu) => readonly LieuCompte[];
  readonly ravitaillementApporte: Readonly<Partial<Record<IdDeLieu, number>>>;
  /** Le niveau dont chaque établissement d'Entreprise a les avantages, par clé de nœud (`cleDuNoeud`), que le noyau
   *  dérive de l'état (`niveauxEffectifs`) ; absent, le niveau bâti. ADE3 09 l.11, l.115 */
  readonly niveauxEffectifs?: Readonly<Partial<Record<string, number>>>;
}

/** Ce qu'une lecture de croissance lit d'un lieu de la carte : sa valeur écrite (son port, sinon sa Taille et sa
 *  Richesse), la croissance qu'il déclare et ses établissements. */
export interface LieuQuiCroit {
  readonly id: IdDeLieu;
  readonly port?: { readonly taille: number; readonly richesse: number };
  readonly taille?: number;
  readonly richesse?: number;
  readonly croissance?: { readonly id: Id<'croissance'> };
  readonly services?: readonly EtablissementCompte[];
  readonly scene?: { readonly id: string };
  readonly scenesSelonSesHabitants?: { readonly desert: { readonly id: string } };
}

/** Le lieu `place` est-il sans habitants : dans la scène que la carte lui donne alors. Lustria 87 l.15 */
export const estDesert = ({ scene, scenesSelonSesHabitants: selon }: Pick<LieuQuiCroit, 'scene' | 'scenesSelonSesHabitants'>): boolean => selon !== undefined && scene?.id === selon.desert.id;

/** Une croissance du catalogue. */
export type Croissance = EntreeDuDataset<'croissances'>;

/** La Taille que l'auteur écrit sur le lieu `place`, MSRC 40 l.41-47 : celle de son port résolu, sinon la sienne ;
 *  `undefined` hors agglomération. SEULE lecture de la valeur écrite. */
export const tailleEcrite = (place: Pick<LieuQuiCroit, 'port' | 'taille'>): number | undefined => place.port?.taille ?? place.taille;

/** La Richesse que l'auteur écrit sur le lieu `place`, MSRC 40 l.49-57 : celle de son port résolu, sinon la sienne. SEULE
 *  lecture de la valeur écrite. */
export const richesseEcrite = (place: Pick<LieuQuiCroit, 'port' | 'richesse'>): number | undefined => place.port?.richesse ?? place.richesse;

/** Le lieu `place` est-il une agglomération : il porte une Taille écrite (`tailleEcrite`). */
export const estUneAgglomeration = (place: Pick<LieuQuiCroit, 'port' | 'taille'>): boolean => tailleEcrite(place) !== undefined;

/** La croissance du lieu `place` sous `cat` : celle qu'il déclare, sinon, pour une agglomération, la première du catalogue
 *  dont la règle `partoutSous` est active ; `undefined` : aucune, ou un lieu sans habitants (`estDesert`). Lustria 86 l.5 */
export function croissanceDuLieu(place: Pick<LieuQuiCroit, 'port' | 'taille' | 'croissance' | 'scene' | 'scenesSelonSesHabitants'>, cat: Catalogue): Croissance | undefined {
  if (estDesert(place)) return undefined;
  if (place.croissance) return entreeDe('croissances', place.croissance.id, cat);
  if (!estUneAgglomeration(place)) return undefined;
  return collectionDuCatalogue('croissances', cat).find((c) => c.partoutSous !== undefined && regleActive(c.partoutSous.id, cat) === true);
}

/** Les établissements bâtis du lieu `place` dont la sorte est l'une de `sortes`, doublons compris : de niveau 1 au moins
 *  quand leur sorte déclare des `niveaux`, tous sinon, vacants compris. Lustria 86 l.30, l.64, l.98 */
export function etablissementsBatis<E extends EtablissementCompte>(place: { readonly services?: readonly E[] }, sortes: readonly string[], cat: Catalogue): E[] {
  return (place.services ?? []).filter((s) => sortes.includes(s.kind.id)
    && (entreeDe('lieuxServices', s.kind.id, cat)?.niveaux === undefined || (s.niveau ?? 0) >= 1));
}

/** Les établissements bâtis du lieu `place` qui en sont le siège (`siegeSchema`), vacants compris, et ce qui tient chacun. PUR. Lustria 86 l.98-100 */
export const siegesDuLieu = <E extends EtablissementCompte>(place: { readonly services?: readonly E[] }, cat: Catalogue): { etablissement: E; tenueSi: ConditionCondCtx }[] =>
  collectionDuCatalogue('lieuxServices', cat).flatMap(({ id, siege }) => (siege ? etablissementsBatis(place, [id], cat).map((etablissement) => ({ etablissement, tenueSi: siege.tenueSi })) : []));

/** Un aménagement posé sur un établissement : sa déclaration, et sa pose. */
export interface Amenagement { readonly marque: MarqueDeSorte; readonly posee: MarquePosee & { readonly origine: OrigineDAmenagement } }

/** L'aménagement posé `m` sert-il l'établissement `s` à son niveau `niveau` : un niveau de ce rang au plus l'a posé, et aucun
 *  plus haut, de ce rang au plus, n'a refait son choix. PUR. ADE3 09 l.11 ; ADE3 10 l.27 */
export const amenagementSert = (s: Pick<EtablissementCompte, 'marques'>, { origine }: MarquePosee, niveau: number): boolean => !!origine && origine.niveau <= niveau
  && !(s.marques ?? []).some((x) => x.origine?.choix === origine.choix && x.origine.niveau > origine.niveau && x.origine.niveau <= niveau);

/** Les aménagements de l'établissement `s` qui servent au niveau `niveau` (`amenagementSert`). PUR. ADE3 06 l.42 */
export const amenagementsActifs = (s: Pick<EtablissementCompte, 'kind' | 'marques'>, niveau: number, cat: Catalogue): Amenagement[] =>
  marquesActives(s).flatMap(({ origine, ...posee }) => {
    const marque = origine && amenagementSert(s, { ...posee, origine }, niveau) ? marqueDeLaSorte(s.kind.id, posee.id, cat) : undefined;
    return marque && origine ? [{ marque, posee: { ...posee, origine } }] : [];
  });

/** Ce qu'apportent à l'établissement `s` les niveaux 1 à `niveau` d'une sorte aux `niveaux`, chacun suivi de ses
 *  aménagements (`amenagementsActifs`). SEULE lecture de tout ce qui s'y cumule. PUR. ADE3 06 l.40-46 */
export function apportsActifs(niveaux: readonly NiveauDEtablissement[] | undefined, niveau: number | undefined, s: Pick<EtablissementCompte, 'kind' | 'marques'>, cat: Catalogue): { niveau: number; apporte: ApportDuNiveau; competence?: RefDesignee }[] {
  const amenages = amenagementsActifs(s, niveau ?? 0, cat);
  return (niveaux ?? []).slice(0, niveau ?? 0).flatMap((n, k) => [
    ...(n.apporte ? [{ niveau: k + 1, apporte: n.apporte }] : []),
    ...amenages.flatMap(({ marque, posee }) => (posee.origine.niveau === k + 1 && marque.apporte ? [{ niveau: k + 1, apporte: marque.apporte, ...(posee.competence ? { competence: posee.competence } : {}) }] : [])),
  ]);
}

/** Les gens que le niveau `niveau` d'une sorte aux `niveaux` emploie en tout, par poste, pour `investisseurs` investisseurs :
 *  ceux que déclare le plus haut niveau atteint qui en déclare (`personnel`), et ceux de chacun des `amenagements` (`gens`). PUR.
 *  ADE3 06 l.42 ; ADE3 11 l.21 ; ADE3 12 l.27 */
export function gensDuNiveau(niveaux: readonly NiveauDEtablissement[], niveau: number, investisseurs: number, amenagements: readonly Amenagement[]): ReadonlyMap<string, number> {
  const gens = new Map<string, number>();
  const propres = niveaux.slice(0, niveau).flatMap((n) => (n.personnel ? [n.personnel] : [])).slice(-1)[0] ?? [];
  for (const p of [...propres, ...amenagements.flatMap(({ marque, posee }) => (posee.origine.niveau <= niveau ? marque.gens ?? [] : []))]) {
    gens.set(p.id, (gens.get(p.id) ?? 0) + p.count * (p.parInvestisseur ? investisseurs : 1));
  }
  return gens;
}

/** L'apport `cle` du niveau atteint `niveau` d'une sorte aux `niveaux` : celui que fixe le plus haut niveau atteint qui en
 *  déclare un (`apporte`) ; `undefined` sans. SEULE lecture d'un apport de niveau qui ÉCRASE celui des niveaux inférieurs ;
 *  ce qui se CUMULE se lit par `apportsActifs`. Lustria 86 l.30 */
export const apportAtteint = <K extends 'ravitaillement' | 'auSejour'>(niveaux: readonly NiveauDEtablissement[] | undefined, niveau: number | undefined, cle: K): ApportDuNiveau[K] | undefined =>
  (niveaux ?? []).slice(0, niveau ?? 0).reduce<ApportDuNiveau[K] | undefined>((apport, n) => n.apporte?.[cle] ?? apport, undefined);

/** Une Source de revenu d'un établissement au niveau qu'il atteint : son nom, ses Tests de gain, son Statut, si elle ne
 *  sert qu'un interlude sur deux, et le modificateur de ses Tests de gain avec la rangée qui l'a posé (`mod`). ADE3 06 l.40 ;
 *  ADE3 09 l.67 */
export type SourceAtteinte = SourceDeRevenu & { mod?: { mod: number; rangee: string } };

/** Les Sources de revenu des `apports` d'un établissement (`apportsActifs`), dont la Source que relève au choix chaque
 *  niveau qui en relève une est `relevesChoisis[k]` (niveau k) : celles qu'ils ouvrent, dans leur
 *  ordre, chacune au meilleur de son Statut et des Statuts auxquels ils la relèvent, jamais baissé (`statusMeets`).
 *  SEULE lecture des Sources d'un niveau. PUR. ADE3 06 l.40, l.46 */
export function sourcesAtteintes(
  apports: ReturnType<typeof apportsActifs>, relevesChoisis: Readonly<Partial<Record<number, string>>> = {},
): SourceAtteinte[] {
  const meilleur = (a: Status, b: Status): Status => (statusMeets(a, b) ? a : b);
  const parId = new Map<string, SourceAtteinte>();
  const relever = (id: string | undefined, statut: Status | undefined) => {
    const source = id === undefined ? undefined : parId.get(id);
    if (source && statut) parId.set(source.id, { ...source, statut: meilleur(source.statut, statut) });
  };
  for (const { niveau, apporte } of apports) {
    for (const s of apporte.sources ?? []) parId.set(s.id, { ...s });
    for (const r of apporte.releves ?? []) relever(r.id, r.statut);
    relever(relevesChoisis[niveau], apporte.releveAuChoix);
  }
  return [...parId.values()];
}

/** Les Sources de revenu qu'ouvrent les niveaux et les marques des sortes d'établissement du catalogue `cat` (`apporte.sources`), dans
 *  l'ordre du catalogue. SEULE lecture des Sources du catalogue. PUR. ADE3 06 l.40 ; ADE3 15 l.27 ; ADE3 19 l.29 */
export const sourcesDuCatalogue = (cat: Catalogue): SourceDeRevenu[] =>
  collectionDuCatalogue('lieuxServices', cat).flatMap((sorte) => [...(sorte.niveaux ?? []), ...(sorte.marques ?? [])].flatMap((n) => n.apporte?.sources ?? []));

/** L'op `o` laisse-t-elle son sort à la Bénédiction d'un établissement (`PlaceService.benediction`) : un `sortOuvert` sans
 *  `spell`, un jeton `deLaBenediction`. Lustria 86 l.82 ; Lustria 88 l.27 */
export const laisseLaBenediction = (o: GameOp): boolean =>
  (o.op === 'sortOuvert' && o.spell === undefined && !o.duMiracle && !o.auChoix) || (o.op === 'grantReverseToken' && o.deLaBenediction === true);

/** La sorte `sorte` lit-elle la Bénédiction de l'établissement : un séjour de l'un de ses niveaux laisse son sort à la
 *  Bénédiction (`laisseLaBenediction`). SEULE lecture, du validateur de l'établissement et de la composition qui le bâtit.
 *  Lustria 86 l.82 */
export const litLaBenediction = (sorte: string, cat: Catalogue): boolean =>
  (entreeDe('lieuxServices', sorte, cat)?.niveaux ?? []).some((n) => (n.apporte?.auSejour?.ops ?? []).some(laisseLaBenediction));

/** La sorte `sorte` se consacre-t-elle à un dieu que choisissent ses investisseurs (`amenagements.consacre`) ?
 *  ADE3 13 l.19 */
export const seConsacre = (sorte: string, cat: Catalogue): boolean =>
  (entreeDe('lieuxServices', sorte, cat)?.niveaux ?? []).some((n) => n.amenagements?.some((a) => a.consacre));

/** Les ops `ops` où la Bénédiction `benediction` (id de sort) d'un établissement nomme le sort qu'elles lui laissent
 *  (`laisseLaBenediction`), le sort ouvert prié sous sa divinité `dieu`. Lustria 86 l.82 ; Lustria 88 l.27 ; #6733 */
export function avecLaBenediction<O extends GameOp>(ops: readonly O[], benediction: Id<'spell'>, dieu: Id<'god'> | undefined): O[] {
  return ops.map((o): O => {
    if (o.op === 'sortOuvert' && !o.spell) return { ...o, spell: { id: benediction }, ...(dieu === undefined ? {} : { dieu: { id: dieu } }) };
    if (o.op !== 'grantReverseToken' || !o.deLaBenediction) return o;
    const { deLaBenediction: _, ...jeton } = o;
    return { ...jeton, spell: { id: benediction } } as O;
  });
}

/** Le niveau dont l'établissement `s` du lieu `lieu` a les avantages dans la vue `vue` : celui que le noyau en dérive
 *  pour une Entreprise ou sous des marques (`niveauxEffectifs`), sinon son niveau bâti. SEULE lecture du niveau d'un apport. ADE3 09 l.11,
 *  l.115 */
export const niveauEnVue = (vue: Pick<VueDuRavitaillement, 'niveauxEffectifs'>, lieu: IdDeLieu, s: Pick<EtablissementCompte, 'id' | 'niveau'>): number | undefined =>
  vue.niveauxEffectifs?.[cleDuNoeud({ lieu, etablissement: s.id })] ?? s.niveau;

/** Le niveau de l'établissement `s` du lieu `lieu` dans la vue (`niveauEnVue`), sous l'écart que ses marques lui donnent
 *  pour l'Activité `pour` ; 0 non bâti. DSLF 060 l.11 */
export function niveauPour(vue: Pick<VueDuRavitaillement, 'niveauxEffectifs' | 'cat'>, lieu: IdDeLieu, s: EtablissementCompte, pour?: string): number {
  const niveau = niveauEnVue(vue, lieu, s) ?? 0;
  return pour === undefined ? niveau : niveauSousLesMarques(s, niveau, vue.cat, pour);
}

/** Ce que déclare de lui la sorte de l'établissement `s` du lieu `lieu`, à son niveau dans la vue (`niveauPour`) ;
 *  `undefined` : non bâti, ou sa sorte n'a pas de niveaux. */
export const niveauDeLEtablissement = (vue: Pick<VueDuRavitaillement, 'niveauxEffectifs' | 'cat'>, lieu: IdDeLieu, s: EtablissementCompte): NiveauDEtablissement | undefined =>
  entreeDe('lieuxServices', s.kind.id, vue.cat)?.niveaux?.[niveauPour(vue, lieu, s) - 1];

/** L'apport du niveau `niveau` (par défaut le bâti) de l'établissement `s` au ravitaillement de son lieu
 *  (`apportAtteint`) ; 0 sans. Lustria 86 l.30 */
export const apportDuNiveau = (s: Pick<EtablissementCompte, 'kind' | 'niveau'>, cat: Catalogue, niveau = s.niveau): number =>
  apportAtteint(entreeDe('lieuxServices', s.kind.id, cat)?.niveaux, niveau, 'ravitaillement') ?? 0;

/** L'apport de l'établissement `s` du lieu `lieu` au ravitaillement : celui de son niveau dans la vue (`niveauEnVue`,
 *  `apportDuNiveau`) et celui qu'il apporte en plus (`ravitaillementEnPlus`). Lustria 86 l.30 ; Lustria 87 l.127 */
const apportDe = (s: EtablissementCompte, lieu: IdDeLieu, vue: VueDuRavitaillement): number =>
  apportDuNiveau(s, vue.cat, niveauEnVue(vue, lieu, s)) + (s.ravitaillementEnPlus ?? 0);

/** Le ravitaillement de la colonie du lieu `place` : la somme des apports de ses établissements en fonction et de ce qu'il reçoit d'ailleurs, et les vacants de chaque lieu.
 *  Tant que cette somme est négative, la consommatrice suivante dans l'ordre de la règle `ordre-de-vacance` (la dernière bâtie, ou la première ; d'un lieu
 *  à l'autre, l'ordre de la carte) est vacante. Lustria 86 l.30 */
function bilanDeLaColonie(place: LieuCompte, vue: VueDuRavitaillement): { somme: number; vacants: ReadonlySet<string> } {
  const lieux = vue.colonie(place.id).map((l) => (l.id === place.id ? place : l));
  const apports = lieux.flatMap((l) => (l.services ?? []).map((s) => ({ lieu: l.id, id: s.id, n: apportDe(s, l.id, vue) })));
  const consommatrices = apports.filter(({ n }) => n < 0);
  const ordre = regle('ordre-de-vacance', vue.cat) === 'premiere-batie' ? consommatrices : [...consommatrices].reverse();
  let somme = apports.reduce((t, { n }) => t + n, lieux.reduce((t, l) => t + (vue.ravitaillementApporte[l.id] ?? 0), 0));
  const vacants = new Set<string>();
  for (const { lieu, id, n } of ordre) {
    if (somme >= 0) break;
    if (lieu === place.id) vacants.add(id);
    somme -= n;
  }
  return { somme, vacants };
}

/** Les établissements vacants du lieu `place`, par id (`bilanDeLaColonie`). Lustria 86 l.30 */
export const structuresVacantes = (place: LieuCompte, vue: VueDuRavitaillement): ReadonlySet<string> =>
  (place.services?.some((s) => apportDe(s, place.id, vue) < 0) ? bilanDeLaColonie(place, vue).vacants : new Set());

/** L'établissement `etablissement` du lieu `place` est-il en fonction : il n'est pas vacant (`structuresVacantes`).
 *  Lustria 86 l.30 */
export const enFonction = (place: LieuCompte, etablissement: Pick<EtablissementCompte, 'id'>, vue: VueDuRavitaillement): boolean =>
  !structuresVacantes(place, vue).has(etablissement.id);

/** Le ravitaillement de la colonie du lieu `place` (`bilanDeLaColonie`), imports et ventes compris. Lustria 86 l.30, l.37, l.40 */
export const ravitaillementDuLieu = (place: LieuCompte, vue: VueDuRavitaillement): number => bilanDeLaColonie(place, vue).somme;
