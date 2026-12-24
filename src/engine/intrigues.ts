/**
 * L'INTRIGUE — lecture PURE d'une méthode (`methodes-d-intrigue.json`) et d'un état : l'issue d'un acte, les lignes de
 * DR d'une tactique, les effets, les refus. HEPG 51 ; HEPG 52 ; SWC 07 l.165-189 ; MyEdO/game#7489
 */
import type { Condition } from './flowCore';
import type { LigneDeDR } from './types';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { DefinitionDIntrigue, EffetsDIntrigue, EtatDIntrigue } from '../data/schemas/grammaire/intrigue';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { estDansLaBande, findTableEntry } from './tables';

/** Une façon de mener des intrigues : ses actes, ses tactiques, ses complexités et ses leviers. HEPG 51 */
export type MethodeDIntrigue = EntreeDuDataset<'methodesDIntrigue'>;
/** Un acte d'une méthode d'intrigue. */
export type ActeDIntrigue = MethodeDIntrigue['actes'][number];
/** Une issue d'un acte, à sa bande de DR. */
export type IssueDIntrigue = ActeDIntrigue['issues'][number];
/** Le moment de la partie où un acte se joue. */
export type ContexteDIntrigue = ActeDIntrigue['contextes'][number];

type Revelation = NonNullable<EffetsDIntrigue['revele']>;

/** Un cadre social : ses DR tant que sa Condition est vraie, à ses tactiques, ou à toutes. HEPG 51 l.162-168 */
export type CadreDIntrigue = NonNullable<DefinitionDIntrigue['cadres']>[number];

/** L'état neuf d'une intrigue définie. */
export const ouvrirLIntrigue = <D extends DefinitionDIntrigue>(definition: D): D & EtatDIntrigue => ({ ...structuredClone(definition), connus: {}, sourdes: [], modificateurs: [], faits: {}, rivaux: [] });

/** Une issue ou une complication s'ouvre-t-elle à la tactique jouée ? */
export const ouverteALaTactique = ({ tactiques }: { readonly tactiques?: readonly string[] }, tactique: string | undefined): boolean =>
  tactiques === undefined || (tactique !== undefined && tactiques.includes(tactique));

/** L'issue de `acte` au DR final `sl`, et son rang : le verdict du jet ne départage que le DR 0. HEPG 51 l.151-160, l.197-219 */
export function issueDIntrigue(acte: ActeDIntrigue, complexite: string, tactique: string | undefined, { sl, reussi }: { readonly sl: number; readonly reussi: boolean }): { rang: number; issue: IssueDIntrigue } {
  const lue = { sl, reussi: sl === 0 ? reussi : sl > 0 };
  const rang = acte.issues.findIndex((i) => estDansLaBande(i, lue) && (!i.complexite || i.complexite.id === complexite) && ouverteALaTactique(i, tactique));
  return { rang, issue: garanti(acte.issues[rang], `${acte.id} ${sl}`, 'issue de l’acte') };
}

/** Une ligne de DR d'une persuasion ; `contrecoup` : la chance, en pour cent, que le levier se retourne. */
export type LigneDIntrigue = LigneDeDR & { readonly contrecoup?: number };

/** Le nom d'un levier connu, tel que sa précision le laisse voir. HEPG 51 l.151-160 */
export function nomDuLevier({ label }: { readonly label: string }, inverse: boolean, { precision }: Revelation): string {
  if (precision === 'indice') return t('intrigue.levierPressenti');
  return inverse ? t('intrigue.levierInverse', { label }) : label;
}

/** Les lignes de DR du Test de persuasion de `heros` par `tactique`, sous les cadres vrais `cadresVrais`. HEPG 51 l.97-168 */
export function lignesDeLaTactique(etat: EtatDIntrigue, methode: MethodeDIntrigue, tactique: string, heros: string, cadresVrais: readonly CadreDIntrigue[]): LigneDIntrigue[] {
  const lignes: LigneDIntrigue[] = [];
  const ref = { category: 'methodesDIntrigue', id: methode.id };
  for (const { id, inverse } of etat.leviers) {
    const connu = etat.connus[id];
    const rangee = methode.leviers.find((l) => l.id === id);
    if (!connu || rangee?.tactique.id !== tactique || (!inverse && etat.sourdes.includes(tactique))) continue;
    lignes.push({
      label: nomDuLevier(rangee, !!inverse, connu), dr: inverse ? -rangee.dr : rangee.dr, famille: 'jet', ref,
      ...(!inverse && connu.contrecoup ? { contrecoup: connu.contrecoup } : {}),
    });
  }
  for (const cadre of cadresVrais) if (ouverteALaTactique(cadre, tactique)) lignes.push({ label: cadre.label, dr: cadre.dr, famille: 'jet', ref });
  for (const m of etat.modificateurs) {
    if ((!m.tactique || m.tactique.id === tactique) && (m.heros === undefined || m.heros === heros)) lignes.push({ label: m.label, dr: m.dr, famille: 'jet', ref });
  }
  const sansLevier = methode.tactiques.find((x) => x.id === tactique)?.sansLevier;
  if (sansLevier !== undefined && Object.keys(etat.connus).length === 0) lignes.push({ label: t('intrigue.sansLevier'), dr: sansLevier, famille: 'jet', ref });
  return lignes;
}

