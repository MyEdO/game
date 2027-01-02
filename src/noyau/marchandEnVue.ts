/**
 * L'ÉCHOPPE EN VUE (#3534, #4574) — ce qu'un hôte montre de l'échoppe qui tient la main : la bourse du groupe ; l'étal rangé
 * par famille (`merchantFamilies`), chaque article à son prix (`prixDeLigne`), sa quantité en stock et son ajout au
 * panier ou recours de Guilde (`lignesDAchat`) ; le panier (`devisDuPanier`), chaque ligne ôtée d'une unité, son total
 * et le paiement (`marchand.payer`) ; les possessions de chaque héros à vendre, leur gain (`sellGain`), le cours du prochain exemplaire (`coursDuProchain`) et leur refus
 * (`sellRefusal`), puis le lot (`devisDeVente`), son total et la vente (`marchand.vendre`). Prix en `Money`, ids du
 * marchand et des objets. Lecteur PUR, lu par la projection des hôtes (`hote/projection.ts`).
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Jeu } from './etat';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import { coursDuProchain } from './coursDesBiens';
import { AVAILABILITIES, type Combatant } from '../engine/types';
import type { Money } from '../engine/money';
import { isShieldTrapping } from '../engine/items/arme';
import { modeleSu } from '../engine/items/connaissance';
import { itemLabel } from '../engine/items/don';
import { traitLisible } from '../engine/traits/dispatch';
import { possessionLabel } from '../engine/possession';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import { catalogEntryOf } from '../engine/articles';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { ficheDeLArticle, contexteDAchat, devisDuPanier, lignesDAchat, type LigneDAchat, type MerchantState } from './etalDuMarchand';
import { devisDeVente, sellGain, sellRefusal, unitesDeLEtal } from './merchantFlow';
import { beteDeLArticle, betesDuRayon, dressagesDe, reconnuALArticle, refusDeJuger, sujetDuJugement } from './jugementAuMarche';
import { totalDesBourses } from './bourseFlow';
import { fenetreDuJeu } from './combatAuto';
import { VERBE_DE_CHOIX, type AxeDe, type ChoixDesFenetres } from './choixDesFenetres';
import { garanti } from '../lib/garanti';
import { jsonCanonique } from '../lib/jsonCanonique.mjs';
import { possessionsAvecCle, renvoyable, type Renvoyable } from './ficheDuPorteur';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { nomDuMembre } from './visionDuGroupe';
import { effectifDeLaCompagnie } from './compagnies';
import type { PlayerText } from '../i18n/playerText';
import type { UniteAchetable } from '../data/schemas/merchants.types';
import { type PrixAuCoffre } from './offreDuMarchand';
import { fromBrass } from '../engine/money';

/** Une bête à l'étal : son Mouvement, ses Blessures, et les Traits que l'acheteur lui voit, ceux de dressage quand l'échoppe les dit. */
export interface BeteEnVue { mouvement: number | null; blessures: number | null; traits: Renvoyable[] }

/** Un article de l'étal : son nom, sa quantité en stock, son prix unitaire (`null` : sans prix), ce que la réserve de la bande en donne, ce que le panier en
 *  tient, et son ajout au panier ; pour une bête, sa fiche (`BeteEnVue`) ; ce qui se juge de lui, les Traits Dressé d'une bête quand
 *  l'échoppe ne les dit pas (`merchants.json › betes`) ou le Défaut d'un objet, ce que le groupe en a reconnu (`null` : pas encore) et
 *  le geste qui le juge ; `surCommande`, s'il se fabrique. AA 68 l.5 ; LDB 60 l.42 */
export interface ArticleEnVue { id: string; nom: string; stock: number; prix: Money | null; coffre?: PrixAuCoffre; auPanier: number; recoursDeGuilde: boolean; surCommande?: LigneDAchat['surCommande']; ajouter: GesteFermable; bete?: BeteEnVue; jugement?: { sujet: 'dressage' | 'facture'; reconnus: string[] | null; juger: GesteFermable } }

/** Une famille de l'étal, son nom de l'onglet (`nomCourt`) s'il est autre, et ses articles, du plus courant au plus rare puis par nom. */
export interface FamilleEnVue { id: string; nom: string; nomCourt?: string; articles: ArticleEnVue[] }

/** Une ligne du panier : l'article, sa quantité, son prix unitaire et son sous-total (`null` : sans prix), et le geste
 *  qui en ôte une unité. */
export interface LigneDuPanierEnVue { id: string; nom: string; qty: number; unitaire: Money | null; sousTotal: Money | null; coffre?: PrixAuCoffre; oter: GesteDuNoyau }

/** Une possession d'un héros, vendable à l'échoppe : son uid (le premier de `uids`), l'id de l'objet du catalogue que le groupe y reconnaît (`modeleSu`, sinon `null`),
 *  celles qui sont pareilles (`uids`, `possessionsAvecCle`), au même gain, au même refus et toutes au lot ou toutes hors de lui, le
 *  gain d'une, ce qui l'empêche de se vendre, si elle est au lot, et le geste qui y met ou en retire une ; `unite` : une bête, un véhicule, un navire ou un engin. */
