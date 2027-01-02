/**
 * L'INTERLUDE EN VUE (#3328) — ce qu'un hôte montre de l'interlude ouvert (« Entre deux aventures », LDB 22-23) : chaque
 * héros, ses Activités restantes et l'Événement de sa période, puis l'Activité qu'il compose, chacun de ses choix écrit
 * en choix de la fenêtre (`fenetreChoisir('interlude', …)`, `OUVERTS_DU_CHOIX`) et la pratique qui la conclut ; ses
 * Activités jouées par leur verbe (Commande, Faveurs dues, préparation de bataille), une par cible, fermées par le
 * verdict que leur verbe applique (`verdictsDInterlude/`) ; son dépôt en banque, en formulaire. Puis les dépôts en
 * banque et leur retrait. Lecteur PUR de données : coûts, bourses et montants en nombres et en `Money`, que l'hôte
 * compose (`Projection.interlude`).
 */
import { surFichesFigees } from '../engine/fichesFigees';
import type { RaisonDuRefus } from '../engine/journal';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import type { GesteDuNoyau } from './actionsDuNoyau';
import type { Combatant } from '../engine/types';
import { bankPayout, type GenreDeDepot } from '../engine/activities';
import { activitesDeLaBete } from '../engine/traits/dispatch';
import { bourseOf } from '../engine/bourse';
import { formatMoney, fromBrass, PA_PER_SC, toBrass, type Money } from '../engine/money';
import { echoppesDInterlude } from './interlude/evenement';
import { interludeCatalog } from './interlude/catalogue';
import { type BankDeposit } from './interlude/etat';
import { armyMight, refusDePrepaDeBataille } from './massBattleFlow';
import { activiteDeLEdition, activiteDuVerbe, changeDeCarriere } from './verdictsDInterlude/accueil';
import { devisDeCloture } from './verdictsDInterlude/cloture';
import { devisDeDepot } from './verdictsDInterlude/banque';
import { evenementDuJet } from './verdictsDInterlude/tirage';
import { refusDAcquitterUneFaveur } from './verdictsDInterlude/composition';
import { refusDActivite } from './verdictsDInterlude/revenus';
import { refusDeCommande } from './verdictsDInterlude/commande';
import { refusDeRetrait } from './verdictsDInterlude/apprentissage';
import { articlesACommander } from './verdictsDInterlude/inventions';
import { type EtatDInterlude } from './verdictsDInterlude/etat';
import { COUTS_DE_L_INTERLUDE, reglageDuChoixDeFenetre, type CoutDeLaValeur } from './choixDeFenetre';
import { CHOIX_DES_FENETRES, VERBE_DE_CHOIX, type AxeDe } from './choixDesFenetres';
import { fenetreDuJeu } from './combatAuto';
import { refusDeDecisionDeGroupe } from './netOwnership';
import { detentionDe, estDetenu, herosDeLInterlude } from './compagnies';
import { autresCarrieres, buildAdvancementView, changementVers, changementsParActivite } from './monde/advancement';
import { garanti } from '../lib/garanti';
import { collectionDuCatalogue, entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { texteDesIssues } from '../data/schemas/catalogue/enjeux';
import { t } from '../i18n';
import { nomEnVue } from './visionDuGroupe';
import { porteurParId } from './monde/combatants';
import { nomDuLieu } from './worldMap';
import { etablissementDe } from '../engine/factions';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { PlayerText } from '../i18n/playerText';

/** Un geste d'interlude : son nom, ce qu'il coûte (`null` : rien), le verbe qui le joue, et pourquoi il ne se joue pas
 *  maintenant (`null` s'il se joue). */
export interface GesteDInterlude { libelle: string; cout: CoutDeLaValeur | null; geste: GesteDuNoyau; refus: RaisonDuRefus | null }

/** Une Activité jouée par son verbe : son entrée au catalogue (`activite`, absente quand son édition n'en porte pas), son nom, ce qui la ferme toute (`refus`), et
 *  ses gestes, un seul sans cible, un par cible sinon (`cible` : elle en vise une). */
export interface ActiviteEnVue { id: string; activite?: string; libelle: string; refus: RaisonDuRefus | null; cible: boolean; gestes: GesteDInterlude[] }

/** Un choix de l'Activité que compose un héros : son axe, son nom, puis chaque valeur qu'il ouvre, ce qu'elle coûte
 *  (`null` : rien), le geste qui la prend, ce qui la ferme, et si c'est la sienne. */
export interface ChoixDInterlude {
  axe: AxeDe<'interlude'>; libelle: string;
  quantite?: { valeur: number; min: number; max: number; pas: number };
  /** Un texte libre à saisir, et celui qui l'est. */
  texte?: { valeur: string };
  valeurs: { libelle: string; cout: CoutDeLaValeur | null; geste: GesteDuNoyau; refus: RaisonDuRefus | null; choisie: boolean }[];
}

/** Un dépôt en banque à faire : son verbe et le héros qu'il pose, ce qui le ferme, chaque genre de dépôt fermé par sa
 *  raison, et le montant que la bourse couvre au plus, en sous de cuivre, par pas d'une pistole. */
export interface DepotAFaire { geste: GesteDuNoyau; refus: RaisonDuRefus | null; genres: { valeur: GenreDeDepot; refus: RaisonDuRefus | null }[]; max: number; pas: number }

/** Un dépôt en banque : son héros, son genre, son montant, ce que rend un investissement et à quel Indice (`null` hors
 *  d'un investissement), le verbe qui le retire et ce qui ferme ce retrait. */
export interface DepotEnVue {
  uid: string; heros: { id: string; nom: PlayerText }; genre: GenreDeDepot; montant: Money;
  investissement: { indice: number; rendu: Money } | null; geste: GesteDuNoyau; refus: RaisonDuRefus | null;
}

/** Un héros de l'interlude : ses Activités restantes sur celles qu'il a reçues, ses PX et sa bourse, l'Événement de sa
 *  période (`null` tant que son dé n'est pas tombé), l'Activité qu'il compose, son icône et son enjeu par issue (`null` :
 *  il n'en compose aucune, ou sa donnée ne déclare aucun enjeu), les choix de cette Activité et sa pratique (`null` : il
 *  n'en compose aucune), ses Activités jouées par leur verbe, et son dépôt en banque (`null` : une bête ni un détenu n'en font).
 *  Un familier à qui son créateur a offert une Activité en est un, derrière lui : ses Activités restantes sont ses offres,
 *  sa bourse celle de son créateur, qui paie. VDM 13 l.19-26 */
export interface HerosDInterlude {
  id: string; nom: PlayerText; restantes: number; recues: number; px: number; bourse: Money; evenement: { id: string; nom: string } | null;
  composee: { id: string; libelle: string; icone: string; enjeu: string | null } | null;
  composition: ChoixDInterlude[]; pratiquer: GesteDInterlude | null; activites: ActiviteEnVue[]; depot: DepotAFaire | null;
}

/** L'interlude ouvert : sa durée en semaines, l'événement régional (`null` sans table régionale ou tant que son dé n'est
 *  pas tombé), les échoppes du lieu à la phase des achats, ses héros, ses dépôts en banque et ce qui serait
 *  gaspillé à la clôture (`null` hors des Activités ou sans perte), et les établissements qui y perdraient un niveau, chacun
 *  au nom de sa sorte et de son lieu (`entretiensManques`), et les quotas que ses héros y paieraient ou y devraient
 *  (`quotasDeCloture`). LDB 23 l.15 ; DSLF 058 l.7 ; DSLF 061 l.11 */
export interface InterludeEnVue {
  semaines: number; regional: { id: string; nom: string } | null;
  achats: (GesteDInterlude & { id: string })[] | null; heros: HerosDInterlude[]; depots: DepotEnVue[]; gaspille: Money | null;
  entretiensManques: { sorte: string; lieu: PlayerText }[]; quotas: { nom: PlayerText; sorte: string; montant: Money; paye: boolean }[];
  /** Ce que chaque héros endetté y paierait de ses dettes, et ce qu'il devrait encore (`null` : plus rien). DSLF 040 l.19 */
  dettes: { nom: PlayerText; payee: Money | null; reste: Money | null }[];
}

/** Le choix `axe` de l'Activité que compose `h`, parmi ce que l'interlude lui ouvre (`OUVERTS_DU_CHOIX`). */
function choix(s: Jeu, h: Combatant, axe: AxeDe<'interlude'>): ChoixDInterlude {
  const r = reglageDuChoixDeFenetre(s, 'interlude', axe, h.id);
  const couts = COUTS_DE_L_INTERLUDE[axe]?.(s, h.id);
  return {
    axe, libelle: garanti(r.libelle, axe, 'libellé du choix'),
    ...(r.bornes && typeof r.courant === 'number' ? {
      quantite: { valeur: r.courant, min: r.bornes.min, max: r.bornes.max, pas: r.bornes.pas ?? 1 },
    } : {}),
    ...(r.texteLibre ? { texte: { valeur: String(r.courant ?? '') } } : {}),
    valeurs: (r.valeurs ?? []).map((v) => ({
      libelle: v.libelle, cout: couts?.get(String(v.valeur)) ?? null, geste: { verbe: VERBE_DE_CHOIX, args: ['interlude', axe, v.valeur, h.id] }, refus: v.refus, choisie: v.valeur === r.courant,
    })),
  };
}

/** Les axes qui composent une Activité, hors de sa pratique. */
const AXES_DE_COMPOSITION = (Object.keys(CHOIX_DES_FENETRES.interlude) as AxeDe<'interlude'>[]).filter((axe) => axe !== 'pratiquer');
/** Ceux qui précisent l'Activité choisie. */
const AXES_DE_PRECISION = AXES_DE_COMPOSITION.filter((axe) => axe !== 'activite');

/** La pratique de l'Activité que compose `h`. LDB 23 l.5 */
function pratiqueDuHeros(s: Jeu, h: Combatant): GesteDInterlude | null {
  const [pratique] = choix(s, h, 'pratiquer').valeurs;
  return pratique ? { libelle: pratique.libelle, cout: pratique.cout, geste: pratique.geste, refus: pratique.refus } : null;
}

/** Les choix des axes `axes` ouverts à l'Activité que compose `h`. LDB 23 l.5 */
const compositionDuHeros = (s: Jeu, h: Combatant, axes: readonly AxeDe<'interlude'>[]): ChoixDInterlude[] =>
  axes.map((axe) => choix(s, h, axe)).filter((c) => c.quantite || c.texte || c.valeurs.length > 0);

/** Le changement de carrière du détenu `h`, vers celles qui se pratiquent en geôle (`CareerData.enGeole`) et lui sont ouvertes ; aucun sinon. DSLF 094 l.7 */
function carrieresDeLaGeole(s: Jeu & Partial<CatalogueDeLaPartie>, h: Combatant): ActiviteEnVue[] {
  const vue = buildAdvancementView(s, h);
  const offres = autresCarrieres(s, h, vue).flatMap((c) => c.offres.map((o) => ({ label: o.label, ...changementVers(s, h, vue, o.id, o.niveau) }))).filter((o) => o.refus?.motif !== 'carriereHorsDeLaGeole' && o.refus?.motif !== 'passageFerme');
  return offres.length ? [{ id: 'carriere', activite: activiteDuVerbe(h, changeDeCarriere, catalogueDu(s))?.id, libelle: t('interlude.carriere'), refus: null, cible: true, gestes: offres.map((o) => ({ libelle: o.label, cout: { px: o.cout }, geste: o.geste, refus: o.refus })) }] : [];
}

/** Les Activités de `h` que joue leur verbe : Commande (l'invention planifiée d'abord, CRB 048 l.170 ; aucune où le comptoir les prend, `commande-au-comptoir`, MyEdO/game#7875), Faveurs dues, puis la préparation de bataille de ce lieu ; d'un détenu, le
 *  seul changement de carrière. DSLF 094 l.5-7 */
function activitesDuHeros(s: Jeu & Partial<CatalogueDeLaPartie>, h: Combatant): ActiviteEnVue[] {
  if (estDetenu(s, h.id)) return carrieresDeLaGeole(s, h);
  const cat = catalogueDu(s);
  const ferme = refusDActivite(s, h.id);
  const parCible = (id: string, activite: string, libelle: string, gestes: GesteDInterlude[]): ActiviteEnVue => ({ id, activite, libelle, refus: gestes.length ? ferme : ferme ?? { motif: 'activiteSansCible' }, cible: true, gestes });
  const favors = (s.favors ?? []).filter((f) => f.heroId === h.id && f.sens === 'due');
  const aCommander = articlesACommander(h, cat);
  const commande = activiteDeLEdition(h, 'passerCommande', cat);
  const metiers = changementsParActivite(s, h, buildAdvancementView(s, h));
  return [
    ...(metiers.length ? [parCible('carriere', metiers[0].activite.id, metiers[0].activite.label, metiers.map((m) => ({ libelle: m.label, cout: { px: m.cout }, geste: m.geste, refus: m.refus })))] : []),
    ...(regleActive('commande-au-comptoir', cat) ? [] : [parCible('order', commande.id, commande.label, aCommander.map((o) => ({
      libelle: o.label, cout: { prix: fromBrass(o.priceBrass) }, geste: { verbe: 'commanderLObjet', args: [h.id, o.id] }, refus: refusDeCommande(s, h.id, o.id),
    })))]),
    ...(favors.length ? [parCible('faveur', activiteDeLEdition(h, 'acquitterLaFaveur', cat).id, t('interlude.faveur'), favors.map((f) => ({
      libelle: f.owedTo, cout: null, geste: { verbe: 'solderLaFaveur', args: [h.id, f.id] }, refus: refusDAcquitterUneFaveur(s, h.id, f.id),
    })))] : []),
    ...interludeCatalog(s, h).filter((d) => d.contexts.includes('bataille')).map((def): ActiviteEnVue => {
      const refus = ferme ?? refusDePrepaDeBataille(garanti(s.massBattle, def.id, 'bataille à préparer'), h, def, catalogueDu(s));
      return { id: def.id, activite: def.id, libelle: def.label, refus, cible: false, gestes: [{ libelle: def.label, cout: null, geste: { verbe: 'menerLActionDeBataille', args: [h.id, def.id] }, refus }] };
    }),
  ];
}

/** Les genres d'un dépôt en banque. LDB 23 l.162-168, ACE 93 l.45-49 */
const GENRES_DE_DEPOT: readonly GenreDeDepot[] = ['investir', 'planque', 'mecenat'];

/** Le dépôt en banque de `h` : chaque genre fermé par son devis au plus que la bourse couvre (`devisDeDepot`), le
 *  dépôt fermé par le devis d'une planque, qui ne porte que les refus communs. LDB 23 l.162-168 */
function depotDuHeros(s: EtatDInterlude, h: Combatant): DepotAFaire {
  const max = Math.floor(toBrass(bourseOf(h)) / PA_PER_SC) * PA_PER_SC;
  return {
    geste: { verbe: 'deposerALaBanque', args: [h.id] },
    refus: devisDeDepot(s, h.id, 'planque', max).refus,
    genres: GENRES_DE_DEPOT.map((g) => ({ valeur: g, refus: devisDeDepot(s, h.id, g, max).refus })),
    max, pas: PA_PER_SC,
  };
}

type PresentationDuDepot = Pick<DepotEnVue, 'heros' | 'genre' | 'montant' | 'investissement'>;

/** LDB 23 l.162-174 */
export function presentationDuDepot(d: BankDeposit, nom: PlayerText | null): PresentationDuDepot {
  return {
    heros: { id: d.heroId, nom: garanti(nom, d.heroId, 'héros du dépôt') },
    genre: d.kind, montant: fromBrass(d.brass),
    investissement: d.kind === 'investir' ? { indice: d.rate, rendu: fromBrass(bankPayout('investir', d.brass, d.rate)) } : null,
  };
}

/** LDB 23 l.162-174 */
export function depotEnVue(s: Jeu, d: BankDeposit): DepotEnVue {
  return {
    uid: d.uid, ...presentationDuDepot(d, nomEnVue(s, d.heroId)),
    geste: { verbe: 'retirerDeLaBanque', args: [d.uid] }, refus: refusDeRetrait(s, d.uid),
  };
}

/** LDB 23 l.162-174 */
export function libelleDuDepot(d: PresentationDuDepot): string {
  const heros = d.heros.nom;
  const montant = formatMoney(d.montant);
  return d.investissement
    ? t('interlude.depot.investir', { heros, montant, rendu: formatMoney(d.investissement.rendu), indice: d.investissement.indice })
    : t(`interlude.depot.${d.genre}`, { heros, montant });
}

/** Le lieu de la ville où se mène un geste de l'interlude : son service au catalogue, son rang parmi eux, la réplique de son
 *  hôte. */
export interface LieuDInterlude { id: string; nom: string; icone: string; rang: number; accueil?: string }

function lieuDuService(id: string, cat: Catalogue): LieuDInterlude {
  const services = collectionDuCatalogue('lieuxServices', cat);
  const rang = services.findIndex((s) => s.id === id);
  const { label, icon, hostLine } = garanti(services[rang], id, 'service où se mène l’Activité');
  return { id, nom: label, icone: garanti(icon, id, 'dessin du service'), rang, ...(hostLine ? { accueil: hostLine } : {}) };
}

/** Le lieu où le héros `heroId` mène l'Activité `id` : sa geôle s'il est détenu, sinon le service que nomme la donnée ;
 *  `undefined` si elle n'en nomme aucun. DSLF 094 l.5-7 */
export function lieuDeLActivite(s: Pick<Jeu, 'detenus'> & Partial<CatalogueDeLaPartie>, heroId: string, id: string): LieuDInterlude | undefined {
  const cat = catalogueDu(s);
  const geole = detentionDe(s, heroId)?.geole;
  const service = geole ? garanti(collectionDuCatalogue('lieuxServices', cat).find((l) => l.geole === geole), geole, 'geôle du détenu').id
    : entreeDe('activities', id, cat)?.service?.id;
  return service ? lieuDuService(service, cat) : undefined;
}

/** La banque, où se font et se retirent les dépôts. LDB 23 l.162-174 */
export const banqueDInterlude = (cat: Catalogue): LieuDInterlude => lieuDuService('banque', cat);

/** Les armées de la bataille que l'interlude prépare, chacune à sa Puissance ; `null` sans bataille. ADE II 28 l.9 */
export const forcesAPreparer = (s: Pick<Jeu, 'massBattle'>): { allie: ForceEnVue; ennemi: ForceEnVue } | null => (s.massBattle
  ? { allie: { nom: s.massBattle.allie.label, puissance: armyMight(s.massBattle.allie) }, ennemi: { nom: s.massBattle.ennemi.label, puissance: armyMight(s.massBattle.ennemi) } } : null);
interface ForceEnVue { nom: string; puissance: number }

/** L'événement que tire le dé `jet` sur la table d'intermède `tableId`. LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5 */
const evenementDe = (tableId: string, jet: number, cat: Catalogue): { id: string; nom: string } => {
  const { id, label } = evenementDuJet(tableId, jet, cat);
  return { id, nom: label };
};

/** Qui pratique l'interlude `itl` : ses héros, chacun suivi des familiers à qui il offre une Activité, et le maître qui paie. VDM 13 l.19-26 */
const participantsDe = (s: Jeu & Partial<CatalogueDeLaPartie>, itl: InterludeOuvert): Participant[] => herosDeLInterlude(s)
  .flatMap((maitre) => [maitre, ...s.possessions.flatMap((p) => (p.ownerId === maitre.id && itl.perHero[p.uid] ? porteurParId(s, p.uid) ?? [] : []))].map((h) => ({ h, maitre })))
  .filter(({ h }) => !h.dead && itl.perHero[h.id]);
type InterludeOuvert = NonNullable<Jeu['interlude']>;
interface Participant { h: Combatant; maitre: Combatant }

/** Le participant `h` de l'interlude `itl`, tel qu'il se présente au joueur. */
function participantEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, itl: InterludeOuvert, { h, maitre }: Participant): HerosDInterlude {
  const cat = catalogueDu(s), st = itl.perHero[h.id];
  const familier = h !== maitre, bete = familier || activitesDeLaBete(h, cat) !== undefined;
  const offertes = familier ? (st.modificateurs ?? []).filter((m) => m.op === 'activiteOfferte').length : 0;
  const composee = st.composition?.activite ? entreeDe('activities', st.composition.activite, cat) : undefined;
  return surFichesFigees(s.party, () => ({
    id: h.id, nom: garanti(nomEnVue(s, h.id), h.id, 'héros de l’interlude'), restantes: st.left + offertes, recues: st.granted + (familier ? offertes + (st.activitesPrises ?? []).length : 0), px: h.xp ?? 0, bourse: bourseOf(maitre), evenement: st.evenement ? evenementDe(st.evenement.tableId, st.evenement.roll, cat) : null,
    composee: composee ? { id: composee.id, libelle: composee.label, icone: composee.icon, enjeu: composee.stake ? texteDesIssues(composee.stake) : null } : null,
    composition: compositionDuHeros(s, h, AXES_DE_COMPOSITION), pratiquer: pratiqueDuHeros(s, h), activites: bete ? [] : activitesDuHeros(s, h), depot: bete || estDetenu(s, h.id) || !regleActive('operations-bancaires', cat) ? null : depotDuHeros(s, h),
  }));
}

