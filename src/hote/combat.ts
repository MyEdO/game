/**
 * LE COMBAT D'UNE RENCONTRE, capacité commune des projets (H7, #5200) : un projet décrit le groupe et ses adversaires ;
 * `areneDuCombat` en pose l'arène par la couture du noyau (`arena`, `avecRencontres`), que le projet fait entrer dans
 * sa partie ; `jouerLeCombat` joue la rencontre de bout en bout en cadence automatique par la couture de la rencontre
 * (`jouerLaRencontre`). L'hôte ne résout aucune règle : il relève à chaque résultat le plateau projeté
 * (`plateauEnVue`), le terrain connu (`terrainEnVue`), les coups, ce qu'ils donnent à voir (`effetsDeLAppel`) et le
 * journal, pour l'écran de combat ; et l'état de chaque combattant de la bataille à son dernier relevé, hors de la vue du groupe
 * (MyEdO/game#5794).
 */
import {
  arena,
  avecLaLisiere,
  avecRencontres,
  campOf,
  effetsDeLAppel,
  toucheDeLArme,
  EVT,
  isOutOfAction,
  porteurEnVue,
  surFichesFigees,
  type AuthoredEnemy,
  type ChargeDAttaque,
  type Effet,
  type FlowDeScene,
  type Lisiere,
  type Catalogue,
  type Combatant,
  type EntreeDuCoup,
  type Jeu,
  type LigneDuJournal,
  type ResultatDeLAppel,
  type Scene,
  type EnnemiSansPosition,
  type IssuesDesCamps,
  type MarqueDEtat,
} from '../noyau/index';
import { memoByDeps } from '../lib/memoParIdentite';
import { t } from '../i18n';
import type { PartieAuGroupe } from './partie';
import { bilanDeLIssue } from './objectif';
import { marquesEnVue, ordreEnVue, terrainDuSpectateur, terrainEnVue, tourEnVue } from './projection';
import { plateauEnVue } from './figurinesEnVue';
import { type CombattantProjete, type TerrainEnVue } from './formesDeLaProjection';
import { lignesDuJournal, type ZonesDeLaSuite } from './ecran/ensemble';
import { zonesDuTour } from './ecran/tour';
import { type ZonesDeLEcran } from './ecran/zones';
import { bouton, choix, type Bouton, type Choix } from './elements';
import { titre, type RecitEnScene, type ZonesDuRecit } from './recit';
import { jusquAuBout } from '../lib/jusquAuBout';
import { choisirSansJoueur, rencontreParReprise, type EcouteDeLaRencontre, type IssueDeRencontre, type LotAuSol, type RencontreClose } from './rencontre';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Un coup tel que le noyau l'annonce au rendu (`EVT.ANIM_ATTACK`, `ChargeDAttaque`) : `sort`, l'id du sort lancé ;
 *  `coup`, l'entrée d'un coup d'arme appliqué (`ChargeDAttaque.coup`), dont les incidents disent ce qui a porté le coup sur sa
 *  cible (tir dévié…) ; `allie` : les deux se battent dans le même bloc (`campOf`). */
export interface Coup { de: string; vers: string; allie: boolean; genre: 'melee' | 'distance' | 'creature' | 'spell'; touche: boolean; blessures: number; sort?: string; coup?: EntreeDuCoup }
/** Un État qu'un combattant gagne pendant le pas (la `marqueGagnee` d'un État, de la partie). */
export interface EtatGagne { porteur: string; etat: string }
/** Un pas de l'écran de combat : le plateau projeté, par id de chacun de ses combattants les
 *  marques durables (`marquesEnVue`), le terrain connu (`terrainEnVue`, l'objet du
 *  pas précédent tant qu'il ne change pas), les coups portés, ce qu'ils donnent à voir tel que le groupe le voit
 *  (`effetsDeLAppel`, le contrat des effets de tout hôte), l'actif et l'ordre du round tels que le groupe les voit
 *  (`ordreEnVue`), l'actif `null` hors de sa vue ; le round, le tour, l'ordre du tour et le titre du journal en zones de
 *  l'écran (`zonesDuTour`), et les lignes que le journal ajoute (`lignesDuJournal`). */
