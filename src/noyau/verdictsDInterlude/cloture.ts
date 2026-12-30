import { herosDeLInterlude } from '../compagnies';
import type { EtatDesParticipants } from '../compagnies';
import { biensDesHeros } from '../developpement';
import { quotasDeCloture } from '../adhesions';
import type { QuotaDeCloture } from '../adhesions';
import { levelsForCareer, premierNiveau } from '../../data/schemas/catalogue/porteurs';
import { modeleDe } from '../../engine/modeleDeProgression';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, regle, regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { ModificateurDIntermede } from '../opsDIntermede';
import type { IdDeHeros } from '../designations';
import { entrepriseDe, entrepriseDuHeros, etablissementsDEntreprise, interetDu } from '../entreprises';
import { cleDuNoeud } from '../../data/schemas/grammaire/lieu';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import { memeVille } from '../../engine/factions';
import type { Combatant } from '../../engine/types';
import { actorStatus } from '../../engine/social';
import { dettesDe } from '../../engine/dettes';
import { fromBrass, toBrass, enPieces, gainDeStatut } from '../../engine/money';
import { activityById } from '../../engine/activities';
import type { Jeu } from '../etat';
import { bourseCouvre, conditionCtxDe, debitsDesPorteurs, porteursDeLaCotisation } from '../bourseFlow';
import type { EtatDesConditions } from '../bourseFlow';
import { bourseOf } from '../../engine/bourse';
import { aubeApresNuits, joursParSemaine } from '../../engine/clock';
import { garanti } from '../../lib/garanti';
import { sortesABatir } from './contacts';
import { revenusOuverts } from './accueil';
import { modificateursDuGenre } from './tirage';
import { voiesDeGain } from './voiesDuTest';

/** L'état que lit le devis de clôture : celui du groupe en interlude. */
export type EtatDeCloture = Pick<Jeu, 'party' | 'bank' | 'pendingOrders' | 'gameTime' | 'entreprises' | 'worldMap' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'> & EtatDesConditions & { interlude: NonNullable<Jeu['interlude']> };

type LotDeCloture = NonNullable<NonNullable<Jeu['interlude']>['perHero'][string]['closeOps']>[number];

/** Un montant, en sous de cuivre, attaché à un héros. */
export interface MontantDeHeros { heroId: string; brass: number }

/** L'intérêt d'une Entreprise endettée à la clôture : son établissement, l'intérêt dû et son créancier, et ce que paie
 *  chacun de ses investisseurs, en sous de cuivre ; `null` : manqué, ses investisseurs ne le paient pas en entier ou
 *  refusent de le payer. ADE3 06 l.36 ; ADE3 07 l.19, l.23 */
export interface InteretDeCloture { entreprise: RefDeLieu; montant: number; creancier: string; debits: Record<IdDeHeros, number> | null }

/** Ce que la clôture de l'interlude FAIT, calculé une fois : sa validation (`fenetreValider('interlude')`) l'applique, le récap l'affiche. */
export interface DevisDeCloture {
  /** Les intérêts des Entreprises endettées, débités avant le gaspillage. ADE3 07 l.19 */
  interets: InteretDeCloture[];
  /** Les quotas des membres d'un établissement, débités après les intérêts et avant le gaspillage. DSLF 061 l.11 */
  quotas: QuotaDeCloture[];
  /** Sous la règle `argent-a-gaspiller`, les bourses non vides après les intérêts et les quotas, chacune dépensée en totalité ; sans
   *  elle, aucune. LDB 21 l.108-110 ; LDB 23 l.15 ; CRB 044 l.25 ; CRB 048 l.53 ; ADE3 07 l.19 ; MyEdO/game#7129 */
  gaspillages: MontantDeHeros[];
  gaspille: number;
  /** Les dettes des participants (`ActiveEffect.dette`), réclamées sur ce qu'il leur reste et sur leurs Revenus, le gaspillage
   *  fait ; ce qui manque reste dû. DSLF 040 l.19 ; valeur maison */
  dettes: { heroId: string; due: number; payee: number }[];
  /** Ce que chaque participant reçoit après le gaspillage : ses Revenus, les fonds retirés de ses dépôts, et, sans Revenus
   *  sous un modèle qui la porte et la règle `argent-a-gaspiller`, une seule pièce de son Échelon. LDB 23 l.170, l.189 ;
   *  CRB 048 l.64, l.155, l.176 ; MyEdO/game#7129 */
  revenus: MontantDeHeros[];
  revenu: number;
  /** Les participants vivants qui redescendent d'un Niveau de Carrière, et leur Niveau d'arrivée. LDB 23 l.33 */
  retrogradations: { heroId: string; niveau: number }[];
  /** Les établissements qui perdent un niveau, faute de l'entretien de leur héros. DSLF 058 l.7 */
  entretiensManques: RefDeLieu[];
  /** Les participants vivants au dernier Niveau de leur carrière qui passent le Test de gain sans avoir pris les
   *  Revenus. CRB 048 l.19 */
  testsDeGain: string[];
  /** Les dépôts, que la clôture ne touche pas. */
  conserve: number;
  /** Les commandes, livrées à l'ouverture du prochain interlude. LDB 23 l.180 */
  commandes: string[];
  /** Les issues différées, posées après le repos de clôture. ACE 93 l.15 */
  lots: { heroId: string; lots: LotDeCloture[] }[];
  /** Le repos de la période, et l'heure de la reprise. */
  jours: number;
  reprise: number;
}

