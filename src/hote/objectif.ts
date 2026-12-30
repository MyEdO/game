/**
 * L'OBJECTIF DE LA BATAILLE À L'ÉCRAN (MyEdO/game#5215) : sa phrase et ses comptes pendant la bataille (`lignesDeLObjectif`, zone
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
  campsDuBloc,
  campsPresents,
  compagnieDeLaPlace,
  compagnieParId,
  blocEnTete,
  catalogueDu,
  entreeDe,
  iconeDeLObjet,
  issueEnVue,
  itemLabel,
  lieuxTenus,
  lotDeLObjet,
  objetsDuScenarioAuSol,
  objetsDuScenarioPortes,
  pertesDesBlocs,
  placeDuHeros,
  type ButAuSol,
  type Camp,
  type Catalogue,
  type IconId,
  type ItemInstance,
  type Jeu,
} from '../noyau/index';
import type { PersonneEnBataille } from '../noyau/etat';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomEtNombre, t } from '../i18n';
import { blasonDeLaFaction, ligne, type Blason, type Jeton, type Ligne, type Ton } from './elements';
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

/** Ce qu'on compte d'un but de la bataille : son dessin, un jeton par chose comptée, et ce compte en toutes lettres. */
const compte = (id: string, icone: string, jetons: Jeton[], texte: string, ton?: Ton): Ligne => ({ ...ligne(`objectif/${id}`, texte, ton), icone, jetons });

/** `n` jetons `jeton`. */
const jetons = (n: number, jeton: Jeton): Jeton[] => Array.from({ length: n }, () => jeton);

/** Ce que nul n'a. */
const LIBRE: Jeton = { ton: 'neutre' };

/** La bataille se joue-t-elle à plus de deux blocs. */
const aPlusDeDeux = (battle: NonNullable<Jeu['battle']>): boolean => blocsDe(battle, campsPresents(battle)).length > 2;

/** L'écu de la faction qui mène le bloc `bloc` ; rien sans compagnie à faction. */
function ecuDuBloc(etat: Jeu, battle: NonNullable<Jeu['battle']>, bloc: Camp, cat: Catalogue): Blason | undefined {
  const [meneur] = campsDuBloc(battle, bloc).flatMap((camp) => battle.bandes?.[camp]?.effectif ?? []);
  const place = meneur === undefined ? undefined : placeDuHeros(etat, meneur);
  const faction = place && entreeDe('factions', compagnieParId(etat, compagnieDeLaPlace(etat, place))?.faction, cat);
  return faction && blasonDeLaFaction(faction, cat);
}

/** Le jeton de ce que tient le bloc `bloc` : au camp de qui lit (`blocDuGroupe`), à un autre, à l'écu de sa faction dès que
 *  plus de deux blocs se battent, ou à personne. */
function jetonDuBloc(etat: Jeu, battle: NonNullable<Jeu['battle']>, bloc: Camp | undefined, cat: Catalogue): Jeton {
  if (bloc === undefined || bloc === 'neutre') return LIBRE;
  if (bloc === blocDuGroupe(etat)) return { ton: 'reussite' };
  if (!aPlusDeDeux(battle)) return { ton: 'echec' };
  const blason = ecuDuBloc(etat, battle, bloc, cat);
  return { ton: 'echec', sien: bloc, ...(blason && { blason }) };
}

/** Un jeton par chose que tient chacun de `tenants`, rangés face à face : les nôtres, ceux que nul n'a, puis ceux de chaque autre bloc. */
function faceAFace(etat: Jeu, battle: NonNullable<Jeu['battle']>, tenants: readonly (Camp | undefined)[], cat: Catalogue): Jeton[] {
  const siens = blocDuGroupe(etat), autres = blocsDe(battle).filter((bloc) => bloc !== siens);
  return [siens, undefined, ...autres].flatMap((bloc) => jetons(tenants.filter((x) => (x === 'neutre' ? undefined : x) === bloc).length, jetonDuBloc(etat, battle, bloc, cat)));
}

/** Les objets du scénario de la bataille : les lieux qui restent à fouiller, l'objet seul au sol ou chez son porteur, ou ceux au
 *  fond de l'eau, au sol et de chaque camp, un jeton chacun. */
