/** Ivresse : Test d'alcool raté, Tableau d'Ivresse, Ivre à durée, dessoûlage. LDB 09 l.469-485 ; CRB 028 l.212-224 */
import type { ActiveEffect, CharKey, Combatant, ModLine } from './types';
import type { Duration } from './duration';
import type { Flow } from './flowCore';
import { reecrireFlow, reecrireLesOps } from './marcheDuFlux';
import type { ParticulariteDeBoisson } from '../data/schemas/grammaire/boisson';
import { findTableEntry, tableOuverte } from './tables';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { debutDEffet, finDEffet, removeActiveEffects } from './conditions';
import { poserLEtat } from './poseDesEtats';
import { deDeTirageDe, rangeesDe, type RangeeDe } from '../data/schemas/rangees';
import { datasetDe } from '../data/schemas/datasets';
import type * as ivresse from '../data/schemas/defs/sante/drunkenness';
import { entreeDeFait, type Applique } from './faits';
import { campOf } from './relations';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { bonusDe } from './characteristics';
import type { DiceSpec } from './dice';
import { DRUNK_CARACS, malusDIvresse, porteurDIvresse, SOURCE_DE_L_IVRESSE } from './passifsDIvresse';
import { suspendSource } from './suspension';
import { estLEffet } from './cibleDesignee';
import { t } from '../i18n';

export { porteurDIvresse } from './passifsDIvresse';

/** Id des ActiveEffect d'ivresse : l'effet `ivre` et ce que posent sa rangée et `tantQuIvre`, d'une même échéance. */
export const EFFET_D_IVRESSE = 'ivresse';
const estDeLIvresse = (e: ActiveEffect): boolean => estLEffet(e, EFFET_D_IVRESSE);

/** CRB 028 l.212 ; CRB 024 l.108 */
const ECHEC_RETENTISSANT = -5;

/** CRB 028 l.214 */
const HEURES_APRES_BOIRE = 2;

/** Entrée du Tableau d'Ivresse. */
type DrunkEntry = RangeeDe<typeof ivresse>;

/** Le Tableau d'Ivresse du cœur de `cat` (`drunkenness.json`, sa variante effective). */
const tableauDIvresse = (cat: Catalogue) => datasetDe<typeof ivresse>(garanti(cat['drunkenness.json'], 'drunkenness.json', 'document drunkenness.json'));

/** La table que tire le verre `o` : celle qu'il nomme (`tables.json`), sinon le Tableau d'Ivresse. HEPG 09 l.137 */
function tableDuVerre(o: VerreBu, cat: Catalogue): { de: DiceSpec; rangees: readonly RangeeDuVerre[] } {
  if (!o.table) return { de: deDeTirageDe<typeof ivresse>(tableauDIvresse(cat)), rangees: rangeesDe<typeof ivresse>(tableauDIvresse(cat)) };
  const table = garanti(entreeDe('effectTables', o.table.id, cat), o.table.id, 'table d’ivresse');
  return { de: garanti(table.die, table.id, 'dé de la table'), rangees: tableOuverte(table.entries) };
}

/** La rangée d'ivresse `id` au catalogue `cat` : du Tableau d'Ivresse, sinon d'une table que nomme un verre. HEPG 09 l.137 */
export function rangeeDIvresse(id: string, cat: Catalogue = catalogueDuProcessus()): Pick<DrunkEntry, 'desc' | 'label'> {
  const r = garanti(entreeDe('drunkenness', id, cat) ?? collectionDuCatalogue('effectTables', cat).flatMap((x) => x.entries).find((r) => r.id === id), id, 'rangée d’ivresse');
  return { desc: r.desc, label: garanti(r.label, id, 'libellé de la rangée d’ivresse') };
}

/** Le dé de la table que tire le verre `o` (`tableDuVerre`), copié : la porte le pose dans l'étape qu'elle ouvre. */
export const deDuTableauDIvresse = (o: VerreBu, cat: Catalogue): DiceSpec => ({ ...tableDuVerre(o, cat).de });

/** Ivre : une rangée du Tableau d'Ivresse tirée tient sur `c`. */
export function isDrunk(c: Combatant): boolean {
  return porteurDIvresse(c)?.ivre?.rangee !== undefined;
}

/** L'Ivresse de `c` attend-elle le Test de dessoûlage : son effet tient sans échéance. LDB 09 l.483 */
export function aDessouler(c: Combatant): boolean {
  return porteurDIvresse(c)?.duration.scale === 'permanent';
}

