/**
 * LES REGISTRES DU BORD : qui est à bord du navire de campagne sans fiche gardée, les inscrits de l'équipage
 * (`REGISTRES_DU_BORD`) et la troupe du groupe, chacun à son poste, et la fiche qu'il a en jeu. MDG 77 l.11-20
 */
import { poserLesBlessures } from '../engine/characteristics';
import type { BattleState } from './etatDeBataille';
import type { Combatant } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memeSpecialisation, type RefDesignee } from '../data/schemas/grammaire/ref';
import { ajouterAuRoster, type CrewHireATerme } from '../engine/crewMorale';
import type { DiceSpec, SourceDeDes } from '../engine/dice';
import type { PorteurDeFiche } from '../engine/statblock';
import {
  REGISTRES_DU_BORD,
  type CampaignVessel,
  type Compagnie,
  type Jeu,
  type PosteDInscrit,
  type PosteDuBord,
  type RegistreDuBord,
} from './etat';
import { avecLeBlesse, nombreDHommes, POSTES_DU_LIEU, troupesDe } from '../engine/effectifs';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { augmenterLaCompetence } from '../engine/character';
import { catalogueDu } from '../engine/catalogueDu';
import type { Get, Set as SetFn } from './flowTypes';
import { changerLaCompagnie, compagnieParId } from './compagnies';
import { garanti } from '../lib/garanti';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import type { CatalogueDeLaPartie, JeuDuNoyau } from './machinerieDuNoyau';
import { pnjSansCase } from './monde/spawn';

/** Les hommes en nombre de la compagnie du groupe (`Compagnie.effectif`), qui embarquent avec lui. MyEdO/game#7672 */
export const troupeDuGroupe = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>): Compagnie['effectif'] => compagnieParId(s, s.compagnieDuGroupe)?.effectif;

/** Les gens à bord du navire de campagne : les héros vivants, les inscrits aux registres du bord (`nombreDInscrits`), et la
 *  troupe du groupe (`troupeDuGroupe`), qui y prend place, mange et prête ses bras sans être inscrite. L'équipage et la troupe
 *  mangent la cale le jour (`consumeCrewProvisions`), les héros à leur entretien (`runDailyUpkeep`). PUR.
 *  MDG 54 l.21 ; MDG 72 l.7, MDG 76 l.5, MDG 77 l.5, l.11-20 */
export function shipboardSouls(s: Pick<JeuDuNoyau, 'party' | 'vessel' | 'compagnies' | 'compagnieDuGroupe'>): { heroes: number; crew: number; troupe: number; total: number } {
  const heroes = s.party.filter((h) => !h.dead).length;
  const crew = s.vessel ? nombreDInscrits(s.vessel) : 0;
  const troupe = s.vessel ? nombreDHommes(troupeDuGroupe(s)) : 0;
  return { heroes, crew, troupe, total: heroes + crew + troupe };
}

/** Les postes du bord dans leur ordre : les registres de l'équipage par rôle (`REGISTRES_DU_BORD`), chaque inscrit à son
 *  rôle. MDG 77 l.11-20 */
export const inscritsDuBord = (s: { vessel: Pick<CampaignVessel, RegistreDuBord> | null }) => REGISTRES_DU_BORD.flatMap((registre) => (s.vessel?.[registre] ?? []).map((h: CrewHireATerme) => ({ ...h, registre })));

/** Le nombre d'inscrits aux registres du bord. MDG 77 l.11-20 */
export const nombreDInscrits = (vessel: Pick<CampaignVessel, RegistreDuBord>): number => inscritsDuBord({ vessel }).reduce((n, h) => n + h.count, 0);

/** Le dé qui désigne `k` marins perdus parmi les inscrits (`postesPerdus`) ; `undefined` quand il n'y a rien à départager.
 *  MDG 79 l.81, l.164 */
export function deDesPostesPerdus(s: Pick<Jeu, 'vessel'>, k: number): DiceSpec | undefined {
  const postes = inscritsDuBord(s).filter((h) => h.count > 0);
  const n = postes.reduce((total, h) => total + h.count, 0);
  return k > 0 && k < n && postes.length > 1 ? { n: 1, sides: n } : undefined;
}

/** Les `k` rangs distincts que la `face` d'un dé à `n` faces désigne parmi `n`, à intervalle égal depuis elle ; tous quand `k` les
 *  vaut. PUR. */
