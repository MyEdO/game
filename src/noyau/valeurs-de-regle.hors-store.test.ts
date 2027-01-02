/**
 * LES VALEURS D'UNE RÈGLE SE RÈGLENT (MyEdO/game#8128) : chacune se lit dans sa fiche ou son réglage, et une valeur changée au catalogue change ce que le jeu en fait.
 * LDB 23 l.5 ; ADE II 27 l.42, ADE II 28 l.21, l.46 ; ADE3 07 l.29 ; MDG 63 l.112-122, MDG 75 l.29 ; AA 21 l.5 ; EERC 100 l.63 ; MSRC 40 l.267
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { collectionDuCatalogue, composer, entreeDe, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { drQuIlFaut, valeursDesAccords } from '../engine/accords';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { EFFET_DU_PRET, pretDe } from '../engine/dettes';
import { effectifEnArmes, nombreDHommes, presenceDuGuet } from '../engine/effectifs';
import { BELLIGERANTE, FACTIONS_DES_CRANS, GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { chebyshev } from '../engine/grid';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { EXTENUE, resolution } from '../engine/resolution.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { montees } from '../engine/metierDesHommes';
import { fromBrass, toBrass } from '../engine/money';
import { bargainPct, facteurDeVenteSansMarchandage } from '../engine/bargain';
import { serviceDuJet, trimestreEchu } from '../engine/contacts';
import { gagesHebdo } from '../engine/gages';
import { gagesDesOuvriers, valeursDuConseil } from '../engine/gouvernement';
import { ecrireLesGrimoires } from '../engine/grimoire';
import { poserLInventaire } from '../engine/items/pose';
import { chargeReach, distanceDeCourse, drDuSaut, porteesDuSaut } from '../engine/movement';
import { effectiveRangeMetres, overcastDurationParts, overcastStepCost } from '../engine/overcast';
import { heuresAvantLEvenementDePort, joursEntreEvenementsDeBord } from '../engine/seaVoyage';
import { deDeLEndurancePerdue } from '../engine/provisions';
import { initialAdvantagePools } from '../engine/advantagePool';
import { allureEnduranceHours, mountedSpeedKmh, type PartyMount } from '../engine/mountTravel';
import { drSansBras, undercrewPenalty } from '../engine/crewMorale';
import { multDesRumeurs, TABLES_DE_RUMEURS } from '../engine/landCargo';
import { prixDeLaConstruction, sortesABatir } from '../engine/constructions';
import { diseaseTestModLines } from '../engine/disease';
import { isDrunk, porteurDIvresse } from '../engine/drunkenness';
import { issueDeMarge } from '../engine/issueDeTest';
import { cleDeDe } from '../engine/faitsDOp';
import { roundsDeRetenue } from '../engine/items/retenue';
import { createHero, repartitionDeCarriere, speciesSkillDefaults, valeursDeLaCreation } from '../engine/character';
import { drDuDesarmement, esquiveDegage, metresDeLaPoussee } from '../engine/combatFeatures/dispatch';
import { distanceDeDispersion } from '../engine/scatter';
import { reparationParUnHeros } from '../engine/repair';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { deblocageDuModele } from '../engine/items/mecanisme';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { corpsDuRenvoi } from './combat/deroulementDesCritiques';
import { tableTotale } from '../lib/tableTotale';
import { etapeDuVentVariable, TABLES as TABLES_DU_VENT } from './ventVariable';
import { navigationFluviale } from '../engine/riverNavigation';
import { tonneauxDuBord } from '../engine/seaNavigation';
import { choixDuDesarmer, distancesDuDesarmement } from './combat/crochets';
import { casesDeLaPoussee } from './combat/porteBouclier';
import { roundsDuRapprochement } from './grappins';
import { chuteSurEchecDEscalade } from './monde/climbMove';
import { encouragementDuMeneur, gainAuCalme } from './monde/commandTeam';
import { statblockToCombatant } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { BARGE, bargeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { jeterLesPlanches } from './voyageEnMer/bord';
import { pointsARepartir    } from './creation/brouillon';
import { newDraft, jetsDeCarriereRestants } from './creation/tiragesDuBrouillon';
import { bornesDuCompteur } from './creation/choixDuBrouillon';
import { procedureDe } from './creation/procedure';
import { exigenceDuNiveau } from './monde/planDuNiveau';
import { offresDeTrait } from './progressionDuHeros';
import { avanceDeRupture, valeursDeLaPoursuite } from '../engine/pursuit';
import { ligneAuDR, ligneDeRegle } from '../engine/reglesChiffrees';
import { suivants } from '../engine/vieDeChef';
import { applyOps } from '../engine/ops';
import { defaultTravelRole, seTenteAuSite, stageAssignmentFromRoles } from '../engine/postesDEtape';
import { activitiesFor } from '../engine/activities';
import { CONDITIONS_DE_REDDITION, consent, mortsAuCamp, resistanceDe, valeursDuSiege } from '../engine/siegeDUnePlace';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import type { ActiveEffect, Combatant } from '../engine/types';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { enScene } from '../hote/enScene';
import { deJours, faits, garnison, guet, milice, partie, rouverte, sousLesFactionsDeTest, tour, veille } from '../bancDeLaGarde.testkit';
import { hommesDuDu, prixDuPresent, refusEnversLaFaction, semainesDuDu, suivreLesAccords } from './accords';
import { effectifMax, tirerUneBande } from './bandeDeRencontre';
import { lesDesA } from './battleRng.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { plafondDuTresor } from './bourseDuLieu';
import { captifsEnJeu, prixDuCaptif } from './captifs';
import { carteDeMer } from './carteDeMer.testkit';
import { deciderLesConstructions } from './chantierDuLieu';
import { hommesDeLAppel, prixDuChef } from './chefs';
import { refusEnversUneFranche } from './compagniesFranches';
import { reglerLesInterets } from './creances';
import { freshState, get, set, poserLeBancDeMer } from '../voyageEnMer.testkit';
import { crochetDuFeu } from './feuDuDecor';
import { heros } from './herosDeRencontre.testkit';
import { finDeLaPeriode } from './interlude/periode';
import { budgetDActivites } from './interlude/budget';
import { delitsRecents } from './justiceDuTour';
import { epargneDuGroupe } from './preparerLeDepart';
import { eclaireursDuTour, faitNouvelle, nombresDits } from './renseignement';
import { viragesAdmis } from './shipManeuver';
import { poidsDerriereLesMurs, pourraitAffamer, reserveDuLieu } from './placeAssiegee';
import { preparatifsDuTrajet } from './preparatifs';
import { garderLesPrisonniers } from './prisonniers';
import { gagesOffertsAuPoste, sonderLeLieu, suivreLesAffiches } from './recrutement';
import { estEngorge } from './refugies';
import { chargesDeLaFaction } from './regieDesLieux';
import { emptyScene } from './monde/sceneNeuve';
import { auditoireDe, etapeDeLaVoix, refusDeProposer, tenirLesSieges } from './siegerEnVille';
import { suiteDesImpayes } from './soldeDesTroupes';
import { recettes, villeDe } from './villes';
import { jouerLaMancheDePoursuite } from './voyageEnMer/poursuite';
import { avantLeProchainMoisSansFrais } from './voyageEnMer/temps';
import { A, B, C, D, ordonnerAuSiege, poserSous } from './tourDeCampagne.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { avanceEtapeCascade, deAuDR } from './cascade.testkit';
import { pourvoirLesPostes } from './chefsDePoste';
import { menerLaDiplomatie } from './diplomatieDeLIA';
import { eclaireurDeLIA, rentrerLesEclaireurs } from './eclaireurs';
import { crochetDeLaConception } from './enfants';
import { partsDuGain } from './bourseFlow';
import { devisDeTrajet } from './devisDeTrajet';
import { poserLEtat } from '../engine/poseDesEtats';
import { COND } from '../engine/etatsNommes';
import { auSiege } from '../hote/geste.testkit';
import { remettreLesParts } from './equipes';
import { gardeDuLieu, mobiliserLaTroupe } from './garde';
import { buildScene } from './mapSpec';
import { baissesDePrixMax } from './troc';
import { bordsDuDeploiement, departsDesCamps } from './monde/bordsDuPlateau';
import { nouvellesDuMonde } from './nouvelles';
import { adversaireDeCourse } from './pursuit.testkit';
import { ouvrirLaPoursuite, pursuitOf } from './pursuitFlow';
import { risquesDesCouchages } from './ouvertureDuRepos';
import { prixDuCouchage, appariementEnChambres } from './chambresDuRepos';
import { sourceSansDe } from './rollSeam';
import { quartIndex } from './shipCrew';
import { difficulteAuDessusDuStatut } from './tenirLesComptes';
import { cloreApresLesRixes, roundsDeLaRencontre } from './tourDeCampagne/bataille';

type Fiche = { readonly id: string };

/** La guilde et la ligue, qui traitent l'une avec l'autre. */
const FACTIONS = [...LIVRE_DES_FACTIONS['factions.json'], ...FACTIONS_DES_CRANS].map((f) => ({ ...f, traite: 'accords', captifs: 'rancon' }));
const BASE = { ...BIBLIOTHEQUE, 'factions.json': [...FACTIONS, ...(BIBLIOTHEQUE['factions.json'] as readonly Fiche[])] } as typeof BIBLIOTHEQUE;
/** La base vivante sous les réglages `regles`, chaque champ de `champs` posé à la fiche `id` du document `fichier`. */
const sous = (regles: Composition['regles'] = {}, fichier?: string, id?: string, champs: object = {}): Catalogue => composer({
  ...BASE, ...(fichier ? { [fichier]: (BIBLIOTHEQUE[fichier] as readonly Fiche[]).map((f) => (f.id === id ? { ...f, ...champs } : f)) } : {}),
}, { regles: { 'regie-des-lieux': true, 'cout-de-la-guerre': true, ...regles } });
const fiche = (id: string, champs: object): Catalogue => sous({}, 'regles.json', id, champs);
const TEL_QUEL = sous();
/** La fiche des éclaireurs du tour, `champs` changés. */
const eclaireurs = (champs: object): Catalogue => fiche('eclaireurs-en-campagne', { eclaireursDuTour: { ...eclaireursDuTour(TEL_QUEL), ...champs } });

sousLesFactionsDeTest(FACTIONS);
/** Ce que lit `f` d'une partie où la guilde tient D et ses dix soldats, sous le catalogue `cat`. */
const enPartie = <T>(f: (s: never, etat: ReturnType<ReturnType<typeof partie>['partie']['etat']>) => T) => (cat: Catalogue): T => {
  const o = partie({ [D]: garnison(10) }, { tenants: { [D]: GUILDE }, lieux: { [D]: { habitants: 900, taille: 2, richesse: 2 } }, regles: { 'regie-des-lieux': true, 'cout-de-la-guerre': true } });
  const s = { ...o.partie.etat(), catalogue: cat };
  try { return f(s as never, s); } finally { o.partie.fermer(); }
};
const proportion = (f: (cat: Catalogue) => number) => (cat: Catalogue): number => f(cat) / f(TEL_QUEL);

/** L'état `s` tenu en mémoire, par les deux mains qu'un pas du monde reçoit. */
function tenu(s: object) {
  let etat = s as Jeu & CatalogueDeLaPartie;
  return { get: () => etat as never, set: ((p: object | ((e: Jeu) => object)) => { etat = { ...etat, ...(typeof p === 'function' ? p(etat) : p) }; }) as never, lire: () => etat };
}
const AVEC_REFUGIES = {
  worldMap: { routes: [], places: [{ id: A, effectif: milice(12, garnison(100)) }, { id: B }] },
  postesDesLieux: { [A]: { refugies: { origines: { [B]: milice(12) } } } },
};
const ENJEUX = { entente: 50, attendue: 65, rapport: 1, ennemiCommun: false };
const SIEGE_LASSE = { label: 'Conseil', sieges: [{ id: 'temple', label: 'Temple' }] };

const LOUEE = { id: 'louee', label: 'Louée', reserve: [], position: null };
const PERIODE = { tourDeCampagne: {}, entreDeuxAventures: { ouverte: 0, perHero: {} } };

