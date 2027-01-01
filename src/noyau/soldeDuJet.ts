import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { apportsDeLaFiche, type ApportsDuPorteur, type JetDUneFiche, type PartieDuPorteur } from '../engine/apportsDeLaFiche';
import { jetteDeuxFois } from '../engine/porteeDUnTest';
import { isOutOfAction } from '../engine/poseDesEtats';
import { evalCondition } from '../engine/conditionsDuFlux';
import { castInfo, castInfoIsPrayer } from '../engine/canauxDeMagie';
import { effectivelyHostile } from '../engine/relations';
import { soldeDuTest, sourceDuPassif } from '../engine/reverseToken';
import { contexteDuTesteur, possesses, type TestDesigne } from '../engine/skills';
import { prochainTestDOffice } from '../engine/issueDeSeance';
import type { JugeDesConditions } from '../engine/talentsPossedes';
import { probabiliteDeReussite, seuilModule, type ModulationDuJet } from '../engine/probabilitesDeTest';
import {
  type CadreDuTest,
  type Cible,
  type JetDeTest,
  type LectureDuPorteur,
  drAuDe,
} from '../engine/tests';
import { passiveMods } from '../engine/trauma';
import type { Combatant, LigneDeDR, LigneDeSource, ReverseQuery } from '../engine/types';
import { accueilDuGroupe } from './accueil';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { EtatDeJeu } from './etat';
import { conditionCtxDe } from './bourseFlow';
import { porteurDuFlow } from './compagnies';
import { faitsDuLieu, type EtatDuLieu } from './faitsDuLieu';
import { etapeDActivite } from './interlude/activite';
import { voileDuLieu } from './meteoDuLieu';
import { drDuChefDeGuerreEnVue } from './monde/commandTeam';
import { milieuxDuTest } from './milieuxDeLaCarte';
import { porteurParId } from './monde/combatants';
import { vuesDesAlliesAuContact } from './triggeredEffects';
import { cibleDegagee, makeLosMemo, pointDeVueDe } from './monde/lineOfSight';
import { requeteDuTesteur } from './voyageursDuTrajet';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { sourcesDeMonture } from './mount';
import { zoneNonPosee } from './targetingHolder';
import { savoirsDuLieu } from './worldMap';
import { shipOfCrew } from './monde/shipPostes';
import { estVoieTerrestre, voieEnVigueur } from '../engine/coque';
import { incantationEnCours } from './etapeDIncantation';

export type PartieLue = EtatDeJeu & Partial<CatalogueDeLaPartie>;

/** Les eaux où navigue `porteur` : celles de la coque dont il est de l'équipage au combat, sinon de son voyage, et s'il a
 *  le Savoir d'une région de son lieu ou de sa route (`savoirsDuLieu`) ; `undefined` : aucune. CRB 021 l.452, l.530, l.732 */
function eauxDuPorteur(s: EtatDuLieu, porteur: Combatant, cat: Catalogue): { voie: string; connues: boolean } | undefined {
  const coque = shipOfCrew(s.battle?.combatants ?? [], porteur.id);
  const voie = coque ? voieEnVigueur(coque, s.travelPlan, cat) : s.travelPlan?.vehicle?.voie;
  if (!voie || estVoieTerrestre(voie, cat)) return undefined;
  const savoirs = savoirsDuLieu(s);
  return { voie, connues: savoirs.some((spec) => possesses(porteur, { id: 'savoir', spec }, cat)) };
}

/** Les Conditions `when` de la ligne « Tests » d'un Talent, jugées sur la partie `s`, le cadre `cadre` du Test, les eaux
 *  (`eauxDuPorteur`), le lieu (`faitsDuLieu`) et les alliés au contact de son porteur, et l'interlocuteur du Test (`contexteDuTesteur`). LDB 10 l.19, l.304 */
export function conditionsTenues(s: EtatDuLieu, cadre?: CadreDuTest): JugeDesConditions {
  const cat = catalogueDu(s);
  const lieu = faitsDuLieu(() => s);
  return (cond, porteur, q) => evalCondition(cond, {
    ...contexteDuTesteur(porteur, q, cat),
    get alliesAuContact() { return vuesDesAlliesAuContact(s.scene, s.battle?.combatants ?? [], porteur, cat); },
    eaux: () => eauxDuPorteur(s, porteur, cat),
    flags: s.flags, gameTime: s.gameTime, roundDeCombat: !!s.battle, activiteDuTest: cadre?.activite, actionDuTest: cadre?.action,
    faitsDuLieu: () => lieu.duCorps(porteur),
  }, cat);
}