export function rangsTires(n: number, k: number, face = 1): number[] {
  const tires = Math.min(k, n);
  return Array.from({ length: tires }, (_, j) => (face - 1 + Math.floor((j * n) / tires)) % n);
}

/** Les postes des `k` marins perdus que désigne la `face` du dé (`deDesPostesPerdus`), dans l'ordre
 *  des registres (`rangsTires`), chaque inscrit à la même chance. MDG 79 l.81, l.164 */
export function postesPerdus(s: Pick<Jeu, 'vessel'>, k: number, face = 1): PosteDInscrit[] {
  return rangsTires(s.vessel ? nombreDInscrits(s.vessel) : 0, k, face).map((i) => posteDeLInscrit(s, i));
}

/** Le poste d'indice `i` parmi les inscrits aux registres dans leur ordre, chaque inscrit un poste, les blessés d'une ligne devant. MDG 77 l.11-20 */
export function posteDeLInscrit(s: { vessel: Pick<CampaignVessel, RegistreDuBord> | null }, i: number): PosteDInscrit {
  let reste = i;
  for (const h of inscritsDuBord(s)) {
    if (reste < h.count) return { role: h.role, registre: h.registre, ...(h.jusqua === undefined ? {} : { jusqua: h.jusqua }), ...blessureAuRang(h.blessures, reste) };
    reste -= h.count;
  }
  return garanti<PosteDInscrit>(undefined, i, 'poste du bord');
}

/** Le membre du bord sans fiche d'indice `i` : les inscrits (`posteDeLInscrit`), puis les hommes de la troupe du groupe.
 *  MDG 72 l.11, MDG 77 l.11-20 */
export function posteDuMembre(s: Pick<Jeu, 'vessel' | 'compagnies' | 'compagnieDuGroupe'>, i: number): PosteDuBord {
  let reste = i - (s.vessel ? nombreDInscrits(s.vessel) : 0);
  if (reste < 0) return posteDeLInscrit(s, i);
  const troupe = troupeDuGroupe(s);
  for (const { nombre, ...homme } of troupesDe(troupe)) {
    if (reste < nombre) return { homme: { ...homme, ...blessureAuRang(troupe?.[homme.poste]?.find((x) => x.id === homme.id)?.blessures, reste) } };
    reste -= nombre;
  }
  return garanti<PosteDuBord>(undefined, i, 'membre de la troupe à bord');
}

/** Ce qu'il reste de Blessures à qui tient le rang `i` d'une ligne, ses blessés devant. */
const blessureAuRang = (blessures: readonly number[] | undefined, i: number): { blessure?: number } =>
  (blessures && i < blessures.length ? { blessure: blessures[i] } : {});

/** Ce qu'il reste de Blessures au membre du bord au `poste`, `undefined` quand aucune ne lui manque. */
export const blessureDuMembre = (poste: PosteDuBord): number | undefined => ('homme' in poste ? poste.homme : poste).blessure;

/** Ce que lit le registre des gens du bord : le navire, la troupe du groupe, et ceux que la bataille tient déjà. */
export type EtatDuBord = Pick<Jeu, 'vessel' | 'compagnies' | 'compagnieDuGroupe'> & { battle?: Pick<BattleState, 'gensDuBord'> | null };

/** La Compétence enseignée à l'équipage, et les DR du Commandement une fois tombés. MDG 80 l.33 */
export interface FormationDEquipage { competence: { id: string; spec?: string }; dr?: number }

/** Un membre du bord sans fiche gardée : son poste, et l'id sous lequel sa fiche et son entité se jouent. */
export interface MembreEmbarque { id: string; poste: PosteDuBord }

const RACINE_DU_BORD = 'bord/';

/** L'id `id` est-il celui d'un membre du bord sans fiche gardée (`gensDuBord`) ? */
export const estDuBord = (id: string): boolean => id.startsWith(RACINE_DU_BORD);

/** La ligne du registre où compte qui tient `poste`. */
const ligneDuPoste = (poste: PosteDuBord): string => ('homme' in poste
  ? `${RACINE_DU_BORD}troupe/${poste.homme.poste}/${poste.homme.id}`
  : `${RACINE_DU_BORD}${poste.registre}/${poste.role}${poste.jusqua === undefined ? '' : `/${poste.jusqua}`}`);