/** La période d'un interlude de `weeks` semaines ouvert à `gameTime` : son repos en jours, et l'heure de la reprise.
 *  PUR. CRB 038 l.214 */
export const periodeDeLInterlude = (gameTime: number, weeks: number, cat: Catalogue = catalogueDuProcessus()): { jours: number; reprise: number } => {
  const jours = weeks * joursParSemaine(cat);
  return { jours, reprise: aubeApresNuits(gameTime, jours, cat) };
};

/** Les intérêts que doivent à la clôture les Entreprises endettées de `s` dont un héros du groupe est investisseur
 *  (`entrepriseDuHeros`, `interetDu`) : chacun payé par les bourses de ses investisseurs vivants, dans leur ordre
 *  (`debitsDesPorteurs`), s'ils le couvrent en entier et ne refusent ni l'intérêt ni la dette ; sinon manqué. PUR.
 *  ADE3 06 l.36 ; ADE3 07 l.19, l.23, l.29 */
export function interetsDeCloture(s: EtatDeCloture): InteretDeCloture[] {
  const siennes = new Set(herosDeLInterlude(s).flatMap((h) => { const ref = entrepriseDuHeros(s, h.id); return ref ? [cleDuNoeud(ref)] : []; }));
  return etablissementsDEntreprise(s).filter((ref) => siennes.has(cleDuNoeud(ref))).flatMap((ref) => {
    const e = entrepriseDe(s, ref)!;
    const montant = interetDu(s, ref);
    if (!e.dette || montant <= 0) return [];
    const porteurs = porteursDeLaCotisation(s, { heros: Object.keys(e.investi) }).filter((h) => !h.dead);
    const paye = !e.refus && bourseCouvre(porteurs, fromBrass(montant));
    const debits = paye ? Object.fromEntries(Object.entries(debitsDesPorteurs(porteurs, montant)).map(([id, m]) => [id, toBrass(m)])) : null;
    return [{ entreprise: ref, montant, creancier: e.dette.creancier, debits }];
  });
}

/** Les établissements bâtis d'une sorte à `entretien` que tient un héros qui n'a pas pris cet interlude, dans leur ville,
 *  une Activité qui les entretient ni celle qui les a bâtis (`InterludeHeroState.activitesPrises`) : mort, en réserve ou
 *  ailleurs, il ne l'a pas prise ; le héros d'une autre compagnie que celle du groupe n'est pas de cet interlude. PUR.
 *  DSLF 058 l.7 ; DSLF 059 l.5 ; DSLF 099 l.45-51 */