/** Ce que dit l'op `intoxicate` du verre : Ivre d'emblée (`ivre`), ou bu à un Test d'alcool réussi (`reussi`), les
 *  particularités de la boisson (`boissons`), et la table qu'il tire (`table`). */
type VerreBu = Pick<Extract<GameOp, { op: 'intoxicate' }>, 'ivre' | 'reussi' | 'boissons' | 'table'>;

/** Une rangée que tire un verre, du Tableau d'Ivresse ou de la table qu'il nomme. */
type RangeeDuVerre = { readonly id?: string; readonly min: number; readonly max: number; readonly ops?: readonly GameOp[]; readonly issue?: DrunkEntry['issue'] };

/** Une particularité, l'id et le libellé de la Qualité qui la porte. */
type ParticulariteBue = ParticulariteDeBoisson & { id: string; label: string };

/** Les particularités des boissons `ids`. LSS 42 l.52-73 */
const particularitesDe = (ids: readonly string[] | undefined, cat: Catalogue): ParticulariteBue[] =>
  (ids ?? []).flatMap((id) => {
    const q = entreeDe('qualities', id, cat);
    return q?.boisson ? [{ ...q.boisson, id, label: q.label }] : [];
  });

/** Ce qu'un verre lit de l'ivresse de son buveur : l'effet porté, ses Tests ratés comptés et sa rangée tirée. */
interface CompteDIvresse { porte: boolean; echecs: number; rangee: boolean }

const compteDe = (c: Combatant): CompteDIvresse => {
  const p = porteurDIvresse(c);
  return { porte: p !== undefined, echecs: p?.ivre?.echecs ?? 0, rangee: p?.ivre?.rangee !== undefined };
};

/** Le verre `o` compte-t-il sur `k` : un verre réussi ne compte qu'au cœur 5e, bu dans l'effet d'un verre raté.
 *  LDB 09 l.473 ; CRB 028 l.212 */
const verreQuiCompte = (k: CompteDIvresse, o: VerreBu, coeur5e: boolean): boolean => !o.reussi || (coeur5e && k.porte);

/** Le verre `o` tire-t-il le Tableau sur `k`, au Test de DR `sl`, au Bonus d'Endurance `be`. LDB 09 l.473 ; CRB 028 l.212 */
function tire(k: CompteDIvresse, o: VerreBu, sl: number | undefined, be: number, coeur5e: boolean, cat: Catalogue): boolean {
  if (k.rangee || !verreQuiCompte(k, o, coeur5e)) return false;
  if (o.ivre) return true;
  if (coeur5e) return k.porte || (sl ?? 0) <= ECHEC_RETENTISSANT;
  const compte = particularitesDe(o.boissons, cat).some((p) => p.demiEndurance) ? Math.ceil(be / 2) : be; // LSS 42 l.71
  return k.echecs + 1 >= Math.max(1, compte);
}

/** `k` après le verre `o`, qui a tiré la rangée (`tiree`) ou non. LDB 09 l.473 ; CRB 028 l.212 */
function apresLeVerre(k: CompteDIvresse, o: VerreBu, tiree: boolean, coeur5e: boolean): CompteDIvresse {
  if (!verreQuiCompte(k, o, coeur5e)) return k;
  return { porte: true, echecs: k.echecs + (o.ivre || coeur5e ? 0 : 1), rangee: k.rangee || tiree };
}

/** L'op `o` tire-t-elle le Tableau d'Ivresse sur `c`, au Test de DR `sl`, sous le cœur de `cat`, après les verres
 *  `avant` de la même liste d'ops. LDB 09 l.473 ; CRB 028 l.212 */
export function tireLeTableau(c: Combatant, o: VerreBu, sl: number | undefined, cat: Catalogue, avant: readonly VerreBu[] = []): boolean {
  const coeur5e = coeurDeLaPartie(cat) === '5e';
  const be = bonusDe(c, 'endurance', undefined, cat);
  const k = avant.reduce((x, v) => apresLeVerre(x, v, tire(x, v, sl, be, coeur5e, cat), coeur5e), compteDe(c));
  return tire(k, o, sl, be, coeur5e, cat);
}

/** La plus tardive de deux échéances : une Ivresse sans échéance le reste. */
const plusTardive = (a: Duration, b: Duration): Duration =>
  a.scale === 'permanent' ? a : a.scale === 'clock' && b.scale === 'clock' && a.until >= b.until ? a : b;