const accords = (champs: object): Catalogue => fiche('diplomatie', { valeursDesAccords: { ...valeursDesAccords(TEL_QUEL), ...champs } });
const place = (champs: object): Catalogue => fiche('affamer-une-place', { valeursDuSiege: { ...valeursDuSiege(TEL_QUEL), ...champs } });
const conseil = (champs: object): Catalogue => fiche('peser-sur-un-conseil', { valeursDuConseil: { ...valeursDuConseil(TEL_QUEL), ...champs } });
const poursuite = (champs: object): Catalogue => fiche('poursuite', { valeursDeLaPoursuite: { ...valeursDeLaPoursuite(TEL_QUEL), ...champs } });
const SEMAINE_EN_MINUTES = joursParSemaine(TEL_QUEL) * MINUTES_PER_DAY;
const nuit = entreeDe('regles', 'nuit-a-l-auberge', TEL_QUEL)!.nuitALAuberge!;
/** Ce que la guilde pense du groupe de `s` : `score`. */
const reputation = (s: Jeu, score: number) => ({ reputations: { [s.compagnieDuGroupe]: { [GUILDE]: { score, depuis: s.gameTime } } } });
/** Le groupe de `s`, puis la guilde. */
const entre = (s: Jeu) => [{ compagnie: { id: s.compagnieDuGroupe } }, { faction: { id: GUILDE } }];
/** D, dont `elu` tient un siège du conseil, sa popularité à `score`. */
const enVille = (s: Jeu, score: number) => ({
  ...s, party: [heros('elu', 40, [])], villes: { [D]: { caisse: 0, tenus: { temple: [{ id: 'elu' }] } } }, postesDesLieux: { [D]: { jauges: { popularite: { score, depuis: s.gameTime } } } },
});

/** Trois lieux pris, un par tour, le dernier au tour en cours. */
const monde = (catalogue: Catalogue) => ({
  catalogue, tourDeCampagne: { numero: 9 }, party: [], compagnies: [], journal: [], faitsDuTour: [7, 8, 9].map((numero) => ({ fait: { genre: 'prise', numero, lieu: { id: `l${numero}` } } })),
}) as never;

/** Une poursuite simple ouverte sous `cat`, l'un qui fuit `a` et `b`, sa Distance de départ à `distance`. */
function ouvrirLaCourse(cat: Catalogue, distance: number, reste: object = {}) {
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.recomposer(cat);
  banc.setState({ party: [heros('h', 40, [])] });
  const fiches = ['a', 'b'].map((id) => adversaireDeCourse(id, id));
  ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards: [{ id: 'h' }], poursuivants: fiches.map(({ id }) => ({ id })), fiches, distance, ...reste });
  return banc;
}
const courseOuverte = (cat: Catalogue, distance: number) => pursuitOf(ouvrirLaCourse(cat, distance).getState())!;
/** Combien de Sorts compte le grimoire vierge que porte un sorcier d'un Domaine. VDM 10 l.23 */
const grimoire = (cat: Catalogue) => {
  const sorcier = heros('s', 40, [], { talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] });
  poserLInventaire(sorcier, [{ ...itemFromTrappingById('grimoire', idsDeTest)!, sortsEcrits: undefined }]);
  ecrireLesGrimoires(sorcier, cat);
  return sorcier.items![0].sortsEcrits?.length;
};
/** Les jours jusqu'au terme d'une conception. LDB 43 l.50 */
function terme(cat: Catalogue): number {
  const banc = ouvrirLeBanc();
  banc.recomposer(cat);
  const accord = { id: 'union', lancement: 1, sourceSpellId: 'union', passive: [{ op: 'concevoir' }] } as unknown as ActiveEffect;
  const couple = (['F', 'M'] as const).map((sex) => heros(sex, 40, [], { species: 'humains-reiklander', appearance: { sex } as never, activeEffects: [{ ...accord }] }));
  banc.setState({ party: couple });
  crochetDeLaConception(banc.getState, banc.setState).onConception(banc.getState().party[0]);
  const { scheduledEffects, gameTime } = banc.getState();
  return (scheduledEffects[0].executeAt - gameTime) / MINUTES_PER_DAY;
}
/** Un flux qui tire le premier offert, puis le deuxième, et ainsi de suite. */
const unParUn = () => { let rang = 0; return Object.assign(() => 1, { parmi: <T>(liste: readonly T[]) => liste[rang++ % liste.length] as T | undefined }); };
/** Un plateau de rencontre à trois camps. */
const PLATEAU = { ...buildScene({ id: 'plateau', label: 'Plateau', size: [30, 6], terrain: 'herbe', heroStart: [1, 3], ambientLight: 'jour', entryPoints: { adverse: [28, 3] }, encounters: [{ id: 'duel' }] }) };
PLATEAU.encounters = PLATEAU.encounters.map((e) => ({ ...e, adversaire: { id: 'adverse' } }));

