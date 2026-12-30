/**
 * L'OBJECTIF DE LA BATAILLE À L'ÉCRAN (MyEdO/game#5215) : son état pendant la bataille (`ligneDeLObjectif`, zone
 * `combat.tour`) et son bilan (`bilanDeLIssue`, zones du récit), des buts au sol que le noyau y lit
 * (`butsAuSol`), et le nom de son scénario. Rien pour une bataille sans but au sol ni scénario.
 */
import {
  butsAuSol,
  campDuGroupe,
  campOf,
  catalogueDu,
  itemLabel,
  lieuxTenus,
  lotDeLObjet,
  objetsDuScenarioPortes,
  type ButAuSol,
  type Catalogue,
  type ItemInstance,
  type Jeu,
} from '../noyau/index';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomEtNombre, t } from '../i18n';
import { ligne, type Ligne } from './elements';

type EtatEnBataille = Jeu & { readonly catalogue?: Catalogue };

/** Les comptes `comptes` de chaque camp de la rencontre, dits au camp du groupe (`campDuGroupe`) : les siens, et ceux d'en face. */
const nousEtEux = (etat: Jeu, { groupe, ennemis }: ButAuSol['debout']): { nous: number; eux: number } =>
  (campDuGroupe(etat) === 'groupe' ? { nous: groupe, eux: ennemis } : { nous: ennemis, eux: groupe });

/** Un compte de lieux, à l'accord de son nombre. */
const lieux = (n: number): string => t(n > 1 ? 'ecran.objectif.lieux' : 'ecran.objectif.lieu', { n });

/** L'état des objets du scénario de la bataille : les lieux qui restent à fouiller, l'objet seul au sol ou chez son porteur,
 *  ou le compte de ceux au sol et de chaque camp. */
function etatDesObjets(etat: Jeu, battle: NonNullable<Jeu['battle']>, buts: readonly ButAuSol[], cat: Catalogue): string[] {
  const aFouiller = buts.filter((b) => b.aFouiller);
  if (aFouiller.length) return [t('ecran.objectif.aFouiller', { lieux: aFouiller.map((b) => b.nom!).join(', ') })];
  const auSol = buts.filter((b) => b.objet);
  const portes = battle.combatants.flatMap((c) => objetsDuScenarioPortes(battle, c).map((objet) => ({ c, objet })));
  if (auSol.length + portes.length === 1) {
    const [seul] = portes;
    return [seul
      ? t('ecran.objectif.objetPorte', { objet: dataLabel(itemLabel(seul.objet, cat)), qui: dataLabel(seul.c.label) })
      : t('ecran.objectif.objetAuSol', { objet: auSol[0].nom! })];
  }
  const nous = portes.filter(({ c }) => campOf(c) === campDuGroupe(etat)).length;
  return battle.scenario?.objets.length ? [t('ecran.objectif.objets', { sol: auSol.length, nous, eux: portes.length - nous })] : [];
}

/** L'état des buts de la bataille : chaque arrivée et son compte, le lieu seul et ses deux comptes, ou les lieux tenus par
 *  chaque camp, et le dernier Round ; puis ses objets (`etatDesObjets`), dont l'arrivée se dit par leur porteur. */
function etatDesButs(etat: Jeu, battle: NonNullable<Jeu['battle']>, buts: readonly ButAuSol[], cat: Catalogue): string[] {
  const vc = battle.victoryCondition;
  if (vc?.type === 'tenirLesZones') {
    const [seul] = buts;
    const { nous, eux } = nousEtEux(etat, buts.length === 1 ? seul.debout : lieuxTenus(buts));
    return [
      buts.length === 1
        ? t('ecran.objectif.lieuDispute', { lieu: seul.nom!, nous, eux })
        : t('ecran.objectif.lieuxTenus', { nous: lieux(nous), eux }),
      t('ecran.objectif.fin', { round: vc.auRound }),
    ];
  }
  return [
    ...buts.flatMap(({ arrivee, debout }) => (arrivee && !arrivee.avecLObjet
      ? [t((arrivee.camp === 'groupe') === (campDuGroupe(etat) === 'groupe') ? 'ecran.objectif.arriveeDuGroupe' : 'ecran.objectif.arriveeDesEnnemis', { n: debout[arrivee.camp], nombre: arrivee.nombre })]
      : [])),
    ...etatDesObjets(etat, battle, buts, cat),
  ];
}

/** La phrase du scénario `scenario` au camp `camp`, ou que sa réserve est entrée (`renforce`). */
const phraseDuScenario = ({ annonce, renforce }: NonNullable<NonNullable<Jeu['battle']>['scenario']>, camp: keyof ButAuSol['debout']): string =>
  (renforce ? t(renforce === camp ? 'ecran.objectif.renfort.siens' : 'ecran.objectif.renfort.adverse') : annonce[camp]);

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
  const aLOuverture = battle.round === 1 && buts.every(({ arrivee, debout }) => (arrivee ? !debout[arrivee.camp] : !debout.groupe && !debout.ennemis));
  const phrase = phraseDuScenario(scenario, campDuGroupe(etat) === 'groupe' ? 'groupe' : 'ennemis');
  const nouvelle = aLOuverture || !dit ? scenario.renforce && phrase : dit;
  return [ligne('objectif', nouvelle ? t('ecran.objectif.scenario', { nom: scenario.label, etat: nouvelle }) : scenario.label, undefined, phrase)];
}

/** La ligne du dernier évènement survenu dans la bataille de `etat` (`BattleState.evenement`) : son nom, son icône, sa phrase en détail, en alerte le Round où il survient. */
export const ligneDeLEvenement = ({ battle }: Pick<Jeu, 'battle'>): Ligne[] =>
  (battle?.evenement ? [{ ...ligne('evenement', battle.evenement.label, battle.evenement.round === battle.round ? 'alerte' : undefined, battle.evenement.texte), icone: battle.evenement.icone }] : []);

/** Ce qui a fini la bataille de `etat` (`BattleState.raison`) ; `null` sans but au sol, avant la fin,
 *  ou à la fuite, que son titre dit. */
export function raisonDeLIssue(etat: Jeu): string | null {
  const { battle } = etat;
  if (!battle?.over || battle.over === 'fuite' || !battle.raison) return null;
  const { over, raison } = battle;
  if (raison.genre !== 'lieux') return t(`ecran.objectif.raison.${over}.${raison.genre}`);
  const { round, tenus } = raison;
  const { nous, eux } = nousEtEux(etat, tenus);
  return nous === eux
    ? t(`ecran.objectif.raison.${over}.egalite`, { round })
    : t('ecran.objectif.raison.lieux', { round, nous: lieux(nous), eux });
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
  return battle.combatants.filter((c) => campOf(c) === campDuGroupe(etat))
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