export interface Pas extends Pick<ZonesDeLEcran, 'combat.tour' | 'combat.ordre' | 'journal.titre'>, ZonesDeLaSuite {
  plateau: CombattantProjete[]; marques: Record<string, MarqueDEtat[]>; terrain: TerrainEnVue; round: number; coups: Coup[]; etats: EtatGagne[]; effets: Effet[]; actif: string | null; ordre: string[];
}
export interface IssueDuCombat {
  issue: IssueDeRencontre['issue'];
  /** L'issue de chaque camp (`RencontreClose.issues`), `null` en impasse. */
  issues: IssuesDesCamps | null;
  /** Le bilan de la bataille (`bilanDeLIssue`), à son dernier relevé. MyEdO/game#5215 */
  bilan: string[];
  pas: Pas[];
  /** Le groupe tel que le noyau le rend après le combat (Blessures, États, morts) ; en impasse, tel qu'il est parti. */
  groupe: Combatant[];
  /** Les lots que les héros ont laissés au sol (`RencontreClose.auSol`), vide en impasse. */
  auSol: LotAuSol[];
  /** Les héros engagés tombés pour de bon (`RencontreClose.morts`), vide en impasse. */
  morts: string[];
  /** Le Destin que chaque héros engagé a perdu pendant la rencontre (`RencontreClose.destinDepense`), vide en impasse. */
  destinDepense: Record<string, number>;
  /** Les héros que la rencontre a mis hors d'elle vivants, par leur raison (`RencontreClose.sorties`), vide en impasse. */
  sorties: RencontreClose['sorties'];
  /** L'état de chaque combattant de la bataille, tous camps, à son dernier relevé, hors de la vue du groupe : le compte
   *  rendu de la bataille, comme `groupe`, là où les pas sont sa vue. MyEdO/game#5794 */
  combattants: Combatant[];
  /** Ce que les résultats relevés ont écrit au journal de la partie, celui du combat à part. MyEdO/game#7558 */
  journal: LigneDuJournal[];
  /** Tout ce que les résultats relevés ont écrit, dans l'ordre, hors de la vue du groupe. MyEdO/game#7945 */
  faits: FaitDuCombat[];
}
type CoupDArme = Extract<ChargeDAttaque, { coup: unknown }>;
/** Une ligne écrite pendant le combat ; `coup`, l'attaque dont elle est l'entrée (`ChargeDAttaque.coup`), avec ses jets. */
export interface FaitDuCombat { ligne: LigneDuJournal; coup?: CoupDArme }

/** Les lignes que le résultat `r` écrit, chacune d'un coup d'arme avec son attaque : ils s'annoncent dans l'ordre où ils
 *  s'écrivent. */
function faitsDuResultat(r: ResultatDeLAppel): FaitDuCombat[] {
  const coups = r.evenements.flatMap((e) => (e.type === 'emis' && e.evt === EVT.ANIM_ATTACK && 'coup' in (e.payload as ChargeDAttaque) ? [e.payload as CoupDArme] : []));
  return r.journal.map((ligne) => {
    const rang = ligne.de === 'combat' && ligne.evenement.entree.sorte === 'coup' ? coups.findIndex((c) => c.from === ligne.evenement.actorId) : -1;
    return rang < 0 ? { ligne } : { ligne, coup: coups.splice(rang, 1)[0] };
  });
}

/** Le relevé du coup après résolution de l'attaque. */
function coupDe(a: ChargeDAttaque, battle: Jeu['battle']): Coup {
  const [de, vers] = [a.from, a.to].map((id) => battle?.combatants.find((c) => c.id === id));
  const base = { de: a.from, vers: a.to, genre: a.kind, allie: !!de && !!vers && campOf(de) === campOf(vers) };
  if (a.kind === 'spell') {
    const r = a.result;
    const touche = a.projectile ? !!a.result.hit : r.cast && !r.dispelled;
    return { ...base, touche, blessures: a.projectile ? a.result.woundsLost ?? 0 : 0, sort: a.spell };
  }
  if (a.kind === 'creature') return { ...base, touche: a.result.hit, blessures: 0 };
  return { ...base, touche: toucheDeLArme(a), blessures: a.result.woundsLost ?? 0, coup: a.coup };
}