describe('une valeur changée au catalogue change le jeu', () => {
  it.each<[string, (cat: Catalogue) => unknown, Catalogue, unknown, unknown]>([
    ['la période entre deux aventures', (catalogue) => finDeLaPeriode({ ...PERIODE, catalogue } as never)! / joursParSemaine(catalogue), sous({ 'interlude-periode-semaines': 5 }), 3, 5],
    ['le rythme des Activités', (cat) => [1, 9].map((n) => budgetDActivites(heros('h', 40, []), n, undefined, cat).budget), fiche('activites-d-intermede', { rythmeDesActivites: { parSemaine: 2, plafond: 5 } }), [1, 3], [2, 5]],
    ['les charges d’avance', proportion(enPartie((s) => chargesDeLaFaction(s, GUILDE as never))), sous({ 'charges-d-avance-semaines': 6 }), 1, 3],
    ['le trésor d’avance', proportion(enPartie((s) => plafondDuTresor(s, GUILDE as never))), sous({ 'caisse-d-avance-semaines': 4 }), 1, 0.5],
    ['la caisse d’avance', (cat) => villeDe({ villes: {}, worldMap: { places: [{ id: A, habitants: 8000 }] }, catalogue: cat } as never, A).caisse / villeDe({ villes: {}, worldMap: { places: [{ id: A, habitants: 8000 }] }, catalogue: TEL_QUEL } as never, A).caisse, sous({ 'caisse-d-avance-semaines': 4 }), 1, 0.5],
    ['l’échéance d’un tribut', (catalogue) => semainesDuDu({ catalogue } as never, { nature: { id: 'tribut' as never } }), fiche('diplomatie', { valeursDesAccords: { ...valeursDesAccords(TEL_QUEL), echeanceSemaines: 6 } }), 4, 6],
    ['les vivres d’une place', enPartie((s) => reserveDuLieu(s, D)), fiche('affamer-une-place', { valeursDuSiege: { ...valeursDuSiege(TEL_QUEL), reserveJours: 40 } }), 28, 40],
    ['les jours sans solde', (cat) => suiteDesImpayes({}, 2, 0, cat).suite, fiche('cout-de-la-guerre', { joursSansSolde: 3 }), 'seRetiennent', 'attendent'],
    ['le prix d’un chef débauché', proportion(enPartie((_s, s) => {
      const compagnies = [{ ...LOUEE, effectif: { garnison: [{ id: 'soldat', count: 3 }] }, franche: { capitaine: 'c', depuis: 0 }, reserve: [{ heros: heros('c', 40, []), lieu: null }] }];
      return toBrass(prixDuChef({ ...s, compagnies } as never, { compagnie: LOUEE.id as never }));
    })), fiche('loyaute-des-chefs', { semainesPourDebaucher: 8 }), 1, 2],
    ['la rançon', proportion((catalogue) => prixDuCaptif({ catalogue }, { lot: { hommes: garnison(1) } } as never)), fiche('prisonniers-de-guerre', { captivite: { ranconSemaines: 8, ranconDOrSemaines: 24 } }), 1, 2],
    ['le mois du scorbut', (cat) => avantLeProchainMoisSansFrais([{ porteur: { regimeDeBord: { joursSansVivreFrais: 5, joursDeSoupe: 0 } } }] as never, 0, cat) / MINUTES_PER_DAY, fiche('maladies-a-bord', { scorbut: { joursDuMois: 10, joursDeSoupe: 5 } }), 25, 5],
    ['les délits récents d’un lieu', (catalogue) => delitsRecents({ catalogue, tourDeCampagne: { numero: 9 }, faitsDuTour: [5, 6, 9].map((numero) => ({ fait: { genre: 'delit', numero, lieu: { id: A } } })) } as never, A), sous({ 'guet-en-eveil-tours': 1 }), 2, 1],
    ['l’argent gardé au départ', enPartie((_s, s) => epargneDuGroupe({ ...s, party: [withBourseMoney(heros('h', 40, []), fromBrass(900), idsDeTest)], compagnieDuGroupe: 'groupe', compagnies: [{ id: 'groupe' }] } as never)), sous({ 'epargne-de-depart-sous': 600 }), 240, 600],
    ['le plus grand virage d’un navire', (cat) => Math.max(...viragesAdmis(null, 'coque', cat)), sous({ 'virage-d-une-manoeuvre': 4 }), 2, 4],
    ['ce qui fait nouvelle d’une garnison', (cat) => faitNouvelle({ hommes: 30, jour: 0, dOu: 'vue' }, 42, cat), eclaireurs({ partDUneNouvelle: { num: 1, den: 2 } }), true, false],
    ['les nombres qu’un mensonge dit', (cat) => nombresDits({ hommes: 20, jour: 0, dOu: 'dite' }, 20, cat).faux.length, eclaireurs({ partsDuMensonge: [{ num: 1, den: 1 }] }), 4, 0],
    ['le DR qu’il faut pour un accord', (cat) => drQuIlFaut(ENJEUX, cat), fiche('diplomatie', { valeursDesAccords: { ...valeursDesAccords(TEL_QUEL), pasDEntente: 5 } }), 2, 3],
    ['la reddition d’une place', (cat) => CONDITIONS_DE_REDDITION.filter((c) => consent(resistanceDe(undefined, { hommes: 1, bouches: 1, reserve: 2, secours: true, intenable: false }, cat), c, cat)), fiche('affamer-une-place', { valeursDuSiege: { ...valeursDuSiege(TEL_QUEL), secoursJours: 5 } }), [], ['libreSortie']],
    ['la maladie d’un camp', (cat) => [false, true].map((hiver) => mortsAuCamp(100, 1, hiver, cat)), fiche('affamer-une-place', { valeursDuSiege: { ...valeursDuSiege(TEL_QUEL), maladiePct: 20, maladieHiverPct: 50 } }), [5, 10], [20, 50]],
    ['une voix que l’on presse', enPartie((s) => auditoireDe({ ...(s as Jeu), villes: { [D]: { caisse: 0, tentatives: { temple: 3 } } } } as never, D, SIEGE_LASSE as never, { issues: [{ id: 'oui' }], positions: {} } as never, 'oui').length), fiche('peser-sur-un-conseil', { valeursDuConseil: { ...entreeDe('regles', 'peser-sur-un-conseil', TEL_QUEL)!.valeursDuConseil, tentatives: 3 } }), 1, 0],
    ['les captifs d’un garde', enPartie((_s, s) => {
      const t = tenu({ ...s, postesDesLieux: { [D]: { prisonniers: [{ id: 'lot', faction: { id: LIGUE }, depuis: s.gameTime, hommes: garnison(60) }] } } });
      garderLesPrisonniers(t.get, t.set, s.gameTime);
      return captifsEnJeu(t.lire())[0].nombre;
    }), sous({ 'captifs-par-garde': 3 }), 50, 30],
    ['l’appel à un chef ami', enPartie((s) => hommesDeLAppel(s, { lieu: D, poste: 'garnison' })), fiche('loyaute-des-chefs', { appelDUnChef: { donnesPct: 50, gardesPct: 50 } }), 2, 5],
    ['le poids d’un défenseur', enPartie((s, { compagnieDuGroupe }) => poidsDerriereLesMurs(s, [compagnieDuGroupe], D)), fiche('escarmouche-hors-scene', { valeursDeLEscarmouche: { poidsDUnDefenseur: 3, hommesAuPlateau: 12, saisonsDeLaMilice: ['ete'], roundsDUnSiege: 5 } }), 2, 3],
    ['les saisons de la milice', (cat) => (['ete', 'hiver'] as const).map((x) => nombreDHommes(effectifEnArmes(milice(5), x, cat))), fiche('escarmouche-hors-scene', { valeursDeLEscarmouche: { poidsDUnDefenseur: 2, hommesAuPlateau: 12, saisonsDeLaMilice: ['ete'], roundsDUnSiege: 5 } }), [5, 5], [5, 0]],
    ['l’impôt que vote un conseil', (catalogue) => (['bas', 'haut'] as const).map((n) => recettes({ worldMap: { places: [{ id: A, habitants: 8000 }] }, catalogue } as never, A, n) / recettes({ worldMap: { places: [{ id: A, habitants: 8000 }] }, catalogue } as never, A)), sous({ 'impot-bas-pct': 50, 'impot-haut-pct': 200 }), [0.75, 1.25], [0.5, 2]],
    ['les gradés d’une troupe', (cat) => montees(garnison(40), () => 40, cat).map((m) => m.nombre), sous({ 'grade-de-troupe-hommes': 20 }), [4], [2]],
    ['le niveau d’un gradé', (cat) => montees(garnison(40), () => 40, cat).length, sous({ 'grade-de-troupe-niveau': 2 }), 1, 0],
    ['les réfugiés d’un lieu', (catalogue) => estEngorge({ ...AVEC_REFUGIES, catalogue } as never, A), sous({ 'refugies-engorgement-pct': 20 }), true, false],
    ['le niveau des candidats', (cat) => gagesOffertsAuPoste({ carriere: 'soldat' as never }, cat).length, sous({ 'recrutement-niveau-des-candidats': 1 }), 2, 1],
    ['l’Activité de site qui coûte', (cat) => seTenteAuSite({ resolution: resolution({ skill: { id: 'survie' }, difficulty: 'intermediaire' }, [], [[EXTENUE]]) } as never, 25, cat), sous({ 'site-activite-cible': 30 }), true, false],
    ['qui part fourrager', (cat) => stageAssignmentFromRoles([heros('h', 40, [], { characteristics: { intelligence: 40, initiative: 50 } as never })], activitiesFor('voyage', cat).filter((a) => ['approvisionnement', 'rester-aux-aguets'].includes(a.id)), cat, 3).h.activityId, sous({ 'fourrage-cible': 100 }), 'approvisionnement', 'rester-aux-aguets'],
    ['qui prend un rôle épuisant', (cat) => {
      const ids = collectionDuCatalogue('profilsDeVoyage', cat).filter((p) => p.passive?.some((op) => op.op === 'etatTenace')).flatMap((p) => p.activites ?? []);
      return defaultTravelRole(heros('h', 40, []), activitiesFor('voyage', cat).filter((a) => ids.some((id) => id === a.id)), cat) !== null;
    }, sous({ 'role-epuisant-cible': 1 }), false, true],
    ['les semaines que vaut un homme de main', proportion((cat) => toBrass(gagesHebdo({ tier: 'argent', standing: 1 }, cat))), fiche('mercenaires', { travauxParSemaine: 12 }), 1, 0.5],
    ['la journée d’un ouvrier', (cat) => gagesDesOuvriers(2, cat), fiche('peser-sur-un-conseil', { valeursDuConseil: { ...valeursDuConseil(TEL_QUEL), statutDUnOuvrier: { tier: 'bronze', standing: 5 } } }), 6, 10],
    ['les hommes qui suivent leur chef', (cat) => [-5, 0, 1].map((dr) => suivants(20, cat, dr)), fiche('loyaute-des-chefs', { hommesDuPartant: { partPct: 20, parDRPct: 20, auMoinsPct: 0 } }), [2, 10, 12], [0, 4, 8]],
    ['un Marchandage gagné', (cat) => bargainPct(true, 0, false, cat), sous({ 'marchandage-gagne-pct': 30 }), 10, 30],
    ['un Marchandage Stupéfiant', (cat) => bargainPct(true, 6, false, cat), sous({ 'marchandage-stupefiant-pct': 30 }), 20, 40],
    ['un Marchandage de Négociateur', (cat) => bargainPct(true, 0, true, cat), sous({ 'marchandage-negociateur-pct': 30 }), 20, 40],
    ['une vente sans Marchandage', (cat) => facteurDeVenteSansMarchandage(cat), sous({ 'vente-sans-marchandage-pct': 20 }), 0.5, 0.2],
    ['les baisses de prix d’une vente', (cat) => baissesDePrixMax(cat), sous({ 'marche-baisses-de-prix-max': 2 }), 4, 2],
    ['le quart d’un navire', (cat) => quartIndex(480, cat), sous({ 'mer-quart-minutes': 120 }), 2, 4],
    ['l’achat au-dessus du Statut', (cat) => difficulteAuDessusDuStatut(heros('h', 40, []), 1e9, cat), sous({ 'marche-tenir-comptes-crans-max': 1 }), 'tresDifficile', 'complexe'],
    ['l’avance du fuyard', (cat) => [false, true].map((sansCoup) => avanceDeRupture({ voie: 'fuite', sansCoup }, cat)), poursuite({ avanceSousLeCoup: 5, avanceSansCoup: 2 }), [3, 1], [5, 2]],
    ['la Distance où l’on sème', (cat) => courseOuverte(cat, 20).escapeAt, poursuite({ semee: 15 }), 10, 15],
    ['l’évolution d’un Contact', (cat) => trimestreEchu({ suiviJusqua: 0 } as never, 60 * MINUTES_PER_DAY, cat), fiche('evolution-des-contacts', { evolutionJours: 30 }), false, true],
    ['la qualité d’un Contact', (cat) => serviceDuJet(3, cat) === serviceDuJet(4, cat), fiche('qualite-des-contacts', { seuilsDeQualite: [1, 5, 7, 9, 10] }), false, true],
    ['le prix d’une nuit', (cat) => [['repas', 'pietre'], ['grande', 'normale']].map(([id, q]) => toBrass(prixDuCouchage({ id } as never, q as never, 100, cat)) / toBrass(prixDuCouchage({ id } as never, 'normale', 100, TEL_QUEL))), fiche('nuit-a-l-auberge', { nuitALAuberge: { qualities: { ...nuit.qualities, pietre: { prixPct: 25, courantePct: 40 } }, chambres: { ...nuit.chambres, grande: { lits: 3, prixPct: 400 } } } }), [0.5, 1], [0.25, 2]],
    ['le repas de piètre qualité', (cat) => risquesDesCouchages({ couchages: [{ id: 'repas' }], quality: 'pietre' } as never, { food: 'repas', lodging: 'commune' } as never, cat).map((r) => r.pourcent), fiche('nuit-a-l-auberge', { nuitALAuberge: { qualities: { ...nuit.qualities, pietre: { prixPct: 25, courantePct: 40 } }, chambres: { ...nuit.chambres, grande: { lits: 3, prixPct: 400 } } } }), [10], [40]],
    ['les lits d’une chambre', (cat) => new Set(Object.values(appariementEnChambres(['a', 'b', 'c', 'd'].map((id) => heros(id, 40, [])), 'grande', cat))).size, fiche('nuit-a-l-auberge', { nuitALAuberge: { qualities: { ...nuit.qualities, pietre: { prixPct: 25, courantePct: 40 } }, chambres: { ...nuit.chambres, grande: { lits: 3, prixPct: 400 } } } }), 1, 2],
    ['la présence du Guet', (cat) => [20, 9].map((n) => presenceDuGuet({ presenceDuGuet: 2, guet: { complet: 10 }, effectif: guet(n) }, cat)), fiche('presence-du-guet', { paliersDuGuet: { renfortPct: 300, creuxPct: 95 } }), [3, 1], [2, 0]],
    ['l’allonge d’un saut', (cat) => [drDuSaut(3, 1.5, cat), drDuSaut(3, 1.12, cat)], fiche('saut', { allongeDuSaut: { aLaReussiteCm: 10, parDRCm: 10, auPlusM: 2 } }), [2, 0], [5, 2]],
    ['la portée d’un saut', (cat) => porteesDuSaut(3, 1, cat).max, fiche('saut', { allongeDuSaut: { aLaReussiteCm: 15, parDRCm: 30, auPlusM: 5 } }), 3, 6],
    ['la grossesse', terme, sous({ 'grossesse-jours': 100 }), 280, 100],
    ['la part suffisante d’une bande', (cat) => tirerUneBande(unParUn(), [{ profil: 'petit', valeur: 5, peuple: 'p' }, { profil: 'grand', valeur: 9, peuple: 'q' }], { valeur: 9, effectifMax: 1 }, cat)[0].profil, sous({ 'rencontre-part-suffisante-pct': 50 }), 'grand', 'petit'],
    ['la profondeur d’un bord', (cat) => bordsDuDeploiement(PLATEAU, PLATEAU.encounters[0], 2, cat)[0].bord.w, sous({ 'bord-de-camp-cases': 3 }), 2, 3],
    ['l’écart des camps', (cat) => { const [, , trois, quatre] = departsDesCamps(PLATEAU, PLATEAU.encounters[0], { x: 1, y: 3 }, 4, cat); return chebyshev(trois.depart, quatre.depart) >= 6; }, sous({ 'ecart-des-camps-cases': 1 }), true, false],
    ['les nouvelles d’une personne', (catalogue) => nouvellesDuMonde(monde(catalogue), ['places']).length, sous({ 'nouvelles-par-personne': 1 }), 2, 1],
    ['les tours d’une nouvelle', (catalogue) => nouvellesDuMonde(monde(catalogue), ['places'], 9).length, sous({ 'nouvelles-tours': 1 }), 3, 1],
    ['les hommes d’une bande', (cat) => tirerUneBande(sourceSansDe('bande'), [{ profil: 'x', valeur: 1, peuple: 'p' }], { valeur: 50, effectifMax: effectifMax(cat) }, cat)[0].effectif, sous({ 'rencontre-effectif-max': 5 }), 12, 5],
    ['la part de la garnison que l’on mobilise', enPartie((_s, s) => { const t = tenu({ ...s, compagnies: s.compagnies.map((c) => ({ ...c, faction: GUILDE, position: { lieu: D } })) }); mobiliserLaTroupe(t.get, t.set, s.compagnieDuGroupe, 10); return nombreDHommes(t.lire().compagnies[0].effectif); }), sous({ 'garnison-mobilisable-pct': 20 }), 5, 2],
    ['le poste sans chef', enPartie((_s, s) => { const t = tenu({ ...s, postesDesLieux: { [D]: { chefs: { garnison: { id: 'soldat', vacantDepuis: s.gameTime - 8 * MINUTES_PER_DAY } } } } }); pourvoirLesPostes(t.get, t.set); return t.lire().postesDesLieux[D]?.chefs?.garnison?.vacantDepuis === undefined; }), fiche('loyaute-des-chefs', { vacanceSemaines: 2 }), true, false],
    ['les hommes que doit un accord', (catalogue) => hommesDuDu({ catalogue } as never, { effectif: garnison(20) } as never, {}), accords({ hommesUnSur: 5 }), 2, 4],
    ['le moindre présent', enPartie((s, { compagnieDuGroupe }) => toBrass(prixDuPresent(s, compagnieDuGroupe))), accords({ soldeAuMoinsSous: 600 }), 240, 600],
    ['la bande repérée', (cat) => ligneAuDR(ligneDeRegle('embuscade-de-hors-la-loi', 'reperage', {}, cat)!).dr, fiche('embuscade-de-hors-la-loi', { rangees: [{ id: 'reperage', label: 'Repérage', dr: 4, famille: 'jet' }] }), 2, 4],
    ['les Sorts d’un grimoire', (cat) => grimoire(cat), fiche('lecture-au-grimoire', { sortsDuGrimoire: 2 }), 4, 2],
    ['un rapport de forces qui compte', (cat) => drQuIlFaut({ ...ENJEUX, entente: 30, rapport: 8 }, cat), accords({ doublements: 3 }), 2, 1],
    ['une place intenable', (cat) => resistanceDe(undefined, { hommes: 1, bouches: 1, reserve: 20, secours: false, intenable: true }, cat), place({ assautJours: 2 }), 13, 18],
    ['une faction déjà bien disposée', enPartie((_s, s) => refusEnversLaFaction({ ...s, ...reputation(s, 55) } as never, s.compagnieDuGroupe, GUILDE as never, 'present')?.motif), accords({ ententeAcquise: 50 }), 'bourseInsuffisante', 'dejaBienVu'],
    ['un vieux refus', enPartie((_s, s) => { const t = tenu({ ...s, pourparlers: [{ nature: { id: 'treve' }, entre: entre(s), de: 0, le: s.gameTime - 3 * SEMAINE_EN_MINUTES, refuse: 'refuse' }] }); suivreLesAccords(t.get, t.set); return t.lire().pourparlers.length; }), accords({ refusSemaines: 2 }), 1, 0],
    ['les versements manqués', enPartie((_s, s) => { const t = tenu({ ...s, accords: [{ nature: { id: 'tribut' }, entre: entre(s), depuis: s.gameTime, du: { echeance: s.gameTime, manques: 1 } }] }); suivreLesAccords(t.get, t.set); return t.lire().accords.length; }), accords({ manquesAdmis: 3 }), 0, 1],
    ['l’élection d’un siège de ville', enPartie((_s, s) => { const t = tenu(enVille(s, 10)); tenirLesSieges(t.get, t.set, D as never); return (t.lire().villes[D as never]!.scrutins!.temple.echeance - s.gameTime) / MINUTES_PER_DAY; }), conseil({ electionJours: 5 }), 16, 5],
    ['la rue qui se soulève', enPartie((_s, s) => { const t = tenu(enVille(s, 30)); tenirLesSieges(t.get, t.set, D as never); return t.lire().villes[D as never]!.scrutins?.temple !== undefined; }), conseil({ humeurDeRenvoi: 35 }), false, true],
  ])('%s', (_, lire, change, avant, apres) => {
    expect([lire(TEL_QUEL), lire(change)]).toEqual([avant, apres]);
  });

  it('un accord ne se dénonce qu’après ses semaines', () => {
    const refus = enPartie((_s, s) => {
      const groupe = s.compagnieDuGroupe;
      const accords = [{ nature: { id: 'alliance' }, entre: [{ faction: { id: LIGUE } }, { compagnie: { id: groupe } }], depuis: s.gameTime - 3 * joursParSemaine(s.catalogue) * MINUTES_PER_DAY }];
      return refusEnversLaFaction({ ...s, accords } as never, groupe, LIGUE as never, 'denoncer')?.motif;
    });
    expect([refus(TEL_QUEL), refus(fiche('diplomatie', { valeursDesAccords: { ...valeursDesAccords(TEL_QUEL), ruptureSemaines: 2 } }))]).toEqual(['accordTropNeuf', undefined]);
  });

  it('la dette reniée va droit au dernier palier de la table du créancier (ADE3 07 l.29)', () => {
    const impayes = (catalogue: Catalogue) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(catalogue);
      const pret = { id: EFFET_DU_PRET, pret: { montant: 100, creancier: 'P', impayes: 0, interet: 5, refus: 'dette' } } as unknown as ActiveEffect;
      banc.setState({ party: [heros('h', 40, [], { activeEffects: [pret] })] });
      reglerLesInterets(banc.getState, banc.setState, [{ pret: 'h', montant: 5, creancier: 'P', debits: null }], banc.getState().party);
      return pretDe(banc.getState().party[0])!.impayes;
    };
    const table = findEffectTableById('impayes-d-un-pret', TEL_QUEL);
    const entries = (BIBLIOTHEQUE['tables.json'] as unknown as { id: string; entries: { min: number; max: number | null }[] }[]).find((t) => t.id === table.id)!.entries
      .map((e, i, l) => (i === l.length - 1 ? { ...e, min: 5 } : i === l.length - 2 ? { ...e, max: 4 } : e));
    expect([impayes(TEL_QUEL), impayes(sous({}, 'tables.json', table.id, { entries }))]).toEqual([3, 5]);
  });

  it('une flamme portée se rallume après ses minutes (DPG 25 l.83)', () => {
    const eteinteJusqu = (catalogue: Catalogue) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(catalogue);
      const heaume = { ...itemFromTrappingById('heaume-de-mineur', idsDeTest)!, equipped: true };
      const c: Combatant = { ...heros('h', 40, []), items: [heaume], pos: { x: 1, y: 1 } };
      banc.setState({ party: [c], gameTime: 100, scene: emptyScene('grotte') });
      applyOps(c, [{ op: 'feuDuDecor', geste: 'eteindre', portes: true, abritees: true }], { catalogue, idNeuf: idsDeTest, auteurId: null, ...crochetDuFeu(banc.getState, banc.setState) } as never);
      return c.items![0].etat?.jusquA;
    };
    expect([eteinteJusqu(TEL_QUEL), eteinteJusqu(sous({}, 'etats-d-objet.json', 'eteint', { minutesPourRallumer: 7 }))]).toEqual([101, 107]);
  });

  it('un contrat se prolonge dans ses dernières semaines (AA 21 l.5)', () => {
    const refus = enPartie((_s, s) => {
      const [groupe] = s.compagnies, position = { lieu: D };
      const jusqua = s.gameTime + 3 * joursParSemaine(s.catalogue) * MINUTES_PER_DAY;
      return refusEnversUneFranche({ ...s, compagnies: [{ ...groupe, position }, { ...LOUEE, position, sert: groupe.id, franche: { capitaine: 'c', depuis: 0, jusqua } }] } as never, groupe.id, LOUEE.id as never, 'engager')?.motif;
    });
    const change = fiche('compagnies-franches', { delaisDuContrat: { contratSemaines: 8, prolongationSemaines: 4, defiSemaines: 4, successionSemaines: 1, offreSemaines: 2 } });
    expect([refus(TEL_QUEL), refus(change)]).toEqual(['contratEnCours', 'sansInterlocuteur']);
  });

  it('une affiche de recrutement s’efface après ses semaines', () => {
    const tient = (regles: Composition['regles']) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(sous(regles));
      const jour = 3 * joursParSemaine(banc.getState().catalogue);
      banc.setState({ affiches: [{ compagnie: banc.getState().compagnieDuGroupe, lieu: A, poste: { carriere: 'soldat' }, gages: 0, pose: 0, lue: jour }] as never });
      suivreLesAffiches(banc.getState, banc.setState, jour);
      return banc.getState().affiches.length;
    };
    expect([tient({}), tient({ 'affiche-de-recrutement-semaines': 2 })]).toEqual([1, 0]);
  });

  it('un lieu et une affiche amènent ce que disent leurs réglages', () => {
    const venus = (regles: Composition['regles']) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(sous(regles));
      const poste = { carriere: 'soldat' as never };
      sonderLeLieu(banc.getState, banc.setState, A, poste);
      const auLieu = banc.getState().candidats.length;
      banc.setState({ candidats: [], affiches: [{ compagnie: banc.getState().compagnieDuGroupe, lieu: A, poste, gages: 100_000, pose: 0, lue: 0 }] as never });
      suivreLesAffiches(banc.getState, banc.setState, 6);
      return [auLieu, banc.getState().candidats.length];
    };
    const surs = { 'recrutement-chance-au-lieu-pct': 100, 'affiche-de-recrutement-chance-pct': 100 };
    expect([venus(surs), venus({ ...surs, 'recrutement-candidats-au-lieu': 4, 'affiche-de-recrutement-attente': 1 }), venus({ 'recrutement-chance-au-lieu-pct': 0, 'affiche-de-recrutement-chance-pct': 0 })]).toEqual([[2, 3], [4, 1], [0, 0]]);
  });

  it('l’ennemi en vue fait bâtir ce qui défend', () => {
    const batit = enPartie((_s, s) => {
      const t = tenu({ ...s, tresors: { [GUILDE]: 1_000_000 } });
      deciderLesConstructions(t.get, t.set, () => true);
      return entreeDe('lieuxServices', t.lire().postesDesLieux[D]?.chantier?.sorte, TEL_QUEL)?.construction?.themes?.defense !== undefined;
    });
    expect([batit(TEL_QUEL), batit(sous({ 'batir-sous-la-menace-defense': 0 }))]).toEqual([true, false]);
  });

  it('sous l’agitation, on bâtit pour les humbles et pour la foi à leurs poids', () => {
    const batit = (humbles: number, foi: number) => enPartie((_s, s) => {
      const t = tenu({ ...s, tresors: { [GUILDE]: 10_000_000 }, postesDesLieux: { [D]: { jauges: { popularite: { score: 5, depuis: s.gameTime } } } } });
      deciderLesConstructions(t.get, t.set, () => false);
      const themes = entreeDe('lieuxServices', t.lire().postesDesLieux[D as never]?.chantier?.sorte, TEL_QUEL)?.construction?.themes;
      return [(themes?.humbles ?? 0) > 0, (themes?.foi ?? 0) > 0];
    })(sous({ 'batir-sous-l-agitation-humbles': humbles, 'batir-sous-l-agitation-foi': foi }));
    expect([batit(9, 0)[0], batit(0, 0)[0], batit(0, 9)[1], batit(0, 0)[1]]).toEqual([true, false, true, false]);
  });

  it('un voyage demande un Bandage pour ses jours de route (CRB 038 l.31)', () => {
    const requis = (regles: Composition['regles']) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(composer(BIBLIOTHEQUE, { regles: { 'maladie-mode': 'full', 'voyage-etapes': false, ...regles }, coeur: '5e' }));
      banc.setState({ party: [heros('h', 40, [])] });
      return preparatifsDuTrajet(banc.getState(), 'groupe', [{ route: { id: 'r', km: 24, modes: ['pied'] }, jours: 8 }] as never).find((p) => p.sorte === 'pansement')?.requis;
    };
    expect([requis({}), requis({ 'voyage-jours-par-bandage': 2 })]).toEqual([2, 4]);
  });

  it('une table de jeu propose les mises de ses réglages', () => {
    const mises = (regles: Composition['regles']) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(sous({ 'jeux-de-taverne': true, ...regles }));
      banc.setState({ party: [withBourseMoney(heros('h', 40, []), fromBrass(10_000), idsDeTest)], scene: { ...emptyScene('taverne'), entities: [{ id: 'joueur', kind: 'personnage', label: 'Joueur', creature: { id: 'humain' }, pos: { x: 1, y: 1 }, tavernGame: { id: 'al-zahr', stakeBrass: 2 } }] } as never, tavernGames: { result: null, npcId: 'joueur', jeu: { id: 'al-zahr', stakeBrass: 2 } } as never });
      expect(toBrass(bourseOf(banc.getState().party[0]))).toBe(10_000);
      return enScene(banc.getState() as never)?.conversation?.reponses.map((r) => r.id).filter((id) => id.startsWith('mise/'));
    };
    expect([mises({}), mises({ 'taverne-mise-moyenne': 3, 'taverne-mise-forte': 50 })]).toEqual([['mise/2', 'mise/10', 'mise/40'], ['mise/2', 'mise/6', 'mise/100']]);
  });
});