/** Pose l'échéance `d` sur chaque effet d'ivresse de `c` : l'effet `ivre` et ce qui vit sous lui finissent ensemble. */
function fixerLEcheanceDIvresse(c: Combatant, d: Duration): void {
  for (const e of c.activeEffects ?? []) if (estDeLIvresse(e)) e.duration = d;
}

/** Les échecs que le verre raté `o` compte en plus ou en moins à chaque Caractéristique, ajoutés à `avant`. LSS 42 l.67-71 */
function ecartsApres(avant: Partial<Record<CharKey, number>> | undefined, o: VerreBu, cat: Catalogue): Partial<Record<CharKey, number>> {
  const particularites = particularitesDe(o.boissons, cat);
  const poids = particularites.some((p) => p.malusDoubles) ? 2 : 1;
  const epargnees = new Set(particularites.flatMap((p) => p.epargne ?? []));
  return Object.fromEntries(DRUNK_CARACS.flatMap((key) => {
    const ecart = (avant?.[key] ?? 0) + (epargnees.has(key) ? 0 : poids) - 1;
    return ecart ? [[key, ecart]] : [];
  }));
}

/** La gueule de bois `flow` des boissons `ids` bues : le bonus de l'une à son Test, sa durée comptée en jours par une
 *  autre. LSS 42 l.69, l.73 */
function gueuleDeBoisDe(flow: Flow, ids: readonly string[] | undefined, cat: Catalogue): Flow {
  const particularites = particularitesDe(ids, cat);
  const modificateurs = particularites.flatMap((p) => (p.auDessoulage ? [{ mod: p.auDessoulage, label: p.label }] : []));
  const avecLeBonus = !modificateurs.length ? flow : reecrireFlow(flow, (n) => (n.kind === 'test'
    ? { ...n, test: { ...n.test, modificateurs: [...(n.test.modificateurs ?? []), ...modificateurs] } } : n));
  return !particularites.some((p) => p.gueuleDeBoisEnJours) ? avecLeBonus : reecrireLesOps(avecLeBonus, (op) => (
    op.op === 'condition' && op.durationHours !== undefined ? { ...op, durationHours: { times: { of: op.durationHours, facteur: 24 } } } : op));
}

/** Les modificateurs que les boissons bues par `c` donnent à son Test de dessoûlage. LSS 42 l.69 */
export const modificateursDuDessoulage = (c: Combatant, cat: Catalogue): ModLine[] =>
  particularitesDe(porteurDIvresse(c)?.ivre?.boissons, cat)
    .flatMap((p) => (p.auDessoulage ? [{ label: p.label, value: p.auDessoulage, famille: 'jet', ref: { category: 'qualities', id: p.id } }] : []));

/** L'op d'ivresse `o` jouée sur `c` à la minute `now`, d'un Test de DR `sl` : l'effet `ivre` posé ou repris, la rangée
 *  que tire le dé `de` quand `tireLeTableau`, son échéance (`duree` d'un Ivre d'emblée ou d'une ivresse à durée propre, sans gueule de bois) et sa gueule de bois. Verse ses
 *  faits à `a` ; rend les ops de la rangée et la durée sous laquelle l'appelant les joue, rien si le verre réussi ne
 *  compte pas. Mute `c`.
 *  LDB 09 l.473 ; CRB 028 l.212-214 ; CRB 031 l.89, l.98 ; LSS 42 l.52-73 ; DSLF 113 l.55 */