/** Un adversaire de la rencontre : un ennemi authoré (créature, statbloc, PNJ prédéfini ou de carrière, son camp et son
 *  pilotage), que l'arène place. */
export type Adversaire = EnnemiSansPosition;

/** Ce qu'un projet décrit d'un combat : l'effectif du groupe, ses adversaires, la lumière de la scène (id d'un
 *  `lightLevels`, posé en `ambientLight` ; sans elle, l'arène suit l'horloge), son terrain (id d'un terrain ; sans lui,
 *  celui de l'arène, `arena`), et ce que la victoire octroie (`onVictory` de la rencontre, que l'écran de victoire
 *  relève, `PendingVictory`). */
export interface CampsDuCombat {
  effectif: number;
  adversaires: readonly Adversaire[];
  lumiere?: string;
  terrain?: string;
  victoire?: FlowDeScene;
  lisiere?: Lisiere;
}

/** L'id de la rencontre de l'arène. */
export const RENCONTRE_DE_L_ARENE = 'rencontre';
/** Les cases entre la ligne des ennemis et la tête du groupe. */
const ECART = 10;

/** Les cases de la ligne d'un camp de `n` combattants sur la `largeur` de l'arène, réparties de bord à bord. */
const ligne = (n: number, largeur: number, y: number) => (i: number) => ({ x: 1 + Math.round((i + 0.5) * (largeur - 2) / n - 0.5), y });

/** L'arène d'un combat des `camps`, à leur mesure, et sa rencontre (`RENCONTRE_DE_L_ARENE`). Chaque camp des
 *  adversaires tient sa ligne, à sa propre largeur : les ennemis (sans `camp` ou `camp: 'ennemis'`) au nord, tournés vers
 *  le sud ; les alliés (`camp: 'groupe'`) devant la tête du groupe, tournés vers le nord ; un `facing` d'auteur prime. Le
 *  noyau oriente les rangs du groupe face à l'adversaire (`formationDeCombat`) ou garde sa file en l'absence de rang.
 *  Une `lisiere` entoure l'arène de son décor
 *  extérieur (`avecLaLisiere`), semé à son entrée en jeu (`sceneEnJeu`). MyEdO/game#5786 MyEdO/game#6441 MyEdO/game#6459 */
export function areneDuCombat({ effectif, adversaires, lumiere, terrain, victoire, lisiere }: CampsDuCombat, cat: Catalogue = catalogueDuProcessus()): Scene {
  const allie = (a: Adversaire) => a.camp === 'groupe';
  const allies = adversaires.filter(allie).length;
  const ennemis = adversaires.length - allies;
  const largeur = Math.max(6, Math.max(effectif, ennemis, allies) * 2);
  const hauteur = ECART + effectif + 2;
  const scene = arena({ id: 'arene', label: 'Rencontre', w: largeur, h: hauteur, terrain, ambientLight: lumiere, heroStart: { x: Math.floor(largeur / 2) + 1, y: ECART + 1 } }, cat);
  const auNord = ligne(ennemis, largeur, 1);
  const devantLeGroupe = ligne(allies, largeur, ECART);
  const rang = { allie: 0, ennemi: 0 };
  const posee = avecRencontres(scene, [{
    id: RENCONTRE_DE_L_ARENE,
    enemies: adversaires.map((a) => (allie(a)
      ? { ...a, pos: devantLeGroupe(rang.allie++), facing: a.facing ?? 'N' }
      : { ...a, pos: auNord(rang.ennemi++), facing: a.facing ?? 'S' }) as AuthoredEnemy),
    ...(victoire ? { onVictory: victoire } : {}),
  }]);
  return lisiere ? avecLaLisiere(posee, lisiere, cat) : posee;
}

