/**
 * LE GROUPE EN SCÈNE (MyEdO/game#7827) : ce que montre l'écran où le joueur marche et parle, hors combat. Le fil de son
 * histoire (l'Ambition du meneur, l'objectif qu'il suit et où il mène), ce que le groupe voit et peut aborder, la
 * conversation en cours, chaque réponse avec ce qui la lui vaut, ce qu'elle coûte ou ses chances. Lecteur PUR.
 */
import {
  activitesDeLaBete,
  aLInterieur,
  ambitionsDuPorteur,
  bourseDeLaCompagnie,
  caractereDe,
  commandeIci,
  compagnieParId,
  conditionLabel,
  campDe,
  rentreesDesLieux,
  catalogueDu,
  CLIC_DU_CHAMP,
  conversationEnVue,
  coutDeLaSemaine,
  fraisDeLaSemaine,
  gagesDuGroupe,
  dayPhase,
  departVers,
  effetsDeLAppel,
  effectifDeLaCompagnie,
  employeurDuGroupe,
  etablissementTenu,
  entreeDe,
  enVille,
  argentEnMots,
  fromBrass,
  humanizeRefus,
  infirmerieEnVue,
  intentionDuClicDExploration,
  interlocuteursEnScene,
  fenetreDuJeu,
  intentionDeRenvoi,
  joursALaTable,
  libelleDeLActe,
  lieuDuGroupe,
  lieuEnVue,
  marcheursEnVue,
  membresDebout,
  meneurDuMonde,
  estUnePersonneEnScene,
  metierEnVue,
  MINUTES_PER_DAY,
  nomEnVue,
  mauxDe,
  nuitsDeTroupe,
  objectifEnTete,
  objectifsDeLaPartie,
  objectifsEnVue,
  porteursEnVue,
  poursuitesEnVue,
  previsualiserLeTest,
  repasPayes,
  reposEnVue,
  horsDesRangs,
  servicesDuLieu,
  siteDuLieuEnVue,
  siteEnVue,
  sortiesDeLaScene,
  surfaceTientLaMain,
  taverneEnVue,
  tenusALInterieur,
  testSkillLabel,
  toBrass,
  trajetsDepuis,
  versLaPersonne,
  type Catalogue,
  type Combatant,
  type CompagnieDuPlan,
  type ConversationEnVue,
  type FouilleEnVue,
  type GesteDuService,
  type InterlocuteurEnScene,
  type Jeu,
  type MarcheurEnVue,
  type NuitDeTroupe,
  type Pt,
  type RaisonDuRefus,
  type RangDuMembre,
  type TestAnnonce,
  type Money,
  lieutenantsDe,
  rangsDeLaBande,
  refusDeLActeALInfirmerie,
  refusDeNommer,
  refusDeRenvoyer,
  refusDeRepartir,
  refusDuPatient,
  retenusDuGroupe,
  choixDExploration,
} from '../noyau/index';
import { regle } from '../data/schemas/catalogue/catalogue';
import { idDuMetier, metierDe } from '../data/schemas/catalogue/libelles';
import { listeEt, t, type MsgKey } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { garanti } from '../lib/garanti';
import { chargeDuMembre, type ChargeDuMembre } from './charge';
import { annonceDeLAffiche, repliqueDuPorteParole, titreDeLAffiche } from './ecran/lieu';
import type { Apercu, Jeu as JeuDeLHote } from './elements';
import { bandeLibreDe, recruesParMetier } from './fondation';
import type { CoupJoue } from './jouerLeJeu';
import { repliqueDite } from './nouvelles';
import { texteDeLaGeole } from './geole';
import { quandDuMonde } from './formesDeLaProjection';
import { NOM_DE_VERBE } from './verbes.generated';
import { nommable } from './enTeteDeLaFiche';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type ReponseDuNoyau = ConversationEnVue['reponses'][number];

/** Aucun chemin ne mène-t-il le groupe à la case cliquée `cible`, ou à qui s'y tient (`id`) ? */
export function sansChemin(s: Partie, cible: Pt, id?: string): boolean {
  const intention = intentionDuClicDExploration(s, cible, id ?? null);
  return intention?.kind === 'refus' && intention.raison.motif === 'aucunChemin';
}

/** Ce qu'une réponse dit d'elle au joueur, à droite de son texte : ce qui la lui vaut (`titre`), ce qu'elle coûte
 *  (`prix`), ses chances (`test`), ou le combat qu'elle ouvre (`combat`). */
export interface MarqueDeReponse { genre: 'titre' | 'prix' | 'test' | 'combat'; texte: string }

export interface ReponseEnScene { id: string; texte: string; marques: MarqueDeReponse[]; note: string | null; refus: string | null; jeu: JeuDeLHote | { sujet: SujetDeConversation | null }; sujet?: SujetDeConversation }

/** De quoi le groupe parle avec qui traite : de la place qu'il assiège, de celle qu'il rend, de tout autre accord, ou des recrues qui l'attendent. */
export type SujetDeConversation = 'place' | 'reddition' | 'autre' | 'recrues';

/** Quelqu'un ou quelque chose que le groupe peut aborder ; `cle` : c'est là que mène son objectif ; `devant` : la case d'où
 *  il parle à qui s'y tient (`interlocuteursEnScene`), que son `jeu` aborde une fois là. */
export interface PorteurEnScene { id: string; nom: string; role: string | null; personne: boolean; cle: boolean; pos: { x: number; y: number; z: number }; cases: { x: number; y: number; z?: number }[]; devant?: { x: number; y: number; z: number }; jeu: JeuDeLHote }

export interface EnScene {
  /** Le lieu et la date. */
  lieu: string | null;
  /** L'étage où se tient le groupe, dans une scène qui en a plusieurs. */
  etage: string | null;
  /** Ce lieu est l'un des quartiers d'une ville (`enVille`). */
  enVille: boolean;
  quand: string;
  /** Le moment du jour (`dayPhase`), qui teinte la scène. */
  moment: string;
  /** Il fait nuit, ou l'un des siens est blessé : une nuit de sommeil se propose. */
  sommeil: boolean;
  /** L'Ambition en cours du meneur, puis de la partie ; `null` sans elle. */
  ambition: string | null;
  /** L'Ambition dont tout ce que la campagne raconte est joué (`chapitreClos`) ; `null` sans elle. */
  chapitre: { id: string; faites: string[] } | null;
  /** L'objectif que l'on suit (`objectifEnTete`), son récit, et ce qui y mène : le départ vers son lieu, ou, sur place, qui aborder ; `null` : nulle part. */
  but: { titre: string; texte: string; ou: string | null; depart: DepartEnScene | null; aborder: { geste: string; jeu: JeuDeLHote } | null } | null;
  /** Les objectifs ouverts que le joueur peut suivre, le plus neuf en tête, et le geste qui le suit ; `suivie` : celui qu'il a choisi, ou la suite de ce qu'il fait. MyEdO/game#7967 */
  pistes: { id: string; titre: string; texte: string; ou: string | null; suivie: boolean; jeu: JeuDeLHote }[];
  /** Les membres du groupe, leurs Blessures restantes sur leur total, leurs États, leur rang dans la bande (`rangsDeLaBande`). */
  equipe: { id: string; nom: string; vie: [courant: number, max: number]; etats: string[]; rang?: RangDuMembre }[];
  porteurs: PorteurEnScene[];
  /** Les sorties de la scène, à leur case (`sortiesDeLaScene`), chacune avec le départ qu'elle joue. */
  sorties: SortieEnScene[];
  /** Qui parle, montré à son visage, ou une chose de la scène, sans `visage` : le dialogue, sinon ce que proposent la compagnie ou l'établissement abordés, sinon ce qui se joue au site où le groupe est entré, de nom `site`, ou contre ses poursuivants (`siteEnScene`) ; `null`
   *  hors des deux, et sous la fenêtre qui les suspend (`surfaceTientLaMain`). */
  conversation: { orateur: { id: string; nom: string; visage: boolean } | null; site?: string; replique: string; reponses: ReponseEnScene[] } | null;
  /** Plus aucun des siens n'est libre : le groupe attend en geôle, où ses semaines se jouent. */
  captif: boolean;
  /** Le groupe commande au lieu où il se tient (`commandeIci`). */
  commande: boolean;
}