export function boire(
  c: Combatant, o: VerreBu, q: { sl?: number; now: number | undefined; de: () => number; duree?: Duration }, a: Applique, cat: Catalogue,
): { ops: readonly GameOp[]; duree: Duration } | undefined {
  const coeur5e = coeurDeLaPartie(cat) === '5e';
  const heure = () => garanti(q.now, 'intoxicate', 'heure de jeu');
  const k = compteDe(c);
  if (!verreQuiCompte(k, o, coeur5e)) return undefined;
  const avant = porteurDIvresse(c);
  const tableau = tableauDIvresse(cat);
  const rangee = tireLeTableau(c, o, q.sl, cat) ? findTableEntry(tableDuVerre(o, cat).rangees, q.de()) : undefined;
  const rangeeId = rangee && garanti(rangee.id, tableau.id, 'id de la rangée d’ivresse');
  if (!o.ivre && !o.reussi && coeur5e) a.push(...poserLEtat(c, 'extenue', 1, cat, q.duree?.scale === 'clock' ? { duree: { depuis: q.now, minutes: q.duree.until - heure() } } : {}));
  const echeance: Duration = o.ivre ? garanti(q.duree, 'intoxicate', 'durée de l’Ivre d’emblée')
    : q.duree ?? (coeur5e ? { scale: 'clock', until: heure() + HEURES_APRES_BOIRE * 60 } : { scale: 'permanent' });
  const porteur: ActiveEffect = avant ?? { label: tableau.label, bonus: 0, duration: echeance, effectId: EFFET_D_IVRESSE, ivre: { echecs: 0 } };
  if (!avant) (c.activeEffects ??= []).push(porteur);
  else fixerLEcheanceDIvresse(c, plusTardive(avant.duration, echeance));
  const etat = garanti(porteur.ivre, 'ivresse', 'effet d’ivresse');
  etat.echecs = apresLeVerre(k, o, rangee !== undefined, coeur5e).echecs;
  if (etat.echecs > k.echecs) {
    const ecarts = ecartsApres(etat.ecarts, o, cat);
    if (Object.keys(ecarts).length) etat.ecarts = ecarts;
    else delete etat.ecarts;
  }
  const boissons = [...new Set([...(etat.boissons ?? []), ...(o.boissons ?? [])])];
  if (boissons.length) etat.boissons = boissons;
  if (!o.ivre && !coeur5e) delete porteur.flowAtExpiry;
  if (rangeeId) etat.rangee = rangeeId;
  if (rangee && !q.duree && coeur5e) porteur.flowAtExpiry = gueuleDeBoisDe(structuredClone(tableau.gueuleDeBois), etat.boissons, cat);
  const fait = { genre: 'ivresse', cible: c.id, camp: campOf(c) } as const;
  if (!o.ivre && !coeur5e) a.push(entreeDeFait(c, { ...fait, valeur: 1, total: etat.echecs, malus: malusDIvresse(c), ...(rangeeId ? { ivre: rangeeId } : {}) }));
  else if (rangeeId) a.push(entreeDeFait(c, { ...fait, valeur: 0, ivre: rangeeId }));
  const ignorees = particularitesDe(o.boissons, cat).flatMap((p) => p.issuesIgnorees ?? []);
  return { ops: rangee && !ignorees.some((issue) => issue === rangee.issue) ? rangee.ops ?? [] : [], duree: porteur.duration };
}

/** 1ᵉʳ Test du dessoûlage de `c`, de DR `dr`, à la minute `now` : l'échéance de son ivresse et sa gueule de bois ; rend
 *  le fait d'ivresse −1 et son délai, rien si `c` n'a pas bu. Mute `c`. LDB 09 l.483 ; #6849 */
export function dessouler(c: Combatant, now: number, dr: number, cat: Catalogue = catalogueDuProcessus()): Applique {
  const porteur = porteurDIvresse(c);
  if (!porteur) return [];
  const minutes = Math.max(0, 10 - dr) * 60;
  fixerLEcheanceDIvresse(c, { scale: 'clock', until: now + minutes });
  porteur.flowAtExpiry = gueuleDeBoisDe(structuredClone(tableauDIvresse(cat).gueuleDeBois), porteur.ivre?.boissons, cat);
  return [entreeDeFait(c, { genre: 'ivresse', cible: c.id, camp: campOf(c), valeur: -1, duree: { minutes } })];
}

/** Les effets de l'alcool quittent `c`, sans gueule de bois, leurs faits versés à `a`. Mute `c`. CRB 071 l.408 */
export function retirerLIvresse(c: Combatant, a: Applique, cat: Catalogue): void {
  const porteur = porteurDIvresse(c);
  if (!porteur) return;
  removeActiveEffects(c, estDeLIvresse, a, cat);
  a.push(finDEffet(c, porteur));
}

/** `c` ignore les effets de l'ivresse (`suspendSource`) après un Point de Détermination dépensé, ce que `a` dit. LDB 09 l.485 */
export function ignorerLIvresse(c: Combatant, a: Applique): void {
  const rounds = 2;
  a.push(debutDEffet(c, suspendSource(c, SOURCE_DE_L_IVRESSE, { scale: 'rounds', left: rounds }, t('effet.determination.ivresse'), 'determination-ivresse'), { rounds }));
}
