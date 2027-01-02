/**
 * LE PLAN D'UN HOMME EN SCÈNE (MyEdO/game#5215) : ce que ses PX lui apprendront jusqu'au rang suivant, une étape après l'autre
 * (`planEnVue`), et ce que l'argent lui achètera, rang par rang, avec le quartier qui le vend (`achatsEnVue`). Lecteurs PURS.
 */
import {
  achatsEnVue, besoinsDeLaBande, bourseDeLaCompagnie, catalogueDu, compagnieParId, echoppesDuLieu, essaiDUnMembre, humanizeRefus, iconeDeLObjet, iconeDuRenvoi, manqueASaBourse, membreParId, niveauxDeLaCarriere, nomDuMembre, objetDuCatalogue, planDe, planEnVue, pretAPasserDeNiveau, primeEnVue,
  refusDeLaBoutique, refusDEquiperLHomme, tientSaBourse, toBrass, fromBrass, argentEnMots, bourseOf, type AchatsDuRang, type Catalogue, type Combatant, type Jeu, type Money, type EtapeEnVue, type VenteEnVue, refKey,
} from '../noyau/index';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { ecuDe } from './citeEnScene';
import { aLaReserve, choix, enDetail, membre, type ChiffreDuMembre, type GesteAuComptoir, type PrisALaReserve } from './comptoirEnScene';
import type { Blason, Jeu as JeuDeLHote } from './elements';
import type { MesureDUneChose } from './pastille';
import type { MembreDeLaBande } from './enScene';
import { NOM_DE_VERBE } from './verbes.generated';
import { achatsDuHeros, type AchatsDuHeros } from './enTeteDeLaFiche';
import { idDuTalent } from './pagesDeLaFiche';

type Partie = Jeu & { readonly catalogue?: Catalogue };

/** Un rang de carrière : son niveau et le nom qu'il donne. */
export interface RangDeCarriere { niveau: number; nom: string }
/** Une étape : la chose qu'elle ouvre à la fiche, son nom, ses PX, ce que dit le bouton qui la prend ; `loin` : ses PX n'y suffisent pas, le rang à passer et ce qui le suit comptés après tout ce qui les précède. */
export interface EtapeEnScene { cle: string; icone?: string; nom: string; px: number; appel: string; loin: boolean }
export interface ProgressionEnScene {
  xp: number;
  rang: RangDeCarriere;
  /** Ses étapes faites à ce rang, et toutes. */
  faites: number;
  toutes: number;
  /** Ce qui lui reste avant son rang suivant, dans l'ordre conseillé. */
  etapes: EtapeEnScene[];
  /** Le rang suivant, ses PX et les semaines au camp qu'il prend ; `null` : il n'y en a plus. */
  passage: (EtapeEnScene & RangDeCarriere & { semaines: number }) | null;
  /** Ce que son plan garde pour après ce rang. */
  ensuite: EtapeEnScene[];
}

/** Où une chose se vend : le quartier à son signe (sa tente au camp, l'écu de qui le tient contre elle), son prix. */
export interface VenteEnScene { nom: string; icone: string | Blason; dit: string | null; prix: Money; reserve?: PrisALaReserve[]; ferme: boolean; surCommande: boolean }
export interface AchatEnScene { cle: string; nom: string; icone: string; ou: VenteEnScene | null; cher: boolean; plusTard: boolean; /** L'acquérir lui coche une case de carrière. */ coche: boolean }
export interface AchatsEnScene {
  /** Ce que sa bourse, ou celle de la bande, peut payer. */
  bourse: Money;
  rangs: (RangDeCarriere & { achats: AchatEnScene[] })[];
  /** L'achat ouvert à droite : ce qu'il lui apporte, où il se trouve, le geste qui l'achète ici, ou qui s'en charge. */
  choisi: { cle: string; nom: string; icone: string; sous: string | null; chiffres: ChiffreDuMembre[]; mesures: MesureDUneChose[]; ventes: VenteEnScene[]; geste: GesteAuComptoir | null; dit: string | null } | null;
}