/** Un geste au pied de la scène ; joué, son `id` est ce que le groupe aborde (`abordeEnScene`). */
export interface OffreDuLieu { id: string; nom: string; refus: string | null; jeu: JeuDeLHote }

/** Une sortie de la scène : sa case, le nom du lieu qu'elle gagne et le départ vers lui. */
export interface SortieEnScene { pos: { x: number; y: number; z: number }; nom: string; depart: DepartEnScene }

/** Ce que coûte de gagner un lieu : le mot de son `geste`, sa première marche (`jeu`), qui passe par le lieu voisin `par`, les jours que tiennent les `vivres` du groupe (`vivresDuGroupe` ; `null` aussi quand nul repas du chemin ne se prend sur les sacs) et si tout le chemin tient dans la ville (`surLeChamp`) ; `aAlleger` : le premier membre que sa charge empêche d'avancer, quand elle seule ferme le départ. */
export interface DepartEnScene { lieu: string; par: string; geste: string; jours: number; vivres: number | null; prix: string | null; surLeChamp: boolean; bateau: string | null; refus: string | null; aAlleger: { id: string; nom: string } | null; jeu: JeuDeLHote }

/** Les jours que les vivres des membres `membres` les tiennent ; `null` : nul n'y a faim, ou le tour paie leurs repas (`repasPayes`) et leurs sacs sont vides. */
function vivresDuGroupe(s: Partie, membres: readonly Combatant[]): number | null {
  const jours = joursALaTable(membres, catalogueDu(s));
  return Number.isFinite(jours) && (jours > 0 || !repasPayes(s)) ? jours : null;
}

/** Les vivres du groupe, en jours. */
export const joursDeVivres = (jours: number): string => (jours > 1 ? t('ecran.enScene.vivres', { jours }) : t(jours === 1 ? 'ecran.enScene.vivresPourUn' : 'ecran.enScene.sansVivres'));

/** Ce que demande un départ : les jours de route, le bateau du groupe, le prix du passage, et les vivres que porte le groupe. */
export function precisionsDuDepart(d: Pick<DepartEnScene, 'jours' | 'prix' | 'surLeChamp' | 'vivres' | 'bateau'>): string[] {
  const route = d.jours > 1 ? t('ecran.enScene.route', { jours: d.jours }) : t('ecran.enScene.routePourUn');
  return [
    ...(d.surLeChamp ? [] : [route]),
    ...(d.bateau ? [t('ecran.carte.aSoi', { mode: d.bateau.toLowerCase() })] : []),
    ...(d.prix ? [t('ecran.enScene.prixDuPassage', { prix: d.prix })] : []),
    ...(d.surLeChamp || d.vivres === null ? [] : [joursDeVivres(d.vivres)]),
  ];
}

/** Les chances du plus apte des héros debout au Test `test`, en pour cent ; `null` quand nul Test ne s'annonce, que
 *  l'interlocuteur le jette ou que nul héros ne peut le tenter. */
function chancesDe(s: Partie, test: TestAnnonce | undefined): number | null {
  if (!test || test.interlocuteur) return null;
  if (test.chances !== undefined) return test.chances;
  const chances = membresDebout(s, s.compagnieDuGroupe).flatMap((h) => previsualiserLeTest(s, [h.id], { test })?.chances ?? []);
  return chances.length ? Math.round(Math.max(...chances) * 100) : null;
}

/** Le prix et le Test d'une réponse, à sa droite. */
function marquesDuCout(s: Partie, { prix, test }: Pick<GesteDuService, 'prix' | 'test'>): MarqueDeReponse[] {
  const chances = chancesDe(s, test);
  return [
    ...(prix ? [{ genre: 'prix' as const, texte: argentEnMots(prix) }] : []),
    ...(test ? [{ genre: 'test' as const, texte: [testSkillLabel(test), chances === null ? null : t('ecran.enScene.chances', { chances })].filter(Boolean).join(' ') }] : []),
  ];
}

function reponseEnScene(s: Partie, r: ReponseDuNoyau, cat: Catalogue): ReponseEnScene {
  return {
    id: r.id,
    texte: r.label,
    marques: [
      ...(r.titre ? [{ genre: 'titre' as const, texte: r.titre }] : []),
      ...marquesDuCout(s, r),
      ...(r.gages ? [{ genre: 'prix' as const, texte: t('ecran.enScene.parSemaine', { prix: argentEnMots(r.gages) }) }] : []),
      ...(r.combat ? [{ genre: 'combat' as const, texte: t('ecran.enScene.combat') }] : []),
    ],
    note: r.combat?.avis ? [r.note?.replace(/[^.!?…]$/, '$&.'), t(`prevision.${r.combat.avis}`)].filter(Boolean).join(' ') : r.note || null,
    refus: humanizeRefus(r.refus ?? null, cat),
    jeu: { type: r.geste.verbe, args: r.geste.args },
  };
}

/** Les gestes de chaque sujet, au début de leur id ; `test` : ceux seulement qu'un Test décide ; `page` : il s'aborde même pour une seule réponse, sur
 *  sa page. */
const SUJETS: readonly { sujet: SujetDeConversation; de: readonly string[]; test?: true; page?: true }[] = [
  { sujet: 'place', de: ['sommer/'], test: true }, { sujet: 'reddition', de: ['rendre/'] }, { sujet: 'autre', de: ['proposer', 'present', 'denoncer', 'trahir'] }, { sujet: 'recrues', de: [], page: true },
];

const sujetDe = (g: GesteDuService): SujetDeConversation | undefined => SUJETS.find((x) => x.de.some((debut) => g.id.startsWith(debut)) && (!x.test || g.test))?.sujet;

/** La conversation `c` telle qu'elle s'ouvre : d'abord ce qui presse et chaque sujet à aborder ; `ouvert`, les réponses de ce sujet seul, puis de quoi en
 *  revenir. Un sujet à une réponse la donne tout de suite, sauf s'il a sa page. PUR. MyEdO/game#7712 */
export function conversationParSujet(c: NonNullable<EnScene['conversation']>, ouvert: SujetDeConversation | null): NonNullable<EnScene['conversation']> {
  const ranges = SUJETS.filter(({ sujet, page }) => c.reponses.filter((r) => r.sujet === sujet).length > (page ? 0 : 1)).map((x) => x.sujet);
  const aborder = (sujet: SujetDeConversation | null, texte: string): ReponseEnScene => ({ id: `sujet/${sujet ?? 'revenir'}`, texte, marques: [], note: null, refus: null, jeu: { sujet } });
  if (ouvert && ranges.includes(ouvert)) return {
    ...c, replique: t(`ecran.enScene.sujet.${ouvert}.replique`), reponses: [...c.reponses.filter((r) => r.sujet === ouvert), aborder(null, t('ecran.enScene.sujet.revenir'))],
  };
  const [laisser, ...presse] = c.reponses.filter((r) => !r.sujet || !ranges.includes(r.sujet)).reverse();
  return { ...c, reponses: [...presse.reverse(), ...ranges.map((x) => aborder(x, t(`ecran.enScene.sujet.${x}`))), laisser] };
}

/** Les recrues présentées au groupe à son lieu (`recruesParMetier`), chacune en réponse qui l'engage. MyEdO/game#7875 */
function recruesEnScene(s: Partie, cat: Catalogue): ReponseEnScene[] {
  const faction = entreeDe('factions', compagnieParId(s, s.compagnieDuGroupe)?.faction, cat);
  return recruesParMetier(s, faction?.races?.[0], cat).map(({ nom, offre, cout, offertes }) => ({
    id: `engager/${offre.id}`, texte: t('ecran.enScene.engager', { metier: nom }), marques: [{ genre: 'prix', texte: cout }],
    note: offertes.length > 1 && !bandeLibreDe(s, offre.id) ? t('ecran.fondation.aRecruter', { n: offertes.length }) : null, refus: humanizeRefus(offre.refus, cat), jeu: offre.engagement, sujet: 'recrues',
  }));
}