/** Joue `f` sous la bibliothèque dont la fiche `id` a les champs `champs`. */
function bibliothequeOu<T>(id: string, champs: object, f: () => T): T {
  const avant = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...avant, 'regles.json': (avant['regles.json'] as readonly Fiche[]).map((x) => (x.id === id ? { ...x, ...champs } : x)) } as never);
  try { return f(); } finally { remplacerLaBibliotheque(avant); }
}
const JOUR = deJours(1);
const CONSEIL: Gouvernement = { label: 'Conseil', seigneur: { label: 'Le seigneur' }, sieges: [{ id: 'temple', label: 'Le temple', pourvu: 'election' }] };
/** L'issue de l'approche `verbe` de B, que gardent quarante hommes `de`, par la ligue, au dé `d100`, les éclaireurs du tour réglés par `champs`. ADE II 28 l.46 */
const approche = (champs: object, verbe: 'reperer' | 'infiltrer', d100: number, garde = garnison(40)): (string | undefined)[] => bibliothequeOu('eclaireurs-en-campagne', { eclaireursDuTour: { ...eclaireursDuTour(TEL_QUEL), ...champs } }, () => {
  const o = partie({ [B]: garde }, { sous: JOUR, tenants: { [B]: GUILDE } });
  try {
    const ligue = poserSous(o, 'Ligue', ['l'], A, LIGUE, undefined);
    ordonnerAuSiege(o, ligue, { verbe, lieu: B as never });
    lesDesA(5, d100, () => tour(o));
    return faits(o, 'approche').map((f) => f.issue);
  } finally { o.partie.fermer(); }
});