const ACHAT = 'achat/';
/** Les semaines passées au camp que demande un changement de rang. MyEdO/game#5215 */
const SEMAINES_AU_CAMP = 1;

/** L'id au volet de ce qu'achète l'étape `e` du plan : la Caractéristique, la Compétence, le Talent, le sort offert ou la carrière. MyEdO/game#5215 */
function choseDeLEtape({ sorts }: Pick<AchatsDuHeros, 'sorts'>, e: EtapeEnVue): string {
  switch (e.genre) {
    case 'carac': return `carac/${e.id}`;
    case 'competence': return `competence/${refKey(e.ref.id, e.ref.spec)}`;
    case 'talent': return idDuTalent(e.ref);
    case 'sort': return `sort/offert/${sorts.find((o) => o.sort === e.id)?.id ?? e.id}`;
    case 'niveau': return 'carriere';
  }
}

/** Le dessin de l'étape `e`, celui de l'entrée qu'elle donne. */
function iconeDeLEtape(e: EtapeEnVue, cat: Catalogue): string | undefined {
  switch (e.genre) {
    case 'carac': return iconeDuRenvoi({ categorie: 'characteristics', id: e.id }, cat);
    case 'competence': return iconeDuRenvoi({ categorie: 'skills', id: e.ref.id }, cat);
    case 'talent': return iconeDuRenvoi({ categorie: 'talents', id: e.ref.id }, cat);
    case 'sort': return iconeDuRenvoi({ categorie: 'spells', id: e.id }, cat);
    case 'niveau': return undefined;
  }
}

/** Le nom du rang `niveau` de `c`. */
const nomDuRang = (c: Combatant, niveau: number, cat: Catalogue): string => garanti(niveauxDeLaCarriere(c, c.career ?? '', cat).find((n) => n.level === niveau && !n.alternatif), `${c.career}/${niveau}`, 'rang de sa carrière').label;

/** Le membre `id` suit-il un plan de carrière, dans un jeu qui range ses bandes (`ReglageDuTour.lieutenants`). MyEdO/game#5215 */
export const suitUnPlan = (s: Partie, id: string): boolean => { const c = s.reglageDuTour?.lieutenants ? membreParId(s, id) : null; return !!c && planDe(c, catalogueDu(s)) !== undefined; };

/** Ce qui reste au membre `id` jusqu'à son rang suivant ; `null` sans plan, ou sans rien à y faire. */
export function progressionEnScene(s: Partie, id: string): ProgressionEnScene | null {
  const achats = suitUnPlan(s, id) ? achatsDuHeros(s, id) : null, plan = achats && planEnVue(s, id);
  if (!achats || !plan) return null;
  const { vue, suivant, conditions } = achats;
  let reste = vue.xp;
  const lue = (e: (typeof plan.etapes)[number], auRang: boolean): EtapeEnScene => { reste -= e.cout; return { cle: choseDeLEtape(achats, e), icone: iconeDeLEtape(e, catalogueDu(s)), nom: dataLabel(e.label), px: e.cout, appel: t(e.genre === 'carac' || e.genre === 'competence' ? 'ecran.progression.augmenter' : 'ecran.progression.apprendre'), loin: (auRang ? vue.xp - e.cout : reste) < 0 }; };
  const rang = plan.etapes.findIndex((e) => e.genre === 'niveau'), avant = rang < 0 ? plan.etapes : plan.etapes.slice(0, rang);
  const etapes = avant.map((e) => lue(e, true));
  const faites = conditions.reduce((n, c) => n + Math.min(c.n, c.sur), 0);
  const passage = suivant ? { cle: 'carriere', nom: suivant.label, niveau: suivant.niveau, px: suivant.cost, appel: t('ecran.progression.passer', { niveau: suivant.label }), loin: (reste -= suivant.cost) < 0, semaines: s.reglageDuTour?.depuisLeCamp ? SEMAINES_AU_CAMP : 0 } : null;
  return {
    xp: vue.xp, rang: { niveau: vue.careerLevel, nom: vue.levelLabel }, faites, toutes: faites + etapes.length, etapes, passage,
    ensuite: rang < 0 ? [] : plan.etapes.slice(rang + 1).map((e) => lue(e, false)),
  };
}