/** Le geste `g` d'un établissement ou d'une compagnie, en réponses : ce qu'il engage sous son nom, et le refus d'une affiche
 *  qu'on propose au groupe ; de l'offre dont les recrues sont déjà là, ces recrues. */
function reponsesDuService(s: Partie, g: GesteDuService, cat: Catalogue): ReponseEnScene[] {
  const recrues = g.refus?.motif === 'candidatsDejaLa' ? recruesEnScene(s, cat) : [];
  if (recrues.length) return recrues;
  const { affiche, engage, decliner } = g;
  const gain = engage?.montantAuSolde ?? engage?.gages;
  const note = affiche ? annonceDeLAffiche(affiche) : !engage ? g.note ?? null : [
    engage.recit,
    engage.montantAuSolde === undefined || gain === undefined ? null : t('ecran.enScene.auSolde', { montant: argentEnMots(fromBrass(gain)) }),
    engage.delaiJours === undefined ? null : t('ecran.enScene.delai', { jours: engage.delaiJours }),
  ].filter(Boolean).join(' ');
  const reponse = (id: string, texte: string, geste: GesteDuService['geste'], reste: Partial<ReponseEnScene> = {}): ReponseEnScene =>
    ({ id, texte, marques: [], note: null, refus: null, jeu: { type: geste.verbe, args: geste.args }, ...reste });
  return [
    reponse(g.id, affiche ? titreDeLAffiche(affiche) : g.libelle, g.geste, { marques: marquesDuCout(s, g), note, refus: humanizeRefus(g.refus, cat), sujet: sujetDe(g) }),
    ...(decliner ? [reponse(`${g.id}/decliner`, decliner.libelle, decliner.geste)] : []),
  ];
}

/** Ce que dit `x` à qui l'aborde : le meneur d'une compagnie, combien des siens l'attendent et ce qu'il fait, ou ce qui le lie au groupe, ou, s'il emploie le groupe (`employeur`), qu'il l'attend ; un porte-parole, sa parole (`repliqueDuPorteParole`). */
function repliqueDe({ nom, parole }: InterlocuteurEnScene, employeur: boolean): string {
  if (parole.de !== 'compagnie') return repliqueDuPorteParole(parole);
  const autres = parole.effectif - 1;
  return [`*${t('ecran.enScene.compagnie', { nom, suite: t(autres ? 'ecran.enScene.suite' : 'ecran.enScene.seul', { n: autres }) })}${parole.accord === null ? '' : ` ${parole.accord}`}*`,
    t(employeur ? 'ecran.enScene.rejointe' : parole.accord !== null ? 'ecran.enScene.lie' : parole.but === null ? 'ecran.enScene.passage' : `ecran.enScene.but.${parole.but}`)].join('\n\n');
}

/** Le début de l'id d'un établissement que nul ne tient dans la scène (`offresDuLieu`). */
export const SANS_TENANCIER = 'service/';
/** L'id de l'embuscade que le groupe tend sur une route de son lieu. */
export const GUET = 'guet';

/** Chaque route du lieu que le groupe peut guetter, en réponse ; aucune hors de tout lieu. DSLF 099 l.7 ; MyEdO/game#7875 */
function guetsEnScene(s: Partie, cat: Catalogue): ReponseEnScene[] {
  const ici = lieuDuGroupe(s);
  return (ici ? trajetsDepuis(s, s.worldMap!, ici) : []).flatMap(({ route, vers, ordres }) => ordres.filter(({ ordre }) => ordre === 'embusquer').map(({ donne, refus, geste }) => ({
    id: `${GUET}/${route}`, texte: t(donne ? 'ecran.enScene.nePlusGuetter' : 'ecran.enScene.guetter', { lieu: vers }), marques: [], note: null,
    refus: humanizeRefus(refus, cat), jeu: { type: geste.verbe, args: geste.args },
  })));
}

/** Pourquoi rien ne se joue de `reponses` : la raison de la première ; `null` : l'une se joue. */
const refusDeToutes = (reponses: readonly ReponseEnScene[]): string | null => (reponses.every((r) => r.refus !== null) ? reponses[0].refus : null);

/** L'offre d'un lieu qui y fait entrer au site (`offresDuLieu`). */
export const SITE_DU_LIEU = 'site';

/** Ce que le lieu du groupe offre et que rien dans sa scène ne tient : ses établissements sans tenancier ni porte, ses intérieurs
 *  sans porte, son site, ses routes à guetter. Celui que l'on tient à l'intérieur (`tenusALInterieur`) ne
 *  se répète pas dehors : il n'y paraît qu'à qui, cette porte close, peut en prendre une offre. MyEdO/game#7875 */
export function offresDuLieu(s: Partie): OffreDuLieu[] {
  const auLieu = { ...s, lieuOuvert: true };
  const vu = s.scene && !s.site && !aLInterieur(s) ? lieuEnVue(auLieu) : null;
  if (!vu) return [];
  const cat = catalogueDu(s);
  const tenus = new Set<string | undefined>(s.scene!.entities.map((e) => e.etablissement?.id));
  const ouvrir: JeuDeLHote = { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] };
  const site = siteDuLieuEnVue(s);
  const guets = guetsEnScene(auLieu, cat);
  const dedans = tenusALInterieur(s);
  const proposes = vu.services.map((x) => ({ ...x, gestes: x.gestes.filter((g) => !g.jamais) })).filter((x) => x.gestes.length && !tenus.has(x.id));
  // L'offre d'un seul geste en porte le nom, sauf si un autre établissement offre le même.
  const nomPropre = (x: (typeof proposes)[number]) => (x.gestes.length === 1 && x.gestes[0].nomPropre ? x.gestes[0].libelle : null);
  const uneFois = (nom: string) => proposes.filter((x) => nomPropre(x) === nom).length === 1;
  const poi = new Map(lieuDuGroupe(s)?.poi?.map((p) => [p.id, p.service?.id]));
  return [
    ...(site ? [{ id: SITE_DU_LIEU, nom: site.nom, refus: humanizeRefus(site.refus, cat), jeu: { type: site.geste.verbe, args: site.geste.args } }] : []),
    ...(guets.length ? [{ id: GUET, nom: t('ecran.carte.embusquer'), refus: refusDeToutes(guets), jeu: ouvrir }] : []),
    ...vu.pointsDInteret.filter((p) => !tenus.has(poi.get(p.id))).map(({ id, nom, geste: { geste, refus } }) => ({
      id, nom, refus: humanizeRefus(refus, cat), jeu: { suite: [ouvrir, { type: geste.verbe, args: geste.args }] },
    })),
    ...proposes.flatMap((x) => {
      const { id, nom, gestes } = x, propre = nomPropre(x);
      const refus = refusDeToutes(gestes.flatMap((g) => reponsesDuService(s, g, cat)));
      const porteOuverte = dedans.get(id);
      return porteOuverte === undefined || (!porteOuverte && refus === null) ? [{ id: SANS_TENANCIER + id, nom: propre && uneFois(propre) ? propre : nom, refus, jeu: ouvrir }] : [];
    }),
  ];
}

/** Vrai si l'établissement `service` du lieu du groupe a un geste à lui offrir, ouvert ou non. */
export const serviceQuiSOffre = (s: Partie, service: string): boolean => !!lieuEnVue({ ...s, lieuOuvert: true })?.services.find((x) => x.id === service)?.gestes.some((g) => !g.jamais);

/** Ce que propose qui se tient dans la scène (`interlocuteursEnScene`), l'établissement que tient l'entité `aborde` ou celui que nul n'y tient, ses routes à guetter, l'écran du lieu ouvert ; `null`
 *  sans l'un ni l'autre. MyEdO/game#7827 ; MyEdO/game#7712 */
