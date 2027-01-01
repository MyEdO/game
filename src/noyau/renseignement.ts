/**
 * CE QU'ON SAIT D'UNE GARNISON (MyEdO/game#7710) : les hommes en armes d'un lieu tels qu'on les a comptés, qu'on nous les a dits, ou que tout le
 * monde les répète (`gardesSues`). La même lecture sert la fiche d'un lieu, les ordres de l'IA et la diplomatie ; une bataille se joue aux
 * hommes qui y sont. Règle optionnelle `renseignement` ; éteinte, tout se lit au vrai. PUR. ADE II 28 l.46 ; EDOC 053 l.23-27
 */
import type { Id } from '../data/schemas/grammaire/ref';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex } from '../engine/clock';
import { nombreDHommes } from '../engine/effectifs';
import type { IdDeLieu } from '../lib/idDeLieu';
import { conditionCtxDe } from './bourseFlow';
import { compagnieParId } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import { ecrireAuLieu } from './etatsDesLieux';
import type { Get, Set as Ecrire } from './flowTypes';
import { gardeDuLieu, postesDeLaFaction, tenantEnPersonne } from './garde';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { moisPasse } from './politiques';
import { avecLesRumeurs, rumeursDe, type RumeurDeGarnison } from './rumeurs';
import { visiblePlaces } from './routesDuPlan';

/** La règle optionnelle du renseignement. */
export const REGLE_DU_RENSEIGNEMENT = 'renseignement';

/** Ce que valent un éclaireur et ce qu'on dit d'une garnison, à la fiche de leur règle. Valeurs maison. ADE II 28 l.21, l.46 */
export const eclaireursDuTour = (cat: Catalogue) => garanti(entreeDe('regles', 'eclaireurs-en-campagne', cat)?.eclaireursDuTour, 'eclaireurs-en-campagne', 'éclaireurs du tour');

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qu'on sait des hommes en armes d'un lieu : combien, à quel jour de campagne, et d'où on le tient. */
export interface GardeSue { readonly hommes: number; readonly jour: number; readonly dOu: 'vue' | 'dite' | 'notoire' }
/** Ce que sait quelqu'un de la garde d'un lieu ; `undefined` : rien. */
export type SaitDeLaGarde = (lieu: IdDeLieu) => GardeSue | undefined;
/** Qui regarde : les compagnies qui se disent tout, et leur faction. */
export interface Observateur { readonly compagnies: readonly Compagnie[]; readonly faction?: Id<'faction'> }

/** Joue-t-on ce que chacun sait des garnisons. PUR. */
export const seRenseigne = (s: Partial<CatalogueDeLaPartie>): boolean => regle(REGLE_DU_RENSEIGNEMENT, catalogueDu(s)) === true;

/** Les ids des lieux que la compagnie `porteur` connaît. PUR. */
export const lieuxConnus = (s: Jeu, porteur: IdDeCompagnie): ReadonlySet<IdDeLieu> =>
  new Set((s.worldMap ? visiblePlaces(s.worldMap, conditionCtxDe(s, porteur)) : []).map((p) => p.id));

/** `n` hommes comme on les répète : arrondis au premier chiffre, par le haut. Valeur maison. PUR. */
export function ordreDeGrandeur(n: number): number {
  const rang = 10 ** Math.max(0, String(n).length - 1);
  return Math.ceil(n / rang) * rang;
}

/** Les hommes en armes du lieu `lieu`. PUR. */
const hommesDeLaGarde = (s: EnJeu, lieu: IdDeLieu): number => nombreDHommes(gardeDuLieu(s, lieu)?.effectif);

/** L'observateur qu'est la compagnie `id`. PUR. */
export function observatrice(s: Jeu, id: IdDeCompagnie): Observateur {
  const c = compagnieParId(s, id);
  return { compagnies: c ? [c] : [], ...(c?.faction === undefined ? {} : { faction: c.faction }) };
}

/** L'une des compagnies `ids` a-t-elle un complice au lieu `lieu` (`EtatDesPostes.complices`). PUR. */
export const aUnComplice = (s: Pick<Jeu, 'postesDesLieux'>, lieu: IdDeLieu, ids: readonly IdDeCompagnie[]): boolean =>
  !!s.postesDesLieux[lieu]?.complices?.some((id) => ids.includes(id));

/** Ce que l'observateur `qui` sait de la garde de chaque lieu : au vrai où sa faction compte des hommes, où l'une de ses compagnies se tient, règne ou a un
 *  complice (`EtatDesPostes.complices`) ; ailleurs, le plus frais de ce qu'on lui en a dit ou qu'il en a vu (`RumeurDeGarnison`) et de ce que tout le monde répète du lieu
 *  (`EtatDesPostes.notoire`), s'il le connaît (`lieuxConnus` ; une faction sans compagnie connaît tout le pays). PUR. */
