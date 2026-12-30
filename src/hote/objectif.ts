/**
 * L'OBJECTIF DE LA BATAILLE À L'ÉCRAN (MyEdO/game#5215) : son état pendant la bataille (`ligneDeLObjectif`, zone
 * `combat.tour`) et son bilan (`bilanDeLIssue`, zones du récit), des buts au sol que le noyau y lit
 * (`butsAuSol`), et le nom de son scénario. Rien pour une bataille sans but au sol ni scénario.
 */
import {
  actorIn,
  bandeDe,
  blocDuCamp,
  blocDuGroupe,
  blocsDe,
  butsAuSol,
  campDesigne,
  campDuGroupe,
  campOf,
  campsPresents,
  catalogueDu,
  issueEnVue,
  itemLabel,
  lieuxTenus,
  lotDeLObjet,
  objetsDuScenarioPortes,
  type ButAuSol,
  type Camp,
  type Catalogue,
  type ItemInstance,
  type Jeu,
} from '../noyau/index';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomEtNombre, t } from '../i18n';
import { ligne, type Ligne } from './elements';
import { nomDuBloc, nomDuCamp } from './nomDuCamp';
import { tableTotale } from '../lib/tableTotale';

type EtatEnBataille = Jeu & { readonly catalogue?: Catalogue };

/** Les comptes `comptes` de chaque bloc de la bataille, dits à celui du groupe (`blocDuGroupe`) : `nous`, les siens, et `eux`, ceux d'en
 *  face par `seul`, ou, à plusieurs, de chacun à son nom (`nomDuBloc`) ; `face` les rend nus. */
function nousEtEux(etat: Jeu, battle: NonNullable<Jeu['battle']>, comptes: ButAuSol['debout'], seul: 'ecran.objectif.eux' | 'ecran.objectif.desLeurs' = 'ecran.objectif.eux'): { nous: number; eux: string; face: number[] } {
  const siens = blocDuGroupe(etat);
  const autres = blocsDe(battle, campsPresents(battle)).filter((bloc) => bloc !== siens);
  const n = (bloc: Camp): number => (bloc === 'neutre' ? 0 : comptes[bloc] ?? 0);
  return {
    nous: n(siens), face: autres.map(n),
    eux: autres.length > 1 ? autres.map((bloc) => t('ecran.objectif.camp', { camp: nomDuBloc(battle, bloc), n: n(bloc) })).join(', ') : t(seul, { n: autres.length ? n(autres[0]) : 0 }),
  };
}

/** Un compte de lieux, à l'accord de son nombre. */
const lieux = (n: number): string => t(n > 1 ? 'ecran.objectif.lieux' : 'ecran.objectif.lieu', { n });

/** L'état des objets du scénario de la bataille : les lieux qui restent à fouiller, l'objet seul au sol ou chez son porteur,
 *  ou le compte de ceux au sol et de chaque camp. */
function etatDesObjets(etat: Jeu, battle: NonNullable<Jeu['battle']>, buts: readonly ButAuSol[], cat: Catalogue): string[] {
  const aFouiller = buts.filter((b) => b.aFouiller);
  if (aFouiller.length) return [t('ecran.objectif.aFouiller', { lieux: aFouiller.map((b) => b.nom!).join(', ') })];
  const auSol = buts.filter((b) => b.objet);
  const auFond = buts.reduce((n, b) => n + (b.fond ?? 0), 0);
  const portes = battle.combatants.flatMap((c) => objetsDuScenarioPortes(battle, c).map((objet) => ({ c, objet })));
  if (auSol.length + portes.length + auFond === 1 && !auFond) {
    const [seul] = portes;
    return [seul
      ? t('ecran.objectif.objetPorte', { objet: dataLabel(itemLabel(seul.objet, cat)), qui: dataLabel(seul.c.label) })
      : t('ecran.objectif.objetAuSol', { objet: auSol[0].nom! })];
  }
  const parBloc = tableTotale(blocsDe(battle), (bloc) => portes.filter(({ c }) => campOf(c) === bloc).length);
  const { nous, eux } = nousEtEux(etat, battle, parBloc);
  if (!battle.scenario?.objets.length) return [];
  return [auFond ? t('ecran.objectif.auFond', { fond: auFond, nous, eux }) : t('ecran.objectif.objets', { sol: auSol.length, nous, eux })];
}

