/**
 * LES ACHATS À L'ÉTAL DU LIEU, par les seuls verbes du joueur : un panier payé d'une bourse ou de la cotisation de la
 * compagnie, chaque article rangé chez son destinataire (`payerALEtal`), aux étals du lieu l'un après l'autre
 * (`auxEtalsDuLieu`). Le plan d'un héros (`delegationDuPlan`) et les préparatifs d'un trajet (`preparatifs`) y achètent ;
 * les objets abîmés de la compagnie s'y réparent (`faireReparer`).
 * MyEdO/game#5214 ; MyEdO/game#5601 ; MyEdO/game#5602
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { fromBrass, toBrass } from '../engine/money';
import { refKey } from '../engine/careerSlots';
import { isRepairable } from '../engine/repair';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { Get } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie } from './designations';
import { coutDeReparation, objetsAReparer } from './inspectionDeLEtal';
import { etalsDuLieu, type EtalDuLieu } from './merchantFlow';
import { cotisationDeLaCompagnie, refusDuMontant } from './bourseFlow';
import { effectifDeLaCompagnie, membreParId } from './compagnies';
import { tientSaBourse } from './lieutenants';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { echoppesAchetables, refusDeLOffreDuService } from './lieuFlow';
import { porterSiPossible } from './affairesDesMorts';
import { refusDuChoixNomme } from './choixDeFenetre';
import { refusDeDecisionDeGroupe } from './netOwnership';
import type { ObjetDuPreparatif, Preparatif } from './preparatifs';

/** Une unité de l'article `article` de l'étal, pour le héros `heroId`. */
interface AchatALEtal { article: string; heroId: string }

/** L'étal ouvert porte-t-il l'article `article`. */
export const enStock = (s: Jeu, article: string): boolean => s.merchant?.stock.some((l) => l.id === article && l.qty > 0) ?? false;

/** Ferme l'échoppe restée ouverte. */
export function fermerLEtal(actions: ActionsDuNoyau, get: Get): void {
  if (get().merchant) actions.fenetreFermer('marchand');
}

/** Les `achats` à l'étal ouvert, dans leur ordre, payés de la bourse du héros `payeur`, sinon de la cotisation de la
 *  compagnie, rangés chacun chez son destinataire, l'étal fermé, puis portés s'ils se portent (`porterSiPossible`). Un
 *  article que son choix refuse (`refusDuChoixNomme`) reste à l'étal ; aucun au panier, ou le payeur refusé, rend le
 *  premier refus, rien de payé. */
export function payerALEtal(actions: ActionsDuNoyau, get: Get, achats: readonly AchatALEtal[], payeur?: string): RaisonDuRefus | null {
  let refus: RaisonDuRefus | null = null;
  const pris: AchatALEtal[] = [];
  for (const achat of achats) {
    const refuse = refusDuChoixNomme(get(), 'marchand', 'ajouterAuPanier', achat.article);
    if (refuse) { refus ??= refuse; continue; }
    actions.fenetreChoisir('marchand', 'ajouterAuPanier', achat.article);
    pris.push(achat);
  }
  if (!pris.length) return refus;
  if (payeur !== undefined) {
    const refuse = refusDuChoixNomme(get(), 'marchand', 'payeur', payeur);
    if (refuse) return refuse;
    actions.fenetreChoisir('marchand', 'payeur', payeur);
  }
  const impayable = refusDuChoixNomme(get(), 'marchand', 'payer', true);
  if (impayable) return impayable;
  const objetsDe = (heroId: string) => (membreParId(get(), heroId)?.items ?? []).map((i) => i.uid);
  const destinataires = [...new Set(pris.map((p) => p.heroId))].map((heroId) => ({ heroId, avant: new Set(objetsDe(heroId)) }));
  actions.fenetreChoisir('marchand', 'payer', true);
  const lignes = get().merchant?.pendingDistribution ?? [];
  const parArticle = [...new Set(pris.map((p) => p.article))].flatMap((article) => pris.filter((p) => p.article === article));
  for (const [i, { uid }] of lignes.entries()) actions.fenetreChoisir('marchand', 'repartition', uid, parArticle[i].heroId);
  fermerLEtal(actions, get);
  for (const { heroId, avant } of destinataires)
    for (const uid of objetsDe(heroId)) if (!avant.has(uid)) porterSiPossible(actions, get, heroId, uid);
  return null;
}

