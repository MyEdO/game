/**
 * JAUGES nommées (`jauges.json`) : l'état d'une jauge sur son porteur, ce qui le déplace, et le palier qu'il atteint. PUR.
 */
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { echeancesFranchies } from './clock';
import { totalDuDe, totalSigne, type DiceSpec } from './dice';
import type { OpPassive, PassiveMod } from './ops';
import { findTableEntry, tableOuverte } from './tables';

export type Jauge = EntreeDuDataset<'jauges'>;
export type FacteurDeJauge = Jauge['facteurs'][number];
export type PalierDeJauge = NonNullable<Jauge['paliers']>[number];

/** Une jauge sur son porteur. */
export interface EtatDeJauge {
  score: number;
  /** L'effet obtenu de chaque facteur déjà compté, par id, d'une jauge `uneFois`. */
  appliques?: Record<string, number>;
  /** Les facteurs (ids) que le prochain recalcul d'une jauge à `cadence` tirera. MDG 14 l.143 */
  notes?: string[];
  /** Minute de `gameTime` du dernier recalcul d'une jauge à `cadence`, ou de sa naissance ; absente d'une jauge née sans
   *  horloge, dont `reglerLesJauges` ouvre la première période. */
  depuis?: number;
}

/** Les jauges d'un porteur, par id ; une jauge absente vaut sa base. */
export type JaugesPortees = Record<string, EtatDeJauge>;

/** L'état d'une `jauge` qui naît à `now` : à sa base, la première période de sa `cadence` ouverte. */
const etatNeuf = (jauge: Jauge, now: number): EtatDeJauge => ouvrirSaPeriode({ score: jauge.base }, jauge, now);

/** `etat` à la première période de la `cadence` de `jauge` ouverte à `now`, s'il n'en a pas. */
function ouvrirSaPeriode(etat: EtatDeJauge, jauge: Jauge, now: number): EtatDeJauge {
  return jauge.cadence && etat.depuis === undefined ? { ...etat, depuis: now } : etat;
}

/** La jauge `id` du catalogue ; lève hors de lui. */
export const jaugeDuCatalogue = (id: string, cat: Catalogue): Jauge => garanti(entreeDe('jauges', id, cat), id, 'jauge');

/** Le facteur `id` de `jauge` ; lève hors d'elle. */
export const facteurDeLaJauge = (jauge: Jauge, id: string): FacteurDeJauge => garanti(jauge.facteurs.find((f) => f.id === id), id, `facteur de la jauge « ${jauge.id} »`);

/** L'état de `jauge` parmi les jauges `portees` ; absente, elle est à sa base, née à `now` s'il est donné. */
export const etatDeLaJauge = (portees: JaugesPortees | undefined, jauge: Jauge, now?: number): EtatDeJauge =>
  portees?.[jauge.id] ?? (now === undefined ? { score: jauge.base } : etatNeuf(jauge, now));

/** Les jauges du catalogue que tient un `porteur`. */
export const jaugesDuPorteur = (porteur: Jauge['porteur'], cat: Catalogue): readonly Jauge[] => collectionDuCatalogue('jauges', cat).filter((j) => j.porteur === porteur);

/** Les jauges d'un `porteur` qui naît à `now` : ses jauges à `cadence`, à leur base, leur première période ouverte. */
export function jaugesNeuves(porteur: Jauge['porteur'], now: number, cat: Catalogue): JaugesPortees {
  return Object.fromEntries(jaugesDuPorteur(porteur, cat).filter((j) => j.cadence).map((j) => [j.id, etatNeuf(j, now)]));
}

/** Le palier de `jauge` au `score`, s'il en a. MDG 14 l.187-202 */
export const palierDeLaJauge = (jauge: Jauge, score: number): PalierDeJauge | undefined => (jauge.paliers ? findTableEntry(tableOuverte(jauge.paliers), score) : undefined);

/** Le palier de `jauge` qu'atteint un score passé d'`avant` à `apres`, quand il change. */
export function palierAtteint(jauge: Jauge, avant: number, apres: number): PalierDeJauge | undefined {
  const palier = palierDeLaJauge(jauge, apres);
  return palier && palier.id !== palierDeLaJauge(jauge, avant)?.id ? palier : undefined;
}

/** Les paliers que tiennent les jauges d'un `porteur`, chacune à son score courant parmi `portees`. */
const paliersTenus = (porteur: Jauge['porteur'], portees: JaugesPortees | undefined, cat: Catalogue): PalierDeJauge[] =>
  jaugesDuPorteur(porteur, cat).flatMap((j) => palierDeLaJauge(j, etatDeLaJauge(portees, j).score) ?? []);

