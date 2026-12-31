/**
 * LES CAMPS D'UNE BATAILLE ET LEURS BLOCS : les camps alliés se rangent en un bloc, sous le nom du premier d'entre eux dans
 * l'ordre de `CAMPS_ADVERSES` ; `neutre` est toujours seul. `BattleState.camps` en est la vérité ; `projeterLesBlocs` la pose
 * sur les combattants, où `campOf` la lit. MyEdO/game#5210 ; MyEdO/game#5275
 */
import { isOutOfAction } from '../engine/poseDesEtats';
import { adverseAuGroupe, bandeDe, CAMPS_ADVERSES, seCombattent, type Camp, type CampDeLaRencontre } from '../engine/relations';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IssueDuCamp } from '../engine/toucheResolue';
import type { CampDesigne } from '../engine/journal';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import { inBattleId } from './monde/combatants';
import type { EncounterDef } from './monde/scene';
import type { PertesDuMembre } from './pendings/echeances';

type CampDeclare = NonNullable<EncounterDef['camps']>[number];
/** Ce qu'un camp a en propre dans la bataille : le bloc où il se bat, sous un autre nom que le sien, et ce que la rencontre lui
 *  donne. */
export type CampDeBataille = Omit<CampDeclare, 'camp' | 'avec'> & { bloc?: CampDeLaRencontre };

type PorteLesCamps = Pick<BattleState, 'camps'>;

/** Le bloc où se bat `camp`. */
export const blocDuCamp = <C extends Camp>({ camps }: PorteLesCamps, camp: C): C | CampDeLaRencontre => (camp === 'neutre' ? camp : camps?.[camp as CampDeLaRencontre]?.bloc ?? camp);

/** Les camps alliés du bloc `bloc`. */
export const campsDuBloc = (battle: PorteLesCamps, bloc: Camp): CampDeLaRencontre[] => CAMPS_ADVERSES.filter((camp) => blocDuCamp(battle, camp) === bloc);

/** Le camp `camp` donne-t-il l'assaut d'une rencontre de siège (`EncounterDef.siege`) : son bloc s'en prend (`seCombattent`) à celui du camp en face de
 *  l'assaillant qu'elle nomme, `siege`, et n'est pas neutre. PUR. MyEdO/game#5210 */
export const assautDuCamp = (battle: PorteLesCamps, siege: NonNullable<BattleState['siege']>, camp: Camp): boolean =>
  camp !== 'neutre' && seCombattent(blocDuCamp(battle, camp), blocDuCamp(battle, siege === 'groupe' ? 'ennemis' : 'groupe'));

/** Les blocs de `camps`, dans leur ordre. */
export const blocsDe = (battle: PorteLesCamps, camps: readonly CampDeLaRencontre[] = CAMPS_ADVERSES): CampDeLaRencontre[] => [...new Set(camps.map((camp) => blocDuCamp(battle, camp)))];

/** Les blocs qui se battent contre celui du groupe, dans leur ordre. */
export const blocsAdverses = (battle: PorteLesCamps): CampDeLaRencontre[] => blocsDe(battle).filter(adverseAuGroupe);

/** Les camps dont un combattant a pris part à `battle`, le groupe toujours, dans leur ordre. */
export const campsPresents = ({ combatants }: { combatants: readonly Combatant[] }): CampDeLaRencontre[] =>
  CAMPS_ADVERSES.filter((camp) => camp === 'groupe' || combatants.some((c) => c.camp === camp && !c.inert));

/** Le camp `camp` et le nom que la rencontre lui donne. */
export const campDesigne = ({ camps }: PorteLesCamps, camp: CampDeLaRencontre): CampDesigne => {
  const nom = camps?.[camp]?.label;
  return { camp, ...(nom ? { nom } : {}) };
};

/** Les combattants `ids` de `battle`. */
export const enBataille = (battle: BattleState, ids: readonly string[] = []): Combatant[] => ids.flatMap((id) => inBattleId(battle, id) ?? []);

/** Les membres de la bande `camp`, figée à l'ouverture du combat. */
export const membresDe = (battle: BattleState, camp: Camp): Combatant[] => enBataille(battle, battle.bandes?.[camp]?.effectif);

/** Les membres de la bande `camp` encore au combat, et de son camp. */
export const deboutDeLaBande = (battle: BattleState, camp: Camp, cat: Catalogue): Combatant[] =>
  membresDe(battle, camp).filter((c) => !isOutOfAction(c, cat) && bandeDe(c) === camp);

/** Les marins de la bande `camp` que ses coques gardent pour l'abordage. MDG 79 l.62, l.68 */
export const marinsEnReserve = (battle: BattleState, camp: Camp): number =>
  battle.combatants.reduce((n, c) => n + (bandeDe(c) === camp ? c.reserveDAbordage?.restant ?? 0 : 0), 0);