/** La vente `v` en scène. */
const venteEnScene = (v: VenteEnVue, cat: Catalogue): VenteEnScene => ({
  nom: v.camp ? t('ecran.achats.camp') : v.nom, icone: v.camp ? 'repos/campement' : v.tenuPar ? ecuDe(v.tenuPar, cat) : 'outil-de-carte/epingle',
  dit: v.surCommande ? t('ecran.comptoir.delai') : v.ouverte ? null : t('ecran.achats.aPrendre'), prix: v.prix, ...aLaReserve(v.coffre ? [v.coffre] : [], cat), ferme: !v.ouverte, surCommande: v.surCommande,
});

/** Le geste qui achète pour `c` à la vente `v`, là où la bande se tient ; `null` : il se vend ailleurs. */
function acheterIci(s: Partie, c: Combatant, v: VenteEnVue, bourse: Money, cat: Catalogue): GesteAuComptoir | null {
  if (!v.ouverte || v.lieu !== compagnieParId(s, s.compagnieDuGroupe)?.position?.lieu || (s.interlude && s.interlude.phase !== 'achats')) return null;
  const manque = toBrass(v.prix) - toBrass(bourse);
  const jeu: JeuDeLHote = { suite: [
    { type: NOM_DE_VERBE.ouvrirLaBoutique, args: [v.echoppe] }, choix('destinataire', c.id), choix('ajouterAuPanier', v.article), choix('payer', true), { type: NOM_DE_VERBE.fenetreFermer, args: ['marchand'] },
  ] };
  return {
    touche: 'Entrée', nom: t(v.surCommande ? 'ecran.comptoir.commander' : 'ecran.comptoir.acheter'), precision: null, prix: v.prix, ...aLaReserve(v.coffre ? [v.coffre] : [], cat), jeu,
    refus: manque > 0 ? t('ecran.achats.manque', { somme: argentEnMots(fromBrass(manque)) }) : humanizeRefus(refusDeLaBoutique(s, v.echoppe), cat),
  };
}

/** Ce qui manque à qui paie `prix` pour `c` : à la sienne s'il tient sa bourse (`aLui`, `manqueASaBourse`), sinon à `bourse`, celle de la bande. */
const manquePour = (c: Combatant, aLui: boolean, bourse: Money, prix: Money, cat: Catalogue): Money => (aLui ? manqueASaBourse(c, prix, cat) : fromBrass(Math.max(0, toBrass(prix) - toBrass(bourse))));

