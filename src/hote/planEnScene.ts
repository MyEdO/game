/**
 * LE PLAN D'UN HOMME EN SCÈNE (MyEdO/game#5215) : ce que ses PX lui apprendront jusqu'au rang suivant, une étape après l'autre
 * (`planEnVue`), et ce que l'argent lui achètera, rang par rang, avec le quartier qui le vend (`achatsEnVue`). Lecteurs PURS.
 */
import {
  achatsEnVue, bourseDeLaCompagnie, catalogueDu, compagnieParId, essaiDUnMembre, humanizeRefus, iconeDeLObjet, membreParId, niveauxDeLaCarriere, nomDuMembre, objetDuCatalogue, planDe, planEnVue,
  refusDeLaBoutique, tientSaBourse, toBrass, fromBrass, argentEnMots, bourseOf, type AchatsDuRang, type Catalogue, type Combatant, type Jeu, type Money, type VenteEnVue,
} from '../noyau/index';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { ecuDe } from './citeEnScene';
import { aLaReserve, choix, enDetail, membre, type ChiffreDuMembre, type GesteAuComptoir, type PrisALaReserve } from './comptoirEnScene';
import type { Blason, Jeu as JeuDeLHote } from './elements';
import { achatsDuHeros, choseDeLEtape } from './fiche';
import type { Pastille } from './pastille';
import { NOM_DE_VERBE } from './verbes.generated';

type Partie = Jeu & { readonly catalogue?: Catalogue };

/** Un rang de carrière : son niveau et le nom qu'il donne. */
export interface RangDeCarriere { niveau: number; nom: string }
/** Une étape : la chose qu'elle ouvre à la fiche, son nom, ses PX ; `loin` : ceux qu'il a ne vont pas jusque-là. */
export interface EtapeEnScene { cle: string; nom: string; px: number; loin: boolean }
export interface ProgressionEnScene {
  xp: number;
  rang: RangDeCarriere;
  /** Ses étapes faites à ce rang, et toutes. */
  faites: number;
  toutes: number;
  /** Ce qui lui reste, dans l'ordre conseillé. */
  etapes: EtapeEnScene[];
  /** Le rang suivant, ses PX et les semaines au camp qu'il prend ; `null` : il n'y en a plus. */
  passage: (EtapeEnScene & RangDeCarriere & { semaines: number }) | null;
}

/** Où une chose se vend : le quartier à son signe (sa tente au camp, l'écu de qui le tient contre elle), son prix. */
export interface VenteEnScene { nom: string; icone: string | Blason; dit: string | null; prix: Money; reserve?: PrisALaReserve[]; ferme: boolean; surCommande: boolean }
export interface AchatEnScene { cle: string; nom: string; icone: string; ou: VenteEnScene | null; cher: boolean; plusTard: boolean }
export interface AchatsEnScene {
  /** Ce que sa bourse, ou celle de la bande, peut payer. */
  bourse: Money;
  rangs: (RangDeCarriere & { achats: AchatEnScene[] })[];
  /** L'achat ouvert à droite : ce qu'il lui apporte, où il se trouve, le geste qui l'achète ici, ou qui s'en charge. */
  choisi: { cle: string; nom: string; sous: string | null; chiffres: ChiffreDuMembre[]; mesures: Pastille[]; ventes: VenteEnScene[]; geste: GesteAuComptoir | null; dit: string | null } | null;
}

const ACHAT = 'achat/';
/** Les semaines passées au camp que demande un changement de rang. MyEdO/game#5215 */
const SEMAINES_AU_CAMP = 1;

/** Le nom du rang `niveau` de `c`. */
const nomDuRang = (c: Combatant, niveau: number, cat: Catalogue): string => niveauxDeLaCarriere(c, c.career ?? '', cat).find((n) => n.level === niveau && !n.alternatif)?.label ?? '';

/** Le membre `id` suit-il un plan de carrière. */
export const suitUnPlan = (s: Partie, id: string): boolean => { const c = membreParId(s, id); return !!c && planDe(c, catalogueDu(s)) !== undefined; };

/** Ce qui reste au membre `id` jusqu'à son rang suivant ; `null` sans plan, ou sans rien à y faire. */
export function progressionEnScene(s: Partie, id: string): ProgressionEnScene | null {
  const achats = suitUnPlan(s, id) ? achatsDuHeros(s, id) : null, plan = achats && planEnVue(s, id);
  if (!achats || !plan) return null;
  const { vue, suivant, conditions } = achats;
  let reste = vue.xp;
  const lue = (e: (typeof plan.etapes)[number]): EtapeEnScene => { reste -= e.cout; return { cle: choseDeLEtape(achats, e), nom: dataLabel(e.label), px: e.cout, loin: reste < 0 }; };
  const etapes = plan.etapes.filter((e) => e.genre !== 'niveau').map(lue);
  const faites = conditions.reduce((n, c) => n + Math.min(c.n, c.sur), 0);
  return {
    xp: vue.xp, rang: { niveau: vue.careerLevel, nom: vue.levelLabel }, faites, toutes: faites + etapes.length, etapes,
    passage: suivant ? { cle: 'carriere', nom: suivant.label, niveau: suivant.niveau, px: suivant.cost, loin: (reste -= suivant.cost) < 0, semaines: s.reglageDuTour?.depuisLeCamp ? SEMAINES_AU_CAMP : 0 } : null,
  };
}