const PRECISIONS = { indice: 0, raison: 1, degre: 2 } as const satisfies Record<Revelation['precision'], number>;

/** Ce qu'on sait d'un levier, une révélation de plus. HEPG 51 l.151-160 */
const mieuxConnu = (su: Revelation | undefined, neuve: Revelation): Revelation => (su ? {
  precision: PRECISIONS[neuve.precision] > PRECISIONS[su.precision] ? neuve.precision : su.precision,
  contrecoup: Math.min(su.contrecoup, neuve.contrecoup),
} : neuve);

/** Le contexte d'une application : qui joue, sa tactique, la minute, et les dés déjà tirés que ses effets demandent
 *  (`levier` au d100, `rival` le nombre de ses Tests). */
export interface ContexteDesEffets {
  readonly heros: string;
  readonly tactique?: string;
  readonly maintenant: number;
  readonly tirages?: { readonly levier?: number; readonly rival?: number };
}

/** L'état après `effets` ; `conclut` se lit à l'appelant. HEPG 51 l.151-219 ; HEPG 52 l.21-41 */
export function appliquerLesEffets(etat: EtatDIntrigue, methode: MethodeDIntrigue, declares: EffetsDIntrigue, { heros, maintenant, tirages }: ContexteDesEffets): EtatDIntrigue {
  const effets = structuredClone(declares);
  let suite = etat;
  if (effets.complexite) {
    const rang = (id: string) => methode.complexites.findIndex((c) => c.id === id);
    const vise = 'id' in effets.complexite ? rang(effets.complexite.id) : rang(etat.complexite.id) + effets.complexite.crans;
    suite = { ...suite, complexite: { id: methode.complexites[Math.max(0, Math.min(methode.complexites.length - 1, vise))].id } };
  }
  if (effets.adhesion) {
    const rang = (id: string | undefined) => methode.adhesions.findIndex((a) => a.id === id);
    if (rang(effets.adhesion.id) > rang(etat.adhesion?.id)) suite = { ...suite, adhesion: effets.adhesion };
  }
  if (effets.demasque) suite = { ...suite, demasquee: { heros } };
  if (effets.modificateur) {
    const { lAuteur, ...modificateur } = effets.modificateur;
    suite = { ...suite, modificateurs: [...suite.modificateurs, { ...modificateur, ...(lAuteur ? { heros } : {}) }] };
  }
  if (effets.tactiqueSourde && !suite.sourdes.includes(effets.tactiqueSourde.id)) suite = { ...suite, sourdes: [...suite.sourdes, effets.tactiqueSourde.id] };
  if (effets.revele) {
    const neuve = effets.revele;
    suite = { ...suite, connus: Object.fromEntries(suite.leviers.map(({ id }) => [id, mieuxConnu(suite.connus[id], { ...neuve })])) };
  }
  if (effets.levierNeuf) {
    const { id } = findTableEntry(methode.leviers, garanti(tirages?.levier, 'levierNeuf', 'd100 du levier'));
    if (!suite.leviers.some((l) => l.id === id)) suite = { ...suite, leviers: [...suite.leviers, { id }] };
  }
  if (effets.devine && suite.reponse && suite.reponse.devinee !== 'tout') suite = { ...suite, reponse: { ...suite.reponse, devinee: effets.devine } };
  if (effets.sansRival) suite = { ...suite, rivaux: [] };
  if (effets.rival) {
    const { tests } = effets.rival;
    suite = { ...suite, rivaux: [...suite.rivaux, { tests: typeof tests === 'number' ? tests : garanti(tirages?.rival, 'rival', 'nombre de Tests du rival'), prochain: maintenant }] };
  }
  return suite;
}

