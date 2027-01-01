/**
 * Conserver les apparences : le compte de la semaine d'un héros, ce que coûte un jour de son Statut tenu, et le
 * Standing perçu qu'il perd ou regagne. Règle optionnelle `conserver-les-apparences`. LDB 08 l.93-101 ;
 * LDB 57 l.26-36 ; LDB 59 l.11 ; EDO 84 l.13-22 ; GMB 33 l.31-33
 */
import type { ActiveEffect, Combatant } from './types';
import { t } from '../i18n';
import { modeleDe } from './modeleDeProgression';
import { statusBudgetBrass, type Status } from './money';
import { decalerLeStatut, standingsAGravir, statutTenu, type PorteurDeStatut } from './social';
import { joursParSemaine, semainesCompletes } from './clock';
import { effetActif } from './conditions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** Ce qu'une dépense paie, et si `ecrireBourses` (`noyau/bourseFlow.ts`) la porte au compte ouvert de la semaine :
 *  `false` hors train de vie, ou pour `trainDeVie`, que le compte date lui-même (`depenses` d'`avancerLeCompte`).
 *  LDB 57 l.30-36 ; LDB 23 l.15-17 */
export const MOTIFS_DE_DEPENSE = {
  achat: true,
  reparation: true,
  composant: true,
  soins: true,
  passage: true,
  peage: true,
  jeuDeTaverne: false,
  service: false,
  depot: false,
  perte: false,
  gaspillage: false,
  gages: false,
  cargaison: false,
  avitaillement: false,
  commerce: false,
  navire: false,
  planque: false,
  interlude: false,
  trainDeVie: false,
  amende: false,
} as const satisfies Record<string, boolean>;

/** Un motif de dépense du train de vie, parmi `MOTIFS_DE_DEPENSE`. */
export type MotifDeDepense = keyof typeof MOTIFS_DE_DEPENSE;

/** Une semaine jugée : `manque` (en sous de cuivre) si elle est restée sous le seuil, absent si elle est tenue. */
export interface SemaineJugee { semaine: number; manque?: number }

/** Le compte de la semaine ouverte (`semaine`, de `semainesCompletes`) : jours comptés et dépense, en sous de cuivre ;
 *  `veilleNourrie` : le dernier jour d'entretien était nourri ; `jugees` : les semaines jugées en attente d'application au
 *  Standing, dans l'ordre. LDB 08 l.97-99 */
export interface TrainDeVie {
  semaine: number;
  jours: number;
  depense: number;
  veilleNourrie?: true;
  jugees?: SemaineJugee[];
}

/** L'id de l'effet actif qui porte le Standing perdu. */
export const EFFET_DES_APPARENCES = 'apparences';

/** Le train de vie de `h` se compte-t-il ? Règle allumée, comptes non tenus (LDB 59 l.11), modèle qui la porte. */
export function trainDeVieCompte(h: Pick<Combatant, 'progression'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return regle('conserver-les-apparences', cat) && !regle('marche-tenir-comptes', cat) && modeleDe(h).conserverLesApparences;
}

/** Ce que coûte un jour du Statut tenu, en sous de cuivre, arrondi au sou supérieur. LDB 57 l.36 */
export function coutDUnJour(h: PorteurDeStatut, cat: Catalogue = catalogueDuProcessus()): number {
  const { tier, standing } = statutTenu(h, cat);
  return Math.ceil(statusBudgetBrass(tier, standing) / 2);
}

/** Ce que lui coûte une semaine (`coutDUnJour`), en sous de cuivre. LDB 57 l.36 */
export const coutDUneSemaine = (h: PorteurDeStatut, cat: Catalogue): number => coutDUnJour(h, cat) * joursParSemaine(cat);

/** Le compte ouvert de `h`, ou un compte neuf sur la semaine du premier jour qu'il comptera, le lendemain du dernier
 *  jour d'entretien `dernierJour`. */
export function compteOuvert(h: Pick<Combatant, 'trainDeVie'>, dernierJour: number, cat: Catalogue = catalogueDuProcessus()): TrainDeVie {
  return h.trainDeVie ?? { semaine: semainesCompletes(dernierJour + 1, cat), jours: 0, depense: 0 };
}

/** Le compte après une dépense de `brass` sous, retirée si négative, plancher 0. */
export function compterLaDepense(compte: TrainDeVie, brass: number): TrainDeVie {
  return { ...compte, depense: Math.max(0, compte.depense + brass) };
}

/** Le compte après les jours `dernierJour + 1` à `jour`, chacun nourri si `nourri(jour)`, avec sa dépense datée (`depenses`,
 *  jour → sous de cuivre), celle d'un jour déjà compté à la semaine ouverte : chaque semaine franchie se juge sur ses
 *  jours comptés (`jours × cout`) et rejoint `jugees`, sauf sans jour compté ou finie sur un jour nourri (celui de cet
 *  appel, ou `veilleNourrie` pour `dernierJour`), puis se rouvre. LDB 23 l.15-17 ; LDB 57 l.36 ; EDO 84 l.13-22 */
export function avancerLeCompte(
  compte: TrainDeVie, dernierJour: number, jour: number, nourri: (jour: number) => boolean, cout: number, depenses: ReadonlyMap<number, number>,
  cat: Catalogue = catalogueDuProcessus(),
): TrainDeVie {
  const jugees = [...(compte.jugees ?? [])];
  let { semaine, jours } = compte;
  let depense = [...depenses].reduce((n, [d, brass]) => (d <= dernierJour ? n + brass : n), compte.depense);
  for (let d = dernierJour + 1; d <= jour; d++) {
    if (semainesCompletes(d, cat) > semaine) {
      const veilleNourrie = d - 1 > dernierJour ? nourri(d - 1) : !!compte.veilleNourrie;
      const manque = jours * cout - depense;
      if (!veilleNourrie && jours > 0) jugees.push(manque > 0 ? { semaine, manque } : { semaine });
      semaine = semainesCompletes(d, cat);
      jours = 0;
      depense = 0;
    }
    if (!nourri(d)) jours++;
    depense += depenses.get(d) ?? 0;
  }
  const veilleNourrie = jour > dernierJour ? nourri(jour) : !!compte.veilleNourrie;
  return { semaine, jours, depense, ...(veilleNourrie ? { veilleNourrie: true as const } : {}), ...(jugees.length ? { jugees } : {}) };
}

/** Points de Standing qui séparent `statut` de Bronze 0. LDB 08 l.101 */
function distanceABronzeZero(statut: Status): number {
  let n = 0;
  for (let s = statut; s.standing > 0; s = decalerLeStatut(s, -1)) n++;
  return n;
}

/** Points de Standing perdus par `h`. */
export function pointsPerdus(h: Pick<Combatant, 'activeEffects'>): number {
  const op = effetActif(h, EFFET_DES_APPARENCES)?.passive?.find((o) => o.op === 'statusMod');
  return typeof op?.amount === 'number' ? -op.amount : 0;
}

/** Les effets actifs de `h` après une semaine tenue (`tenue`) ou manquée, ou `null` s'ils ne changent pas. LDB 08 l.97, l.99, l.101 */
export function effetsApresLaSemaine(h: Pick<Combatant, 'career' | 'careerLevel' | 'activeEffects'>, tenue: boolean, cat: Catalogue = catalogueDuProcessus()): ActiveEffect[] | null {
  const n = pointsPerdus(h);
  const m = tenue ? Math.max(0, n - 1) : Math.min(distanceABronzeZero(statutTenu(h, cat)), n + 1);
  return m === n ? null : effetsAuxPointsPerdus(h, m);
}

/** Les effets actifs de `h`, `m` Points de Standing perdus. */
function effetsAuxPointsPerdus(h: Pick<Combatant, 'activeEffects'>, m: number): ActiveEffect[] {
  const actuel = effetActif(h, EFFET_DES_APPARENCES);
  const autres = (h.activeEffects ?? []).filter((e) => e !== actuel);
  if (!m) return autres;
  return [...autres, {
    label: t('trainDeVie.effet'), effectId: EFFET_DES_APPARENCES, source: { kind: 'regle', id: 'statut' },
    bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'statusMod', amount: -m }],
  }];
}

/** `hero` au plein Statut de sa Carrière, sans Point perdu aux apparences : celui d'un héros qui n'a pas encore joué. */
export const auPleinStatut = (hero: Combatant): Combatant => (pointsPerdus(hero) ? { ...hero, activeEffects: effetsAuxPointsPerdus(hero, 0) } : hero);

/** Joue `entrer`, qui met `hero` au Niveau d'une Carrière (mute le héros) ; sous la règle `statut-peu-a-peu`, il garde le
 *  Statut qu'il tenait, borné par le nouveau, et regagne le reste au train de vie. GMB 33 l.31-33 */
export function enGardantSonStatut(hero: Combatant, entrer: () => void, cat: Catalogue = catalogueDuProcessus()): void {
  const garde = hero.career !== undefined && regleActive('statut-peu-a-peu', cat) && trainDeVieCompte(hero, cat);
  const tenu = garde ? decalerLeStatut(statutTenu(hero, cat), -pointsPerdus(hero)) : undefined;
  entrer();
  if (tenu) hero.activeEffects = effetsAuxPointsPerdus(hero, standingsAGravir(tenu, statutTenu(hero, cat)));
}