export interface PossessionAVendre { uid: string; objet: string | null; nom: string; uids: string[]; gain: Money; refus: RaisonDuRefus | null; auLot: boolean; basculer: GesteDuNoyau; unite?: true }

/** Les possessions d'un héros. */
export interface HerosVendeur { id: string; nom: PlayerText; possessions: PossessionAVendre[] }

/** L'échoppe ouverte : l'id d'entité du marchand, la bourse du groupe, l'étal, le panier et la vente, ce que tient sa caisse (`null` : sans limite). */
export interface MarchandEnVue {
  marchand: string;
  bourse: Money;
  etal: FamilleEnVue[];
  panier: { lignes: LigneDuPanierEnVue[]; total: Money; coffre: PrixAuCoffre[]; payer: GesteFermable };
  vente: { heros: HerosVendeur[]; cours: ReturnType<typeof coursDuProchain>; total: Money; caisse: Money | null; vendre: GesteFermable };
}

/** Le choix `axe` de l'échoppe à la valeur `valeur`. */
const choix = <A extends AxeDe<'marchand'>>(axe: A, valeur: ChoixDesFenetres['marchand'][A]): GesteDuNoyau => ({ verbe: VERBE_DE_CHOIX, args: ['marchand', axe, valeur] });

/** Le rang de rareté de l'article `id` : l'indice de sa Disponibilité dans le canon ordonné, après le dernier palier
 *  hors canon. */
export function rangDeRarete(id: string, cat: Catalogue = catalogueDuProcessus()): number {
  const i = (AVAILABILITIES as readonly string[]).indexOf(catalogEntryOf(id, cat)?.availability ?? '');
  return i < 0 ? AVAILABILITIES.length : i;
}

const indexDesFamilles = memoParIdentite((cat: Catalogue) => {
  const familles = cat['merchantFamilies.json'];
  return {
    parUnite: new Map(familles.flatMap((f) => (f.match.unites ?? []).map((u) => [u, f.id] as const))),
    boucliers: familles.find((f) => f.match.shield)?.id,
    repli: garanti(familles.find((f) => !f.match.categorie && !f.match.shield && !f.match.unites), 'divers', 'famille par défaut de l’étal').id,
    parCategorie: new Map(familles.flatMap((f) => (f.match.categorie ? [[f.match.categorie, f.id] as const] : []))),
  };
});

/** La famille de l'article `id` : une unité (`catalogEntryOf`), puis l'armure d'une monture, avec les bêtes, puis un bouclier, puis la catégorie de l'objet,
 *  sinon la famille par défaut. */
export function familleDeLArticle(id: string, cat: Catalogue = catalogueDuProcessus()): string {
  const familles = indexDesFamilles(cat);
  const unite = catalogEntryOf(id, cat)?.unit;
  if (unite) return familles.parUnite.get(unite.kind) ?? familles.repli;
  const objet = ficheDeLArticle(id, cat);
  if (!objet) return familles.repli;
  if (objet.capabilities?.armureDeMonture) return familles.parUnite.get('bete') ?? familles.repli;
  if (isShieldTrapping(objet.id, undefined, cat)) return familles.boucliers ?? familles.repli;
  return familles.parCategorie.get(objet.categorie) ?? familles.repli;
}

/** La rubrique du Compendium où vit chaque unité vendue. */
const RUBRIQUE_DE_LUNITE: Record<UniteAchetable, string> = { bete: 'creatures', 'vehicule-terrestre': 'vehicles', navire: 'vehicles', engin: 'siegeEngines' };

/** L'article `id` (`IdDArticle`), nommé `nom`, au Compendium : l'entrée de son unité, sinon son objet. */
export function renvoiDeLArticle(id: string, nom: string, cat: Catalogue): Renvoyable {
  const unite = catalogEntryOf(id, cat)?.unit;
  return unite ? renvoyable(RUBRIQUE_DE_LUNITE[unite.kind], unite.id, nom, cat) : renvoyable('trappings', id, nom, cat);
}