const embarquesDe = (s: EtatDuBord): readonly MembreEmbarque[] => {
  const engages = Object.entries(s.battle?.gensDuBord ?? {});
  const auCombat = engages.map(([, poste]) => poste), pris = new Set(engages.map(([id]) => id));
  const rangs = new Map<string, number>();
  const compte = (s.vessel ? nombreDInscrits(s.vessel) : 0) + nombreDHommes(s.vessel ? troupeDuGroupe(s) : undefined);
  return Array.from({ length: compte }, (_, i) => posteDuMembre(s, i)).flatMap((poste) => {
    const ligne = ligneDuPoste(poste);
    const engage = auCombat.findIndex((p) => ligneDuPoste(p) === ligne && blessureDuMembre(p) === blessureDuMembre(poste));
    if (engage >= 0) { auCombat.splice(engage, 1); return []; }
    let rang = rangs.get(ligne) ?? 0;
    while (pris.has(`${ligne}/${rang}`)) rang++;
    rangs.set(ligne, rang + 1);
    return [{ id: `${ligne}/${rang}`, poste }];
  });
};
const retenirLesEmbarques = memoParIdentiteEtDeps<CampaignVessel, readonly MembreEmbarque[]>();

/** LES GENS DU BORD sans fiche gardée : les inscrits et la troupe du groupe, chacun à son poste sous un id que sa ligne et son
 *  rang donnent, hors de ceux qui se battent (`BattleState.gensDuBord`), retranchés à l'état où ils y sont entrés.
 *  MDG 77 l.11-20 */
export const gensDuBord = (s: EtatDuBord): readonly MembreEmbarque[] =>
  (s.vessel ? retenirLesEmbarques(s.vessel, [s.compagnies, s.compagnieDuGroupe, s.battle?.gensDuBord], () => embarquesDe(s)) : []);

/** Tous les gens du bord sans fiche gardée, ceux qui se battent d'abord, au poste où ils y sont entrés. */
export const tousLesGensDuBord = (s: EtatDuBord): readonly MembreEmbarque[] =>
  [...Object.entries(s.battle?.gensDuBord ?? {}).map(([id, poste]) => ({ id, poste })), ...gensDuBord(s)];

/** Le poste du membre du bord `id` : celui de son entrée en bataille quand il se bat, sinon celui de `gensDuBord`. */
export const posteDuBord = (s: EtatDuBord, id: string): PosteDuBord | undefined =>
  s.battle?.gensDuBord?.[id] ?? gensDuBord(s).find((m) => m.id === id)?.poste;

/** L'id de la scène du navire `vessel`, où le groupe se tient en route avec les gens de son bord. */
export const idDeLaSceneDuBord = (vessel: Pick<CampaignVessel, 'uid'>): string => `${RACINE_DU_BORD}${vessel.uid}`;

/** La scène `id` est-elle celle du navire de campagne ? */
export const estLaSceneDuBord = (s: Pick<Jeu, 'vessel'>, id: string | undefined): boolean => !!s.vessel && id === idDeLaSceneDuBord(s.vessel);

/** L'id de la scène où l'on aborde la coque `uid` en route, construite à chaque abordage (`abordage.ts`). */
export const idDeLaSceneDAbordage = (uid: string): string => `abordage/${uid}`;

/** La scène `id` est-elle celle où l'on aborde le navire de campagne ? */
export const estLaSceneDAbordage = (s: Pick<Jeu, 'vessel'>, id: string | undefined): boolean => !!s.vessel && id === idDeLaSceneDAbordage(s.vessel.uid);

/** Les postes des membres du bord sans fiche en jeu (`gensDuBord`). MDG 77 l.11-20 */
export const membresSansFiche = (s: EtatDuBord): PosteDuBord[] => gensDuBord(s).map(({ poste }) => poste);

/** Ceux d'entre eux que les Éclats peuvent atteindre, ceux à 0 Blessure exceptés (`exposedCrew`). MDG 68 l.20, MDG 70 l.17 */
export const membresExposes = (s: EtatDuBord): MembreEmbarque[] => gensDuBord(s).filter(({ poste }) => blessureDuMembre(poste) !== 0);

/** Ce qu'il reste de Blessures à chaque blessé des inscrits et de la troupe du groupe. */
export const blessuresDuBord = (s: Pick<Jeu, 'vessel' | 'compagnies' | 'compagnieDuGroupe'>): number[] => {
  const troupe = troupeDuGroupe(s);
  return [...inscritsDuBord(s), ...POSTES_DU_LIEU.flatMap((p) => troupe?.[p] ?? [])].flatMap((l) => l.blessures ?? []);
};

