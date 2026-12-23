/**
 * L'INTRIGUE — lecture PURE d'une méthode (`methodes-d-intrigue.json`) et d'un état : l'issue d'un acte, les lignes de
 * DR d'une tactique, les effets, les refus. HEPG 51 ; HEPG 52 ; SWC 07 l.165-189 ; MyEdO/game#7489
 */
import type { Condition, Flow } from './flowCore';
import type { LigneDeDR } from './types';
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { EffetsDIntrigue } from '../data/schemas/grammaire/intrigue';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { estDansLaBande, findTableEntry } from './tables';

export type MethodeDIntrigue = EntreeDuDataset<'methodesDIntrigue'>;
export type ActeDIntrigue = MethodeDIntrigue['actes'][number];
export type IssueDIntrigue = ActeDIntrigue['issues'][number];
export type ContexteDIntrigue = ActeDIntrigue['contextes'][number];

type Ref = { readonly id: string };
type Revelation = NonNullable<EffetsDIntrigue['revele']>;

/** Un cadre social : ses DR tant que sa Condition est vraie, à ses tactiques, ou à toutes. HEPG 51 l.162-168 */
export interface CadreDIntrigue { readonly when: Condition; readonly dr: number; readonly tactiques?: readonly string[]; readonly label: string }

/** Ce que l'auteur pose d'une intrigue. HEPG 51 l.15-35, l.139-143 */
export interface DefinitionDIntrigue {
  readonly methode: Ref;
  /** Le PNJ visé, d'un `presetsPnj`. */
  readonly cible: Ref;
  readonly complexite: Ref;
  /** `inverse` : la rangée agace la cible, son DR se retranche. HEPG 51 l.143 */
  readonly leviers: readonly { readonly id: string; readonly inverse?: true }[];
  readonly cadres?: readonly CadreDIntrigue[];
  readonly demasque?: Flow;
}

/** Une intrigue menée : sa définition, et ce que les actes y ont changé. */
export interface EtatDIntrigue extends DefinitionDIntrigue {
  readonly adhesion?: Ref;
  /** Les leviers connus, par id. HEPG 51 l.151-160 */
  readonly connus: Readonly<Record<string, Revelation>>;
  readonly sourdes: readonly string[];
  /** `heros` : pour les Tests de ce héros seul. */
  readonly modificateurs: readonly { readonly dr: number; readonly tactique?: Ref; readonly heros?: string; readonly label: string }[];
  /** La minute du dernier passage de chaque acte joué en cours de jeu. */
  readonly faits: Readonly<Record<string, number>>;
  /** Les passages de chaque acte à l'interlude ouvert. */
  readonly faitsALInterlude?: Readonly<Record<string, number>>;
  /** `issue` : le rang de l'issue dans l'acte ; `heros` : qui l'a provoquée. HEPG 51 l.210 */
  readonly reponse?: { readonly acte: Ref; readonly issue: number; readonly sl: number; readonly heros: string; readonly tactique?: Ref; readonly devinee?: NonNullable<EffetsDIntrigue['devine']> };
  /** `prochain` : la minute du prochain Test. HEPG 52 l.40-41 */
  readonly rivaux: readonly { readonly tests: number; readonly prochain: number }[];
}

/** L'état neuf d'une intrigue définie. */
export const ouvrirLIntrigue = (definition: DefinitionDIntrigue): EtatDIntrigue => ({ ...definition, connus: {}, sourdes: [], modificateurs: [], faits: {}, rivaux: [] });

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
function nomDuLevier({ label }: { readonly label: string }, inverse: boolean, { precision }: Revelation): string {
  if (precision === 'indice') return t('intrigue.levierPressenti');
  return inverse ? t('intrigue.levierInverse', { label }) : label;
}

/** Les lignes de DR du Test de persuasion de `heros` par `tactique`, sous les cadres vrais `cadresVrais`. HEPG 51 l.97-168 */
export function lignesDeLaTactique(etat: EtatDIntrigue, methode: MethodeDIntrigue, tactique: string, heros: string, cadresVrais: readonly CadreDIntrigue[]): LigneDIntrigue[] {
  const lignes: LigneDIntrigue[] = [];
  for (const { id, inverse } of etat.leviers) {
    const connu = etat.connus[id];
    const rangee = methode.leviers.find((l) => l.id === id);
    if (!connu || rangee?.tactique.id !== tactique || (!inverse && etat.sourdes.includes(tactique))) continue;
    lignes.push({
      label: nomDuLevier(rangee, !!inverse, connu), dr: inverse ? -rangee.dr : rangee.dr, famille: 'jet',
      ...(!inverse && connu.contrecoup ? { contrecoup: connu.contrecoup } : {}),
    });
  }
  for (const cadre of cadresVrais) if (ouverteALaTactique(cadre, tactique)) lignes.push({ label: cadre.label, dr: cadre.dr, famille: 'jet' });
  for (const m of etat.modificateurs) {
    if ((!m.tactique || m.tactique.id === tactique) && (m.heros === undefined || m.heros === heros)) lignes.push({ label: m.label, dr: m.dr, famille: 'jet' });
  }
  const sansLevier = methode.tactiques.find((x) => x.id === tactique)?.sansLevier;
  if (sansLevier !== undefined && Object.keys(etat.connus).length === 0) lignes.push({ label: t('intrigue.sansLevier'), dr: sansLevier, famille: 'jet' });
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

/** L'état après `effets` ; `conclut` se lit à l'appelant, qui solde l'objectif. HEPG 51 l.151-219 ; HEPG 52 l.21-41 */
export function appliquerLesEffets(etat: EtatDIntrigue, methode: MethodeDIntrigue, effets: EffetsDIntrigue, { heros, maintenant, tirages }: ContexteDesEffets): EtatDIntrigue {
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
  if (effets.demasque) suite = { ...suite, adhesion: undefined };
  if (effets.modificateur) {
    const { lAuteur, ...modificateur } = effets.modificateur;
    suite = { ...suite, modificateurs: [...suite.modificateurs, { ...modificateur, ...(lAuteur ? { heros } : {}) }] };
  }
  if (effets.tactiqueSourde && !suite.sourdes.includes(effets.tactiqueSourde.id)) suite = { ...suite, sourdes: [...suite.sourdes, effets.tactiqueSourde.id] };
  if (effets.revele) {
    const neuve = effets.revele;
    suite = { ...suite, connus: Object.fromEntries(suite.leviers.map(({ id }) => [id, mieuxConnu(suite.connus[id], neuve)])) };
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