describe('les éclaireurs et les complices se règlent (ADE II 28 l.19-21, l.46)', () => {
  it.each<[string, object, unknown[], unknown[]]>([
    ['le DR d’un éclaireur poursuivi', { drDeLaPoursuite: 0 }, ['compte'], []],
    ['le DR d’un éclaireur sans nouvelle', { drSansNouvelle: 0 }, ['compte'], ['rien']],
  ])('%s', (_, champs, avant, apres) => {
    expect([approche({}, 'reperer', 45), approche(champs, 'reperer', 45)]).toEqual([avant, apres]);
  });

  it('une place d’une autre race est plus dure à infiltrer', () => {
    const nains = { garnison: [{ id: 'nain' as never, count: 40 }] };
    const essais = (cransDUneAutreRace: number) => [10, 15, 20, 25, 30, 35, 40].filter((d) => approche({ cransDUneAutreRace }, 'infiltrer', d, nains)[0] === 'complice').length;
    expect(essais(0)).toBeGreaterThan(essais(3));
  });

  it('un complice se découvre à la chance de la semaine', () => {
    const decouvert = (sous: number) => bibliothequeOu('eclaireurs-en-campagne', { eclaireursDuTour: { ...eclaireursDuTour(TEL_QUEL), decouverteParSemaine: { guet: sous, sans: 5 } } }, () => {
      const neuve = partie({ [B]: guet(5, garnison(40)) }, { sous: deJours(8), tenants: { [B]: GUILDE }, guets: { [B]: veille(5) } });
      const ligue = poserSous(neuve, 'Ligue', ['l'], A, LIGUE, undefined);
      const o = rouverte(neuve, (s) => ({ postesDesLieux: { ...s.postesDesLieux, [B]: { ...s.postesDesLieux[B as never], complices: [ligue as never] } } }), deJours(8));
      try { lesDesA(5, 90, () => tour(o)); return faits(o, 'approche').map((f) => f.issue); } finally { o.partie.fermer(); }
    });
    expect([decouvert(20), decouvert(95)]).toEqual([[], ['decouvert']]);
  });

  it('une bande de l’IA éclaire à partir de ses hommes, et un faux rapport fausse à sa part', () => {
    const o = partie({ [B]: garnison(10) }, { sous: JOUR, tenants: { [B]: GUILDE } });
    try {
      const ligue = poserSous(o, 'Ligue', ['l', 'm'], A, LIGUE, 'conquerants');
      const bande = poserSous(o, 'Bande', ['b'], B, GUILDE, undefined);
      const s = o.partie.etat();
      const envoie = (catalogue: Catalogue) => {
        const t = tenu({ ...s, reglageDuTour: { ...s.reglageDuTour, vue: 'voisins', eclaireurs: true }, catalogue });
        eclaireurDeLIA(t.get, t.set, ligue as never, { but: 'conquerir', cible: { lieu: D as never } });
        return t.lire().compagnies.find((c) => c.id === ligue)!.eclaireur !== undefined;
      };
      expect([envoie(TEL_QUEL), envoie(eclaireurs({ hommesPourEclairer: 2 }))]).toEqual([false, true]);
      const rapport = (catalogue: Catalogue) => {
        const compagnies = s.compagnies.map((c) => (c.id === ligue ? { ...c, eclaireur: { membre: c.reserve[0].heros.id, lieu: B } } : c.id === bande ? { ...c, effectif: garnison(99) } : c));
        const t = tenu({ ...s, compagnies, catalogue });
        lesDesA(1, 45, () => rentrerLesEclaireurs(t.get, t.set));
        return t.lire().compagnies.find((c) => c.id === ligue)!.aVu?.[bande as never]?.effectif;
      };
      expect([rapport(TEL_QUEL), rapport(eclaireurs({ fauxRapportPct: 20 }))]).toEqual([50, 80]);
    } finally { o.partie.fermer(); }
  });
});

describe('les accords de l’IA se règlent (LDB 54 l.84-86)', () => {
  /** Ce que font les factions en une semaine, la guilde à dix hommes, la ligue à `ligue` : les propositions, puis ce qui reste d'un vieil accord `lie`. */
  const semaine = (ligue: number, lie: boolean) => (catalogue: Catalogue) => {
    const o = partie({ [D]: garnison(10), [B]: garnison(ligue) }, { tenants: { [D]: GUILDE, [B]: LIGUE } });
    try {
      const s = o.partie.etat();
      const gameTime = s.gameTime + 20 * SEMAINE_EN_MINUTES;
      const parties = [{ faction: { id: GUILDE } }, { faction: { id: LIGUE } }];
      const t = tenu({ ...s, gameTime, catalogue, accords: lie ? [{ nature: { id: 'treve' }, entre: parties, depuis: s.gameTime }] : [] });
      menerLaDiplomatie(t.get, t.set);
      return [t.lire().pourparlers.map((p) => p.nature.id), t.lire().accords.length];
    } finally { o.partie.fermer(); }
  };
  it.each<[string, number, boolean, object, unknown, unknown]>([
    ['la force où l’on demande une trêve', 30, false, { forcePourUneTreve: 20, forcePourUnTribut: 20 }, [['treve'], 1], [[], 0]],
    ['la force où l’on offre un tribut', 30, false, { forcePourUnTribut: 2 }, [['treve'], 1], [['tribut'], 1]],
    ['la force d’un traître', 4, true, { forceDuTraitre: 2 }, [[], 1], [['treve'], 0]],
  ])('%s', (_, ligue, lie, champs, avant, apres) => {
    expect([semaine(ligue, lie)(TEL_QUEL), semaine(ligue, lie)(accords(champs))]).toEqual([avant, apres]);
  });
});

describe('le reste d’un tour se règle', () => {
  it('une faction confie un contrat à qui dépasse de peu l’entente demandée (LDB 54 l.84-86)', () => {
    const offre = (catalogue: Catalogue) => {
      const o = partie({ [D]: garnison(10), [C]: garnison(10) }, { tenants: { [D]: GUILDE, [C]: BELLIGERANTE } });
      try {
        const s = o.partie.etat();
        const t = tenu({ ...s, ...reputation(s, 65), party: [heros('h', 40, [])], compagnies: s.compagnies.map((c) => ({ ...c, effectif: garnison(10) })), gameTime: s.gameTime + 2 * SEMAINE_EN_MINUTES, catalogue });
        menerLaDiplomatie(t.get, t.set);
        return t.lire().pourparlers.filter((p) => p.entre.some((x) => 'compagnie' in x)).map((p) => p.nature.id);
      } finally { o.partie.fermer(); }
    };
    expect([offre(TEL_QUEL), offre(accords({ premierPas: 2 }))]).toEqual([[], ['contrat']]);
  });

  it('l’IA compte les jours de faim d’une place avant de l’affamer (AA 21 l.261-263)', () => {
    const affame = (catalogue: Catalogue) => {
      const o = partie({ [D]: garnison(10) }, { tenants: { [D]: GUILDE }, enceintes: [D] });
      try {
        const s = o.partie.etat();
        const compagnies = s.compagnies.map((c) => ({ ...c, faction: LIGUE, position: { lieu: D }, effectif: garnison(100) }));
        const e = { ...s, compagnies, catalogue } as never as Jeu & CatalogueDeLaPartie;
        return pourraitAffamer(e, e.compagnies[0], D as never, 10, 70);
      } finally { o.partie.fermer(); }
    };
    expect([affame(TEL_QUEL), affame(place({ faimJours: 70 }))]).toEqual([true, false]);
  });

  /** A, clos, que dix soldats affamés de la guilde gardent contre la ligue, son conseil riche. */
  const assiegee = () => {
    const neuve = partie({ [A]: garnison(10), [B]: garnison(1) }, { sous: JOUR, enceintes: [A], gouvernements: { [A]: CONSEIL } });
    const ligue = poserSous(neuve, 'Ligue', ['l'], A, LIGUE, undefined);
    const campee = rouverte(neuve, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === ligue ? { ...c, effectif: garnison(11) } : c)) }), JOUR);
    tour(campee);
    return { ligue, o: rouverte(campee, (s) => ({
      villes: { [A]: { ...villeDe(s, A as never), caisse: 1e6 } },
      postesDesLieux: { ...s.postesDesLieux, [A]: { ...s.postesDesLieux[A as never], vivres: { rations: 0, faim: 5, tenueJusquA: 1e9, enfermee: true } } },
    }) as never, JOUR) };
  };

  it('le pillage vaut ses semaines de solde', () => {
    const butin = (pillageSemaines: number) => bibliothequeOu('affamer-une-place', { valeursDuSiege: { ...valeursDuSiege(TEL_QUEL), pillageSemaines } }, () => {
      const { o, ligue } = assiegee();
      try { auSiege(o, 'sommerLaPlace', [ligue, 'pillage'] as never); return 1e6 - o.partie.etat().villes[A as never]!.caisse; } finally { o.partie.fermer(); }
    });
    expect([butin(4) > 0, butin(8) / butin(4)]).toEqual([true, 2]);
  });

  it('un siège dure ses Rounds de bataille (ADE II 29 l.15)', () => {
    const { o, ligue } = assiegee();
    try {
      const s = o.partie.etat();
      const garde = gardeDuLieu(s, A as never)!;
      const rounds = (catalogue: Catalogue) => roundsDeLaRencontre({ ...s, compagnies: [...s.compagnies, garde], catalogue } as never, { lieu: { lieu: A }, camps: [[ligue], [garde.id]] } as never);
      expect([rounds(TEL_QUEL), rounds(fiche('escarmouche-hors-scene', { valeursDeLEscarmouche: { poidsDUnDefenseur: 2, hommesAuPlateau: 12, saisonsDeLaMilice: ['ete'], roundsDUnSiege: 8 } }))]).toEqual([5, 8]);
    } finally { o.partie.fermer(); }
  });

  it('un conseiller attend ses jours pour proposer encore (EDO 74 l.9) ; un seigneur pèse de son Statut (LDB 08 l.57)', () => {
    const o = partie({ [D]: garnison(10) }, { tenants: { [D]: GUILDE }, gouvernements: { [D]: CONSEIL } });
    try {
      const s = o.partie.etat();
      const ville = (catalogue: Catalogue) => ({ ...s, ...enVille(s, 50), villes: { [D]: { caisse: 0, tenus: { temple: [{ id: 'elu' }] }, proposition: s.gameTime - 20 * MINUTES_PER_DAY } }, compagnies: s.compagnies.map((c) => ({ ...c, position: { lieu: D } })), catalogue }) as never;
      const refus = (cat: Catalogue) => refusDeProposer(ville(cat), s.compagnieDuGroupe, 'elu', 'regler-le-guet', 'plus-d-hommes')?.motif;
      expect([refus(TEL_QUEL), refus(conseil({ propositionJours: 10 }))]).toEqual(['propositionRecente', undefined]);
      const cible = (cat: Catalogue) => etapeDeLaVoix(ville(cat), D as never, CONSEIL as never, heros('elu', 40, [], { career: 'marchand', careerLevel: 2 } as never), { deliberation: 'regler-le-guet', issue: 'plus-d-hommes', voix: 'seigneur', facon: 'charme' } as never).target;
      expect([cible(TEL_QUEL), cible(conseil({ statutDuSeigneur: { tier: 'bronze', standing: 1 } }))]).toEqual([40, 60]);
    } finally { o.partie.fermer(); }
  });

  it('le chef d’une équipe touche sa part des bourses', () => {
    const part = enPartie((_s, s) => {
      const riche = (id: string, sous_: number) => withBourseMoney(heros(id, 40, []), fromBrass(sous_), idsDeTest);
      const service = { id: 'repaire', label: 'Repaire', kind: { id: 'gang' }, niveau: 1, tenant: { heros: { id: 'chef' } } };
      const equipe = { id: 'equipe', label: 'Équipe', position: null, pilotage: { profil: 'x', equipe: { lieu: D, etablissement: 'repaire', poste: 'p' } }, reserve: [{ heros: riche('homme', 1000), lieu: null }] };
      const t = tenu({ ...s, party: [riche('chef', 0)], compagnies: [...s.compagnies, equipe], worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === D ? { ...p, services: [service] } : p)) } });
      remettreLesParts(t.get, t.set);
      return toBrass(bourseOf(t.lire().party[0]));
    });
    expect([part(TEL_QUEL), part(sous({ 'equipe-part-du-chef-pct': 20 }))]).toEqual([500, 200]);
  });

  it('un vaincu sans secours reste à terre ses minutes', () => {
    const duree = enPartie((_s, s) => {
      const mourant = heros('h', 40, []);
      for (const etat of [COND.inconscient, COND.hemorragique]) poserLEtat(mourant, etat, 1, TEL_QUEL, { auteur: null });
      let minutes = 0;
      const t = tenu({ ...s, party: [mourant], tourDeCampagne: { ...s.tourDeCampagne!, rencontres: [] }, avancerLeTemps: (n: number) => { minutes = n; throw new Error('à terre'); } });
      expect(() => cloreApresLesRixes(t.get, t.set)).toThrow('à terre');
      return minutes;
    });
    expect([duree(TEL_QUEL), duree(sous({ 'deroute-minutes-a-terre': 7 }))]).toEqual([60, 7]);
  });

  it('une monture ne marche que ses heures (EDOC 043 l.7)', () => {
    const heures = enPartie((_s, s) => devisDeTrajet({ ...s, party: [heros('h', 40, [])] } as never, 'groupe', s.worldMap!.routes[0], A as never, 'monture' as never, { hoursPerDay: 20 }).hours);
    expect([heures(TEL_QUEL), heures(sous({ 'voyage-heures-en-selle-max': 9 }))]).toEqual([12, 9]);
  });

  it('un homme de main touche sa part d’un gain (CRB 101 l.17)', () => {
    const part = (regles: Composition['regles']) => {
      const banc = ouvrirLeBanc();
      banc.recomposer(sous({ 'solde-des-hommes-de-main': true, ...regles }));
      banc.setState({ party: [heros('patron', 40, []), heros('homme', 40, [], { gages: { depuis: 0 } } as never)] });
      return Object.values(partsDuGain({ ...banc.getState(), reglageDuTour: { lieutenants: true } } as never, fromBrass(300))).map(toBrass);
    };
    expect([part({}), part({ 'part-de-l-homme-de-main-pct': 100 })]).toEqual([[200, 100], [150, 150]]);
  });
});