export function entretiensManques(s: EtatDeCloture): RefDeLieu[] {
  const cat = catalogueDu(s);
  const { monde } = conditionCtxDe(s);
  if (!monde) return [];
  return biensDesHeros(s).flatMap(({ ref, service, heroId }): RefDeLieu[] => {
    const entretien = entreeDe('lieuxServices', service.kind.id, cat)?.entretien;
    if (!entretien) return [];
    const surPlace = monde.lieuEvalue !== undefined && memeVille(monde, monde.lieuEvalue, ref.lieu);
    const prises = surPlace ? s.interlude.perHero[heroId]?.activitesPrises ?? [] : [];
    return prises.some((id) => entretien.some((a) => a === id) || sortesABatir(garanti(activityById(id, cat), id, 'Activité prise')).includes(service.kind.id)) ? [] : [ref];
  });
}

/** Le devis de clôture de l'interlude du groupe de `s`. Devoirs du rang (`devoirsDuPouvoir` du modèle), sommes
 *  remises, ouvrages et issues différées visent les participants VIVANTS (`perHero`) ; les intérêts des Entreprises du
 *  groupe (`interetsDeCloture`), les quotas de ses membres d'un établissement (`quotasDeCloture`), puis, sous la règle
 *  `argent-a-gaspiller`, le gaspillage de toutes ses bourses après eux, et la pièce du participant sans Revenus, reste de ce gaspillage ; leurs dettes, sur ce qui leur reste ; les entretiens manqués (`entretiensManques`) ;
 *  les dépôts, ceux du groupe. LDB 21 l.108-110 ; LDB 23 l.15, l.33, l.189 ; CRB 044 l.25 ; CRB 047 l.93 ;
 *  CRB 048 l.19, l.176 ; ADE3 07 l.19 ; MyEdO/game#7129 */
export function devisDeCloture(s: EtatDeCloture): DevisDeCloture {
  const cat = catalogueDu(s);
  const itl = s.interlude;
  const gaspillage = regle('argent-a-gaspiller', cat);
  const membres = herosDeLInterlude(s);
  const participants = membres.filter((h) => itl.perHero[h.id] && !h.dead);
  // LSS 50 l.29
  const dispense = (h: Combatant) => { const r = entreeDe('careers', h.career, cat)?.sansDevoirsDuPouvoir; return !!r && regleActive(r.id, cat) === true; };
  // Lustria 86 l.100
  const sansRevenus = participants.filter((h) => !itl.perHero[h.id].didRevenus && revenusOuverts(h, cat) && !dispense(h) && modificateursDuGenre(s, h.id, 'devoirsDuPouvoirLeves').length === 0);
  const devoirs = (h: Combatant) => modeleDe(h).intermede.devoirsDuPouvoir;
  const dernierNiveau = (h: Combatant) => Math.max(0, ...levelsForCareer(h.career ?? '', cat).map((l) => l.niveau));
  const interets = interetsDeCloture(s);
  const interetsPayes = (heroId: string) => interets.reduce((n, i) => n + (i.debits?.[heroId] ?? 0), 0);
  const quotas = quotasDeCloture(s, (h) => toBrass(bourseOf(h)) - interetsPayes(h.id));
  const paye = (heroId: string) => quotas.reduce((n, q) => n + (q.paye && q.heroId === heroId ? q.montant : 0), interetsPayes(heroId));
  const gaspillages = !gaspillage ? [] : membres.map((h) => ({ heroId: h.id, brass: toBrass(bourseOf(h)) - paye(h.id) })).filter((g) => g.brass > 0);
  const revenus = participants.map((h) => {
    const st = itl.perHero[h.id];
    const piece = gaspillage && !st.didRevenus && modeleDe(h).intermede.pieceSansRevenus ? toBrass(enPieces(gainDeStatut(actorStatus(h, cat).tier, 1).unite, 1)) : 0;
    return { heroId: h.id, brass: st.revenueBrass + (st.retraitsBrass ?? 0) + piece };
  }).filter((r) => r.brass > 0);
  const de = (montants: readonly MontantDeHeros[], heroId: string) => montants.find((m) => m.heroId === heroId)?.brass ?? 0;
  const dettes = participants.flatMap((h) => {
    const due = dettesDe(h);
    return due > 0 ? [{ heroId: h.id, due, payee: Math.min(due, toBrass(bourseOf(h)) - paye(h.id) - de(gaspillages, h.id) + de(revenus, h.id)) }] : [];
  });
  return {
    interets,
    quotas,
    dettes,
    gaspillages,
    gaspille: gaspillages.reduce((n, g) => n + g.brass, 0),
    revenus,
    revenu: revenus.reduce((n, r) => n + r.brass, 0),
    retrogradations: sansRevenus.flatMap((h) => {
      const niveau = (h.careerLevel ?? 1) - 1;
      return devoirs(h).type === 'retrogradation' && niveau >= (premierNiveau(h.career ?? '', cat)?.niveau ?? Infinity) && niveau >= dernierNiveau(h) - 2 ? [{ heroId: h.id, niveau }] : [];
    }),
    entretiensManques: entretiensManques(s),
    testsDeGain: sansRevenus
      .filter((h) => devoirs(h).type === 'testDeGain' && (h.careerLevel ?? 1) >= dernierNiveau(h) && voiesDeGain(h, cat).length > 0)
      .map((h) => h.id),
    conserve: (s.bank ?? []).filter((b) => membres.some((h) => h.id === b.heroId)).reduce((n, b) => n + b.brass, 0),
    commandes: (s.pendingOrders ?? []).flatMap((o) => (o.genre === 'commande' ? [o.articleId] : o.genre === 'ouvrage' && o.objet.trappingId !== undefined ? [o.objet.trappingId] : [])),
    lots: participants
      .filter((h) => (itl.perHero[h.id].closeOps ?? []).length > 0)
      .map((h) => ({ heroId: h.id, lots: itl.perHero[h.id].closeOps! })),
    ...periodeDeLInterlude(s.gameTime, itl.semaines, cat),
  };
}