/** La vente `v` en scène. */
const venteEnScene = (v: VenteEnVue, cat: Catalogue): VenteEnScene => ({
  nom: v.camp ? t('ecran.achats.camp') : v.nom, icone: v.camp ? 'repos/campement' : v.tenuPar ? ecuDe(v.tenuPar, cat) : 'outil-de-carte/epingle',
  dit: v.surCommande ? t('ecran.comptoir.delai') : v.ouverte ? null : t('ecran.achats.aPrendre'), prix: v.prix, ...aLaReserve(v.coffre ? [v.coffre] : [], cat), ferme: !v.ouverte, surCommande: v.surCommande,
});

/** Le geste qui achète l'objet `id` pour `c` à la vente `v`, là où la bande se tient ; `null` : il se vend ailleurs. */
function acheterIci(s: Partie, c: Combatant, id: string, v: VenteEnVue, bourse: Money, cat: Catalogue): GesteAuComptoir | null {
  if (!v.ouverte || v.lieu !== compagnieParId(s, s.compagnieDuGroupe)?.position?.lieu || (s.interlude && s.interlude.phase !== 'achats')) return null;
  const manque = toBrass(v.prix) - toBrass(bourse);
  const jeu: JeuDeLHote = { suite: [
    { type: NOM_DE_VERBE.ouvrirLaBoutique, args: [v.echoppe] }, choix('destinataire', c.id), choix('ajouterAuPanier', id), choix('payer', true), { type: NOM_DE_VERBE.fenetreFermer, args: ['marchand'] },
  ] };
  return {
    touche: 'Entrée', nom: t(v.surCommande ? 'ecran.comptoir.commander' : 'ecran.comptoir.acheter'), precision: null, prix: v.prix, ...aLaReserve(v.coffre ? [v.coffre] : [], cat), jeu,
    refus: manque > 0 ? t('ecran.achats.manque', { somme: argentEnMots(fromBrass(manque)) }) : humanizeRefus(refusDeLaBoutique(s, v.echoppe), cat),
  };
}

/** Ce que l'argent achètera au membre `id`, la chose `objet` ouverte, sinon la première ; `null` sans plan. */
export function achatsEnScene(s: Partie, id: string, objet?: string): AchatsEnScene | null {
  const c = membreParId(s, id);
  if (!c || !suitUnPlan(s, id)) return null;
  const cat = catalogueDu(s), aLui = tientSaBourse({ ...s, catalogue: cat }, c);
  const bourse = aLui ? bourseOf(c) : bourseDeLaCompagnie(s, s.compagnieDuGroupe);
  const rangs: AchatsDuRang[] = achatsEnVue(s, id), voulus = rangs.flatMap((r) => r.objets);
  const vise = voulus.find((o) => `${ACHAT}${o.id}` === objet) ?? voulus[0], chose = vise && objetDuCatalogue(vise.id, cat);
  const essai = chose && essaiDUnMembre(s, c, chose.objet, [], cat);
  const achetable = vise?.ventes.some((v) => v.ouverte);
  return {
    bourse,
    rangs: rangs.map(({ niveau, objets }) => ({
      niveau, nom: nomDuRang(c, niveau, cat),
      achats: objets.map(({ id: article, nom, ventes: [v] }) => ({
        cle: `${ACHAT}${article}`, nom, icone: iconeDeLObjet({ trappingId: article }, cat), ou: v ? venteEnScene(v, cat) : null, cher: !!v && toBrass(v.prix) > toBrass(bourse), plusTard: niveau > (c.careerLevel ?? 1),
      })),
    })),
    choisi: vise ? {
      cle: `${ACHAT}${vise.id}`, nom: vise.nom, sous: chose?.groupe?.nom ?? null, chiffres: essai ? membre(essai, chose, cat).chiffres : [], mesures: chose ? enDetail(chose, cat) : [],
      ventes: vise.ventes.map((v) => venteEnScene(v, cat)),
      geste: aLui || !vise.ventes[0] ? null : acheterIci(s, c, vise.id, vise.ventes[0], bourse, cat),
      dit: aLui && achetable ? t('ecran.achats.saSemaine', { nom: nomDuMembre(s, c) }) : vise.ventes.length ? null : t('ecran.achats.nullePart'),
    } : null,
  };
}