/** L'adversaire sans entité `id` que porte la partie en cours (`ficheAdverseDeLaPartie`). */
export function adversaireDeLaPartie(s: Pick<EtatDeJeu, 'sequence'>, id: string): Combatant | undefined {
  const p = s.sequence?.chargeUtile;
  return p && 'ficheAdverseDeLaPartie' in p && p.ficheAdverseDeLaPartie?.id === id ? p.ficheAdverseDeLaPartie : undefined;
}

/** Le porteur du jet `jet` dans `s` : acteur en jeu, PNJ de scène à sa fiche (`ficheDuPnjDeScene`) ou adversaire de la
 *  partie en cours ; `null` sans fiche. */
export const porteurDuJet = (s: PartieLue, { porteur }: Pick<JetDeTest, 'porteur'>): Combatant | null =>
  (porteur === null ? null : porteurParId(s, porteur) ?? ficheDuPnjDeScene(s, porteur, accueilDuGroupe(s)) ?? adversaireDeLaPartie(s, porteur) ?? null);

/** L'Activité d'interlude que le héros `heroId` jette : celle du porteur de son jet d'Activité ou du Flow qu'il porte. */
const activiteJetee = (s: EtatDeJeu, heroId: string): string | undefined => {
  const jetee = etapeDActivite(s)?.activite;
  if (jetee?.heroId === heroId) return jetee.activityId;
  const porteur = s.pendingCascade?.participants[s.pendingCascade.cursor]?.meta?.testDeScene?.porteur;
  return porteur?.heroId === heroId ? porteur.activite : undefined;
};

/** Les sources de Désavantage que les ennemis de `c` posent sur son incantation en cours : celui qu'elle vise, et ceux qui le
 *  voient (`incantationAdverse`), hors ceux qui y `renoncent`. DPG 34 l.237, l.349 */
export function inversionsDeLIncantation(s: PartieLue, c: Combatant, teste: TestDesigne, cat: Catalogue, renoncent: readonly string[] = []): LigneDeSource[] {
  const { battle, scene } = s;
  const pc = incantationEnCours(s);
  const spell = pc?.casterId === c.id ? entreeDe('spells', pc.spellId, cat) : undefined;
  if (!pc || !spell || castInfoIsPrayer(spell) || teste.skill?.id !== castInfo(spell).skill.id) return [];
  const voit = (e: Combatant) => !!scene && !!e.pos && !!c.pos && cibleDegagee(scene, pointDeVueDe(e, e.pos), c, makeLosMemo(scene, voileDuLieu(s, e), cat).clear, cat);
  return (battle?.combatants ?? []).filter((e) => effectivelyHostile(e, c) && !isOutOfAction(e, cat) && !renoncent.includes(e.id)).flatMap((e) => passiveMods(e, cat).flatMap((m) => {
    const visee = m.op.op === 'grantReverseToken' ? m.op.incantationAdverse : undefined;
    return (visee === 'contreLePorteur' && e.id === pc.targetId && !zoneNonPosee(pc)) || (visee === 'enVue' && voit(e)) ? [sourceDuPassif(m, 'desavantage', cat)] : [];
  }));
}

/** Ce qu'un Test joué dans la partie `s` dit à ses inversions : entre deux aventures tant qu'un intermède est ouvert. LDB 23 l.5 ; CRB 046 l.41 */
export const requeteDeLIntermede = (s: Pick<PartieLue, 'interlude'>): Pick<ReverseQuery, 'horsAventure'> => (s.interlude ? { horsAventure: true } : {});

/** Ce que la partie `s` dit du porteur `c` du jet neuf `jet` ; entre deux aventures tant qu'un intermède est ouvert ;
 *  l'aide du Chef de guerre en vue ne vaut qu'à sa réussite. LDB 10 l.1081 */
export function partieDuPorteur(s: PartieLue, c: Combatant, jet: Pick<JetDUneFiche, 'teste' | 'cadre' | 'contexte'>): PartieDuPorteur {
  const cat = catalogueDu(s);
  const activite = activiteJetee(s, c.id);
  const { cadre } = jet;
  const chef = s.battle && drDuChefDeGuerreEnVue(s.battle, s.scene, voileDuLieu(s, c), c, jet.teste, cat);
  return {
    monture: sourcesDeMonture(s.battle?.combatants, c, cat), incantationAdverse: inversionsDeLIncantation(s, c, jet.teste, cat), whenHolds: conditionsTenues(s, cadre),
    milieux: () => milieuxDuTest(s, c.id, jet.teste, cadre?.activite), monde: () => conditionCtxDe(s, porteurDuFlow(s, c.id)?.compagnie).monde, ...(chef ? { aLaReussite: [chef] } : {}),
    requete: { ...requeteDeLIntermede(s), ...(activite ? { activite } : {}), ...requeteDuTesteur(s, c.id, jet.contexte) },
  };
}