/** L'état de la personne du scénario de la bataille : attachée, et le Round où elle meurt, au côté des siens ou d'un autre camp, ou seule. */
function etatDeLaPersonne(etat: Jeu, battle: NonNullable<Jeu['battle']>, buts: readonly ButAuSol[]): string[] {
  const but = buts.find((b) => b.personne);
  if (!but) return [];
  const { attacheePar } = but.personne!, qui = but.nom!;
  const guide = battle.scenario!.personne!.escorte ? actorIn(etat, battle.scenario!.personne!.escorte) : undefined;
  if (attacheePar) return [t('ecran.objectif.personne.attachee', { qui, round: battle.scenario!.personne!.lien!.auRound })];
  return [guide ? t(campOf(guide) === blocDuGroupe(etat) ? 'ecran.objectif.personne.avecVous' : 'ecran.objectif.personne.avecEux', { qui, guide: dataLabel(guide.label) }) : t('ecran.objectif.personne.seule', { qui })];
}

/** L'état des buts de la bataille : chaque arrivée et son compte, le lieu seul et ses deux comptes, ou les lieux tenus par
 *  chaque camp, et le dernier Round ; puis ses objets (`etatDesObjets`), dont l'arrivée se dit par leur porteur. */
function etatDesButs(etat: Jeu, battle: NonNullable<Jeu['battle']>, buts: readonly ButAuSol[], cat: Catalogue): string[] {
  const vc = battle.victoryCondition;
  if (vc?.type === 'tenirLesZones') {
    const [seul] = buts;
    const { nous, eux } = buts.length === 1 ? nousEtEux(etat, battle, seul.debout, 'ecran.objectif.desLeurs') : nousEtEux(etat, battle, lieuxTenus(buts));
    return [
      buts.length === 1
        ? t('ecran.objectif.lieuDispute', { lieu: seul.nom!, nous, eux })
        : t('ecran.objectif.lieuxTenus', { nous: lieux(nous), eux }),
      t('ecran.objectif.fin', { round: vc.auRound }),
    ];
  }
  return [
    ...buts.flatMap(({ arrivee, debout }) => {
      if (!arrivee || arrivee.avecLObjet || arrivee.avecLaPersonne) return [];
      const bloc = blocDuCamp(battle, arrivee.camp);
      const params = { n: debout[bloc] ?? 0, nombre: arrivee.nombre };
      if (bloc === blocDuGroupe(etat)) return [t('ecran.objectif.arriveeDuGroupe', params)];
      return [blocsDe(battle, campsPresents(battle)).length > 2 ? t('ecran.objectif.arriveeDUnCamp', { ...params, camp: nomDuCamp(campDesigne(battle, arrivee.camp)) }) : t('ecran.objectif.arriveeDesEnnemis', params)];
    }),
    ...etatDeLaPersonne(etat, battle, buts),
    ...etatDesObjets(etat, battle, buts, cat),
    ...(vc?.type === 'tenirLesObjets' ? [t('ecran.objectif.fin', { round: vc.auRound })] : []),
  ];
}

/** La phrase du scénario `scenario` au camp `camp`, ou que sa réserve est entrée (`renforce`). */
const phraseDuScenario = ({ annonce, renforce }: NonNullable<NonNullable<Jeu['battle']>['scenario']>, camp: Camp): string =>
  (renforce ? t(renforce === camp ? 'ecran.objectif.renfort.siens' : 'ecran.objectif.renfort.adverse') : garanti(camp === 'neutre' ? undefined : annonce[camp], camp, 'phrase du scénario'));

/** La ligne de l'objectif de la bataille de `etat` : le nom de son scénario, suivi de l'état de ses buts (`etatDesButs`) dès que
 *  quelqu'un est à l'un d'eux ou que le Round 1 est passé, ou de l'entrée de sa réserve ; son détail est la phrase de son camp (`campDuGroupe`). */