/** La base vivante sous le cœur `coeur` et les réglages `regles`, l'entrée `id` du document `fichier` (le document même, sans `id`) refaite par `refaire`. */
const refaite = (fichier: string, id: string | undefined, refaire: (f: Readonly<Record<string, unknown>>) => object, composition: Composition = { regles: {} }): Catalogue => {
  const doc = BIBLIOTHEQUE[fichier];
  return composer({ ...BASE, [fichier]: id === undefined ? { ...(doc as object), ...refaire(doc as never) } : (doc as readonly Fiche[]).map((f) => (f.id === id ? { ...f, ...refaire(f as never) } : f)) } as typeof BASE, composition);
};
const SOUS_5E = composer(BASE, { regles: {}, coeur: '5e' });
/** L'entrée `id` du document `fichier`, `champs` posés à sa variante du cœur 5e. */
const variante5e = (fichier: string, id: string | undefined, champs: object): Catalogue =>
  refaite(fichier, id, (f) => ({ variants: (f.variants as readonly { when: { coeur?: string } }[]).map((v) => (v.when.coeur === '5e' ? { ...v, ...champs } : v)) }), { regles: {}, coeur: '5e' });
const dansLaFiche = (id: string, champ: string, champs: object): Catalogue => refaite('regles.json', id, (f) => ({ [champ]: { ...(f[champ] as object), ...champs } }));
/** La création de l'édition `edition`, `champs` changés. */
const creation = (edition: '4e' | '5e', champs: object): Catalogue => dansLaFiche('creer-un-personnage', 'creationDUnPersonnage', { [edition]: { ...valeursDeLaCreation(TEL_QUEL)[edition], ...champs } });
const procedure = (edition: '4e' | '5e') => (cat: Catalogue) => procedureDe({ procedure: edition }, cat);
const BETE = { m: 4, e: 45, trot: true };
/** Dix emplacements de carrière, et ce que la création `edition` y répartit. */
const avancesDeCarriere = (edition: '4e' | '5e', cat: Catalogue): number[] =>
  Object.values(repartitionDeCarriere(Array.from({ length: 10 }, (_, i) => ({ cle: `c${i}` })) as never, procedureDe({ procedure: edition }, cat).competencesDeCarriere, cat));
const monture = { hero: {}, possession: {}, profile: BETE, mouvement: BETE.m } as unknown as PartyMount;
/** Un corps qui boit un verre à un Test raté de DR `sl`, à minuit. */
const buveur = (sl: number, cat: Catalogue) => {
  const c = heros('h', 40, []);
  applyOps(c, [{ op: 'intoxicate' }], { auteurId: null, idNeuf: idsDeTest, catalogue: cat, now: 0, issue: issueDeMarge(sl), des: new Map([[cleDeDe(0, 'ivresse'), 1]]) } as never);
  return c;
};
const infecte: Combatant = { ...heros('h', 40, []), diseases: [{ id: 'vers-du-reik', symptoms: [], phase: 'active', minutesLeft: 0, durationMinutes: 0, infectedMinutes: 60 * MINUTES_PER_DAY }] };
const AVANTAGES = { maneuverability: 'groupe', threat: { camp: 'ennemis', tier: 'extreme' }, outnumber: { camp: 'bande', ratio: 2 } } as never;
const reserves = (circonstances: object) => (cat: Catalogue) => initialAdvantagePools(['groupe', 'ennemis', 'bande'] as never, circonstances as never, cat);

/** La fiche `id` du document `fichier`, `champs` posés à son `champ`. */
const dansLeChamp = (fichier: string, id: string, champ: string, champs: object): Catalogue =>
  refaite(fichier, id, (f) => ({ [champ]: { ...(f[champ] as object), ...champs } }));
/** Les variantes de l'entrée `id` qui portent `champ` : `champs` y sont posés. */
const dansLesVariantes = (fichier: string, id: string, champ: string, champs: object, composition?: Composition): Catalogue =>
  refaite(fichier, id, (f) => ({ variants: (f.variants as readonly Record<string, unknown>[]).map((v) => (v[champ] ? { ...v, [champ]: { ...(v[champ] as object), ...champs } } : v)) }), composition);
const [AU_COEUR_5E, GROUPE, ADE3]: Composition[] = [{ regles: {}, coeur: '5e' }, { regles: { 'combat-aa-avantage-groupe': true } }, { regles: { 'armures-ade3': true } }];
const talentueux = (...ids: string[]) => heros('h', 40, [], { talents: ids.map((talentId) => ({ talentId, times: 1 })) });
/** Ce qu'une marge de `m` DR au Désarmer laisse choisir au vainqueur. */
const choixA = (cat: Catalogue) => [2, 4, 6].map((m) => { const c = choixDuDesarmer(talentueux('desarmer'), heros('p', 40, []), {} as never, m, cat); return [c.distance, c.direction]; });
/** Les marges de 5, 6 et 8 DR qui laissent une main libre saisir l'arme désarmée. */
const saisieA = (cat: Catalogue) => [5, 6, 8].map((m) => { const p = { ...heros('p', 40, []), items: [{ ...itemFromTrappingById('epee', idsDeTest)!, uid: 'lame' }] }; return choixDuDesarmer({ ...talentueux('desarmer'), loadouts: [{ id: 'nu' }], activeLoadoutId: 'nu' } as never, p, { uid: 'lame' } as never, m, cat).saisie; });
/** Ce que vaut chaque menace, puis chaque surnombre, à l'ouverture d'une bataille. */
const credits = (cat: Catalogue) => [
  ...(['dangereuse', 'tresDangereuse', 'extreme'] as const).map((tier) => reserves({ threat: { camp: 'ennemis', tier } })(cat).ennemis),
  ...[1.5, 2, 3].map((ratio) => (reserves({ outnumber: { camp: 'bande', ratio } })(cat) as Record<string, number>).bande),
];
/** Le jet des bascules d'un jour de fleuve, puis celui de leur sens quand la force change deux fois, et son seuil. */
const desDuVent = (cat: Catalogue) => {
  const jour = etapeDuVentVariable(navigationFluviale(cat));
  const suite = TABLES_DU_VENT.appliers['vent-variable'](null as never, null as never, { ...jour, de: { ...jour.de!, result: { total: 2 } } } as never) as { insert: { de: { spec: object; chacunSous: number } }[] };
  return [jour.de!.spec, suite.insert[0].de.spec, suite.insert[0].de.chacunSous];
};
/** Les corps qu'un renvoi touche, à 2 et 4 m du porteur. */
const renvoyes = (cat: Catalogue) => {
  const op = JSON.stringify(entreeDe('spells', 'capuche-vengeresse', cat)).match(/"renvoi":\{"radiusM":(\d+)\}/)!;
  const [porteur, pres, loin] = [0, 1, 2].map((n) => heros(`c${n}`, 40, [], { pos: { x: n, y: 0 } }));
  return corpsDuRenvoi({ scene: { ...emptyScene('s', 5, 5, cat), metresPerTile: 2 }, battle: { combatants: [porteur, pres, loin] } } as never, porteur, loin, { type: 'distance' } as never, Number(op[1])).map((c) => c.id);
};
const nuee = (cat: Catalogue) => {
  const c = statblockToCombatant({ type: 'statblock', label: 'Nuée', char: { M: 4, B: 3, 'capacite-de-combat': 30 }, traits: [{ id: 'nuee' }] } as never, 'n', sourceDeLaGraine, undefined, undefined, undefined, cat);
  return [c.characteristics['capacite-de-combat'], c.wounds.max];
};
/** Les colonnes où des planches joignent deux barges à quatre cases d'eau l'une de l'autre. */
const planches = (cat: Catalogue) => {
  const barge = (id: string, y: number) => ({ id, kind: 'personnage' as const, vehicule: { id: BARGE }, pos: { x: 6, y }, facing: 'O' as const });
  const scene = buildScene({ id: 'rade', label: 'Rade', size: [16, 14], terrain: 'eau', entities: [barge('p', 1), barge('g', 8)] }, cat);
  const jetee = jeterLesPlanches(scene, 'g', 'p', cat);
  return Array.from({ length: 16 }, (_, x) => x).filter((x) => jetee.layers.some((l) => l.tiles[6 * 16 + x] === cat['defauts-de-compilation.json'].pont.id));
};
const AVEC_BARGE = (fiche?: object): Catalogue => catalogueAvec({ 'vehicles.json': [bargeDuLivreDeTest()], ...(fiche ? { 'regles.json': [{ ...entreeDe('regles', 'planches-d-abordage', TEL_QUEL)!, ...fiche }] } : {}) } as never);

