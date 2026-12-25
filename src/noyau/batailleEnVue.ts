/**
 * LA BATAILLE DE MASSE EN VUE (#3328) — ce qu'un hôte montre de la bataille qui tient la main (ADE II 8) : le Round,
 * chaque armée et sa Puissance, la Menace qui pèse sur les Tests, puis chaque Scène de la situation du Round, son effet,
 * sa position quand elle se tient, les PJ libres qui s'y postent, et le verbe qui l'engage, fermé par son verdict
 * (`refusDuChoixNomme`) ; l'aléa du Round, ou les gestes qui le tirent ; le Test spectaculaire, ou entre deux
 * Rounds le Rassemblement et le Round suivant ; l'issue de la bataille terminée. Lecteur PUR, lu par les hôtes du noyau
 * (`hote/ecran.ts`).
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { Equipe } from '../engine/relations';
import { catalogueDu } from '../engine/catalogueDu';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import type { GesteDuNoyau } from './actionsDuNoyau';
import {
  armyMight, armyStartMight, battleSceneById, bonusDuChoc, battleSceneEffectLabel, dernierRoundJoue, heroDuRassemblement, herosLibres, massBattleThreatPenalty, testDuPoste,
  type ChocDUneArmee, type MassBattleState,
} from './massBattleFlow';
import { deDAleaDeBataille, MIGHT_MAX } from '../engine/massBattle';
import { formatDice } from '../engine/dice';
import { fenetreDuJeu } from './combatAuto';
import { garanti } from '../lib/garanti';
import { nomEnVue } from './visionDuGroupe';
import { t } from '../i18n';
import { refusDuChoixNomme } from './choixDeFenetre';
import type { AxeDe } from './choixDesFenetres';
import { refusDeLaValidationNommee } from './validationDeFenetre';
import type { PlayerText } from '../i18n/playerText';

/** Un geste de la bataille : son nom, le verbe qui le joue, pourquoi il ne se joue pas (`null` s'il se joue) ; l'id du
 *  `heros` qui le joue ; le `texte` de ce qu'il pose. */
export interface GesteDeBataille { libelle: string; geste: GesteDuNoyau; refus: RaisonDuRefus | null; heros?: string; texte?: string }

type GesteDeLaFenetre =
  | { verbe: 'fenetreChoisir'; args: ['batailleDeMasse', AxeDe<'batailleDeMasse'>, unknown] }
  | { verbe: 'fenetreValider'; args: ['batailleDeMasse'] };

/** Le geste de la fenêtre et son refus, lu là où le verbe le lit (`refusDuChoix`, `refusDeLaValidation`). */
function gesteDeBataille(s: Jeu & Partial<CatalogueDeLaPartie>, libelle: string, geste: GesteDeLaFenetre): GesteDeBataille {
  const refus = geste.verbe === 'fenetreValider'
    ? refusDeLaValidationNommee(s, geste.args[0])
    : refusDuChoixNomme(s, ...geste.args, undefined, catalogueDu(s));
  return { libelle, geste, refus };
}

/** Une armée : son camp, son nom, sa Puissance sur `max`, sa Puissance de départ, le bonus de ses Tests de
 *  Puissance ce Round (`0` : aucun), et son Test spectaculaire du Round (`null` : à jouer). */
export interface ArmeeEnVue { camp: Equipe; nom: string; puissance: number; depart: number; max: number; bonus: number; choc: ChocDUneArmee | null }

/** Un PJ libre qu'une Scène peut poster : son id et son nom, s'il y est posté, le Test qu'il y ferait (`null` : aucun
 *  qu'il puisse tenter), et le verbe qui l'y poste ou l'en retire. */
export interface PosteEnVue { id: string; nom: PlayerText; poste: boolean; test: { test: string; cible: number } | null; geste: GesteDuNoyau }

/** Une Scène de la situation : son nom, l'id de son dessin, son effet chiffré et sa description, sa position quand elle se tient
 *  (`null` sinon), les PJ libres qui s'y postent (`null` : un combat engage tout le groupe, ou la Scène ne se joue plus
 *  ce Round), et son engagement. */
export interface SceneEnVue { id: string; libelle: string; icone: string; effet: string; desc: string | null; resolue: boolean; position: string | null; postes: PosteEnVue[] | null; engager: GesteDeBataille }

/** La bataille ouverte : son Round (`null` une fois terminée), ses armées, son terrain, la pénalité de Menace
 *  (`0` : aucune), ses Scènes, son aléa (`null` : pas encore tiré) et les gestes qui le tirent, les gestes du Round,
 *  son issue (`null` tant qu'elle dure), le camp qui l'emporte (`null` : aucun) et les Rounds qu'elle a duré. */
export interface BatailleEnVue {
  round: string | null;
  armees: ArmeeEnVue[];
  terrain: string | null;
  menace: number;
  scenes: SceneEnVue[];
  alea: { libelle: string; texte: string } | null;
  tirerAlea: GesteDeBataille | null;
  choisirAlea: GesteDeBataille[];
  gestes: GesteDeBataille[];
  issue: { gagnant: Equipe | null; texte: string; rounds: string } | null;
}