export function ligneDeLObjectif(etat: EtatEnBataille): Ligne[] {
  const { battle } = etat;
  if (!battle) return [];
  const cat = catalogueDu(etat);
  const buts = butsAuSol(etat, battle.victoryCondition, battle, etat.scene, cat);
  const dit = etatDesButs(etat, battle, buts, cat).join(' ');
  const { scenario } = battle;
  if (!scenario) return dit ? [ligne('objectif', dit)] : [];
  const aLOuverture = battle.round === 1 && buts.every(({ arrivee, debout }) => (arrivee ? !debout[blocDuCamp(battle, arrivee.camp)] : Object.values(debout).every((n) => !n)));
  const phrase = phraseDuScenario(scenario, campDuGroupe(etat));
  const nouvelle = aLOuverture || !dit ? scenario.renforce && phrase : dit;
  return [ligne('objectif', nouvelle ? t('ecran.objectif.scenario', { nom: scenario.label, etat: nouvelle }) : scenario.label, undefined, phrase)];
}

/** La ligne du dernier évènement survenu dans la bataille de `etat` (`BattleState.evenement`) : son nom, son icône, sa phrase en détail, en alerte le Round où il survient. */
export const ligneDeLEvenement = ({ battle }: Pick<Jeu, 'battle'>): Ligne[] =>
  (battle?.evenement ? [{ ...ligne('evenement', battle.evenement.label, battle.evenement.round === battle.round ? 'alerte' : undefined, battle.evenement.texte), icone: battle.evenement.icone }] : []);

/** Ce qui a fini la bataille de `etat` (`BattleState.raison`) ; `null` sans but au sol, avant la fin,
 *  ou à la fuite, que son titre dit. */
export function raisonDeLIssue(etat: Jeu): string | null {
  const { battle } = etat, over = issueEnVue(etat), raison = battle?.raison;
  if (!battle || !over || over === 'fuite' || !raison) return null;
  if (raison.genre !== 'lieux' && raison.genre !== 'butin') return t(`ecran.objectif.raison.${over}.${raison.genre}`);
  const { round, tenus } = raison;
  const { nous, eux, face } = nousEtEux(etat, battle, tenus);
  if (nous === Math.max(...face)) return t(`ecran.objectif.raison.${over}.egalite`, { round });
  return raison.genre === 'butin' ? t('ecran.objectif.raison.butin', { round, nous, eux }) : t('ecran.objectif.raison.lieux', { round, nous: lieux(nous), eux });
}

/** Les libellés de `objets`, chacun une fois, suivi de son compte. */
function comptes(objets: readonly ItemInstance[], cat: Catalogue): string {
  const parLibelle = new Map<string, number>();
  for (const libelle of objets.map((i) => dataLabel(itemLabel(i, cat)))) parLibelle.set(libelle, (parLibelle.get(libelle) ?? 0) + 1);
  return [...parLibelle].map(([nom, nombre]) => nomEtNombre({ nom, nombre })).join(', ');
}

/** Les objets du scénario que le groupe emporte de la bataille finie de `etat`, leur contenu compris. */
export function objetsEmportes(etat: EtatEnBataille): ItemInstance[] {
  const { battle } = etat;
  if (!battle?.over) return [];
  return battle.combatants.filter((c) => bandeDe(c) === campDuGroupe(etat))
    .flatMap((c) => objetsDuScenarioPortes(battle, c).flatMap(({ uid }) => lotDeLObjet(c.items!, uid)));
}

/** Ce que le groupe emporte des objets du scénario (`objetsEmportes`) ; `null` sans rien. */
function gainDuScenario(etat: EtatEnBataille): string | null {
  const lots = objetsEmportes(etat);
  return lots.length ? t('ecran.objectif.gain', { objets: comptes(lots, catalogueDu(etat)) }) : null;
}

/** Le bilan de la bataille finie de `etat` : ce qui l'a finie, puis ce que le groupe emporte de son scénario. */
export const bilanDeLIssue = (etat: EtatEnBataille): string[] =>
  [raisonDeLIssue(etat), gainDuScenario(etat)].filter((x) => x !== null);