/** Joue `geste` à chaque étal du lieu de la compagnie `compagnie` dont l'offre d'achat se prend (`echoppesAchetables`,
 *  `refusDeLOffreDuService`, `prendreLOffre`), jusqu'au premier qui rend un verdict : le sien, `undefined` pour passer au
 *  suivant. L'étal est une décision de groupe (`refusDeDecisionDeGroupe`), refusée avant de l'ouvrir ; celui dont le
 *  tirage pose son jet au lieu de s'ouvrir (#273) rend `tirageEnAttente`. */
export function auxEtalsDuLieu(actions: ActionsDuNoyau, get: Get, compagnie: IdDeCompagnie, geste: (echoppe: string) => RaisonDuRefus | null | undefined): RaisonDuRefus | null | undefined {
  const duGroupe = refusDeDecisionDeGroupe(get());
  if (duGroupe) return duGroupe;
  for (const { echoppe: svc, offre } of echoppesAchetables(get(), compagnie).filter((x) => refusDeLOffreDuService(get(), x.echoppe.id, x.offre.id, compagnie) === null)) {
    actions.prendreLOffre(svc.id, offre.id, compagnie);
    if (!get().merchant && get().pendingCascade) return { motif: 'tirageEnAttente' };
    const verdict = geste(svc.id);
    fermerLEtal(actions, get);
    if (verdict !== undefined) return verdict;
  }
  return undefined;
}

/** L'article de l'étal qui répond à l'objet `o` : sans sujet, son trapping ; spécialisé, l'un de ses sujets. */
const articlesDeLObjet = (o: ObjetDuPreparatif): string[] => (o.sujets ? o.sujets.map((sujet) => refKey(o.id, sujet)) : [o.id]);

/** Une unité d'un préparatif : le héros qui la reçoit, les articles qui la font ensemble, leur prix en sous de cuivre. */
interface UniteDuPreparatif { heroId: string; articles: string[]; prix: number }

/** Les unités du préparatif `p` que prend l'étal aux articles `enVente` : à chacun ce qui lui manque, une unité par tête à
 *  chaque ronde, chacune par la voie la moins chère dont l'étal porte encore chaque objet, tant que `paie` admet son
 *  prix ; d'un préparatif du groupe, au premier de `voyageurs`. Les articles pris quittent `enVente`. */
function unitesDuPreparatif(enVente: Map<string, { prix: number; qty: number }>, p: Preparatif, voyageurs: readonly string[], paie: (prix: number) => boolean): UniteDuPreparatif[] {
  if (p.present >= p.requis) return [];
  const voies = p.voies.flatMap((objets) => {
    const articles = objets.map((o) => articlesDeLObjet(o).find((a) => enVente.has(a)));
    return articles.every((a) => a !== undefined) ? [{ articles, prix: articles.reduce((n, a) => n + enVente.get(a)!.prix, 0) }] : [];
  }).sort((a, b) => a.prix - b.prix);
  const manques: Readonly<Record<string, number>> = p.duGroupe ? { [voyageurs[0]]: 1 } : p.manques;
  const rondes = Math.max(...Object.values(manques));
  return Array.from({ length: rondes }, (_, ronde) => voyageurs.filter((id) => (manques[id] ?? 0) > ronde)).flat()
    .flatMap((heroId) => {
      const voie = voies.find(({ articles }) => articles.every((a) => enVente.get(a)!.qty > 0));
      if (!voie || !paie(voie.prix)) return [];
      for (const article of voie.articles) enVente.get(article)!.qty--;
      return [{ heroId, ...voie }];
    });
}

/** Le préparatif `p` une fois les `unites` prises. */
function apresLesUnites(p: Preparatif, unites: readonly UniteDuPreparatif[]): Preparatif {
  const manques = Object.fromEntries(Object.entries(p.manques).map(([id, n]) => [id, n - unites.filter((u) => u.heroId === id).length]));
  return { ...p, present: p.present + unites.length, manques };
}

/** Ce que la compagnie prend à un étal : son échoppe, l'offre qui l'ouvre, et ses achats, à leur prix en sous de cuivre. */
export interface EmpletteALEtal { echoppe: string; offre: string; achats: readonly AchatALEtal[]; prix: number }

/** Les emplettes de la compagnie `compagnie` aux `etals` de son lieu (`etalsDuLieu`), l'un après l'autre, pour ce qui
 *  manque aux `preparatifs`, dans leur ordre, payées de sa cotisation, dont `reserve`, en sous de cuivre, reste en bourse ;
 *  ces préparatifs une fois les emplettes faites, et le premier `refus` que la bourse oppose à une unité à l'étal. PUR.
 *  MyEdO/game#5602 */