function abordeEnScene(s: Partie, aborde: string | null, cat: Catalogue): EnScene['conversation'] {
  if (aborde === null || fenetreDuJeu(s)?.cle !== 'ecranDuLieu') return null;
  const laisser: ReponseEnScene = { id: 'laisser', texte: t('ecran.enScene.laisser'), marques: [], note: null, refus: null, jeu: { type: NOM_DE_VERBE.fenetreFermer, args: ['ecranDuLieu'] } };
  if (aborde === GUET) return { orateur: null, replique: t('ecran.enScene.guet'), reponses: [...guetsEnScene(s, cat), laisser] };
  const face = interlocuteursEnScene(s).find((x) => x.heros.id === aborde);
  if (face) return {
    orateur: { id: aborde, nom: nomEnVue(s, aborde) ?? face.nom, visage: true },
    replique: repliqueDe(face, employeurDuGroupe(s)?.id === face.id),
    reponses: [...face.gestes.flatMap((g) => reponsesDuService(s, g, cat)), laisser],
  };
  const tenancier = s.scene?.entities.find((e) => e.id === aborde);
  const tenu = tenancier?.etablissement?.id ?? (aborde.startsWith(SANS_TENANCIER) ? aborde.slice(SANS_TENANCIER.length) : undefined);
  if (tenu === undefined) return null;
  const service = lieuEnVue(s)?.services.find((x) => x.id === tenu);
  const gestes = (service?.gestes ?? []).filter((g) => !g.jamais);
  const ferme = gestes.length ? undefined : service?.gestes[0]?.refus;
  const nom = tenancier?.kind === 'personnage' ? nomEnVue(s, aborde) : null;
  return {
    orateur: nom ? { id: aborde, nom, visage: true } : null,
    replique: ferme ? humanizeRefus(ferme, cat)! : service ? service.accueil ?? (tenancier ? t('ecran.enScene.etablissement') : service.nom) : t('ecran.enScene.rien'),
    reponses: [...[...gestes.filter((g) => g.refus === null), ...gestes.filter((g) => g.refus !== null)].flatMap((g) => reponsesDuService(s, g, cat)), laisser],
  };
}

/** Le membre de la bande à alléger d'abord quand `refus` la dit trop chargée pour avancer ; `null` sinon. PUR. */
export const aAlleger = (s: Partie, refus: RaisonDuRefus | null | undefined): Pick<MembreDeLaBande, 'id' | 'nom'> | null =>
  (refus?.motif === 'membresTropCharges' ? bandeEnScene(s).find((m) => m.charge.immobile) ?? null : null);

/** Le départ du groupe vers le lieu `cible` (`departVers`), ou de l'intérieur où il est vers la rue de son lieu ; `null` sans
 *  chemin, ou s'il s'y tient. */