function comptesDesObjets(etat: Jeu, battle: NonNullable<Jeu['battle']>, buts: readonly ButAuSol[], cat: Catalogue): Ligne[] {
  const aFouiller = buts.filter((b) => b.aFouiller);
  if (aFouiller.length) return [compte('fouille', 'interface/rechercher', jetons(aFouiller.length, LIBRE), t('ecran.objectif.aFouiller', { lieux: aFouiller.map((b) => b.nom!).join(', ') }))];
  const portes = battle.combatants.flatMap((c) => objetsDuScenarioPortes(battle, c).map((objet) => ({ c, objet })));
  const auSol = objetsDuScenarioAuSol(etat, battle);
  const auFond = battle.scenario?.fond?.lots ?? [];
  const objets = [...portes.map(({ objet }) => objet), ...auSol.map(({ objet }) => objet), ...auFond.map(([objet]) => objet)];
  if (!objets.length) return [];
  const comptes = faceAFace(etat, battle, [...[...auSol, ...auFond].map(() => undefined), ...portes.map(({ c }) => campOf(c))], cat);
  const [seul] = portes;
  const parBloc = tableTotale(blocsDe(battle), (bloc) => portes.filter(({ c }) => campOf(c) === bloc).length);
  const { nous, eux } = nousEtEux(etat, battle, parBloc);
  return [compte('objets', iconeDeLObjet(objets[0], cat), comptes, objets.length > 1 || auFond.length ? [...(auFond.length ? [t('ecran.objectif.auFond', { fond: auFond.length })] : []), t('ecran.objectif.objets', { sol: auSol.length, nous, eux })].join(' ')
    : seul ? t('ecran.objectif.objetPorte', { objet: dataLabel(itemLabel(seul.objet, cat)), qui: dataLabel(seul.c.label) })
      : t('ecran.objectif.objetAuSol', { objet: dataLabel(itemLabel(objets[0], cat)) }))];
}

/** Les adversaires engagés contre le groupe, un jeton chacun, plein quand il ne tient plus son camp ; à plus de deux blocs, un
 *  compte par bloc, à l'écu de sa faction. */
function comptesDesAdversaires(etat: Jeu, battle: NonNullable<Jeu['battle']>, cat: Catalogue): Ligne[] {
  const face = blocsDe(battle, campsPresents(battle)).filter((bloc) => bloc !== blocDuGroupe(etat));
  return face.flatMap((bloc) => {
    const { tombes, engages } = pertesDesBlocs(etat, battle, [bloc], cat);
    if (!engages) return [];
    const texte = face.length > 1 ? t('ecran.objectif.adversairesDUnCamp', { camp: nomDuBloc(battle, bloc), tombes, engages }) : t('ecran.objectif.adversaires', { tombes, engages });
    return [{ ...compte(face.length > 1 ? `adversaires/${bloc}` : 'adversaires', 'creature/crane', [...jetons(tombes, { ton: 'reussite' }), ...jetons(engages - tombes, LIBRE)], texte), ...(face.length > 1 && { de: jetonDuBloc(etat, battle, bloc, cat) }) }];
  });
}

/** Les Rounds qui restent à jouer jusqu'à la fin de `auRound`, celui-ci compris ; en alerte au dernier. */
const roundsQuiRestent = (round: number, auRound: number): Ligne =>
  ({ ...ligne('objectif/rounds', t('ecran.objectif.fin', { round: auRound }), round < auRound ? undefined : 'alerte'), icone: 'interface/fin-du-tour', reste: Math.max(1, auRound - round + 1) });

/** L'icône de la personne du scénario de la bataille : à délivrer tant qu'on la tient attachée, sinon à ramener. */
export const iconeDeLaPersonne = ({ lien }: PersonneEnBataille): string => (lien?.tient ? 'action/se-liberer' : 'objet/couronne') satisfies IconId;

/** La personne du scénario de la bataille, un jeton au bloc qui la mène ou la tient attachée ; attachée, les Rounds qui lui restent. */
function comptesDeLaPersonne(etat: Jeu, battle: NonNullable<Jeu['battle']>, buts: readonly ButAuSol[], cat: Catalogue): Ligne[] {
  const but = buts.find((b) => b.personne);
  if (!but) return [];
  const { escorte, attacheePar } = but.personne!, qui = but.nom!, personne = battle.scenario!.personne!;
  const guide = personne.escorte ? actorIn(etat, personne.escorte) : undefined;
  const texte = attacheePar ? t('ecran.objectif.personne.attachee', { qui, round: personne.lien!.auRound })
    : guide ? t(campOf(guide) === blocDuGroupe(etat) ? 'ecran.objectif.personne.avecVous' : 'ecran.objectif.personne.avecEux', { qui, guide: dataLabel(guide.label) })
      : t('ecran.objectif.personne.seule', { qui });
  return [
    compte('personne', iconeDeLaPersonne(personne), [jetonDuBloc(etat, battle, attacheePar ? blocDuCamp(battle, attacheePar) : escorte, cat)], texte),
    ...(attacheePar ? [roundsQuiRestent(battle.round, personne.lien!.auRound)] : []),
  ];
}