/** La part de la bande `camp` encore au combat, en pour cent, ses renforts entrés et ses marins en réserve comptés ; `undefined` sans
 *  bande. MyEdO/game#5275 */
export function forceDuCamp(battle: BattleState, camp: Camp, cat: Catalogue): number | undefined {
  const effectif = battle.bandes?.[camp]?.effectif.length, reserve = marinsEnReserve(battle, camp);
  return effectif ? (deboutDeLaBande(battle, camp, cat).length + reserve) * 100 / (effectif + reserve) : undefined;
}

/** `camps`, où `camp` quitte son bloc, puis rejoint celui de `avec`, ou se bat seul. PUR. MyEdO/game#5275 */
export function rangerLeCamp(camps: NonNullable<BattleState['camps']>, camp: CampDeLaRencontre, avec?: CampDeLaRencontre): NonNullable<BattleState['camps']> {
  const rejoint = avec && blocDuCamp({ camps }, avec);
  const cle = (c: CampDeLaRencontre): string => (c === camp ? (rejoint && c !== avec ? rejoint : 'seul') : blocDuCamp({ camps }, c));
  return Object.fromEntries(CAMPS_ADVERSES.flatMap((c) => {
    const { bloc: _bloc, ...propre } = camps[c] ?? {};
    const bloc = CAMPS_ADVERSES.find((x) => cle(x) === cle(c))!;
    const neuf = { ...propre, ...(bloc === c ? {} : { bloc }) };
    return Object.keys(neuf).length ? [[c, neuf]] : [];
  }));
}

/** Les camps de `battle`, et ceux que la rencontre qui y entre déclare et qu'elle n'a pas encore, leurs alliances nouées
 *  (`avec`). PUR. */
export function campsALEntree(declares: readonly CampDeclare[], battle?: Pick<BattleState, 'camps' | 'combatants'>): NonNullable<BattleState['camps']> {
  const presents: readonly CampDeLaRencontre[] = battle ? campsPresents(battle) : [];
  const neufs = declares.filter(({ camp }) => !presents.includes(camp));
  return neufs.reduce((camps, { camp, avec }) => (avec ? rangerLeCamp(camps, camp, avec) : camps),
    { ...battle?.camps, ...Object.fromEntries(neufs.map(({ camp, avec: _avec, ...propre }) => [camp, propre])) });
}

/** Pose sur chaque combattant de `corps`, et sur l'allégeance qui le retourne, le bloc de son camp quand il porte un autre nom
 *  que lui ; l'ôte sinon. Lu par `campOf`. */
export function projeterLesBlocs(battle: PorteLesCamps, corps: readonly Combatant[]): void {
  const poser = (porteur: { camp: Camp; bloc?: Camp }): void => {
    const bloc = blocDuCamp(battle, porteur.camp);
    if (bloc === porteur.camp) delete porteur.bloc;
    else porteur.bloc = bloc;
  };
  for (const c of corps) {
    poser(c);
    for (const { allegeance } of c.activeEffects ?? []) if (allegeance) poser(allegeance);
  }
}

/** Le camp de nature (`Combatant.camp`) par les yeux de qui la bataille se voit : celui des combattants de `party`, `groupe` sans eux. PUR. MyEdO/game#6358 */
export function campDuGroupe({ battle, party }: Pick<BatailleEnVue, 'battle' | 'party'>): Camp {
  const engage = battle?.combatants.find((c) => party?.some((h) => h.id === c.id));
  return engage ? engage.camp : 'groupe';
}

/** La bataille et le groupe par les yeux de qui elle se voit. */
type BatailleEnVue = { party?: readonly Pick<Combatant, 'id'>[]; battle?: (Partial<Pick<BattleState, 'camps' | 'over' | 'pertes'>> & { combatants: Combatant[] }) | null };

/** Le bloc où se bat ce camp (`campDuGroupe`). PUR. MyEdO/game#5275 */
export const blocDuGroupe = (s: BatailleEnVue): Camp => blocDuCamp(s.battle ?? {}, campDuGroupe(s));

/** L'issue de la bataille finie, au camp par les yeux de qui elle se voit (`campDuGroupe`) ; `null` avant la fin. PUR. MyEdO/game#5210 */
export function issueEnVue(s: BatailleEnVue): IssueDuCamp | null {
  const over = s.battle?.over, camp = campDuGroupe(s);
  return over ? (camp === 'neutre' ? undefined : over[camp]) ?? over.groupe : null;
}

/** Les pertes de la bataille finie, au même camp ; aucune sans elles. PUR. #5742 */
export function pertesEnVue(s: BatailleEnVue): readonly PertesDuMembre[] {
  const camp = campDuGroupe(s);
  return (camp !== 'neutre' && s.battle?.pertes?.[camp]) || [];
}