/** Le geste qui verse à `c` la prime de l'objet `id` (`primeEnVue`), ou lui fait commander ce qu'il peut payer, sous le nom que rend `nomme` ; `null` : ni l'un ni l'autre. */
function primer(s: Partie, c: Combatant, id: string, ventes: readonly VenteEnVue[], nomme: (prime: boolean) => string, cat: Catalogue): GesteAuComptoir | null {
  const prime = primeEnVue({ ...s, catalogue: cat }, c.id, id, ventes);
  if (!prime || (s.interlude && s.interlude.phase !== 'achats')) return null;
  const verse = toBrass(prime.montant) > 0;
  return { touche: 'Entrée', nom: nomme(verse), precision: null, prix: verse ? prime.montant : prime.vente.prix, jeu: { type: NOM_DE_VERBE.verserUnePrime, args: [c.id, id] }, refus: humanizeRefus(prime.refus, cat) };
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
  const achetable = vise?.ventes.some((v) => v.ouverte && !v.surCommande);
  const geste = !vise?.ventes[0] ? null : aLui ? primer(s, c, vise.id, vise.ventes, (prime) => t(prime ? 'ecran.achats.prime' : 'ecran.comptoir.commander'), cat) : acheterIci(s, c, vise.ventes[0], bourse, cat);
  return {
    bourse,
    rangs: rangs.map(({ niveau, objets }) => ({
      niveau, nom: nomDuRang(c, niveau, cat),
      achats: objets.map(({ id: article, nom, ventes: [v], coche }) => ({
        cle: `${ACHAT}${article}`, nom, icone: iconeDeLObjet({ trappingId: article }, cat), ou: v ? venteEnScene(v, cat) : null, cher: !!v && toBrass(manquePour(c, aLui, bourse, v.prix, cat)) > 0, plusTard: !coche && niveau > (c.careerLevel ?? 1), coche,
      })),
    })),
    choisi: vise ? {
      cle: `${ACHAT}${vise.id}`, nom: vise.nom, icone: iconeDeLObjet({ trappingId: vise.id }, cat), sous: chose?.sorte === 'armure' ? chose.groupe?.nom ?? null : null, chiffres: essai ? membre(essai, chose, cat).chiffres : [], mesures: chose ? enDetail(chose, cat) : [],
      ventes: vise.ventes.map((v) => venteEnScene(v, cat)),
      geste,
      dit: aLui && achetable ? t('ecran.achats.saSemaine', { nom: nomDuMembre(s, c) }) : vise.ventes.length ? null : t('ecran.achats.nullePart'),
    } : null,
  };
}

/** Un membre qui veut une chose : sa bourse, ou celle de la bande, et ce qui y manque pour la payer (`dit`) ; `servi` : c'est à lui que va la prime. */
export interface QuiLaVeut extends Pick<MembreDeLaBande, 'id' | 'nom' | 'rang'> { bourse: Money; manque: boolean; dit: string; servi: boolean }
export interface BesoinsEnScene {
  /** Ceux à qui il reste leur semaine au camp pour prendre le rang `niveau`. */
  prets: { id: string; nom: string; niveau: number; semaines: number }[];
  /** Ce que veut la bande, sous le lieu où chaque chose se vend d'abord. */
  lieux: { nom: string; besoins: { cle: string; nom: string; icone: string; qui: string[]; ou: VenteEnScene | null; coche: boolean }[] }[];
  /** La chose ouverte : qui la veut, où elle se trouve, et le geste qui y mène, au comptoir du lieu où la bande se tient ou par une prime au premier de ceux qui ne peuvent la payer (`jeu`), ou sur la carte (`quartier`). */
  choisi: { cle: string; nom: string; qui: QuiLaVeut[]; ventes: VenteEnScene[]; aller: { nom: string; refus: string | null; prix?: Money | null; jeu?: JeuDeLHote; quartier?: string } | null; /** Ce qui s'en dit sans geste : nul de ceux qui la veulent ne la reçoit de la bande. */ dit: string | null } | null;
}

/** Le membre `c` n'attend-il que de passer au rang suivant (`pretAPasserDeNiveau`), dans un jeu qui range ses bandes. MyEdO/game#5215 */
export const pretPourSonRang = (s: Partie, c: Combatant): boolean => !!s.reglageDuTour?.lieutenants && pretAPasserDeNiveau(s, c);