export function emplettesDesPreparatifs(
  s: Jeu & CatalogueDeLaPartie, compagnie: IdDeCompagnie, voyageurs: readonly string[], preparatifs: readonly Preparatif[],
  { reserve = 0, etals = () => etalsDuLieu(s, compagnie) }: { reserve?: number; etals?: () => readonly EtalDuLieu[] } = {},
): { emplettes: EmpletteALEtal[]; reste: readonly Preparatif[]; refus: RaisonDuRefus | null } {
  let depense = reserve;
  let refus: RaisonDuRefus | null = null;
  const paie = (prix: number) => {
    const refuse = refusDuMontant(s, fromBrass(depense + prix), cotisationDeLaCompagnie(s, compagnie));
    refus ??= refuse;
    if (refuse) return false;
    depense += prix;
    return true;
  };
  let reste = preparatifs;
  const emplettes = voyageurs.length === 0 || preparatifs.every((p) => p.present >= p.requis) ? [] : etals().flatMap(({ echoppe, offre, lignes }): EmpletteALEtal[] => {
    const enVente = new Map(lignes.filter((l) => l.refus === null && l.prix).map((l) => [l.id, { prix: toBrass(l.prix!), qty: l.qty }]));
    const unites: UniteDuPreparatif[] = [];
    reste = reste.map((p) => {
      const prises = unitesDuPreparatif(enVente, p, voyageurs, paie);
      unites.push(...prises);
      return apresLesUnites(p, prises);
    });
    return unites.length ? [{
      echoppe: echoppe.id, offre: offre.id, prix: unites.reduce((n, u) => n + u.prix, 0),
      achats: unites.flatMap(({ heroId, articles }) => articles.map((article) => ({ article, heroId }))),
    }] : [];
  });
  return { emplettes, reste, refus };
}

/** La compagnie `compagnie` fait ses `emplettes` (`emplettesDesPreparatifs`) par les verbes du joueur, étal après étal ; un
 *  étal dont le tirage pose son jet au lieu de s'ouvrir les arrête. MyEdO/game#5602 */
export function faireLesEmplettes(actions: ActionsDuNoyau, get: Get, compagnie: IdDeCompagnie, emplettes: readonly EmpletteALEtal[]): void {
  for (const { echoppe, offre, achats } of emplettes) {
    actions.prendreLOffre(echoppe, offre, compagnie);
    if (!get().merchant) return;
    payerALEtal(actions, get, achats);
    fermerLEtal(actions, get);
  }
}

/** La compagnie `compagnie` fait réparer aux étals de son lieu (`auxEtalsDuLieu`) chaque objet abîmé que le choix
 *  `reparer` admet, de ses membres hors de qui tient sa bourse (`tientSaBourse`), tant que sa cotisation garde `reserve` sous de cuivre ;
 *  `homme` : les siens seuls, sur sa bourse. LDB 62 l.133 ; LDB 63 l.62 ; MyEdO/game#5602 ; MyEdO/game#7875 */
export function faireReparer(actions: ActionsDuNoyau, get: Get, compagnie: IdDeCompagnie, reserve: number, homme?: string): void {
  const abimes = () => effectifDeLaCompagnie(get(), compagnie).some((h) => (homme === undefined ? !tientSaBourse(get(), h) : h.id === homme) && (h.items ?? []).some((i) => isRepairable(i, get().catalogue)));
  if (!abimes()) return;
  auxEtalsDuLieu(actions, get, compagnie, () => {
    const { merchant, campaignNarratif, catalogue } = get();
    if (!merchant) return undefined;
    const resoudre = objetDuNarratif(campaignNarratif, catalogue);
    for (const { item, hero, aRabais } of objetsAReparer(get(), merchant, resoudre, catalogue)) {
      if (aRabais) continue;
      if (homme === undefined ? tientSaBourse(get(), hero) : hero.id !== homme) continue;
      const s = get();
      const cout = toBrass(coutDeReparation(s, item, resoudre, catalogue));
      if (refusDuChoixNomme(s, 'marchand', 'reparer', item.uid) || refusDuMontant(s, fromBrass(reserve + cout), homme === undefined ? cotisationDeLaCompagnie(s, compagnie) : { heros: homme })) continue;
      actions.fenetreChoisir('marchand', 'reparer', item.uid);
    }
    return abimes() ? undefined : null;
  });
}