/** Le relevé des pas que les résultats laissent sur `o` : `relever` en verse chaque résultat reçu, dans l'ordre, et
 *  rend les pas relevés jusque-là. Un résultat ajoute un pas du plateau, de ses coups
 *  (`EVT.ANIM_ATTACK`), de ses États (`marqueGagnee` d'un État), de ce qu'il donne à voir (`effetsDeLAppel`) et des lignes
 *  que son journal (`ResultatDeLAppel.journal`) ajoute, numérotées à la suite de celles du relevé (`lignesDuJournal`) ;
 *  sans rien de neuf, il n'en ajoute aucun ; un pas sans ligne, coup ni effet au même plateau et aux mêmes
 *  marques reçoit ceux du suivant, et l'ordre qu'il a changé. Hors combat, aucun : ses coups, ses États, ses effets et ses lignes passent au pas
 *  suivant. Plateau, marques, terrain, actif, ordre, zones du tour (`zonesDuTour`, sans fiche ouverte) et empreintes se
 *  projettent une fois par état du jeu (`memoByDeps`), un résultat sans écriture reprenant ceux du précédent.
 *  En vue spectateur, le plateau (`toujoursEnVue`) montre les deux bandes sur le terrain entier
 *  (`terrainDuSpectateur`). MyEdO/game#5982 MyEdO/game#8159 */
export function releveDesPas(o: PartieAuGroupe, vue: 'groupe' | 'spectateur' = 'groupe'): { relever: (resultat: ResultatDeLAppel) => void; pas: Pas[] } {
  const pas: Pas[] = [];
  let coups: Coup[] = [];
  let etats: EtatGagne[] = [];
  let effets: Effet[] = [];
  let lignes: ZonesDeLaSuite['journal.lignes'] = [];
  let rang = 0;
  let jour: number | null = null;
  /** Les empreintes du plateau et des marques du dernier pas relevé, comparées à celles de chaque résultat ; le terrain,
   *  retenu tant que le groupe n'en connaît rien de neuf (`terrainEnVue`), se compare par identité. */
  let empreintes: { plateau: string; marques: string } | null = null;
  const enVue = memoByDeps<Pick<Pas, 'plateau' | 'marques' | 'terrain' | 'actif' | 'ordre' | 'combat.tour' | 'combat.ordre' | 'journal.titre'> & { ici: { plateau: string; marques: string } }>();
  const relever = (res: ResultatDeLAppel): void => {
    const etat = o.partie.etat();
    const e = vue === 'spectateur' ? { ...etat, vueSpectateur: true as const } : etat;
    effets.push(...effetsDeLAppel(e, res.evenements));
    const ecrites = lignesDuJournal(e, rang, res.journal, jour);
    rang += res.journal.length;
    jour = ecrites.jour;
    lignes.push(...ecrites.lignes);
    for (const e of res.evenements) {
      if (e.type === 'marqueGagnee' && e.marque.kind === 'etat' && !e.perte) etats.push({ porteur: e.porteur, etat: e.marque.id });
      if (e.type !== 'emis' || e.evt !== EVT.ANIM_ATTACK) continue;
      coups.push(coupDe(e.payload as ChargeDAttaque, etat.battle));
    }
    const b = etat.battle;
    if (!b) return;
    const { plateau, marques, terrain: vu, actif, ordre, ici, ...tour } = enVue([etat], () => surFichesFigees(b.combatants, () => {
      const plateau = plateauEnVue(e);
      const tour = b.order[b.turn];
      const actif = tour !== undefined && porteurEnVue(e, tour) ? tour : null;
      const ordre = ordreEnVue(e);
      const decompose = tourEnVue(e);
      const marques = marquesEnVue(e, plateau, e.catalogue);
      return {
        plateau, marques, actif, ordre,
        terrain: vue === 'spectateur' && e.scene ? terrainDuSpectateur(e, effets.flatMap((effet) => effet.quoi === 'deplacement' ? effet.cases : [])) : terrainEnVue(e),
        ...zonesDuTour(e, decompose && { ...decompose, actif: actif === null ? null : { id: actif } }, null),
        ici: { plateau: JSON.stringify(plateau), marques: JSON.stringify(marques) },
      };
    }));
    const precedent = pas[pas.length - 1];
    const memePlateau = precedent && precedent.actif === actif && precedent.terrain === vu && empreintes?.plateau === ici.plateau && empreintes.marques === ici.marques;
    if (memePlateau && lignes.length === 0 && coups.length === 0 && etats.length === 0 && effets.length === 0) return;
    if (memePlateau && precedent['journal.lignes'].length === 0 && precedent.coups.length === 0 && precedent.effets.length === 0) {
      precedent['journal.lignes'].push(...lignes);
      precedent.coups.push(...coups);
      precedent.etats.push(...etats);
      precedent.effets.push(...effets);
      Object.assign(precedent, { round: b.round, ordre, ...tour });
    } else {
      pas.push({ plateau, marques, terrain: vu, round: b.round, coups, etats, effets, actif, ordre, ...tour, 'journal.lignes': lignes });
      empreintes = ici;
    }
    coups = [];
    etats = [];
    effets = [];
    lignes = [];
  };
  return { relever, pas };
}