/** La position d'une Scène qui se tient : son Point de rupture, ou sa déroute. ADE II 8 l.161 */
function positionDe(mb: MassBattleState, id: string, rupture: number): string {
  const etat = mb.sceneState[id];
  return etat?.broken ? t('mbf.positionPerdue') : t('mbf.pointDeRupture', { bp: etat?.breakpoint ?? 0, max: rupture });
}

/** Les Scènes de la situation du Round, chacune avec ses postes et son engagement. ADE II 8 l.114-118 */
function scenesDuRound(s: Jeu & Partial<CatalogueDeLaPartie>, mb: MassBattleState, cat: Catalogue): SceneEnVue[] {
  const libres = herosLibres(mb, s.party);
  return mb.situation.map((id): SceneEnVue => {
    const sc = garanti(battleSceneById(id, cat), id, 'Scène de bataille');
    const combat = sc.sceneKind === 'combat' || sc.sceneKind === 'threat';
    const postes = mb.assignment[id] ?? [];
    const resolue = mb.resolvedScenes.includes(id);
    return {
      id, libelle: sc.label, icone: sc.icon, effet: battleSceneEffectLabel(sc), desc: sc.desc ?? null, resolue,
      position: sc.sceneKind === 'hold' && sc.hold ? positionDe(mb, id, sc.hold.breakpoint) : null,
      postes: combat || resolue || mb.awaitingNext ? null : libres.map((h) => {
        const poste = postes.includes(h.id);
        return { id: h.id, nom: garanti(nomEnVue(s, h.id), h.id, 'héros posté'), poste, test: testDuPoste(mb, h, sc, cat), geste: { verbe: 'fenetreChoisir', args: ['batailleDeMasse', poste ? 'retirerDuPoste' : 'ajouterAuPoste', id, h.id] } };
      }),
      engager: gesteDeBataille(s, t(combat ? 'mbf.engagerLeCombat' : 'mbf.resoudre'), { verbe: 'fenetreChoisir', args: ['batailleDeMasse', 'scene', id] }),
    };
  });
}

/** La bataille de masse qui tient la main (`fenetreDuJeu`) ; `null` sinon. PUR. */
export function batailleEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): BatailleEnVue | null {
  const mb = s.massBattle;
  if (!mb || fenetreDuJeu(s)?.cle !== 'batailleDeMasse') return null;
  const cat = catalogueDu(s);
  const enRound = mb.phase === 'round';
  const armee = (camp: Equipe): ArmeeEnVue => {
    const a = camp === 'allie' ? mb.allie : mb.ennemi;
    return { camp, nom: a.label, puissance: armyMight(a), depart: armyStartMight(a), max: MIGHT_MAX, bonus: enRound ? bonusDuChoc(mb, camp) : 0, choc: mb.choc?.[camp] ?? null };
  };
  const deAlea = enRound && !mb.hazard && !mb.awaitingNext ? deDAleaDeBataille(cat) : undefined;
  const alea = mb.hazard === undefined ? undefined : garanti(entreeDe('massBattleHazards', mb.hazard, cat), mb.hazard, 'aléa de bataille');
  return {
    round: mb.phase === 'over' ? null : t('mbf.round', { n: mb.round, total: mb.plannedRounds }),
    armees: [armee('allie'), armee('ennemi')],
    terrain: enRound ? mb.terrain ?? null : null,
    menace: enRound ? massBattleThreatPenalty(mb, cat) : 0,
    scenes: enRound ? scenesDuRound(s, mb, cat) : [],
    alea: alea ? { libelle: alea.label, texte: garanti(alea.desc, alea.id, 'texte de l’aléa matérialisé') } : null,
    tirerAlea: deAlea ? gesteDeBataille(s, t('mbf.tirerAlea', { die: formatDice(deAlea) }), { verbe: 'fenetreChoisir', args: ['batailleDeMasse', 'alea', null] }) : null,
    choisirAlea: deAlea ? collectionDuCatalogue('massBattleHazards', cat).map((h) => ({ ...gesteDeBataille(s, h.label, { verbe: 'fenetreChoisir', args: ['batailleDeMasse', 'alea', h.id] }), texte: h.desc })) : [],
    gestes: !enRound ? [] : mb.awaitingNext
      ? [
          { ...gesteDeBataille(s, t('mbf.rallyLabel'), { verbe: 'fenetreChoisir', args: ['batailleDeMasse', 'rallier', true] }), heros: heroDuRassemblement(mb, s.party)?.id },
          gesteDeBataille(s, t(dernierRoundJoue(mb) ? 'mbf.finDeLaBataille' : 'mbf.roundSuivant'), { verbe: 'fenetreValider', args: ['batailleDeMasse'] }),
        ]
      : [gesteDeBataille(s, t('mbf.testSpectaculaire'), { verbe: 'fenetreChoisir', args: ['batailleDeMasse', 'engager', true] })],
    issue: mb.phase === 'over' ? issueDe(mb) : null,
  };
}

/** L'issue de la bataille terminée : le camp qui l'emporte, ou aucun vainqueur. ADE II 8 l.124 */
function issueDe(mb: MassBattleState): NonNullable<BatailleEnVue['issue']> {
  const rounds = t('mbf.rounds', { n: mb.round });
  if (mb.outcome === 'allie' || mb.outcome === 'ennemi') return { gagnant: mb.outcome, texte: t('mbf.issue', { armee: mb[mb.outcome].label }), rounds };
  return { gagnant: null, texte: t('mbf.issueNulle'), rounds };
}