/** Le participant `id` de l'interlude ouvert ; `null` hors interlude, ou s'il n'y pratique pas. */
export function participantDeLInterlude(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): HerosDInterlude | null {
  const itl = s.interlude, participant = itl && participantsDe(s, itl).find(({ h }) => h.id === id);
  return participant ? participantEnVue(s, itl, participant) : null;
}

/** La pratique de l'Activité que compose le participant `id` (`null` : il n'en compose aucune) et, tant qu'elle est fermée, les choix qui la précisent. LDB 23 l.5 */
export function precisionsDuParticipant(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): { pratiquer: GesteDInterlude | null; choix: ChoixDInterlude[] } {
  const h = garanti(porteurParId(s, id), id, 'participant de l’interlude');
  return surFichesFigees(s.party, () => {
    const pratiquer = pratiqueDuHeros(s, h);
    return { pratiquer, choix: pratiquer?.refus ? compositionDuHeros(s, h, AXES_DE_PRECISION) : [] };
  });
}

/** L'interlude qui tient la main (`fenetreDuJeu`) ; `null` hors interlude, ou quand une autre fenêtre tient la main (le
 *  jet d'une Activité). PUR. */
export function interludeEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): InterludeEnVue | null {
  const itl = s.interlude;
  if (!itl || fenetreDuJeu(s)?.cle !== 'interlude') return null;
  const cat = catalogueDu(s);
  const devis = itl.phase === 'activities' ? devisDeCloture({ ...s, interlude: itl }) : null;
  return {
    semaines: itl.semaines,
    gaspille: devis?.gaspille ? fromBrass(devis.gaspille) : null,
    entretiensManques: (devis?.entretiensManques ?? []).map((ref) => ({
      sorte: refLabel('lieuxServices', garanti(etablissementDe(s.worldMap, ref), ref.lieu, 'établissement sans entretien').kind, undefined, cat),
      lieu: nomDuLieu(s.worldMap, ref.lieu),
    })),
    quotas: (devis?.quotas ?? []).map((q) => ({
      nom: garanti(nomEnVue(s, q.heroId), q.heroId, 'membre qui doit son quota'),
      sorte: refLabel('lieuxServices', garanti(etablissementDe(s.worldMap, q.etablissement), q.etablissement.lieu, 'établissement du membre').kind, undefined, cat),
      montant: fromBrass(q.montant), paye: q.paye,
    })),
    dettes: (devis?.dettes ?? []).map((d) => ({
      nom: garanti(nomEnVue(s, d.heroId), d.heroId, 'héros endetté'), payee: d.payee > 0 ? fromBrass(d.payee) : null, reste: d.due > d.payee ? fromBrass(d.due - d.payee) : null,
    })),
    regional: itl.regional?.roll == null ? null : evenementDe(itl.regional.tableId, itl.regional.roll, cat),
    achats: itl.phase === 'achats' ? echoppesDInterlude(s).map((echoppe) => ({
      ...echoppe, cout: null, refus: refusDeDecisionDeGroupe(s) ?? echoppe.refus,
    })) : null,
    heros: participantsDe(s, itl).map((p) => participantEnVue(s, itl, p)),
    depots: (s.bank ?? []).map((d) => depotEnVue(s, d)),
  };
}