/** Le relevé d'un combat sur `o` : `relever` verse chaque résultat reçu au relevé des pas (`releveDesPas`) et retient
 *  les combattants de la bataille à ce relevé et ce qui s'écrit (`faits`) ; `issue` rend l'`IssueDuCombat`
 *  de la rencontre arrêtée `rencontre`, ses pas relevés jusque-là, l'état de ces combattants cloné à l'issue, le groupe tel qu'il est parti en impasse. */
export function releveDuCombat(o: PartieAuGroupe, vue: 'groupe' | 'spectateur' = 'groupe'): {
  relever: (resultat: ResultatDeLAppel) => void;
  pas: Pas[];
  faits: FaitDuCombat[];
  issue: { (rencontre: RencontreClose): IssueDuCombat & RencontreClose; (rencontre: IssueDeRencontre): IssueDuCombat };
} {
  const groupe = structuredClone(o.partie.etat().party);
  const { relever, pas } = releveDesPas(o, vue);
  let combattants: Combatant[] = [];
  const faits: FaitDuCombat[] = [];
  let bilan: string[] = [];
  function issue(r: RencontreClose): IssueDuCombat & RencontreClose;
  function issue(r: IssueDeRencontre): IssueDuCombat;
  function issue(r: IssueDeRencontre): IssueDuCombat {
    const etat = structuredClone(combattants);
    const journal = faits.flatMap(({ ligne }) => (ligne.de === 'journal' ? [ligne] : []));
    if (r.issue === 'impasse') return { issue: r.issue, issues: null, bilan, pas, groupe, auSol: [], morts: [], destinDepense: {}, sorties: {}, combattants: etat, journal, faits };
    return { ...r, bilan, pas, combattants: etat, journal, faits };
  }
  return {
    relever: (res) => {
      relever(res);
      faits.push(...faitsDuResultat(res));
      const etat = o.partie.etat();
      if (!etat.battle) return;
      combattants = etat.battle.combatants;
      bilan = bilanDeLIssue(etat);
    },
    pas,
    faits,
    issue,
  };
}

type EcouteDuCombat = Omit<EcouteDeLaRencontre, 'ecouter'> & { vue?: 'groupe' | 'spectateur' };

/**
 * Joue jusqu'à son issue la rencontre ouverte de `o`, dont les résultats reçus `recus` ne sont pas repris
 * (`jouerLaRencontre`), relevée par le relevé du combat (`releveDuCombat`). `ecoute` répond aux choix sans défaut
 * (`choisir`), à défaut `choisirSansJoueur`, et reçoit les reprises de chaque vidage de l'horloge (`surVidage`), comme l'écoute de la rencontre
 * (`EcouteDeLaRencontre`).
 */
export function jouerLeCombat(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[], ecoute: EcouteDuCombat = {}): IssueDuCombat {
  return jusquAuBout(combatParReprise(o, recus, ecoute));
}

/** `jouerLeCombat`, qui cède après chaque reprise de l'horloge virtuelle (`rencontreParReprise`). MyEdO/game#7689 */
export function* combatParReprise(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[], { vue, ...ecoute }: EcouteDuCombat): Generator<void, IssueDuCombat> {
  const releve = releveDuCombat(o, vue);
  return releve.issue(yield* rencontreParReprise(o, recus, { choisir: choisirSansJoueur, ...ecoute, ecouter: releve.relever }));
}

/** Le récit de l'issue figée `issue` d'un combat joué sans fenêtre du noyau, son bilan et sa `suite` sous la bannière : le titre
 *  seul, et le geste qui le ferme. PUR. */