/** Ce que le porteur `c` ajoute à la cible `cible` de son jet neuf `jet` dans la partie `s` (`apportsDeLaFiche`), rien sans
 *  fiche. Lu par le dé (`modulerLeJet`, `lireLePorteur`) et par ses chances (`jetModule`). */
export function apportsDuPorteur(s: PartieLue, jet: JetDUneFiche, c: Combatant | null, cible: Cible): ApportsDuPorteur {
  return c ? apportsDeLaFiche(c, jet, cible, catalogueDu(s), partieDuPorteur(s, c, jet)) : { cible, q: { ...jet.teste }, dr: 0, malus: 0, reussite: 0, office: null, echec: false };
}

/** Le Test `jet` que le porteur `c` jette deux fois (`jetteDeuxFois`). VDM 45 l.187 */
const deuxJetsDe = (s: PartieLue, c: Combatant | null, jet: JetDUneFiche): Pick<ReturnType<LectureDuPorteur>, 'deuxJets'> =>
  (c && jetteDeuxFois(c, jet, catalogueDu(s)) ? { deuxJets: true } : {});

/** Les DR et le plafond de DR que le porteur de `jet` ajoute à `cible` (`LectureDuPorteur`, `apportsDuPorteur`), son dé jeté. LDB 10 l.19 ; MDG 82 l.17 ; LDB 40 l.57 */
export function lireLePorteur(s: PartieLue, jet: JetDeTest, cible: Cible): ReturnType<LectureDuPorteur> {
  const { teste } = jet;
  if ('puissance' in teste) return { toute: 0, reussite: 0 };
  const c = porteurDuJet(s, jet);
  const duPorteur = { ...jet, teste };
  const a = apportsDuPorteur(s, duPorteur, c, cible);
  return { toute: a.dr, reussite: a.reussite, ...deuxJetsDe(s, c, duPorteur), ...(a.cible.plafondDR === undefined ? {} : { plafondDR: a.cible.plafondDR }) };
}

type JetDuPorteur = JetDUneFiche & Pick<JetDeTest, 'porteur'>;

/** Le jet neuf `jet` contre `cible`, ce que son porteur y apporte compris (`apportsDuPorteur`) : sa cible et sa
 *  modulation. CRB 024 l.50-63 */
function jetModule(s: PartieLue, jet: JetDuPorteur, cible: Cible): { cible: Cible; modulation: ModulationDuJet; echec: boolean } {
  const c = porteurDuJet(s, jet);
  const a = apportsDuPorteur(s, jet, c, cible);
  return { cible: a.cible, modulation: { solde: soldeDuTest(c, a.q, a.cible, catalogueDu(s)).net, dr: a.dr, reussite: a.reussite, ...(a.office === null ? {} : { office: a.office }), ...deuxJetsDe(s, c, jet) }, echec: a.echec };
}

/** La modulation du jet neuf `jet` contre `cible` (`jetModule`), `null` quand son porteur échoue d'office. CRB 024 l.50-63 */
export function modulationDuJet(s: PartieLue, jet: JetDuPorteur, cible: Cible): ModulationDuJet | null {
  const j = jetModule(s, jet, cible);
  return j.echec ? null : j.modulation;
}

/** Le solde net d'Avantage du jet neuf `jet` contre `cible` (`jetModule`), avant son dé. CRB 024 l.50-54 */
export const soldeAttendu = (s: PartieLue, jet: JetDuPorteur, cible: Cible): number => jetModule(s, jet, cible).modulation.solde;

/** La probabilité (0 à 1) de réussite du jet neuf `jet` contre `cible` (`jetModule`), de `drExige` DR au moins, ses lignes `modsDR`
 *  lues à chaque dé : la fréquence que
 *  rendrait le dé. CRB 024 l.50-54 ; HEPG 47 l.175 */
export function chancesDuJet(s: PartieLue, jet: JetDuPorteur, cible: Cible, drExige = 0, modsDR: readonly LigneDeDR[] = []): number {
  const porteur = porteurDuJet(s, jet);
  if (porteur && prochainTestDOffice(porteur, { skill: jet.teste.skill, contexte: jet.contexte }, catalogueDu(s))) return 1;
  const j = jetModule(s, jet, cible);
  return j.echec ? 0 : probabiliteDeReussite(j.cible, undefined, catalogueDu(s), { ...j.modulation, auDe: (roll) => drAuDe({ roll, sources: j.cible.sources }, modsDR, true) }, drExige);
}

/** Le seuil que le jet neuf `jet` contre `cible` (`jetModule`) annoncera : son plus haut dé qui réussit. CRB 024 l.24-27, l.50-54 */
export function seuilDuJet(s: PartieLue, jet: JetDuPorteur, cible: Cible): number {
  const j = jetModule(s, jet, cible);
  return seuilModule(j.cible, j.modulation, undefined, catalogueDu(s));
}