/** La réponse `reponse` est-elle favorable à l'intrigant ? HEPG 51 l.210-219 */
export function reponseFavorable(reponse: NonNullable<EtatDIntrigue['reponse']>, methode: MethodeDIntrigue): boolean {
  const on = methode.actes.find((a) => a.id === reponse.acte.id)?.issues[reponse.issue]?.on;
  return on ? on === 'reussite' : reponse.sl > 0;
}

/** Les Tests que les rivaux de `etat` doivent à la minute `maintenant`, un par `semaine` en jeu, un par Activité à
 *  l'interlude, et ce qui leur en reste ; à bout de Tests, un rival disparaît. HEPG 52 l.40-41 */
export function rivauxEchus(etat: EtatDIntrigue, { maintenant, contexte, semaine }: { readonly maintenant: number; readonly contexte: ContexteDIntrigue; readonly semaine: number }): { dus: number; rivaux: EtatDIntrigue['rivaux'] } {
  const comptes = etat.rivaux.map(({ tests, prochain }) => {
    const dus = Math.min(tests, contexte === 'interlude' ? 1 : Math.max(0, Math.floor((maintenant - prochain) / semaine) + 1));
    return { dus, reste: { tests: tests - dus, prochain: contexte === 'interlude' ? prochain : prochain + dus * semaine } };
  });
  return { dus: comptes.reduce((n, c) => n + c.dus, 0), rivaux: comptes.flatMap(({ reste }) => (reste.tests ? [reste] : [])) };
}

/** Pourquoi un acte ne se joue pas ; `a` : la minute où il se rouvre. HEPG 51 l.170, l.187, l.210 ; SWC 07 l.177 */
export type RefusDActe =
  | { readonly motif: 'contexte' | 'reponseAttendue' | 'rienASonder' | 'dejaALInterlude' }
  | { readonly motif: 'tropTot'; readonly a: number };

/** Le refus de `acte` à la minute `maintenant`, dans `contexte` ; `null`, il se joue. */
export function refusDeLActe(etat: EtatDIntrigue, acte: ActeDIntrigue, { maintenant, contexte }: { readonly maintenant: number; readonly contexte: ContexteDIntrigue }): RefusDActe | null {
  if (!acte.contextes.includes(contexte)) return { motif: 'contexte' };
  if (acte.repond && etat.reponse) return { motif: 'reponseAttendue' };
  if (acte.attendUneReponse && (!etat.reponse || etat.reponse.devinee === 'tout')) return { motif: 'rienASonder' };
  if (contexte === 'interlude') {
    return acte.parInterlude !== undefined && (etat.faitsALInterlude?.[acte.id] ?? 0) >= acte.parInterlude ? { motif: 'dejaALInterlude' } : null;
  }
  const fait = etat.faits[acte.id];
  const a = fait === undefined || acte.delai === undefined ? maintenant : fait + acte.delai * 60;
  return a > maintenant ? { motif: 'tropTot', a } : null;
}

/** Une intrigue ouverte de la compagnie évaluée : l'objectif qui la porte, et son état. */
export interface IntrigueEnLecture { readonly objectif: string; readonly etat: EtatDIntrigue }

/** La Condition `intrigue` est-elle vraie de l'une des intrigues `ouvertes` : `adhesion` et `complexite` au moins, dans
 *  l'ordre de sa méthode, `acte` que rien ne refuse. HEPG 51 */
export function intrigueRepond(ouvertes: readonly IntrigueEnLecture[], cond: Extract<Condition, { kind: 'intrigue' }>, quand: Parameters<typeof refusDeLActe>[2], cat: Catalogue): boolean {
  return ouvertes.some(({ objectif, etat }) => {
    const methode = entreeDe('methodesDIntrigue', etat.methode.id, cat);
    if (!methode || (cond.objectif !== undefined && cond.objectif !== objectif)) return false;
    const auMoins = (ordre: readonly { readonly id: string }[], lu: { readonly id: string } | undefined, voulu: { readonly id: string } | undefined): boolean => {
      const rang = (id: string | undefined) => ordre.findIndex((x) => x.id === id);
      return voulu === undefined || (rang(voulu.id) >= 0 && rang(lu?.id) >= rang(voulu.id));
    };
    const acte = cond.acte && methode.actes.find((a) => a.id === cond.acte?.id);
    return auMoins(methode.adhesions, etat.adhesion, cond.adhesion) && auMoins(methode.complexites, etat.complexite, cond.complexite)
      && (cond.acte === undefined || (acte !== undefined && refusDeLActe(etat, acte, quand) === null));
  });
}