/** Les pertes d'argent de la période, bourse par bourse, sur la bourse d'avant les Activités : les `perteDeBourse` qui
 *  valent pour le participant s'additionnent sur cette même assiette, plafonnées à la bourse. LDB 22 l.36, l.115 */
export function pertesDArgentDuTirage(s: Pick<Jeu, 'interlude'> & EtatDesParticipants): { heroId: string; pct: number; brass: number }[] {
  const itl = s.interlude;
  if (!itl) return [];
  return herosDeLInterlude(s).flatMap((h) => {
    if (!itl.perHero[h.id]) return [];
    const pct = Math.min(100, modificateursDuGenre(s, h.id, 'perteDeBourse').reduce((n, m) => n + m.pct, 0));
    const brass = Math.floor((toBrass(bourseOf(h)) * pct) / 100);
    return pct > 0 && brass > 0 ? [{ heroId: h.id, pct, brass }] : [];
  });
}

/** Les modificateurs du budget d'Activités de la période pour le participant, appliqués au dénouement du tirage. LDB 22 l.52, l.87, l.123 */
export function activitesDeLaPeriode(s: Pick<Jeu, 'interlude'>, heroId: string): Extract<ModificateurDIntermede, { op: 'activitesDIntermede' }>[] {
  return modificateursDuGenre(s, heroId, 'activitesDIntermede');
}

/** Le budget d'Activités NET du participant : ce qui lui reste (`left`), et, tant que le tirage n'est pas dénoué, les
 *  modificateurs de la période qu'il attend (`activitesDeLaPeriode`), jamais sous zéro. SEULE lecture du budget,
 *  par la Condition `activitesDuGroupe` (`conditionCtxDe`) et par la dépense du groupe. LDB 23 l.5 ; CRB 048 l.5 */
export function activitesNettes(s: Partial<Pick<Jeu, 'interlude'>>, heroId: string): number {
  const interlude = s.interlude;
  const st = interlude?.perHero[heroId];
  if (!interlude || !st) return 0;
  const enAttente = interlude.phase === 'tirage' ? activitesDeLaPeriode({ interlude }, heroId).reduce((n, m) => n + m.delta, 0) : 0;
  return Math.min(st.plafond ?? Infinity, Math.max(0, st.left + enAttente));
}

/** Un modificateur de la période exige-t-il que les dépôts en banque réputée vérifient leur faillite ? LDB 22 l.111 */
export function verificationDeFaillite(s: Pick<Jeu, 'interlude'>, heroId: string): boolean {
  return modificateursDuGenre(s, heroId, 'failliteBancaire').length > 0;
}