/** Les effets passifs des paliers que tient un `porteur`. MDG 14 l.187-202 */
export const passifsDesJauges = (porteur: Jauge['porteur'], portees: JaugesPortees | undefined, cat: Catalogue): OpPassive[] =>
  paliersTenus(porteur, portees, cat).flatMap((p) => p.passive ?? []);

/** Les effets passifs que les paliers tenus par un `porteur` donnent aux titulaires de rôles, par id de rôle, au nom du
 *  palier et de sa jauge. MDG 14 l.187-202 */
export function passifsDesRoles(porteur: Jauge['porteur'], portees: JaugesPortees | undefined, cat: Catalogue): Map<string, PassiveMod[]> {
  const parRole = new Map<string, PassiveMod[]>();
  for (const jauge of jaugesDuPorteur(porteur, cat)) {
    const palier = palierDeLaJauge(jauge, etatDeLaJauge(portees, jauge).score);
    for (const { role, passive } of palier?.parRole ?? [])
      parRole.set(role.id, [...(parRole.get(role.id) ?? []), ...structuredClone(passive).map((op) => ({ op, src: { category: 'jauges', id: jauge.id } as const, label: palier!.label }))]);
  }
  return parRole;
}

/** Les effets passifs des paliers que tiennent les jauges posées sur un personnage, chacun au nom de son palier. */
export function passifsDesJaugesDuPersonnage({ jauges }: { jauges?: JaugesPortees }, cat: Catalogue): PassiveMod[] {
  if (!jauges) return [];
  return jaugesDuPorteur('personnage', cat).flatMap((jauge) => {
    const palier = jauges[jauge.id] && palierDeLaJauge(jauge, jauges[jauge.id].score);
    return (palier?.passive ?? []).map((op) => ({ op, kind: 'intrinseque', src: { category: 'jauges', id: jauge.id } as const, label: palier!.label }));
  });
}

/** Le `score` de `jauge` déplacé de `delta`, arrêté aux bornes extrêmes chiffrées de ses paliers. */
function deplacer(jauge: Jauge, score: number, delta: number): number {
  const { paliers } = jauge;
  if (!paliers) return score + delta;
  const bas = Math.min(...paliers.map((p) => p.min ?? -Infinity));
  const haut = Math.max(...paliers.map((p) => p.max ?? Infinity));
  return Math.max(bas, Math.min(haut, score + delta));
}

/** Déplace `etat` de `delta` : l'état d'après et la variation obtenue sous les bornes de `jauge`. */
export function varier(etat: EtatDeJauge, jauge: Jauge, delta: number): { etat: EtatDeJauge; delta: number } {
  const score = deplacer(jauge, etat.score, delta);
  return { etat: { ...etat, score }, delta: score - etat.score };
}

/** Les dés que le compte de `facteur` demande sur `etat`, s'il en lance un (`compterLeFacteur`). MDG 14 l.143 ; MDG 15 l.85 */
export const deDuFacteur = (etat: EtatDeJauge, jauge: Jauge, facteur: FacteurDeJauge): DiceSpec | undefined =>
  (jauge.cadence || !facteur.effect.dice.n || (jauge.uneFois && etat.appliques?.[facteur.id] !== undefined) ? undefined : facteur.effect.dice);

/** Ce que rend le compte d'un facteur : l'état d'après, et sa variation, ou sa note au prochain recalcul, ou pourquoi il reste
 *  sans objet. */
export type CompteDuFacteur = { etat: EtatDeJauge } & ({ delta: number } | { note: true } | { sansObjet: 'dejaCompte' | 'depasse' });

/** `etat` sans ses facteurs notés parmi `ids`. MDG 14 l.156, l.166 */
export function oublierLesFacteurs({ notes = [], ...etat }: EtatDeJauge, ids: readonly string[]): EtatDeJauge {
  const reste = notes.filter((id) => !ids.includes(id));
  return reste.length ? { ...etat, notes: reste } : etat;
}

/** Note `facteur` au prochain recalcul de `jauge`, à la place de celui de son `groupe`. MDG 14 l.143 */
export function noterLeFacteur(etat: EtatDeJauge, jauge: Jauge, facteur: FacteurDeJauge): EtatDeJauge {
  const { groupe } = facteur;
  const autres = (etat.notes ?? []).filter((id) => id !== facteur.id && (groupe === undefined || jauge.facteurs.find((f) => f.id === id)?.groupe !== groupe));
  return { ...etat, notes: [...autres, facteur.id] };
}