describe('un nombre du livre changé au catalogue change le jeu (MyEdO/game#8135)', () => {
  it.each<[string, (cat: Catalogue) => unknown, Catalogue, unknown, unknown, Catalogue?]>([
    ['la Marche, la Course et la Charge (LDB 15 l.18-37)', (cat) => [distanceDeCourse(0, 4, 1, 0, 1, cat), chargeReach(4, 1, 1, cat), chargeReach(4, 1, 1, cat, 99)], dansLaFiche('mouvement', 'metresParPoint', { marche: 3, course: 5 }), [16, 16, 8], [20, 20, 12]],
    ['une Bénédiction surincantée (LDB 41 l.21-25)', (cat) => [effectiveRangeMetres('blessing', 0, 2, cat), overcastDurationParts('blessing', 1, cat).bonusRounds, overcastStepCost('blessing', cat)], dansLaFiche('surincantation', 'beneficeDeSurincantation', { dr: 3, metresDUneBenediction: 10, roundsDUneBenediction: 4 }), [12, 6, 2], [20, 4, 3]],
    ['les événements de bord (MDG 79 l.11)', joursEntreEvenementsDeBord, refaite('regles.json', 'evenements-de-bord', () => ({ joursEntreEvenements: { n: 2, sides: 6 } })), { n: 1, sides: 10 }, { n: 2, sides: 6 }],
    ['les événements de port (MDG 79 l.50)', heuresAvantLEvenementDePort, refaite('regles.json', 'evenements-de-port', () => ({ heuresAvantLEvenement: { n: 1, sides: 4 } })), { n: 2, sides: 10 }, { n: 1, sides: 4 }],
    ['l’Endurance perdue de faim (CRB 037 l.67)', deDeLEndurancePerdue, variante5e('regles.json', 'faim-et-soif', { enduranceDeLaFaim: { n: 1, sides: 4 } }), { n: 1, sides: 10 }, { n: 1, sides: 4 }, SOUS_5E],
    ['le prix d’un Trait de familier (ADE3 71 l.5)', (cat) => offresDeTrait({ battle: null, horsPartie: true, catalogue: cat }, heros('h', 40, [], { species: 'renards', career: 'familier-de-pouvoir', careerLevel: 1 })).map((o) => o.cost)[0], refaite('regles.json', 'traits-d-un-familier', () => ({ pxDUnTrait: 150 })), 100, 150],
    ['ce que demande un Niveau (LDB 07 l.124-131)', (cat) => [exigenceDuNiveau(heros('h', 40, [], { career: 'soldat', careerLevel: 2 }), cat)], dansLaFiche('completer-une-carriere', 'completerUneCarriere', { nombreDeCompetences: 6, augmentationsParNiveau: 4 }), [{ type: 'completion', competences: 8, points: { caracteristiques: 10, competences: 10 } }], [{ type: 'completion', competences: 6, points: { caracteristiques: 8, competences: 8 } }]],
    ['les Avantages du départ (AA 84 l.51-60)', reserves(AVANTAGES), dansLaFiche('avantage-initial', 'avantageInitial', { manoeuvrabilite: 4, menace: { dangereuse: 1, tresDangereuse: 3, extreme: 7 }, surnombre: { plus: 1, double: 6, triple: 8 } }), { groupe: 2, ennemis: 5, bande: 2 }, { groupe: 4, ennemis: 7, bande: 6 }],
    ['les Avantages de chaque menace et de chaque surnombre (AA 84 l.51-60)', credits, dansLaFiche('avantage-initial', 'avantageInitial', { menace: { dangereuse: 4, tresDangereuse: 6, extreme: 7 }, surnombre: { plus: 5, double: 6, triple: 8 } }), [1, 3, 5, 1, 2, 3], [4, 6, 7, 5, 6, 8]],
    ['la Surprise et le Terrain (AA 84 l.61-63)', (cat) => [reserves({ surprise: 'groupe', terrain: { camp: 'ennemis', heavy: true } })(cat), reserves({ terrain: { camp: 'bande', heavy: false } })(cat)], dansLaFiche('avantage-initial', 'avantageInitial', { surprise: 3, terrain: { leger: 4, lourd: 5 } }), [{ groupe: 2, ennemis: 2, bande: 0 }, { groupe: 0, ennemis: 0, bande: 1 }], [{ groupe: 3, ennemis: 5, bande: 0 }, { groupe: 0, ennemis: 0, bande: 4 }]],
    ['la vitesse de chaque allure (EDOC 043 l.5)', (cat) => (['pas', 'trot', 'galop'] as const).map((a) => mountedSpeedKmh([monture], a, cat)), dansLaFiche('vitesse-de-voyage', 'alluresDeVoyage', { pas: { kmhParPoint: 2, heures: 12, parBonus: 0 }, trot: { kmhParPoint: 3, heures: 0, parBonus: 1 }, galop: { kmhParPoint: 5, heures: 0, parBonus: 0.5 } }), [6, 10, 12], [8, 12, 20]],
    ['les heures de chaque allure (EDOC 043 l.7-9)', (cat) => (['pas', 'trot', 'galop'] as const).map((a) => allureEnduranceHours(BETE, a, cat)), dansLaFiche('vitesse-de-voyage', 'alluresDeVoyage', { pas: { kmhParPoint: 1.5, heures: 8, parBonus: 0.25 }, trot: { kmhParPoint: 2.5, heures: 1, parBonus: 1 }, galop: { kmhParPoint: 3, heures: 2, parBonus: 1 } }), [12, 4, 2], [9, 5, 6]],
    ['le manque de bras (MDG 72 l.50)', (cat) => [undercrewPenalty(8, 7, false, cat).dr, undercrewPenalty(30, 20, true, cat).tranches, drSansBras(cat)], refaite('crew-test-types.json', undefined, () => ({ manqueDeBras: { dr: -3, tranchePct: 20 } })), [-2, 3, -2], [-3, 1, -3]],
    ['le prix d’une rumeur (MSRC 40 l.174)', (cat) => TABLES_DE_RUMEURS.map((table) => multDesRumeurs(table, cat)), refaite('land-cargo.json', undefined, () => ({ foisLePrixDesRumeurs: 3 })), [2, 1], [3, 1]],
    ['le prix d’une rumeur de contrebande (Salzenmund 71 l.81)', (cat) => TABLES_DE_RUMEURS.map((table) => multDesRumeurs(table, cat)), refaite('contrebande.json', undefined, () => ({ foisLePrixDesRumeurs: 1.5 })), [2, 1], [2, 1.5]],
    ['le Bois importé (Lustria 86 l.36)', (cat) => prixDeLaConstruction(sortesABatir(cat).find((x) => x.id === 'fortification')!, cat), refaite('cargoes.json', 'bois-mer', () => ({ importOr: 3 })), 80 * 240, 240 * 240],
    ['la période des vers du Reik (MSRC 55 l.72)', (cat) => diseaseTestModLines(infecte, 'courante-galopante', cat).mods.reduce((n, m) => n + m.value, 0), refaite('maladies.json', 'vers-du-reik', () => ({ infectionPeriodeJours: 20 })), -10, -15],
    ['l’échec qui enivre (CRB 028 l.212)', (cat) => [isDrunk(buveur(-4, cat)), isDrunk(buveur(-5, cat))], variante5e('drunkenness.json', undefined, { echecQuiEnivre: -4 }), [false, true], [true, true], SOUS_5E],
    ['les heures après le dernier verre (CRB 028 l.214)', (cat) => porteurDIvresse(buveur(-5, cat))?.duration, variante5e('drunkenness.json', undefined, { heuresApresBoire: 5 }), { scale: 'clock', until: 120 }, { scale: 'clock', until: 300 }, SOUS_5E],
    ['la retenue du gantelet (AA 55 l.15)', roundsDeRetenue, refaite('regles.json', 'retenue-du-gantelet-verrouille', () => ({ roundsDeRetenue: 4 })), 2, 4],
    ['les PX des tirages gardés (LDB 04 l.91 ; LDB 05 l.210-211 ; LDB 06 l.21-23 ; ADE II 18 l.9)', (cat) => { const p = procedure('4e')(cat); return [p.especeAcceptee, p.carriere.premier, p.carriere.troisJets, p.caracteristiques.methodes.tire, p.caracteristiques.methodes.reassigne, p.signeAstral].map((g) => g?.px); }, creation('4e', { especeTiree: { px: 1 }, premiereCarriere: { px: 2 }, troisCarrieres: { px: 3 }, jetsGardes: { px: 4 }, jetsReassignes: { px: 5 }, signeAstral: { px: 6 } }), [20, 50, 25, 50, 25, 25], [1, 2, 3, 4, 5, 6]],
    ['les gains des tirages gardés en 5e (CRB 006 l.7 ; CRB 013 l.11-13 ; CRB 014 l.11-15)', (cat) => { const p = procedure('5e')(cat); return [p.especeAcceptee.fortune, p.carriere.premier.dotations, p.carriere.troisJets.dotations, p.caracteristiques.methodes.tire.bonusDeCarriere, p.caracteristiques.methodes.reassigne.bonusDeCarriere, p.signeAstral]; }, creation('5e', { especeTiree: { fortune: 2 }, premiereCarriere: { dotations: 4 }, troisCarrieres: { dotations: 3 }, jetsGardes: { bonusDeCarriere: 9 }, jetsReassignes: { bonusDeCarriere: 5 } }), [1, 2, 1, 6, 3, null], [2, 4, 3, 9, 5, null]],
    ['les Points de Caractéristiques (LDB 06 l.25)', (cat) => { const d = newDraft(1, cat); return [pointsARepartir(d, cat).total, bornesDuCompteur({ ...d, charMode: 'repartition' }, { genre: 'points', k: 'force' }, cat)]; }, creation('4e', { points: { total: 120, min: 6, max: 20 } }), [100, { min: 4, max: 18 }], [120, { min: 6, max: 20 }]],
    ['les Points de Caractéristiques en 5e (CRB 014 l.17)', (cat) => { const { totalDesPoints, points } = procedure('5e')(cat).caracteristiques; return [totalDesPoints, points]; }, creation('5e', { points: { total: 90, min: 5, max: 15 } }), [100, { min: 4, max: 16 }], [90, { min: 5, max: 15 }]],
    ['les Compétences d’espèce (LDB 06 l.168)', (cat) => { const { plus5, plus3 } = speciesSkillDefaults(entreeDe('species', 'humains-reiklander', cat)!, undefined, undefined, cat); return [plus5.length, plus3.length]; }, creation('4e', { competencesDEspece: { plus5: 2, plus3: 5 } }), [3, 3], [2, 5]],
    ['les Compétences d’espèce en 5e (CRB 008 l.59)', (cat) => procedure('5e')(cat).competencesDEspece, creation('5e', { competencesDEspece: { plus5: 4, plus3: 1 } }), { plus5: 5, plus3: 0 }, { plus5: 4, plus3: 1 }],
    ['les Compétences de carrière (LDB 06 l.219)', (cat) => avancesDeCarriere('4e', cat), creation('4e', { competencesDeCarriere: { quota: 44, plafond: 10, pas: 2 } }), [5, 5, 5, 5, 5, 5, 5, 5], [6, 6, 6, 6, 6, 6, 4, 4]],
    ['les Compétences de carrière en 5e (CRB 015 l.12, l.29)', (cat) => avancesDeCarriere('5e', cat), creation('5e', { competencesDeCarriere: { quota: 44, plafond: 10, pas: 2 } }), [5, 5, 5, 5, 5, 5, 5, 5], [6, 6, 6, 6, 6, 6, 4, 4]],
    ['leur plafond aux deux éditions (LDB 06 l.219 ; CRB 015 l.12)', (cat) => [avancesDeCarriere('4e', cat)[0], avancesDeCarriere('5e', cat)[0]], dansLaFiche('creer-un-personnage', 'creationDUnPersonnage', tableTotale(['4e', '5e'] as const, (e) => ({ ...valeursDeLaCreation(TEL_QUEL)[e], competencesDeCarriere: { quota: 40, plafond: 3, pas: 1 } }))), [5, 5], [3, 3]],
    ['le nombre de Compétences que la création augmente (LDB 06 l.219)', (cat) => avancesDeCarriere('4e', cat), dansLaFiche('completer-une-carriere', 'completerUneCarriere', { nombreDeCompetences: 4 }), [5, 5, 5, 5, 5, 5, 5, 5], [10, 10, 10, 10]],
    ['le rayon du renvoi (VDM 69 l.50)', renvoyes, refaite('spells.json', 'capuche-vengeresse', ({ effects }) => ({ effects: JSON.parse(JSON.stringify(effects).replace('"radiusM":2', '"radiusM":4')) })), ['c1'], ['c1', 'c2']],
    ['les paliers du Désarmer (LDB 10 l.306)', choixA, dansLeChamp('talents.json', 'desarmer', 'combat', { desarmer: { distance: 4, direction: 6, saisie: 8 } }), [[true, false], [true, true], [true, true]], [[false, false], [true, false], [true, true]]],
    ['la saisie de l’arme désarmée (LDB 10 l.306)', saisieA, dansLeChamp('talents.json', 'desarmer', 'combat', { desarmer: { distance: 2, direction: 4, saisie: 8 } }), [false, true, true], [false, false, true]],
    ['la distance d’une arme désarmée (LDB 10 l.306)', (cat) => distancesDuDesarmement(talentueux('desarmer'), cat), dansLeChamp('talents.json', 'desarmer', 'combat', { volDeLArmeDesarmee: { n: 2, sides: 3 } }), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [2, 3, 4, 5, 6]],
    ['la poussée du Porte-bouclier (AA 86 l.79)', (cat) => casesDeLaPoussee(metresDeLaPoussee(talentueux('porte-bouclier'), cat)!, null), dansLesVariantes('talents.json', 'porte-bouclier', 'combat', { advantageDefenseReaction: { avantage: 2, metres: 8 } }, GROUPE), 1, 4, composer(BASE, GROUPE)],
    ['la distance de dispersion (LDB 14 l.149)', distanceDeDispersion, refaite('dispersion.json', undefined, () => ({ distance: { n: 1, sides: 6 } })), { n: 2, sides: 10 }, { n: 1, sides: 6 }],
    ['les jets de carrière, les Augmentations de carrière et la bourse (LDB 05 l.210-212 ; LDB 06 l.143, l.262)', (cat) => { const p = procedure('4e')(cat); return [p.carriere.jets, p.caracteristiques.augmentationsDeCarriere, p.richesse]; }, creation('4e', { jetsDeCarriere: 4, augmentationsDeCarriere: 7, bourse: { gold: 3, silver: 2, brass: 1 } }), [3, 5, { gold: 0, silver: 0, brass: 0 }], [4, 7, { gold: 3, silver: 2, brass: 1 }]],
    ['les mêmes en 5e (CRB 013 l.11-13 ; CRB 016 l.19-21)', (cat) => { const p = procedure('5e')(cat); return [p.carriere.jets, p.caracteristiques.augmentationsDeCarriere, p.richesse]; }, creation('5e', { jetsDeCarriere: 4, augmentationsDeCarriere: 7, bourse: { gold: 3, silver: 2, brass: 1 } }), [3, 0, { gold: 2, silver: 10, brass: 20 }], [4, 7, { gold: 3, silver: 2, brass: 1 }]],
    ['les jets de carrière qui restent à faire (LDB 05 l.210-212)', (cat) => jetsDeCarriereRestants({ procedure: '4e', careerRolls: [1, 2] } as never, cat), creation('4e', { jetsDeCarriere: 4 }), 1, 2],
    ['les litres d’un tonneau d’eau (MDG 76 l.9)', (cat) => tonneauxDuBord({ waterLitres: 290 }, cat), refaite('sea-navigation.json', undefined, (f) => ({ longsVoyages: { ...(f.longsVoyages as object), litresParTonneau: 290 } })), 2, 1],
    ['le dé des bascules du vent (MSRC 28 l.5)', desDuVent, refaite('river-navigation.json', undefined, () => ({ windTickDie: { n: 1, sides: 8 } })), [{ n: 4, sides: 10 }, { n: 2, sides: 10 }, 5], [{ n: 4, sides: 8 }, { n: 2, sides: 8 }, 4]],
    ['le Destin des premiers tirages (CRB 016 l.69)', (cat) => (['4e', '5e'] as const).map((e) => procedure(e)(cat).ohFickleFate.destin), creation('5e', { destinDesPremiersTirages: 2 }), [0, 1], [0, 2]],
    ['le même en 4e (LDB 05 l.210-212)', (cat) => procedure('4e')(cat).ohFickleFate.destin, creation('4e', { destinDesPremiersTirages: 3 }), 0, 3],
    ['les Rounds d’un rapprochement (MSRC 43 l.70)', roundsDuRapprochement, refaite('regles.json', 'lignes-de-grappin', () => ({ roundsDuRapprochement: 6 })), 4, 6],
    ['le DR d’une chute à l’escalade (valeur maison, MyEdO/game#4188)', (cat) => [-3, -4].map((sl) => !!chuteSurEchecDEscalade({ chute: { type: 'fall' } } as never, sl, 90, undefined, cat)), refaite('regles.json', 'escalade', () => ({ drDeChute: -3 })), [false, true], [true, true]],
    ['l’encouragement du meneur (LDB 09 l.126)', (cat) => [Math.round(gainAuCalme(heros('h', 40, []), cat) * 100), encouragementDuMeneur(cat).rounds], dansLeChamp('actions.json', 'encourager', 'encouragement', { bonus: 20, rounds: 3 }), [10, 2], [20, 3]],
    ['la Nuée (LDB 85 l.253)', nuee, dansLeChamp('traits.json', 'nuee', 'capabilities', { constructionDeNuee: { blessures: 3, capaciteDeCombat: 20 } }), [40, 15], [50, 9]],
    ['l’heure d’un Test de réparation (ADE3 24 l.17)', (cat) => reparationParUnHeros({ ...itemFromTrappingById('plastron', idsDeTest)!, usure: { corps: 1 } }, cat)?.minutes, dansLesVariantes('weaponGroups.json', 'plate', 'reparation', { minutes: 30 }, ADE3), 60, 30, composer(BASE, ADE3)],
    ['le déblocage d’un armet (valeur maison, sur ADE3 24 l.17)', (cat) => deblocageDuModele(itemFromTrappingById('armet', idsDeTest)!, cat)?.minutes, refaite('trappings.json', 'armet', ({ avantagesDuModele: m }) => ({ avantagesDuModele: JSON.parse(JSON.stringify(m).replace('"minutes":60', '"minutes":30')) }), ADE3), 60, 30, composer(BASE, ADE3)],
    ['les planches d’abordage (MDG 65 l.68)', planches, AVEC_BARGE({ planchesDAbordage: { auPlus: 1, ecartCases: 3 } }), [5, 8], [5], AVEC_BARGE()],
    ['l’écart des planches (MDG 65 l.68)', planches, AVEC_BARGE({ planchesDAbordage: { auPlus: 3, ecartCases: 2 } }), [5, 8], [5, 7, 9], AVEC_BARGE()],
    ['la distance d’une arme désarmée en 5e (CRB 021 l.195)', (cat) => distancesDuDesarmement(talentueux('desarmer'), cat), dansLesVariantes('talents.json', 'desarmer', 'combat', { volDeLArmeDesarmee: { n: 2, sides: 3 } }, AU_COEUR_5E), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [2, 3, 4, 5, 6], SOUS_5E],
    ['le DR du Désarmement en 5e (CRB 021 l.195)', (cat) => drDuDesarmement(talentueux('desarmer'), cat), dansLesVariantes('talents.json', 'desarmer', 'combat', { drDuDesarmement: 5 }, AU_COEUR_5E), 4, 5, SOUS_5E],
    ['la poussée du Porte-bouclier en 5e (CRB 021 l.592)', (cat) => metresDeLaPoussee(talentueux('porte-bouclier'), cat), dansLesVariantes('talents.json', 'porte-bouclier', 'combat', { advantageDefenseReaction: { avantage: 1, metres: 6 } }, AU_COEUR_5E), 2, 6, SOUS_5E],
    ['l’écart de l’Esquive (CRB 021 l.616)', (cat) => esquiveDegage(talentueux('pas-de-cote'), cat)?.metres, dansLesVariantes('talents.json', 'pas-de-cote', 'combat', { esquiveDegage: { metres: 4 } }, AU_COEUR_5E), 2, 4, SOUS_5E],
  ])('%s', (_, lire, change, avant, apres, telQuel = TEL_QUEL) => {
    expect([lire(telQuel), lire(change)]).toEqual([avant, apres]);
  });
});