export function departEnScene(s: Partie, cible: string): DepartEnScene | null {
  const ici = lieuDuGroupe(s);
  if (ici?.id === cible && aLInterieur(s)) return {
    lieu: cible, par: cible, geste: t('ecran.enScene.sortir'), jours: 0, vivres: null, prix: null, surLeChamp: true, bateau: null, refus: null, aAlleger: null,
    jeu: { suite: [{ type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, { type: NOM_DE_VERBE.fenetreChoisir, args: ['ecranDuLieu', 'entrer', ici.scene.id] }] },
  };
  const lieu = s.worldMap?.places.find((p) => p.id === cible);
  const depart = lieu && departVers({ ...s, catalogue: catalogueDu(s) }, lieu.id);
  if (!lieu || !depart) return null;
  return {
    lieu: lieu.id, par: depart.par, geste: t(depart.jours === 0 ? 'ecran.enScene.aller' : 'ecran.enScene.partir', { lieu: lieu.label }), jours: depart.jours, vivres: depart.surSesSacs ? vivresDuGroupe(s, effectifDeLaCompagnie(s, s.compagnieDuGroupe)) : null, prix: depart.prix ? argentEnMots(fromBrass(depart.prix)) : null, surLeChamp: depart.jours === 0,
    bateau: depart.bateau, refus: humanizeRefus(depart.refus, catalogueDu(s)), aAlleger: aAlleger(s, depart.refus),
    jeu: { type: depart.geste.verbe, args: [...depart.geste.args] },
  };
}

/** De l'intérieur où il vit, le groupe trouve-t-il dehors un établissement que rien n'y tient ? Ailleurs, toute sortie mène. MyEdO/game#7875 */
function dehorsMene(s: Partie): boolean {
  if (!aLInterieur(s) || campDe(s, compagnieParId(s, s.compagnieDuGroupe)!) !== lieuDuGroupe(s)!.id) return true;
  const tenus = new Set<string | undefined>(s.scene!.entities.map((e) => e.etablissement?.id));
  return servicesDuLieu(s).some((x) => !tenus.has(x.id) && x.scene?.id !== s.scene!.id);
}

/** Les sorties de la scène du groupe qu'un départ joue, à leur case ; aucune d'un camp dont le dehors n'offre rien (`dehorsMene`). */
const sortiesEnScene = (s: Partie): SortieEnScene[] => (dehorsMene(s) ? sortiesDeLaScene(s) : []).flatMap(({ lieu, pos }) => {
  const depart = departEnScene(s, lieu);
  return depart ? [{ pos: { ...pos, z: pos.z ?? 0 }, nom: s.worldMap!.places.find((p) => p.id === lieu)!.label, depart }] : [];
});

/** Les cases que le meneur a parcourues pendant les appels de `resultats`, de la première à la dernière ; vide s'il n'a
 *  pas marché, ou hors de la scène de `s`. */
export function marcheEnScene(s: Partie, resultats: CoupJoue['resultats']): { x: number; y: number; z: number }[] {
  const meneur = meneurDuMonde(s, catalogueDu(s))?.id;
  return resultats.flatMap((r) => effetsDeLAppel(s, r.evenements))
    .flatMap((e) => (e.quoi === 'deplacement' && e.qui === meneur ? e.cases.map(({ x, y, z = 0 }) => ({ x, y, z })) : []))
    .filter((c, i, toutes) => i === 0 || c.x !== toutes[i - 1].x || c.y !== toutes[i - 1].y || c.z !== toutes[i - 1].z);
}

/** Ce qu'offre la chose `id` de la scène : entrer, à la porte d'un établissement du lieu dont l'intérieur est une autre
 *  scène ; approcher, à ce qui en tient un sans intérieur ; `null` quand elle n'en tient aucun pour lui (`etablissementTenu`). */
function roleDeLaChose(s: Partie, id: string): string | null {
  const tenu = etablissementTenu(s, id);
  if (!tenu) return null;
  return t(tenu.scene && tenu.scene.id !== s.scene!.id ? 'ecran.enScene.entrer' : 'ecran.enScene.approcherDe');
}

/** Ce que tente chaque héros à la fouille `f`, puis le combat contre ce qui la garde ; un refus commun à tous se dit une fois. */
function gestesDeLaFouille(s: Partie, f: FouilleEnVue, cat: Catalogue): ReponseEnScene[] {
  const duree = f.jours ? [{ genre: 'prix' as const, texte: t('ecran.enScene.jours', { jours: f.jours }) }] : [];
  const [premier] = f.gestes;
  const commun = premier?.refus && f.gestes.every((g) => g.refus?.motif === premier.refus?.motif) ? premier.refus : null;
  return [
    ...(commun ? [{ id: f.activite, texte: f.nom, marques: duree, note: null, refus: humanizeRefus(commun, cat), jeu: { type: premier.geste.verbe, args: premier.geste.args } }]
      : f.gestes.map((g): ReponseEnScene => ({
        id: `${f.activite}/${g.heros}`,
        texte: t('ecran.enScene.fouille', { heros: s.party.find((h) => h.id === g.heros)?.label ?? g.heros, nom: f.nom }),
        marques: [...duree, ...(g.test ? [{ genre: 'test' as const, texte: `${g.test.libelle} ${t('ecran.enScene.chances', { chances: g.test.chances })}` }] : [])],
        note: null, refus: humanizeRefus(g.refus, cat), jeu: { type: g.geste.verbe, args: g.geste.args },
      }))),
    ...(f.combat ? [{
      id: `${f.activite}/combat`, texte: t('ecran.enScene.affronter', { engages: f.combat.engages, adversaires: listeEt(f.combat.adversaires.map(({ nom, nombre }) => `${nombre} ${nom}`)) }),
      marques: [{ genre: 'combat' as const, texte: t('ecran.enScene.combat') }], note: t(`prevision.${f.combat.avis}`), refus: humanizeRefus(f.combat.refus, cat), jeu: { type: f.combat.geste.verbe, args: f.combat.geste.args },
    }] : []),
  ];
}

/** Le geste qui met la bande du groupe sur la piste d'une compagnie de la carte ; `null` pour celle qui ne se suit pas. MyEdO/game#7875 */
export function pisteEnScene(s: Partie, { piste }: Pick<CompagnieDuPlan, 'piste'>): { refus: string | null; jeu: JeuDeLHote } | null {
  return piste ? { refus: humanizeRefus(piste.refus, catalogueDu(s)), jeu: { type: piste.geste.verbe, args: piste.geste.args } } : null;
}

/** Le site où le groupe est entré, ou ses poursuivants où qu'il soit, dans l'allure d'une conversation sans visage ; `null`
 *  sans l'un ni l'autre. Lustria 84 l.44-51, Lustria 85 l.27-51 */
function siteEnScene(s: Partie, cat: Catalogue): EnScene['conversation'] {
  const poursuites = poursuitesEnVue(s);
  const site = siteEnVue(s);
  if (!poursuites.length && !site) return null;
  const sortie = site && siteDuLieuEnVue(s);
  const fouilles = poursuites.length ? poursuites : site!.fouilles.filter((f) => !f.close);
  const { rangee } = site ?? {};
  const aSesTrousses = poursuites.flatMap((f) => f.combat?.adversaires.map(({ nom, nombre }) => `${nombre} ${nom}`) ?? []);
  const etat = fouilles.some((f) => f.combat) ? t('ecran.enScene.garde') : fouilles.length && !rangee?.dit ? t('ecran.enScene.voieLibre') : null;
  return {
    orateur: null, ...(poursuites.length || !rangee ? {} : { site: rangee.nom }),
    replique: poursuites.length ? t(aSesTrousses.length ? 'ecran.enScene.poursuite' : 'ecran.enScene.poursuiteSansNombre', { adversaires: listeEt(aSesTrousses) }) : [fouilles.length ? lieuDuGroupe(s)?.prose : undefined, rangee?.dit !== rangee?.nom ? rangee?.dit : undefined, etat].filter(Boolean).join('\n\n'),
    reponses: [
      ...fouilles.flatMap((f) => gestesDeLaFouille(s, f, cat)),
      ...(sortie && !poursuites.length ? [{ id: sortie.geste.verbe, texte: sortie.nom, marques: [], note: null, refus: humanizeRefus(sortie.refus, cat), jeu: { type: sortie.geste.verbe, args: sortie.geste.args } }] : []),
    ],
  };
}

/** Le choix qu'offre l'entité abordée, à portée du groupe (`choixDExploration`) ; `null` sans choix. */
export const choixAborde = (s: Partie, aborde: string | null) => (aborde === null ? null : choixDExploration(s, aborde));

/** La question du choix que l'entité abordée offre (`choixAborde`) ; `null` sans choix. */
function choixEnScene(s: Partie, aborde: string | null, cat: Catalogue): EnScene['conversation'] {
  const choix = choixAborde(s, aborde);
  if (!choix) return null;
  return {
    orateur: { id: choix.porteurId, nom: choix.porteurLabel ?? '', visage: estUnePersonneEnScene(s, choix.porteurId) },
    replique: t('ecran.enScene.queFaire'),
    reponses: [
      ...choix.offres.map((o): ReponseEnScene => ({ id: o.id, texte: o.label, marques: marquesDuCout(s, { prix: o.prix?.montant }), note: null, refus: o.gate.ok ? null : humanizeRefus(garanti(o.gate.reason, o.id, 'raison du refus de l’offre'), cat), jeu: { type: NOM_DE_VERBE.jouerAction, args: [choix.porteurId, o.id] } })),
      { id: 'laisser', texte: t('ecran.enScene.laisser'), marques: [], note: null, refus: null, jeu: { suite: [] } },
    ],
  };
}

/** Le héros `h` au pied de l'écran : ses Blessures, ses États et ses maux, ou sa mort, et son rang. */
const membreEnScene = (h: Combatant, rangs: ReturnType<typeof rangsDeLaBande>, cat: Catalogue): EnScene['equipe'][number] => ({ rang: rangs(h.id), id: h.id, nom: h.label, vie: [h.wounds.current, h.wounds.max], etats: h.dead ? [t('ecran.mort')] : [
  ...h.conditions.map((e) => (e.value > 1 ? `${conditionLabel(e.id)} ×${e.value}` : conditionLabel(e.id))),
  ...mauxDe(h, cat).map(([, x]) => x.libelle),
] });

/** Un membre de la bande et sa troupe : les membres sans rang d'un même profil, une créature du bestiaire ou un métier (`idDuMetier`) ;
 *  `null` à qui a un rang, ou partout sans rangs ; `nommable`, qui peut prendre un rang (`nommable`) ; `bete`, une bête que son Trait borne (`activitesDeLaBete`) ; sa charge, et ses PX à dépenser. */
export type MembreDeLaBande = EnScene['equipe'][number] & { nommable: boolean; bete: boolean; troupe: string | null; charge: ChargeDuMembre; px: number };
/** Les héros `heros` autour de leur chef : lui, ses lieutenants, puis ses troupes, chacune d'un tenant. MyEdO/game#7875 */
function rangesEnBande(s: Partie, heros: readonly Combatant[]): { h: Combatant; membre: MembreDeLaBande }[] {
  const rangs = rangsDeLaBande(s, s.compagnieDuGroupe), cat = catalogueDu(s);
  const bande = heros.map((h) => ({ h, membre: { ...membreEnScene(h, rangs, cat), nommable: !rangs(h.id) && nommable(s, h, cat), bete: activitesDeLaBete(h, cat) !== undefined, charge: chargeDuMembre(h, cat), px: h.xp ?? 0, troupe: rangs(h.id) || !s.reglageDuTour?.lieutenants ? null : h.creatureId ?? `${h.species}/${idDuMetier(h, cat)}` } }));
  const troupes = [...new Set(bande.map(({ membre }) => membre.troupe))];
  const place = ({ membre: m }: (typeof bande)[number]) => (m.rang === 'chef' ? -2 : m.rang ? -1 : troupes.indexOf(m.troupe));
  return bande.sort((x, y) => place(x) - place(y));
}
const vivantsDuGroupe = (s: Partie): Combatant[] => effectifDeLaCompagnie(s, s.compagnieDuGroupe).filter((h) => !h.dead);
/** Toute la bande du groupe (`rangesEnBande`), ou ceux qu'on lui retient quand nul n'est libre. MyEdO/game#7875 */
export function bandeEnScene(s: Partie): MembreDeLaBande[] {
  const vivants = vivantsDuGroupe(s);
  return rangesEnBande(s, vivants.length ? vivants : retenusDuGroupe(s).map((d) => d.heros)).map(({ membre }) => membre);
}

/** Un membre du groupe : ce qu'il est, son caractère s'il en a un, le geste qui le renvoie, et les rôles de marche qui s'offrent à lui (`marcheursEnVue`), chacun sous sa `famille`, ce qu'il rapporte en `effet`. */
export interface MarcheurEnScene extends MembreDeLaBande { qui: string | null; caractere: string | null; renvoi: { jeu: JeuDeLHote; refus: string | null }; roles: { id: string; libelle: string; famille: MarcheurEnVue['roles'][number]['famille']; effet: string | null; competence: string | null; tenu: boolean; refus: string | null; jeu: JeuDeLHote }[] }

/** La bourse du groupe et, quand le tour paie ses repas, ce que lui coûte la semaine, repas et gages (`coutDeLaSemaine`). LDB 58 l.36 */
function bourseEnScene(s: Partie): string {
  const semaine = coutDeLaSemaine(s);
  return [argentEnMots(bourseDeLaCompagnie(s, s.compagnieDuGroupe)), ...(semaine ? [t('ecran.enScene.parSemaine', { prix: argentEnMots(semaine) })] : [])].join(' · ');
}

/** Ce que coûte la semaine `prix` à la bourse `argent`, et si elle ne peut la payer (`manque`) ; `null` : rien à payer. PUR. LDB 75 l.5 */
export function gagesEnMots(prix: Money | null, argent: Money): { texte: string; manque: boolean } | null {
  if (!prix || !toBrass(prix)) return null;
  const manque = toBrass(prix) - toBrass(argent);
  return manque > 0 ? { texte: t('ecran.enScene.gagesImpayables', { prix: argentEnMots(prix), manque: argentEnMots(fromBrass(manque)) }), manque: true }
    : { texte: t('ecran.enScene.gagesDeLaSemaine', { prix: argentEnMots(prix) }), manque: false };
}

/** L'argent du groupe, et sa `fin` de semaine : ce que lui coûtent les gages de ses gens et leurs repas (`fraisDeLaSemaine`), ce qui lui `manque` pour les payer, puis ce que rapportent ses quartiers, une fois la paie faite (`rapporterLeLieu`), et ce qu'il en restera ; `fin` nulle : rien n'y entre ni n'en sort. */
export interface BourseDeLaBande { argent: Money; fin: { comptes: Apercu; manque: Money | null } | null }
/** La bourse de la bande du groupe. PUR. LDB 58 l.36 ; LDB 75 l.5 */
export function bourseDeLaBande(s: Partie): BourseDeLaBande {
  const argent = bourseDeLaCompagnie(s, s.compagnieDuGroupe), frais = fraisDeLaSemaine(s) ?? { repas: fromBrass(0), gages: gagesDuGroupe(s) };
  const rapport = rentreesDesLieux({ ...s, catalogue: catalogueDu(s) });
  const paie = [{ nom: t('ecran.gages'), sous: -toBrass(frais.gages) }, { nom: t('ecran.bourse.repas'), sous: -toBrass(frais.repas) }], somme = (l: readonly { sous: number }[]) => l.reduce((n, m) => n + m.sous, 0);
  const solde = toBrass(argent) + somme(paie), rentree = { nom: t(solde < 0 ? 'ecran.bourse.quartiersApres' : 'ecran.bourse.quartiers'), sous: rapport };
  const ligne = (nom: string, sous: number, ton?: 'perte' | 'somme') => ({ nom, valeur: argentEnMots(fromBrass(Math.abs(sous))), ...(ton && { ton }) });
  const dites = (l: readonly { nom: string; sous: number }[]) => l.filter((m) => m.sous !== 0).map((m) => ({ nom: m.nom, valeur: avecSigne(m.sous, (n) => argentEnMots(fromBrass(n))), ...(m.sous < 0 && { ton: 'perte' as const }) }));
  return { argent, fin: rapport || somme(paie) ? { manque: solde < 0 ? fromBrass(-solde) : null, comptes: {
    nom: t('ecran.bourse.fin'),
    lignes: [ligne(t('ecran.bourse'), toBrass(argent)), ...dites(paie), ...(solde < 0 ? [ligne(t('ecran.bourse.manque'), solde, 'perte'), ...dites([rentree])] : [...dites([rentree]), ligne(t('ecran.bourse.reste'), solde + rapport, 'somme')])],
  } } : null };
}

/** Les places de lieutenant de la bande du groupe, `tenues` sur `max` ; `null` sans lieutenants au jeu. PUR. MyEdO/game#7875 */
export function placesDeLieutenant(s: Pick<Partie, 'compagnies' | 'party' | 'compagnieDuGroupe' | 'reglageDuTour'>): { tenues: number; max: number } | null {
  const max = s.reglageDuTour?.lieutenants?.max;
  return max === undefined ? null : { tenues: lieutenantsDe(s, s.compagnieDuGroupe).length, max };
}

/** Les places de lieutenant de la bande du groupe (`placesDeLieutenant`), et ses membres sans rang qui peuvent avoir un rang (`horsDesRangs`), chacun au geste qui l'y nomme (`refusDeNommer`). MyEdO/game#7875 */
export interface NominationsEnScene { places: { tenues: number; max: number }; candidats: { nom: string; jeu: JeuDeLHote; refus: string | null }[] }

/** Les membres du groupe prêts à se battre : debout (`membresDebout`), une Blessure au moins. */
export const pretsDuGroupe = (s: Partie) => membresDebout(s, s.compagnieDuGroupe).filter((h) => h.wounds.current > 0);

/** Le groupe et ce qu'il emporte : le nom de sa faction, ses membres libres (`rangesEnBande`), combien sont `prets` à se battre (`pretsDuGroupe`), sa `bourse` (`bourseEnScene`), son `argent`, les jours que tiennent ses vivres (`vivresDuGroupe`), la place qu'il lui reste, et, dès qu'un membre porte trop, le geste qui répartit la charge (`repartirLaCharge`). */
export function groupeEnScene(s: Partie): { repartir: { jeu: JeuDeLHote; refus: string | null } | null; nom: string | null; membres: MarcheurEnScene[]; prets: number; bourse: string; argent: Money; vivres: number | null; places: string; nominations: NominationsEnScene | null } {
  const cat = catalogueDu(s);
  const membres = vivantsDuGroupe(s);
  const marcheurs = new Map(marcheursEnVue(s).map((m) => [m.id, m]));
  const libres = Math.max(0, s.tailleDuGroupe - s.party.length);
  const argent = bourseDeLaCompagnie(s, s.compagnieDuGroupe);
  const ranges = rangesEnBande(s, membres), places = placesDeLieutenant(s);
  const sansRepartir = refusDeRepartir(s);
  return {
    repartir: sansRepartir?.motif === 'personneTropCharge' ? null : { jeu: { type: NOM_DE_VERBE.repartirLaCharge, args: [] }, refus: humanizeRefus(sansRepartir, cat) },
    nominations: places ? {
      places,
      candidats: ranges.flatMap(({ h, membre }) => (membre.rang || horsDesRangs(h, cat) ? [] : [{ nom: membre.nom, jeu: { type: NOM_DE_VERBE.designerLeLieutenant, args: [h.id] }, refus: humanizeRefus(refusDeNommer(s, h.id), cat) }])),
    } : null,
    nom: entreeDe('factions', compagnieParId(s, s.compagnieDuGroupe)?.faction, cat)?.label ?? null, prets: pretsDuGroupe(s).length,
    membres: ranges.map(({ h, membre }) => ({
      ...membre, qui: metierDe(h, cat), caractere: caractereDe(h, cat).map((r) => r.libelle).join(' · ') || null,
      renvoi: { jeu: intentionDeRenvoi(h.id), refus: membres.length === 1 ? t('ecran.groupe.renvoyer.dernier') : humanizeRefus(refusDeRenvoyer(s, h.id), cat) },
      roles: (marcheurs.get(h.id)?.roles ?? []).map(({ id, libelle, famille, effet, competence, tenu, refus, geste }) => ({ id, libelle, famille, effet, competence, tenu, refus: humanizeRefus(refus, cat), jeu: { type: geste.verbe, args: geste.args } })),
    })),
    bourse: bourseEnScene(s), argent, vivres: vivresDuGroupe(s, membres),
    places: t(libres > 1 ? 'ecran.enScene.places' : libres === 1 ? 'ecran.enScene.unePlace' : 'ecran.enScene.sansPlace', { places: libres }),
  };
}

/** L'Ambition tenue, sans lieu où aller pour elle, dont il ne reste que la dernière étape, que rien en jeu ne franchit (sans `quand`), et ses étapes faites. */
function chapitreClos({ ambition, enPile, soldees }: ReturnType<typeof ambitionsDuPorteur>[number]): EnScene['chapitre'] {
  return soldees.length && enPile.length === 1 && !enPile[0].when ? { id: ambition.id, faites: soldees.flatMap((e) => e.desc ?? []) } : null;
}
/** La table où un seul jeu se joue contre une seule personne, en conversation avec elle : ce qu'on y gagne ou ce qu'on vient d'y gagner, et une réponse par mise que le meneur peut poser ;
 *  `null` sans elle. MyEdO/game#7967 */
function tableEnScene(s: Partie, cat: Catalogue): EnScene['conversation'] {
  const tables = fenetreDuJeu(s)?.cle === 'jeuxDeTaverne' ? taverneEnVue(s, cat)?.tables ?? [] : [];
  const joueur = tables.length === 1 && (tables[0].joueurs.find((h) => h.id === meneurDuMonde(s, cat)?.id) ?? tables[0].joueurs[0]);
  if (!joueur || joueur.options.length !== 1) return null;
  const [table] = tables, [{ nom, valeur, refus }] = joueur.options, bilan = s.tavernGames?.result;
  return {
    orateur: valeur.nature === 'pnj' ? { id: valeur.id, nom, visage: true } : null,
    replique: bilan ? t(`ecran.enScene.jeu.${bilan.resultat.winner}`, { nom }) : t('ecran.enScene.jeu.regle', { jeu: table.nom, test: table.test }),
    reponses: [
      ...[1, regle('taverne-mise-moyenne', cat), regle('taverne-mise-forte', cat)].map((n) => n * joueur.mise).filter((mise, i) => !i || mise <= joueur.bourse).map((mise): ReponseEnScene => ({
        id: `mise/${mise}`, texte: t('ecran.enScene.jeu.miser', { mise: argentEnMots(fromBrass(mise)) }), marques: [{ genre: 'test', texte: `${table.test} ${joueur.score}` }], note: null,
        refus: humanizeRefus(refus, cat), jeu: { type: NOM_DE_VERBE.jouerALaTaverne, args: [joueur.id, { gameId: table.id, opponent: valeur, stakeBrass: mise }] },
      })),
      { id: 'laisser', texte: t('ecran.enScene.jeu.quitter'), marques: [], note: null, refus: null, jeu: { type: NOM_DE_VERBE.fenetreFermer, args: ['jeuxDeTaverne'] } },
    ],
  };
}

/** Qui soigne ici, en conversation : le patient et ses Blessures, une réponse par acte dont il a besoin, à son prix ; un autre blessé du groupe ; `null` sans infirmerie ouverte. MyEdO/game#7967 */
function soinEnScene(s: Partie, cat: Catalogue): EnScene['conversation'] {
  const v = fenetreDuJeu(s)?.cle === 'infirmerie' ? infirmerieEnVue(s) : null;
  if (!v) return null;
  const nomDuPatient = (h: Combatant) => garanti(nomEnVue(s, h.id), h.id, 'patient');
  const { patient } = v, npc = s.medic?.npc, { current, max } = patient.wounds;
  const actes = [...v.actes].flatMap(([acte, { exige, prix }]) => {
    const refus = refusDeLActeALInfirmerie(s, acte);
    return refus && refus.motif !== 'bourseInsuffisante' ? [] : [{ acte, exige, prix, refus }];
  });
  const autres = membresDebout(s, s.compagnieDuGroupe).filter((h) => h.id !== patient.id && !refusDuPatient(s, h.id, s.medic ?? {}));
  const etat = t('ecran.enScene.soin.etat', { patient: nomDuPatient(patient), blessures: current, max });
  const sansActe = actes.length ? null : humanizeRefus(refusDuPatient(s, patient.id, s.medic ?? {}), cat);
  return {
    orateur: npc ? { id: npc.id, nom: npc.label, visage: true } : null,
    replique: sansActe ? `${etat}\n\n*${sansActe}*` : etat,
    reponses: [
      ...actes.map(({ acte, exige, prix, refus }): ReponseEnScene => ({
        id: `acte/${acte}`, texte: `${libelleDeLActe(acte, cat)}.`, marques: [
          ...(exige && v.praticien?.valeur != null ? [{ genre: 'test' as const, texte: `${v.praticien.test} ${v.praticien.valeur}` }] : []), ...(prix ? [{ genre: 'prix' as const, texte: argentEnMots(prix) }] : []),
        ], note: null, refus: humanizeRefus(refus, cat),
        jeu: { suite: [{ type: NOM_DE_VERBE.fenetreChoisir, args: ['infirmerie', 'acte', acte] }, { type: NOM_DE_VERBE.fenetreValider, args: ['infirmerie'] }] },
      })),
      ...autres.map((h): ReponseEnScene => ({ id: `patient/${h.id}`, texte: t('ecran.enScene.soin.autre', { patient: nomDuPatient(h) }), marques: [], note: null, refus: null, jeu: { type: NOM_DE_VERBE.fenetreChoisir, args: ['infirmerie', 'patient', h.id] } })),
      { id: 'laisser', texte: t('ecran.enScene.laisser'), marques: [], note: null, refus: null, jeu: { type: NOM_DE_VERBE.fenetreFermer, args: ['infirmerie'] } },
    ],
  };
}

/** Les mots de chaque toit de la nuit, pour une chambre et pour plusieurs. */
const TOITS = {
  commune: ['ecran.enScene.nuit.commune'], chambre: ['ecran.enScene.nuit.chambre', 'ecran.enScene.nuit.chambres'], belle: ['ecran.enScene.nuit.belle', 'ecran.enScene.nuit.belles'],
  grande: ['ecran.enScene.nuit.grande', 'ecran.enScene.nuit.grandes'], maison: ['ecran.enScene.nuit.maison'], bord: ['ecran.enScene.nuit.bord'], dehors: ['ecran.enScene.nuit.dehors'],
} as const satisfies Record<NuitDeTroupe['toit'], readonly MsgKey[]>;
/** Ce qu'on mange cette nuit. */
const METS = { repas: 'ecran.enScene.nuit.repas', maison: 'ecran.enScene.nuit.repas', ration: 'ecran.enScene.nuit.vivres', rien: 'ecran.enScene.nuit.ventreVide' } as const satisfies Record<NonNullable<NuitDeTroupe['mets']>, MsgKey>;

/** La nuit à régler, en conversation : une réponse par toit où dort tout le groupe (`nuitsDeTroupe`), sa note, ce qu'on y mange et ce
 *  qu'on y risque ; `null` hors d'elle. MyEdO/game#7967 */
function nuitEnScene(s: Partie, cat: Catalogue): EnScene['conversation'] {
  const p = fenetreDuJeu(s)?.cle === 'repos' ? s.pendingRest : null;
  if (!p) return null;
  const nuits = nuitsDeTroupe(s), seul = nuits.length === 1;
  const dormeurs = s.party.filter((h) => !h.dead && p.perHero[h.id]);
  const blesses = dormeurs.filter((h) => h.wounds.current < h.wounds.max);
  const temps = reposEnVue(s)?.temps, expose = !!temps && temps.severite !== 'clement' && !temps.pleinAir && !temps.abrite;
  const choisir = (axe: 'couchage' | 'pitance', valeur: string, id: string) => ({ type: NOM_DE_VERBE.fenetreChoisir, args: ['repos', axe, valeur, id] });
  const reponse = (n: NuitDeTroupe): ReponseEnScene => {
    const [un, plusieurs] = TOITS[n.toit] as readonly MsgKey[];
    return {
      id: `nuit/${n.toit}`, texte: seul ? t('ecran.enScene.nuit.ici') : plusieurs && n.chambres > 1 ? t(plusieurs, { n: n.chambres }) : t(un),
      marques: toBrass(n.cout) > 0 ? [{ genre: 'prix', texte: argentEnMots(n.cout) }] : [],
      note: [...(n.mets === null ? [] : [t(METS[n.mets])]), ...(n.risque ? [t('ecran.enScene.nuit.risque', { n: n.risque })] : []), ...(n.voleurs ? [t('ecran.enScene.nuit.voleurs')] : []), ...(n.toit === 'dehors' && expose ? [t('ecran.enScene.nuit.temps')] : [])].join(' ') || null,
      refus: humanizeRefus(n.refus, cat),
      jeu: { suite: [
        ...dormeurs.flatMap(({ id }) => [choisir('couchage', n.perHero[id].lodging, id), choisir('pitance', n.perHero[id].food, id)]),
        { type: NOM_DE_VERBE.fenetreValider, args: ['repos'] },
      ] },
    };
  };
  const dits = [
    ...(p.jours > 1 ? [t('ecran.enScene.nuit.nuits', { n: p.jours })] : []), ...(blesses.length ? [t('ecran.enScene.nuit.blesses', { qui: listeEt(blesses.map((h) => garanti(nomEnVue(s, h.id), h.id, 'dormeur'))) })] : []),
    ...(nuits.some((n) => toBrass(n.cout) > 0) ? [t('ecran.enScene.nuit.bourse', { bourse: argentEnMots(bourseDeLaCompagnie(s, s.compagnieDuGroupe)) })] : []),
  ];
  return {
    orateur: null,
    replique: [t(seul ? 'ecran.enScene.nuit.iciMeme' : 'ecran.enScene.nuit.ou'), ...(dits.length ? [`*${dits.join(' ')}*`] : [])].join('\n\n'),
    reponses: [
      ...[...nuits].sort((a, b) => Number(a.toit === 'dehors') - Number(b.toit === 'dehors') || toBrass(a.cout) - toBrass(b.cout)).map(reponse),
      ...(p.travelHalt ? [] : [{ id: 'laisser', texte: t('ecran.enScene.nuit.veiller'), marques: [], note: null, refus: null, jeu: { type: NOM_DE_VERBE.fenetreFermer, args: ['repos'] } }]),
    ],
  };
}

/** Le nom de l'étage `z`. */
const etageEnVue = (z: number): string => (z === 0 ? t('ecran.enScene.etage.rez') : t(z > 0 ? 'ecran.enScene.etage.haut' : 'ecran.enScene.etage.bas', { n: Math.abs(z) }));

/** Le groupe dans sa scène, face à `aborde` quand il a abordé une compagnie de passage ou un établissement ; `null` hors de
 *  toute scène ou en combat. */
export function enScene(s: Partie, aborde: string | null = null): EnScene | null {
  if (!s.scene || s.battle) return null;
  const cat = catalogueDu(s);
  const ici = lieuDuGroupe(s);
  const meneur = meneurDuMonde(s, cat);
  const tenues = [...(meneur ? ambitionsDuPorteur(s, { heros: meneur.id }) : []), ...ambitionsDuPorteur(s, undefined)].filter((a) => a.enPile.length);
  const etapes = new Set(tenues.flatMap((a) => a.enPile.map((e) => e.id)));
  const enVue = objectifsEnVue(s, s.net.mySeat, s.objectives);
  const pile = [...objectifsDeLaPartie(enVue), ...enVue.filter((o) => o.porteur && 'heros' in o.porteur && o.porteur.heros === meneur?.id)];
  const ouverts = pile.filter((o) => !etapes.has(o.id)), but = objectifEnTete(ouverts);
  const ouMene = (o: (typeof pile)[number]): string | null => (o.vers && o.vers.lieu.id === ici?.id ? t('ecran.enScene.ici') : s.worldMap?.places.find((p) => p.id === o.vers?.lieu.id)?.label ?? null);
  const libres = effectifDeLaCompagnie(s, s.compagnieDuGroupe);
  const rangs = rangsDeLaBande(s, s.compagnieDuGroupe);
  const geole = libres.some((h) => !h.dead) ? undefined : retenusDuGroupe(s).find((d) => !d.heros.dead);
  const vers = but?.vers?.who !== undefined && but.vers.lieu.id === ici?.id ? versLaPersonne(s, but.vers.who) : null;
  const porteurs = geole ? [] : porteursEnVue(s).flatMap(({ id, genre, nom, pos, cases }): PorteurEnScene[] => (nom === undefined ? [] : [{
    id, nom, role: genre === 'personnage' ? metierEnVue(s, id) : roleDeLaChose(s, id), pos: { ...pos, z: pos.z ?? 0 }, cases, personne: estUnePersonneEnScene(s, id),
    cle: vers !== null && vers !== 'sortir' && vers.entite === id,
    jeu: { type: CLIC_DU_CHAMP, args: [pos, id] },
  }]));
  const passage = geole ? [] : interlocuteursEnScene(s).map(({ heros: chef, nom, role, pos, devant }): PorteurEnScene => ({
    id: chef.id, nom: nomEnVue(s, chef.id) ?? nom, role, pos: { ...pos, z: pos.z ?? 0 }, cases: [pos], devant: { ...devant, z: devant.z ?? 0 }, personne: true, cle: false,
    jeu: { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] },
  }));
  // Qui l'objectif demande et que la scène cache encore se rejoint du même geste. MyEdO/game#7967
  const cachee = vers !== null && vers !== 'sortir' ? s.scene.entities.find((e) => e.id === vers.entite && e.kind === 'personnage') : undefined;
  const cle: Pick<PorteurEnScene, 'personne' | 'nom' | 'jeu'> | undefined = porteurs.find((p) => p.cle)
    ?? (cachee?.label ? { personne: estUnePersonneEnScene(s, cachee.id), nom: cachee.label, jeu: { type: CLIC_DU_CHAMP, args: [{ ...cachee.pos, z: cachee.z ?? 0 }, cachee.id] } } : undefined);
  const suspendue = surfaceTientLaMain(s);
  const conversation = suspendue ? null : conversationEnVue(s);
  const entree = s.site ? null : siteDuLieuEnVue(s);
  const moment = dayPhase(s.gameTime, cat);
  return {
    lieu: ici ? (aLInterieur(s) ? s.scene.label : ici.label) : null,
    etage: s.scene.layers.length > 1 ? etageEnVue(s.partyPos.z ?? 0) : null,
    enVille: !!ici && enVille(s.worldMap, { lieu: ici.id }, cat),
    quand: quandDuMonde(s.gameTime, cat),
    moment: moment.id, sommeil: moment.isNight || libres.some((h) => h.wounds.current < h.wounds.max),
    ambition: tenues[0]?.ambition.titre ?? null,
    chapitre: tenues[0] && !but?.vers ? chapitreClos(tenues[0]) : null,
    but: geole ? { titre: texteDeLaGeole(s, geole), texte: '', ou: null, depart: null, aborder: null } : but ? {
      titre: but.titre, texte: but.texte,
      ou: s.worldMap?.places.find((p) => p.id === but.vers?.lieu.id)?.label ?? null,
      depart: but.vers && (vers === null || vers === 'sortir') ? departEnScene(s, but.vers.lieu.id) : null,
      aborder: cle ? { geste: t(cle.personne ? 'ecran.enScene.parler' : 'ecran.enScene.approcher', { nom: cle.nom }), jeu: cle.jeu }
        : entree && !entree.refus && but.vers?.lieu.id === ici?.id ? { geste: entree.nom, jeu: { type: entree.geste.verbe, args: entree.geste.args } } : null,
    } : null,
    pistes: geole ? [] : ouverts.filter((o) => o.porteur === undefined).reverse().map((o) => ({ id: o.id, titre: o.titre ?? o.texte, texte: o.texte, ou: ouMene(o), suivie: o.id === but?.id && (!!o.epingle || !o.enRetrait), jeu: { type: NOM_DE_VERBE.epinglerLObjectif, args: [o.id, true] } })),
    equipe: (geole ? retenusDuGroupe(s).map((d) => d.heros) : libres).map((h) => membreEnScene(h, rangs, catalogueDu(s))),
    porteurs: [...porteurs, ...passage],
    sorties: geole || s.site ? [] : sortiesEnScene(s),
    conversation: suspendue ? abordeEnScene(s, aborde, cat) ?? tableEnScene(s, cat) ?? soinEnScene(s, cat) ?? nuitEnScene(s, cat) : !conversation ? siteEnScene(s, cat) ?? choixEnScene(s, aborde, cat) : { orateur: conversation.orateur && { ...conversation.orateur, visage: !!s.scene?.entities.every((e) => e.id !== conversation.orateur!.id || e.kind === 'personnage') }, replique: repliqueDite(conversation), reponses: conversation.reponses.filter((r) => r.refus?.motif !== 'sansIntrigue').map((r) => reponseEnScene(s, r, cat)) },
    captif: geole !== undefined,
    commande: commandeIci(s),
  };
}

/** Le jour du voyage que vit le groupe parti à `depart`, attendu à `arrivee`, et ce qu'en compte le voyage. */
export const jourDeRoute = ({ gameTime }: Pick<Jeu, 'gameTime'>, { depart, arrivee }: { depart: number; arrivee: number }): string => {
  const jour = Math.floor((gameTime - depart) / MINUTES_PER_DAY) + 1;
  const reste = Math.ceil((arrivee - gameTime) / MINUTES_PER_DAY);
  return reste > 1 ? t('ecran.enScene.jourDeRoute', { jour, reste }) : t('ecran.enScene.dernierJourDeRoute', { jour });
};