/** Compte le facteur `facteur` de `jauge` sur `etat` : noté au prochain recalcul d'une jauge à `cadence`, sinon son effet
 *  aux dés que rend `lancer`. MDG 14 l.143 ; MDG 15 l.85 */
export function compterLeFacteur(etat: EtatDeJauge, jauge: Jauge, facteur: FacteurDeJauge, lancer: (de: DiceSpec) => number): CompteDuFacteur {
  if (jauge.cadence) return etat.notes?.includes(facteur.id) ? { etat, sansObjet: 'dejaCompte' } : { etat: noterLeFacteur(etat, jauge, facteur), note: true };
  if (!jauge.uneFois) return varier(etat, jauge, totalSigne(facteur.effect, lancer));
  const deja = etat.appliques ?? {};
  if (deja[facteur.id] !== undefined) return { etat, sansObjet: 'dejaCompte' };
  const obtenu = totalSigne(facteur.effect, lancer);
  const duGroupe = facteur.groupe === undefined ? []
    : jauge.facteurs.flatMap((f) => (f.groupe === facteur.groupe && deja[f.id] !== undefined ? [deja[f.id]] : []));
  const apres = varier({ ...etat, appliques: { ...deja, [facteur.id]: obtenu } }, jauge, duGroupe.length ? Math.max(0, obtenu - Math.max(...duGroupe)) : obtenu);
  return duGroupe.length && !apres.delta ? { etat: apres.etat, sansObjet: 'depasse' } : apres;
}

/** Le recalcul ouvert d'une jauge à `cadence` : son état, notes vidées et facteurs sans dé comptés, chacun de ceux-là sa
 *  variation et le score qu'elle laisse, puis les facteurs dont l'effet se tire encore, dans l'ordre. */
export interface Recalcul {
  etat: EtatDeJauge;
  comptes: { facteur: FacteurDeJauge; delta: number; score: number }[];
  dus: FacteurDeJauge[];
}

/** Ouvre le recalcul de `jauge` à l'échéance `quand` : les facteurs `suscites` (ids), puis ceux qui sont notés, chacun une
 *  fois, un id hors de la jauge ignoré. MDG 14 l.143 */
export function recalculer({ notes = [], ...reste }: EtatDeJauge, jauge: Jauge, suscites: readonly string[], quand: number): Recalcul {
  const recalcul: Recalcul = { etat: { ...reste, depuis: quand }, comptes: [], dus: [] };
  for (const id of new Set([...suscites, ...notes])) {
    const facteur = jauge.facteurs.find((f) => f.id === id);
    if (!facteur) continue;
    if (facteur.effect.dice.n) { recalcul.dus.push(facteur); continue; }
    const { etat, delta } = varier(recalcul.etat, jauge, totalSigne(facteur.effect, (de) => totalDuDe(de, 0)));
    recalcul.etat = etat;
    recalcul.comptes.push({ facteur, delta, score: etat.score });
  }
  return recalcul;
}

/** Un `Recalcul` de `jauge`, partie du score `avant`. */
export type RecalculDeJauge = Recalcul & { jauge: Jauge; avant: number };

/** Les échéances de `jauge` franchies jusqu'à `now`, depuis le dernier recalcul d'`etat`. */
export const echeancesDeLaJauge = (etat: EtatDeJauge, jauge: Jauge, now: number, cat: Catalogue): number[] =>
  (jauge.cadence ? echeancesFranchies(etat.depuis ?? now, now, jauge.cadence, undefined, cat) : []);

/** Ouvre à chacune de leurs échéances jusqu'à `now` le recalcul des jauges à `cadence` d'un `porteur`, sauf `sauf` : les
 *  jauges d'après, et chaque recalcul. */
export function reglerLesJauges(porteur: Jauge['porteur'], portees: JaugesPortees, now: number, cat: Catalogue, sauf?: string): { portees: JaugesPortees; recalculs: RecalculDeJauge[] } {
  let courantes: JaugesPortees = Object.fromEntries(Object.entries(portees).map(([id, etat]) => [id, ouvrirSaPeriode(etat, jaugeDuCatalogue(id, cat), now)]));
  const recalculs = jaugesDuPorteur(porteur, cat).filter((j) => j.id !== sauf).flatMap((jauge) =>
    echeancesDeLaJauge(etatDeLaJauge(courantes, jauge), jauge, now, cat).map((quand) => {
      const { score: avant } = etatDeLaJauge(courantes, jauge);
      const recalcul = recalculer(etatDeLaJauge(courantes, jauge), jauge, [], quand);
      courantes = { ...courantes, [jauge.id]: recalcul.etat };
      return { ...recalcul, jauge, avant };
    }));
  return { portees: courantes, recalculs };
}