export function modifierUnRegistre(
  vessel: CampaignVessel, { role: roleId, registre, jusqua, blessure }: PosteDInscrit, compte: number, entres?: readonly number[],
): CampaignVessel {
  return { ...vessel, [registre]: ajouterAuRoster(vessel[registre], roleId, compte, jusqua, { sorti: blessure, entres }).filter((h) => h.count > 0) };
}

/** Il reste `reste` Blessures au membre du bord au `poste`, `undefined` : aucune ne lui manque. LDB 18 l.292-294 */
export function noterLaBlessure(get: Get, set: SetFn, poste: PosteDuBord, reste: number | undefined): void {
  const { vessel, compagnieDuGroupe } = get();
  if ('homme' in poste) changerLaCompagnie(set, compagnieDuGroupe, (c) => ({ ...c, effectif: avecLeBlesse(c.effectif ?? {}, poste.homme, reste) }));
  else set({ vessel: modifierUnRegistre(garanti(vessel, poste.role, 'navire du blessé'), poste, 0, reste === undefined ? [] : [reste]) });
}

/** Le porteur de la fiche d'un membre du bord au `poste` : le profil de son rôle (`CrewRoleData.profil`), ou celui de l'homme
 *  de la troupe. MDG 77 l.22-96 */
export const porteurDuPoste = (poste: PosteDuBord, cat: Catalogue): PorteurDeFiche =>
  ({ ref: 'homme' in poste ? poste.homme.id : garanti(entreeDe('crewRoles', poste.role, cat), poste.role, 'rôle d’équipage').profil.id });

/** Le nom de qui tient `poste` : son rôle, ou le profil de l'homme de la troupe. MDG 77 l.11-20 */
export const nomDuPoste = (poste: PosteDuBord, cat: Catalogue): string => ('homme' in poste
  ? garanti(entreeDe('creatures', poste.homme.id, cat), poste.homme.id, 'profil d’un homme de la troupe')
  : garanti(entreeDe('crewRoles', poste.role, cat), poste.role, 'rôle d’équipage')).label;

/** Les Augmentations de `c` dans la Compétence `ref`, à sa Spécialisation. LDB 09 l.42 */
export const augmentationsEn = (c: Pick<Combatant, 'skills'>, ref: RefDesignee): number =>
  c.skills.find((k) => k.id === ref.id && memeSpecialisation(k.spec, ref.spec))?.advances ?? 0;

/** Les inscrits du bord, comptés par rôle. MDG 77 l.11-20 */
export function inscritsParRole(vessel: Pick<CampaignVessel, RegistreDuBord>): Map<string, number> {
  const parRole = new Map<string, number>();
  for (const { role, count } of inscritsDuBord({ vessel })) parRole.set(role, (parRole.get(role) ?? 0) + count);
  return parRole;
}

/** Le membre du bord au `poste` comme combattant, blessé comme son registre le dit, aux dés de `des`, en camp `pnj`, sans case, au profil de `porteurDuPoste` : un
 *  inscrit nommé par son rôle, la Navigation que son profil laisse au choix étant celle du navire, fort de ce que l'équipage a
 *  appris (`CampaignVessel.formation`) ; un homme de la troupe par son profil. MDG 77 l.22-96 ; MDG 80 l.33-37 */
export function membreDuBord(s: Pick<Jeu, 'vessel'> & Partial<CatalogueDeLaPartie>, poste: PosteDuBord, id: string, des: SourceDeDes): Combatant {
  const cat = catalogueDu(s);
  const navire = 'homme' in poste ? null : s.vessel;
  const membre = pnjSansCase(porteurDuPoste(poste, cat), id, nomDuPoste(poste, cat), des, cat, navire ? propulsionsDuNavire(navire.vehicleId, navire.upgrades, undefined, cat).map((p) => p.competence) : []);
  for (const { advances, plafond, ...skill } of navire?.formation ?? []) {
    const gain = Math.min(advances, plafond - augmentationsEn(membre, skill));
    if (gain > 0) augmenterLaCompetence(membre.skills, skill, gain, cat);
  }
  const { blessure } = 'homme' in poste ? poste.homme : poste;
  if (blessure !== undefined) poserLesBlessures(membre, { ...membre.wounds, current: Math.min(blessure, membre.wounds.max) });
  return membre;
}