/** Ce qu'on compte des buts de la bataille : chaque arrivée, les lieux et qui les tient, le lieu seul et qui y est, le dernier
 *  Round ; sa personne (`comptesDeLaPersonne`) et ses objets (`comptesDesObjets`) ; et, sous un scénario sans but au sol, ses adversaires (`comptesDesAdversaires`) et
 *  l'arrivée de sa réserve. */
function comptesDesButs(etat: Jeu, battle: NonNullable<Jeu['battle']>, buts: readonly ButAuSol[], cat: Catalogue): Ligne[] {
  const vc = battle.victoryCondition, { scenario, round } = battle;
  if (vc?.type === 'tenirLesZones') {
    const [seul] = buts;
    const { nous, eux } = buts.length === 1 ? nousEtEux(etat, battle, seul.debout, 'ecran.objectif.desLeurs') : nousEtEux(etat, battle, lieuxTenus(buts));
    return [
      buts.length === 1
        ? compte('lieux', 'outil-de-carte/epingle', faceAFace(etat, battle, blocsDe(battle).flatMap((bloc) => Array.from({ length: seul.debout[bloc] ?? 0 }, () => bloc)), cat), t('ecran.objectif.lieuDispute', { lieu: seul.nom!, nous, eux }))
        : compte('lieux', 'outil-de-carte/epingle', faceAFace(etat, battle, buts.map(({ debout }) => blocEnTete(debout)), cat), t('ecran.objectif.lieuxTenus', { nous: lieux(nous), eux })),
      roundsQuiRestent(round, vc.auRound),
    ];
  }
  const arrivees = buts.flatMap(({ arrivee, debout }) => {
    if (!arrivee || arrivee.avecLObjet || arrivee.avecLaPersonne) return [];
    const bloc = blocDuCamp(battle, arrivee.camp), jeton = jetonDuBloc(etat, battle, bloc, cat), { ton, sien } = jeton, n = debout[bloc] ?? 0;
    const params = { n, nombre: arrivee.nombre };
    return [{ ...compte(`arrivee/${arrivee.camp}`, 'voyage/a-pied', [...jetons(Math.min(n, arrivee.nombre), { ton, ...(sien && { sien }) }), ...jetons(Math.max(0, arrivee.nombre - n), LIBRE)],
      ton === 'reussite' ? t('ecran.objectif.arriveeDuGroupe', params)
        : aPlusDeDeux(battle) ? t('ecran.objectif.arriveeDUnCamp', { ...params, camp: nomDuCamp(campDesigne(battle, arrivee.camp)) }) : t('ecran.objectif.arriveeDesEnnemis', params), ton), ...(sien && { de: jeton }) }];
  });
  return [
    ...arrivees, ...comptesDeLaPersonne(etat, battle, buts, cat), ...comptesDesObjets(etat, battle, buts, cat),
    ...(vc?.type === 'tenirLesObjets' ? [roundsQuiRestent(round, vc.auRound)] : []),
    ...(scenario && (!vc || vc.type === 'allEnemiesDead') ? comptesDesAdversaires(etat, battle, cat) : []),
    ...(scenario?.reserve ? [{ ...ligne('objectif/reserve', t('ecran.objectif.reserve', { round: scenario.reserve.auRound })), icone: 'action/enroler', reste: Math.max(1, scenario.reserve.auRound - round) }] : []),
  ];
}

/** La phrase du scénario `scenario` au camp `camp`, ou que sa réserve est entrée (`renforce`). */
const phraseDuScenario = ({ annonce, renforce }: NonNullable<NonNullable<Jeu['battle']>['scenario']>, camp: Camp): string =>
  (renforce ? t(renforce === camp ? 'ecran.objectif.renfort.siens' : 'ecran.objectif.renfort.adverse') : garanti(camp === 'neutre' ? undefined : annonce[camp], camp, 'phrase du scénario'));

/** L'objectif de la bataille de `etat` : le nom de son scénario et, en détail, la phrase de son
 *  camp (`campDuGroupe`) ; puis ce qu'on compte de ses buts (`comptesDesButs`). */
export function lignesDeLObjectif(etat: EtatEnBataille): Ligne[] {
  const { battle } = etat;
  if (!battle) return [];
  const cat = catalogueDu(etat), { scenario } = battle;
  return [
    ...(scenario ? [ligne('objectif', scenario.label, undefined, phraseDuScenario(scenario, campDuGroupe(etat)))] : []),
    ...comptesDesButs(etat, battle, butsAuSol(etat, battle.victoryCondition, battle, etat.scene, cat), cat),
  ];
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