export function recitDeLIssue(issue: IssueDuCombat, suite: string | null): ZonesDuRecit {
  const [nom, ton] = issue.issue === 'impasse' ? [t('ecran.issue.impasse'), 'neutre' as const] : [t(`fenetre.${issue.issue}`), issue.issue === 'victoire' ? 'reussite' as const : 'echec' as const];
  return {
    'recit.titre': titre(nom, ton, [...issue.bilan, ...(suite === null ? [] : [suite])]),
    'recit.pertes': [], 'recit.vaincus': [], 'recit.butin': [],
    'recit.geste': [{ type: 'bouton', id: 'fermer', libelle: t('ecran.issue.reprendre'), jeu: { finDuCombat: true }, presse: false, focus: true, detail: null, touche: null, refus: null }],
  };
}

/** La même issue, en scène. PUR. */
export function recitDeLIssueEnScene(issue: IssueDuCombat, suite: string | null): RecitEnScene {
  const { 'recit.titre': [{ nom, elements }], 'recit.geste': geste } = recitDeLIssue(issue, suite);
  return { victoire: issue.issue === 'victoire', titre: nom, suite: elements.flatMap((e) => (e.type === 'ligne' ? [e.texte] : [])), gains: [], pertes: [], vaincus: null, butin: [], sansButin: false, geste: geste.filter((g) => g.type === 'bouton') };
}

/** Le geste qui passe le déroulé d'un combat que l'hôte montre sans que le joueur y joue, à la place de la fin du tour
 *  (`place` `fin`) : son `jeu` est celui qui ferme le combat rejoué, que l'hôte qui déroule prend avant l'issue pour
 *  l'ordre d'y sauter. PUR. */
export const offreDePasser = (): Choix => choix('deroule', t('ecran.combat.passer'), [
  { ...bouton('passer', t('ecran.combat.passer'), { finDuCombat: true }), detail: t('ecran.combat.passer.detail'), icone: 'interface/suivant', place: 'fin' },
]);

/** Le geste qui rejoue un combat fini : son écran se ferme, et le jeu revient avant lui, à d'autres dés. PUR. MyEdO/game#8041 */
export const offreDeRejouer = (): Bouton => ({ ...bouton('rejouer', t('ecran.combat.rejouer'), { rejouerLeCombat: true }), detail: t('ecran.combat.rejouer.detail') });

/** Ce qu'un camp a perdu sur N combats : ses combattants engagés, créatures invoquées à part, ceux mis hors de combat vivants
 *  (`isOutOfAction`), ses morts, ceux qui ont fui. */
export interface PertesDuCamp { engages: number; horsDeCombat: number; morts: number; fuites: number }
/** Le bilan de N combats : leurs issues comptées, la fuite du groupe en défaite, et par camp (`Combatant.camp`) ses pertes, sommées sur les combats. */
export interface BilanDesCombats { combats: number; victoires: number; defaites: number; impasses: number; parCamp: Partial<Record<Combatant['camp'], PertesDuCamp>> }

/** Le bilan des combats `issues`, chaque combattant lu à son dernier relevé (`IssueDuCombat.combattants`) sous le
 *  catalogue `cat`. MyEdO/game#6546 */
export function bilanDesCombats(issues: readonly Pick<IssueDuCombat, 'issue' | 'combattants'>[], cat: Catalogue = catalogueDuProcessus()): BilanDesCombats {
  const bilan: BilanDesCombats = { combats: issues.length, victoires: 0, defaites: 0, impasses: 0, parCamp: {} };
  const compte = { victoire: 'victoires', defaite: 'defaites', fuite: 'defaites', impasse: 'impasses' } as const;
  for (const issue of issues) {
    bilan[compte[issue.issue]] += 1;
    for (const c of issue.combattants) {
      if (c.summon) continue;
      const camp = (bilan.parCamp[c.camp] ??= { engages: 0, horsDeCombat: 0, morts: 0, fuites: 0 });
      camp.engages += 1;
      if (c.dead) camp.morts += 1;
      else if (c.exitReason === 'fuite') camp.fuites += 1;
      else if (isOutOfAction(c, cat)) camp.horsDeCombat += 1;
    }
  }
  return bilan;
}