export function gardesSues(s: EnJeu, { compagnies, faction }: Observateur): SaitDeLaGarde {
  const jour = dayIndex(s.gameTime);
  const auVrai = !seRenseigne(s);
  const dites = new Map<IdDeLieu, RumeurDeGarnison>();
  const connus = new Set<IdDeLieu>();
  if (!auVrai) {
    for (const { id } of compagnies) {
      for (const r of rumeursDe(s, id)) if (r.genre === 'garnison' && r.jour >= (dites.get(r.lieu)?.jour ?? 0)) dites.set(r.lieu, r);
      for (const l of lieuxConnus(s, id)) connus.add(l);
    }
  }
  const voit = (lieu: IdDeLieu) => auVrai || postesDeLaFaction(s, faction, lieu).length > 0
    || compagnies.some((c) => c.position?.lieu === lieu || tenantEnPersonne(s, lieu, c)) || aUnComplice(s, lieu, compagnies.map((c) => c.id));
  return (lieu) => {
    if (voit(lieu)) return { hommes: hommesDeLaGarde(s, lieu), jour, dOu: 'vue' };
    const dite = dites.get(lieu);
    const notoire = compagnies.length && !connus.has(lieu) ? undefined : s.postesDesLieux[lieu]?.notoire ?? { ordre: ordreDeGrandeur(hommesDeLaGarde(s, lieu)), jour };
    if (dite && dite.jour >= (notoire?.jour ?? 0)) return { hommes: dite.hommes, jour: dite.jour, dOu: 'dite' };
    return notoire && { hommes: notoire.ordre, jour: notoire.jour, dOu: 'notoire' };
  };
}

/** Le groupe compte-t-il de ses yeux la garde de l'un des lieux `lieux`, qu'un fait du journal peut alors chiffrer. PUR. */
export function groupeVoitLaGarde(s: EnJeu, ...lieux: readonly (IdDeLieu | undefined)[]): boolean {
  const sait = gardesSues(s, observatrice(s, s.compagnieDuGroupe));
  return lieux.some((l) => l !== undefined && sait(l)?.dOu === 'vue');
}

/** `hommes` à une garnison changent-ils ce que `su` en dit (`partDUneNouvelle`). PUR. */
export function faitNouvelle(su: GardeSue | undefined, hommes: number, cat: Catalogue): boolean {
  const { num, den } = eclaireursDuTour(cat).partDUneNouvelle;
  return su === undefined || Math.abs(hommes - su.hommes) * den > su.hommes * num;
}

/** Ce qu'une rumeur peut faire croire d'une garnison de `hommes` hommes à qui la croyait de `su` : la même chose, dite vraie, ou l'un des mensonges
 *  (`partsDuMensonge`), aussi ronds. PUR. */
export function nombresDits(su: GardeSue, hommes: number, cat: Catalogue): { vrai: number; faux: number[] } {
  const vrai = ordreDeGrandeur(hommes);
  return { vrai, faux: [...new Set(eclaireursDuTour(cat).partsDuMensonge.map(({ num, den }) => ordreDeGrandeur(Math.round((su.hommes || hommes) * num / den))))].filter((n) => n !== vrai) };
}

/** Les garnisons du pays dont le bruit n'est pas venu jusqu'à la compagnie `porteur` : elle connaît le lieu sans en voir la garde, et le vrai y fait
 *  nouvelle (`faitNouvelle`). PUR. */
export function garnisonsAApprendre(s: EnJeu, porteur: IdDeCompagnie): { lieu: IdDeLieu; su: GardeSue; hommes: number }[] {
  if (!seRenseigne(s)) return [];
  const sait = gardesSues(s, observatrice(s, porteur));
  return (s.worldMap?.places ?? []).flatMap(({ id: lieu, effectif }) => {
    const su = effectif && sait(lieu);
    const hommes = su ? hommesDeLaGarde(s, lieu) : 0;
    return su && su.dOu !== 'vue' && faitNouvelle(su, ordreDeGrandeur(hommes), catalogueDu(s)) ? [{ lieu, su, hommes }] : [];
  });
}

/** Ce que retient chacun des garnisons au terme du tour : chaque compagnie, celle du lieu où elle se tient, et le pays, au premier tour puis
 *  à chaque mois nouveau, l'ordre de grandeur de toutes. Valeur maison. */
export function retenirLesGarnisons(get: Get, set: Ecrire): void {
  const s = get();
  if (!seRenseigne(s) || !s.worldMap) return;
  const comptes = new Map(s.worldMap.places.filter((p) => p.effectif).map((p) => [p.id, hommesDeLaGarde(s, p.id)]));
  const jour = dayIndex(s.gameTime);
  const vues = s.compagnies.flatMap(({ id: porteur, position }): RumeurDeGarnison[] => {
    const hommes = position ? comptes.get(position.lieu) : undefined;
    return position && hommes !== undefined ? [{ genre: 'garnison', porteur, neeA: position.lieu, jour, lieu: position.lieu, hommes, vue: true }] : [];
  });
  set((etat: Jeu) => ({ rumeurs: avecLesRumeurs(etat, vues) }));
  const nouveauMois = moisPasse(s);
  for (const [lieu, hommes] of comptes) {
    if (nouveauMois || !s.postesDesLieux[lieu]?.notoire) ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => ({ ...e, notoire: { ordre: ordreDeGrandeur(hommes), jour } }));
  }
}