/** Ce dont la bande du groupe a besoin, ses `membres` dans leur ordre, la chose `objet` ouverte, sinon la première ; `null` hors d'un jeu qui range ses bandes. */
export function besoinsEnScene(s: Partie, membres: readonly Pick<MembreDeLaBande, 'id' | 'nom' | 'rang'>[], objet: string | null): BesoinsEnScene | null {
  if (!s.reglageDuTour?.lieutenants) return null;
  const cat = catalogueDu(s), corps = new Map(membres.flatMap((m) => { const c = membreParId(s, m.id); return c ? [[m.id, c] as const] : []; }));
  const voulus = besoinsDeLaBande(s, s.compagnieDuGroupe);
  const rangs = [...new Set(voulus.map((b) => b.ventes[0]?.lieu))];
  const camp = voulus.flatMap((b) => b.ventes).find((v) => v.camp)?.lieu;
  const ordre = [...rangs.filter((l) => l !== undefined && l === camp), ...rangs.filter((l) => l !== undefined && l !== camp), ...rangs.filter((l) => l === undefined)];
  const lieux = ordre.map((lieu) => {
    const siens = voulus.filter((b) => b.ventes[0]?.lieu === lieu), v = siens[0].ventes[0];
    return {
      nom: v ? venteEnScene(v, cat).nom : t('ecran.besoins.nullePart'),
      besoins: siens.map((b) => ({ cle: b.id, nom: b.nom, icone: iconeDeLObjet({ trappingId: b.id }, cat), qui: b.qui, ou: b.ventes[0] ? venteEnScene(b.ventes[0], cat) : null, coche: b.coche })),
    };
  });
  const cle = (voulus.find((b) => b.id === objet) ? objet : lieux[0]?.besoins[0].cle) ?? null, vise = voulus.find((b) => b.id === cle);
  const [vente] = vise?.ventes ?? [];
  const surPlace = vente && vente.ouverte && vente.lieu === compagnieParId(s, s.compagnieDuGroupe)?.position?.lieu;
  const echoppe = surPlace && echoppesDuLieu(s).find((e) => e.id === vente.echoppe);
  const dansLaBande = bourseDeLaCompagnie(s, s.compagnieDuGroupe);
  const seuls = !!vise && !vente?.coffre && vise.qui.every((id) => refusDEquiperLHomme(s, corps.get(id)!));
  const [servi] = seuls ? membres.flatMap(({ id, nom }) => { const geste = vise.qui.includes(id) && primer(s, corps.get(id)!, vise.id, vise.ventes, (verse) => t(verse ? 'ecran.besoins.prime' : 'ecran.besoins.commander', { nom }), cat); return geste ? [{ id, geste }] : []; }) : [];
  return {
    prets: membres.flatMap(({ id, nom }) => { const c = corps.get(id); return c && pretPourSonRang(s, c) ? [{ id, nom, niveau: (c.careerLevel ?? 1) + 1, semaines: s.reglageDuTour?.depuisLeCamp ? SEMAINES_AU_CAMP : 0 }] : []; }),
    lieux,
    choisi: vise ? {
      cle: vise.id, nom: vise.nom, ventes: vise.ventes.map((v) => venteEnScene(v, cat)),
      qui: membres.filter((m) => vise.qui.includes(m.id)).map(({ id, nom, rang }) => {
        const c = corps.get(id)!, aLui = tientSaBourse({ ...s, catalogue: cat }, c), bourse = aLui ? bourseOf(c) : dansLaBande;
        const manque = vente ? manquePour(c, aLui, bourse, vente.prix, cat) : fromBrass(0), pauvre = toBrass(manque) > 0;
        return { id, nom, rang, bourse, manque: pauvre, dit: pauvre ? t('ecran.besoins.manque', { somme: argentEnMots(manque) }) : t('ecran.besoins.peutPayer'), servi: id === servi?.id };
      }),
      dit: vise.ventes.length === 0 ? t('ecran.achats.nullePart') : seuls ? t('ecran.besoins.seuls', { n: vise.qui.length }) : null,
      aller: seuls ? servi?.geste ?? null : echoppe ? { nom: t('ecran.besoins.aller', { nom: echoppe.label }), refus: humanizeRefus(refusDeLaBoutique(s, echoppe.id), cat), jeu: { type: NOM_DE_VERBE.ouvrirLaBoutique, args: [echoppe.id] } }
        : vente ? { nom: t('ecran.besoins.surLaCarte'), refus: null, quartier: vente.lieu } : null,
    } : null,
  };
}
