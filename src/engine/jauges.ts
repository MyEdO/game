/**
 * JAUGES nommées (`jauges.json`) : l'état d'une jauge sur son porteur, ce qui le déplace, et le palier qu'il atteint. PUR.
 */
import { collectionDuCatalogue, entreeDe, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { echeancesFranchies } from './clock';
import { totalDuDe, totalSigne, type DiceSpec } from './dice';
import { groupesDe, groupMatch, type PorteurDeGroupes } from './groups';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { hullNavalTraits, navalPassiveOps } from './navalTraits';
import type { PassiveMod } from './ops/passifs';
import { findTableEntry, tableOuverte } from './tables';
import { opsDuPorteur } from './trauma';
import type { Combatant } from './types';

/** Une jauge de la compagnie ou du navire (`jauges.json`). */
export type Jauge = EntreeDuDataset<'jauges'>;
/** Un facteur qui fait bouger une jauge. */
export type FacteurDeJauge = Jauge['facteurs'][number];
/** Un palier d'une jauge, avec ce qu'il applique. */
export type PalierDeJauge = NonNullable<Jauge['paliers']>[number];

/** Une jauge sur son porteur. */
export interface EtatDeJauge {
  score: number;
  /** L'effet obtenu de chaque facteur déjà compté, par id, d'une jauge `once`. */
  appliques?: Record<string, number>;
  /** Les facteurs (ids) que le prochain recalcul d'une jauge à `cadence` tirera. MDG 74 l.13 */
  notes?: string[];
  /** Minute de `gameTime` du dernier recalcul d'une jauge à `cadence`, ou de sa naissance ; absente d'une jauge née sans
   *  horloge, dont `reglerLesJauges` ouvre la première période. */
  depuis?: number;
  /** Le score auquel un Sort la tient, jusqu'à cette minute de `gameTime` ; `score` varie dessous. MDG 53 l.25 */
  tenue?: { score: number; jusqua: number };
}

/** Le score que se lit de `etat` : celui auquel il est tenu, sinon le sien. MDG 53 l.25 */
export const scoreLu = ({ score, tenue }: EtatDeJauge): number => tenue?.score ?? score;

/** Les jauges `portees`, celles dont la tenue est échue à `now` rendues à leur score ; les mêmes sans aucune. MDG 53 l.25 */
export function relacherLesTenues(portees: JaugesPortees, now: number): JaugesPortees {
  const echue = ({ tenue }: EtatDeJauge) => tenue !== undefined && tenue.jusqua <= now;
  return Object.values(portees).some(echue)
    ? Object.fromEntries(Object.entries(portees).map(([id, etat]) => { const { tenue: _echue, ...libre } = etat; return [id, echue(etat) ? libre : etat]; }))
    : portees;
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

/** Ce qui dit les jauges d'un combattant : ses Groupes, et le véhicule qu'il est (`vehicles.json`). */
type TenantDeJauge = PorteurDeGroupes & Pick<Combatant, 'creatureId'>;

/** Le combattant `c` tient-il `jauge` : celle d'un véhicule, s'il la déclare (`reserve`) ; une autre, hors celle d'un personnage pour un véhicule, si sa règle l'ouvre et que nul
 *  Groupe ou l'un des siens se la réserve. EW 18 l.7-15 */
export const tientLaJauge = (c: TenantDeJauge, jauge: Jauge, cat: Catalogue): boolean => {
  const vehicule = entreeDe('vehicles', c.creatureId, cat);
  if (jauge.porteur === 'vehicule') return vehicule?.reserve?.id === jauge.id;
  if (vehicule && jauge.porteur === 'personnage') return false;
  if (!ouvertParSaRegle(jauge, cat)) return false;
  if (!jauge.onlyGroups) return true;
  const siens = groupesDe(c, cat);
  return jauge.onlyGroups.some((g) => groupMatch(g, siens, cat));
};

/** Les jauges de personnage et de véhicule que tient le combattant `c` (`tientLaJauge`). */
export const jaugesTenues = (c: TenantDeJauge, cat: Catalogue): Jauge[] => [...jaugesDuPorteur('personnage', cat), ...jaugesDuPorteur('vehicule', cat)].filter((j) => tientLaJauge(c, j, cat));

/** La plage sûre de la `jauge` que tient le véhicule `coque`, son maximum varié par ses passives `jaugeSurete` ; `undefined` d'une
 *  jauge sans plage. EW 17 l.28 ; EW 18 l.11-15 */
export function sureteDe(coque: Combatant, jauge: Jauge, cat: Catalogue): { min: number; max: number } | undefined {
  const { surete } = jauge;
  return surete && { min: surete.min, max: [...opsDuPorteur(coque, 'jaugeSurete', cat), ...navalPassiveOps(hullNavalTraits(coque, cat), cat)].reduce((max, o) => (o.op === 'jaugeSurete' && o.jauge.id === jauge.id ? max + o.amount : max), surete.max) };
}

/** Les jauges d'un `porteur` qui naît à `now` : ses jauges à `cadence`, à leur base, leur première période ouverte. */
export function jaugesNeuves(porteur: Jauge['porteur'], now: number, cat: Catalogue): JaugesPortees {
  return Object.fromEntries(jaugesDuPorteur(porteur, cat).filter((j) => j.cadence).map((j) => [j.id, etatNeuf(j, now)]));
}

/** Le palier de `jauge` au `score`, s'il en a. MDG 74 l.56-71 */
export const palierDeLaJauge = (jauge: Jauge, score: number): PalierDeJauge | undefined => (jauge.paliers ? findTableEntry(tableOuverte(jauge.paliers), score) : undefined);

/** Les effets passifs que `palier` donne à un porteur d'âge `age`, ceux de la première tranche sans âge. HEPG 16 l.56-74 */
export const passifsDuPalier = ({ passive, parAge }: PalierDeJauge, age?: number): readonly OpPassive[] =>
  (parAge ? findTableEntry(tableOuverte(parAge), age ?? Number.NEGATIVE_INFINITY).passive : passive ?? []);

/** Le palier de `jauge` qu'atteint un score passé d'`avant` à `apres`, quand il change. */
export function palierAtteint(jauge: Jauge, avant: number, apres: number): PalierDeJauge | undefined {
  const palier = palierDeLaJauge(jauge, apres);
  return palier && palier.id !== palierDeLaJauge(jauge, avant)?.id ? palier : undefined;
}

/** Les paliers que tiennent les jauges d'un `porteur`, chacune à son score courant parmi `portees`. */
const paliersTenus = (porteur: Jauge['porteur'], portees: JaugesPortees | undefined, cat: Catalogue): PalierDeJauge[] =>
  jaugesDuPorteur(porteur, cat).flatMap((j) => palierDeLaJauge(j, scoreLu(etatDeLaJauge(portees, j))) ?? []);

/** Les effets passifs des paliers que tient un `porteur`. MDG 74 l.56-71 */
export const passifsDesJauges = (porteur: Jauge['porteur'], portees: JaugesPortees | undefined, cat: Catalogue): OpPassive[] =>
  paliersTenus(porteur, portees, cat).flatMap((p) => passifsDuPalier(p));

/** Les effets passifs que les paliers tenus par un `porteur` donnent aux titulaires de rôles, par id de rôle, au nom du
 *  palier et de sa jauge. MDG 74 l.56-71 */
export function passifsDesRoles(porteur: Jauge['porteur'], portees: JaugesPortees | undefined, cat: Catalogue): Map<string, PassiveMod[]> {
  const parRole = new Map<string, PassiveMod[]>();
  for (const jauge of jaugesDuPorteur(porteur, cat)) {
    const palier = palierDeLaJauge(jauge, scoreLu(etatDeLaJauge(portees, jauge)));
    for (const { role, passive } of palier?.parRole ?? [])
      parRole.set(role.id, [...(parRole.get(role.id) ?? []), ...structuredClone(passive).map((op) => ({ op, src: { category: 'jauges', id: jauge.id } as const, label: palier!.label }))]);
  }
  return parRole;
}

/** Les effets passifs des paliers que tiennent les jauges `jauges`, celles posées parmi `portees`, chacun au nom de son palier. */
const passifsDesJaugesPosees = (jauges: readonly Jauge[], portees: JaugesPortees, age?: number): PassiveMod[] =>
  jauges.flatMap((jauge) => {
    const palier = portees[jauge.id] && palierDeLaJauge(jauge, portees[jauge.id].score);
    return palier ? passifsDuPalier(palier, age).map((op) => ({ op, src: { category: 'jauges', id: jauge.id } as const, label: palier.label })) : [];
  });

/** Les effets passifs des paliers que tiennent les jauges posées sur un personnage, chacun au nom de son palier. */
export const passifsDesJaugesDuPersonnage = (c: PorteurDeGroupes & Pick<Combatant, 'jauges' | 'details'>, cat: Catalogue): PassiveMod[] =>
  (c.jauges ? passifsDesJaugesPosees(jaugesDuPorteur('personnage', cat).filter((j) => tientLaJauge(c, j, cat)), c.jauges, c.details?.age).map((m) => ({ ...m, kind: 'intrinseque' })) : []);

/** Les effets passifs que les jauges de campagne `portees` d'une compagnie donnent à ses membres. EER 007 l.226-240 */
export const passifsDesJaugesDeCampagne = (portees: JaugesPortees, cat: Catalogue): PassiveMod[] =>
  passifsDesJaugesPosees(jaugesDuPorteur('campagne', cat), portees);

/** Le palier `palier` de `jauge` se dit-il au joueur : celui d'une jauge de campagne, s'il change quelque chose. MyEdO/game#7486 */
export const palierSeDit = (jauge: Jauge, palier: PalierDeJauge): boolean => jauge.porteur !== 'campagne' || !!palier.passive;

/** Les jauges de campagne posées parmi `portees` dont le palier se dit au joueur (`palierSeDit`), leur palier et ses effets. EER 007 l.226-240 */
export const jaugesDeCampagneDites = (portees: JaugesPortees, cat: Catalogue): { jauge: Jauge; palier: PalierDeJauge; effets: readonly OpPassive[] }[] =>
  jaugesDuPorteur('campagne', cat).flatMap((jauge) => {
    const palier = portees[jauge.id] && palierDeLaJauge(jauge, portees[jauge.id].score);
    return palier && palierSeDit(jauge, palier) ? [{ jauge, palier, effets: passifsDuPalier(palier) }] : [];
  });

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

/** Les dés que le compte de `facteur` demande sur `etat`, s'il en lance un (`compterLeFacteur`). MDG 74 l.13 ; MDG 79 l.7 */
export const deDuFacteur = (etat: EtatDeJauge, jauge: Jauge, facteur: FacteurDeJauge): DiceSpec | undefined =>
  (jauge.cadence || !facteur.effet.dice.n || dejaCompte(etat, jauge, facteur.id) ? undefined : facteur.effet.dice);

/** Ce que rend le compte d'un facteur : l'état d'après, et sa variation, ou sa note au prochain recalcul, ou pourquoi il reste
 *  sans objet. */
export type CompteDuFacteur = { etat: EtatDeJauge } & ({ delta: number } | { note: true } | { sansObjet: 'dejaCompte' | 'depasse' });

/** `etat` sans ses facteurs notés parmi `ids`. MDG 74 l.26, l.36 */
export function oublierLesFacteurs({ notes = [], ...etat }: EtatDeJauge, ids: readonly string[]): EtatDeJauge {
  const reste = notes.filter((id) => !ids.includes(id));
  return reste.length ? { ...etat, notes: reste } : etat;
}

/** Note `facteur` au prochain recalcul de `jauge`, à la place de celui de son `groupe`. MDG 74 l.13 */
export function noterLeFacteur(etat: EtatDeJauge, jauge: Jauge, facteur: FacteurDeJauge): EtatDeJauge {
  const { groupe } = facteur;
  const autres = (etat.notes ?? []).filter((id) => id !== facteur.id && (groupe === undefined || jauge.facteurs.find((f) => f.id === id)?.groupe !== groupe));
  return { ...etat, notes: [...autres, facteur.id] };
}

/** Le facteur `id` a-t-il déjà sa note au prochain recalcul de `jauge`, ou déjà compté sur une jauge `once` ? */
export const dejaCompte = (etat: EtatDeJauge, jauge: Jauge, id: string): boolean =>
  (jauge.cadence ? !!etat.notes?.includes(id) : !!jauge.once && etat.appliques?.[id] !== undefined);

/** Compte le facteur `facteur` de `jauge` sur `etat` : noté au prochain recalcul d'une jauge à `cadence`, sinon son effet
 *  aux dés que rend `lancer`. MDG 74 l.13 ; MDG 79 l.7 */
export function compterLeFacteur(etat: EtatDeJauge, jauge: Jauge, facteur: FacteurDeJauge, lancer: (de: DiceSpec) => number): CompteDuFacteur {
  if (dejaCompte(etat, jauge, facteur.id)) return { etat, sansObjet: 'dejaCompte' };
  if (jauge.cadence) return { etat: noterLeFacteur(etat, jauge, facteur), note: true };
  if (!jauge.once) return varier(etat, jauge, totalSigne(facteur.effet, lancer));
  const deja = etat.appliques ?? {};
  const obtenu = totalSigne(facteur.effet, lancer);
  const duGroupe = facteur.groupe === undefined ? []
    : jauge.facteurs.flatMap((f) => (f.groupe === facteur.groupe && deja[f.id] !== undefined ? [deja[f.id]] : []));
  const apres = varier({ ...etat, appliques: { ...deja, [facteur.id]: obtenu } }, jauge, duGroupe.length ? Math.max(0, obtenu - Math.max(...duGroupe)) : obtenu);
  return duGroupe.length && !apres.delta ? { etat: apres.etat, sansObjet: 'depasse' } : apres;
}

/** Retire de `etat` l'effet obtenu du `facteur` compté d'une jauge `once`, qui peut de nouveau compter. SWC 03 l.410 ; HEPG 46 l.83 */
export function decompterLeFacteur(etat: EtatDeJauge, jauge: Jauge, facteur: FacteurDeJauge): { etat: EtatDeJauge; delta: number } {
  const { [facteur.id]: obtenu = 0, ...reste } = etat.appliques ?? {};
  return varier({ ...etat, appliques: reste }, jauge, -obtenu);
}

/** Le recalcul ouvert d'une jauge à `cadence` : son état, notes vidées ; ses facteurs sans dé, chacun son effet et le score
 *  arrêté qu'atteint leur somme ; puis `acquis`, cette somme, et les facteurs dont l'effet se tire encore, dans l'ordre. */
export interface Recalcul {
  etat: EtatDeJauge;
  comptes: { facteur: FacteurDeJauge; delta: number; score: number }[];
  acquis: number;
  dus: FacteurDeJauge[];
}

/** Ouvre le recalcul de `jauge` à l'échéance `quand` : les facteurs `suscites` (ids), puis ceux qui sont notés, chacun une
 *  fois, un id hors de la jauge ignoré ; leur somme déplace le score une fois, au dernier dé s'il en est dû. MDG 74 l.13 */
export function recalculer(etat: EtatDeJauge, jauge: Jauge, suscites: readonly string[], quand: number): Recalcul {
  const { notes = [], ...reste } = etat;
  const facteurs = [...new Set([...suscites, ...notes])].flatMap((id) => jauge.facteurs.find((f) => f.id === id) ?? []);
  const dus = facteurs.filter((f) => f.effet.dice.n);
  let acquis = 0;
  const comptes = facteurs.filter((f) => !dus.includes(f)).map((facteur) => {
    const delta = totalSigne(facteur.effet, (de) => totalDuDe(de, 0));
    acquis += delta;
    return { facteur, delta, score: deplacer(jauge, etat.score, acquis) };
  });
  return { etat: { ...reste, score: deplacer(jauge, etat.score, dus.length ? 0 : acquis), depuis: quand }, comptes, acquis, dus };
}

/** Un dé tombe au recalcul ouvert de `jauge` : le score qu'atteint `somme`, les effets comptés jusqu'à lui, et l'état
 *  d'après, que seul le `dernier` déplace. MDG 74 l.13 */
export function tomberAuRecalcul(etat: EtatDeJauge, jauge: Jauge, somme: number, dernier: boolean): { etat: EtatDeJauge; score: number } {
  const score = deplacer(jauge, etat.score, somme);
  return { etat: dernier ? { ...etat, score } : etat, score };
}

/** Un `Recalcul` de `jauge`, partie du score `avant`. */
export type RecalculDeJauge = Recalcul & { jauge: Jauge; avant: number };

/** Les échéances de `jauge` franchies jusqu'à `now`, depuis le dernier recalcul d'`etat`. */
export const echeancesDeLaJauge = (etat: EtatDeJauge, jauge: Jauge, now: number, cat: Catalogue): number[] =>
  (jauge.cadence ? echeancesFranchies(etat.depuis ?? now, now, jauge.cadence, undefined, cat) : []);

/** Ouvre le recalcul des jauges `jauges` posées parmi `portees` à chacune de leurs `echeances` jusqu'à `now`, celles de leur
 *  `cadence` par défaut : les jauges d'après, et chaque recalcul. */
export function reglerLesJauges(
  jauges: readonly Jauge[], portees: JaugesPortees, now: number, cat: Catalogue, echeances: typeof echeancesDeLaJauge = echeancesDeLaJauge,
): { portees: JaugesPortees; recalculs: RecalculDeJauge[] } {
  const courantes = { ...portees };
  const recalculs = jauges.filter((j) => portees[j.id]).flatMap((jauge) => {
    courantes[jauge.id] = ouvrirSaPeriode(portees[jauge.id], jauge, now);
    return echeances(courantes[jauge.id], jauge, now, cat).map((quand) => {
      const { score: avant } = courantes[jauge.id];
      const recalcul = recalculer(courantes[jauge.id], jauge, [], quand);
      courantes[jauge.id] = recalcul.etat;
      return { ...recalcul, jauge, avant };
    });
  });
  return { portees: courantes, recalculs };
}

/** Un facteur compté sur une jauge, et ce qu'il lui a fait. */
export interface FacteurCompte { readonly facteur: string; readonly effet: number }

/** Compte la jauge `jauge` d'état `avant` à chacune de ses échéances échues à `now`, aux dés que rend `lancer` : à chacune, les facteurs (ids) que `suscites` ajoute aux facteurs notés, puis
 *  `arreter` sur le score atteint. L'état d'après, et les facteurs comptés, du plus récent au plus ancien. PUR. */
export function compterAuxEcheances(
  jauge: Jauge, avant: EtatDeJauge, now: number, suscites: (etat: EtatDeJauge) => readonly string[], lancer: (de: DiceSpec) => number, cat: Catalogue,
  arreter: (score: number, etat: EtatDeJauge) => number = (score) => score,
): { etat: EtatDeJauge; comptes: FacteurCompte[] } {
  return echeancesDeLaJauge(avant, jauge, now, cat).reduce<{ etat: EtatDeJauge; comptes: FacteurCompte[] }>(({ etat, comptes }, quand) => {
    const recalcul = recalculer(etat, jauge, suscites(etat), quand);
    if (!recalcul.dus.length) return { etat: recalcul.etat, comptes };
    const effets = recalcul.dus.map((f) => ({ facteur: f.id, effet: totalSigne(f.effet, lancer) }));
    const somme = effets.reduce((n, e) => n + e.effet, recalcul.acquis);
    const tombe = tomberAuRecalcul(recalcul.etat, jauge, somme, true).etat;
    return { etat: { ...tombe, score: arreter(tombe.score, etat) }, comptes: [...effets, ...comptes] };
  }, { etat: avant, comptes: [] });
}