/** L'étal de l'échoppe `m`, dans l'ordre de `merchantFamilies`. */
function etalDe(s: Jeu, m: MerchantState, cat: Catalogue): FamilleEnVue[] {
  const lignes = lignesDAchat(s, m, cat)
    .filter((l) => l.qty > 0 || l.demandeALaGuilde || l.surCommande)
    .sort((a, b) => rangDeRarete(a.id, cat) - rangDeRarete(b.id, cat) || a.nom.localeCompare(b.nom));
  const betes = new Set(betesDuRayon(m, cat));
  const annoncees = entreeDe('merchants', m.archetype, cat)?.betes ?? [];
  const jugementDe = (l: (typeof lignes)[number]): ArticleEnVue['jugement'] => {
    const sujet = l.qty > 0 && !annoncees.some((b) => b === l.id) ? sujetDuJugement(l.id, cat) : null;
    return sujet ? {
      sujet, reconnus: reconnuALArticle(s, m, l.id, cat)?.map((q) => refLabel(sujet === 'dressage' ? 'traits' : 'qualities', q, undefined, cat)) ?? null,
      juger: { geste: choix('jugerLArticle', l.id), refus: refusDeJuger(s, m, l.id, cat) },
    } : undefined;
  };
  const beteEnVue = (id: string, dressees: boolean): BeteEnVue => {
    const { char, traits = [] } = beteDeLArticle(id, cat), dressages = dressagesDe(id, cat);
    return { mouvement: char.M ?? null, blessures: char.B ?? null, traits: [...(dressees ? dressages : []), ...(traits ?? []).filter((x) => !dressages.some((d) => d.id === x.id))].map((x) => renvoyable('traits', x.id, traitLisible(x, undefined, cat), cat)) };
  };
  const article = (l: (typeof lignes)[number]): ArticleEnVue => ({
    id: l.id,
    nom: l.nom,
    stock: l.qty,
    prix: l.prix,
    ...(l.coffre ? { coffre: l.coffre } : {}),
    auPanier: l.auPanier,
    recoursDeGuilde: !!l.demandeALaGuilde,
    ...(l.surCommande ? { surCommande: l.surCommande } : {}),
    ajouter: { geste: choix('ajouterAuPanier', l.id), refus: l.refus },
    ...(betes.has(l.id) ? { bete: beteEnVue(l.id, annoncees.some((b) => b === l.id)) } : {}),
    jugement: jugementDe(l),
  });
  return cat['merchantFamilies.json'].flatMap((f): FamilleEnVue[] => {
    const siens = lignes.filter((l) => familleDeLArticle(l.id, cat) === f.id);
    return siens.length ? [{ id: f.id, nom: f.label, ...(f.nomCourt ? { nomCourt: f.nomCourt } : {}), articles: siens.map(article) }] : [];
  });
}

/** L'échoppe qui tient la main (`fenetreDuJeu`) ; `null` : elle ne tient pas la main. PUR. */
export function marchandEnVue(s: Jeu, cat: Catalogue = catalogueDuProcessus()): MarchandEnVue | null {
  const m = fenetreDuJeu(s)?.cle === 'marchand' ? s.merchant : null;
  if (!m) return null;
  const contexte = contexteDAchat(s, m, cat);
  const devis = devisDuPanier(m, contexte, cat);
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const vente = devisDeVente(m, s, resolveTrapping, cat);
  const auLot = new Set((m.sellCart ?? []).map((c) => c.uid));
  const possessionsAVendre = (h: Combatant): PossessionAVendre[] => {
    const pareilles = new Map<string, PossessionAVendre>();
    return possessionsAvecCle(h, cat).flatMap(({ it, cle }): PossessionAVendre[] => {
      const vendue = { gain: sellGain(it, m, resolveTrapping, s, cat), refus: sellRefusal(it, resolveTrapping, { s, m }, cat), auLot: auLot.has(it.uid) };
      const cleDeVente = cle && `${cle}|${jsonCanonique(vendue)}`;
      const meme = cleDeVente ? pareilles.get(cleDeVente) : undefined;
      if (meme) {
        meme.uids.push(it.uid);
        return [];
      }
      const possession: PossessionAVendre = {
        uid: it.uid, objet: modeleSu(it) ?? null, nom: itemLabel(it, cat), uids: [it.uid], ...vendue,
        basculer: choix(vendue.auLot ? 'retirerDeLaVente' : 'ajouterALaVente', it.uid),
      };
      if (cleDeVente) pareilles.set(cleDeVente, possession);
      return [possession];
    });
  };
  const unites = unitesDeLEtal(s, m, cat);
  const unitesDe = (h: Combatant): PossessionAVendre[] => unites.filter((u) => u.hero.id === h.id).map(({ bien, gain, refus }) => ({
    uid: bien.uid, objet: null, nom: possessionLabel(bien, cat), uids: [bien.uid], gain, refus, auLot: auLot.has(bien.uid), unite: true,
    basculer: choix(auLot.has(bien.uid) ? 'retirerDeLaVente' : 'ajouterALaVente', bien.uid),
  }));
  return {
    marchand: m.entityId,
    bourse: totalDesBourses(contexte.porteurs),
    etal: etalDe(s, m, cat),
    panier: {
      lignes: devis.lignes.map((l) => ({ id: l.id, nom: garanti(catalogEntryOf(l.id, cat), l.id, 'article du panier').label, qty: l.qty, unitaire: l.unitaire, sousTotal: l.sousTotal, ...(l.coffre ? { coffre: l.coffre } : {}), oter: choix('oterDuPanier', l.id) })),
      total: devis.total,
      coffre: devis.coffre,
      payer: { geste: choix('payer', true), refus: devis.refus },
    },
    vente: {
      heros: effectifDeLaCompagnie(s, m.compagnie).map((h) => ({
        id: h.id, nom: nomDuMembre(s, h),
        possessions: [...possessionsAVendre(h), ...unitesDe(h)],
      })),
      cours: coursDuProchain(s, m, resolveTrapping),
      total: vente.total,
      caisse: m.caisse === undefined ? null : fromBrass(m.caisse),
      vendre: { geste: choix('vendre', true), refus: vente.refus },
    },
  };
}