describe('les minutes d’un Test de réparation, à chaque matière et à chaque cœur', () => {
  /** La base dont chaque réparation par un Test dure `minutes`. */
  const dure = (minutes: number, composition: Composition) => composer(JSON.parse(JSON.stringify(BASE).replace(/("reparation":\{(?:(?!"minutes").)*?"minutes":)60/g, `$1${minutes}`)), composition);
  const PIECES = { doublure: 'doublure', 'cuir souple': 'veste-de-cuir', 'cuir bouilli': 'plastron-de-cuir', mailles: 'chemise-de-mailles', brigandine: 'veste-de-brigandine', plate: 'plastron' };
  const minutesDe = (id: string, usure: object, cat: Catalogue) => reparationParUnHeros({ ...itemFromTrappingById(id, idsDeTest)!, ...usure }, cat)?.minutes;
  it.each(Object.entries(PIECES))('%s (ADE3 24 l.17 ; CRB 031 l.21)', (_, id) => {
    expect([ADE3, AU_COEUR_5E].map((c) => [60, 30].map((m) => minutesDe(id, { usure: { corps: 1 } }, dure(m, c))))).toEqual([[60, 30], [60, 30]]);
  });
  it('une arme, en 5e (CRB 031 l.17)', () => {
    expect([60, 30].map((m) => minutesDe('epee', { damageTaken: 1 }, dure(m, AU_COEUR_5E)))).toEqual([60, 30]);
  });
});

it('un héros assemblé d’un coup prend le barème de son édition (CRB 008 l.59 ; CRB 015 l.12)', () => {
  const augmentations = (progression: '4e' | '5e', cat: Catalogue) =>
    createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'x', seed: 1, ...(progression === '5e' ? { progression } : {}) }, cat).skills.reduce((n, c) => n + c.advances, 0);
  const change = (edition: '4e' | '5e') => creation(edition, { competencesDEspece: { plus5: 1, plus3: 0 } });
  const perdues = (progression: '4e' | '5e', edition: '4e' | '5e') => augmentations(progression, TEL_QUEL) - augmentations(progression, change(edition));
  expect([perdues('5e', '4e'), perdues('5e', '5e'), perdues('4e', '4e'), perdues('4e', '5e')]).toEqual([0, 20, 19, 0]);
});

describe('une poursuite se règle', () => {
  it('la gêne coûte ses DR au Round suivant (LDB 15 l.115)', () => {
    const gene = (drDeLaGene: number) => {
      const cat = sous({ 'poursuite-esquive-moi-ca': true }, 'regles.json', 'poursuite', { valeursDeLaPoursuite: { ...valeursDeLaPoursuite(TEL_QUEL), drDeLaGene } });
      const banc = ouvrirLaCourse(cat, 5, { escapeAt: 99 });
      const etape = () => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };
      const p = banc.getState().pendingCascade!;
      const participants = etape().participants!.map((r) => (r.interactive ? r : { ...r, result: { ...r.result!, sl: 0, success: true } }));
      banc.setState({ pendingCascade: { ...p, participants: p.participants.map((x) => (x.id === etape().id ? { ...x, participants } : x)) } } as never);
      avanceEtapeCascade(banc.getState, (x, rangee) => deAuDR(rangee ?? x, 3));
      avanceEtapeCascade(banc.getState, undefined, () => 'gener:b');
      return etape().participants!.find((r) => r.id === 'b')!.modsDR?.reduce((n, m) => n + m.dr, 0);
    };
    expect([gene(-1), gene(-3)]).toEqual([-1, -3]);
  });

  it('le coup reçu aide la Fuite de ses DR (AA 83 l.123)', () => {
    const aide = (drDuCoupRecu: number) => {
      const cat = sous({ 'poursuite-complexe': true }, 'regles.json', 'poursuite', { valeursDeLaPoursuite: { ...valeursDeLaPoursuite(TEL_QUEL), drDuCoupRecu } });
      const p = ouvrirLaCourse(cat, 1, { plateau: { metres: { h: 0, a: 0, b: 0 }, rompu: { id: 'h', rupture: { voie: 'fuite', sansCoup: false } } } }).getState().pendingCascade!;
      return p.participants[p.cursor].modsDR?.reduce((n, m) => n + m.dr, 0);
    };
    expect([aide(2), aide(4)]).toEqual([2, 4]);
  });
});

describe('au large', () => {
  poserLeBancDeMer();

  it('par calme plat, des voiles gardent leur Mouvement sans vent (MDG 63 l.112-122)', () => {
    const distance = (voilesSansVent: number) => {
      freshState();
      const origine = get().catalogue;
      const mer = BIBLIOTHEQUE['sea-navigation.json'] as unknown as { poursuite: object };
      (set as (p: object) => void)({ catalogue: composer({ ...BIBLIOTHEQUE, 'sea-navigation.json': { ...mer, poursuite: { ...mer.poursuite, voilesSansVent } } } as never, origine.composition) });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea, weather: { ...plan.sea.weather, vent: 'calme-plat' as const }, crisis: { kind: 'poursuite', label: 'Écumeur', distance: 50, escapeAt: 1000, foeM: 1, foeTest: { id: 'voile' }, foeSkill: 10 } } } });
      jouerLaMancheDePoursuite(get, set, { equipage: { dr: 0, rate: false }, poursuivant: { dr: 0, rate: false } });
      const { crisis } = get().travelPlan!.sea!;
      (set as (p: object) => void)({ catalogue: origine });
      return crisis?.kind === 'poursuite' ? crisis.distance : undefined;
    };
    const [un, six] = [distance(1), distance(6)];
    expect([un, six! > un!]).toEqual([50, true]);
  });
});
