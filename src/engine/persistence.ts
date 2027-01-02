/**
 * Persistance d'un combattant : ce qui entre du héros du groupe dans le combat, et ce qui en revient
 * (`REPORT_DE_COMBATTANT`, #2312). États persistants : LDB 16 (`etats.json`, `persistsAfterCombat`).
 */
import { regimeDesBlessures } from './regimeDesBlessures';
import { ELAN_NUL } from './elan';
import type { Combatant } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { synchroniserArmesDuProfil } from './creatureEquip';
import { recomputeLoadout } from './items/armesDuPorteur';
import { finDEffet, purgerLesEtats, removeActiveEffects } from './conditions';
import { isConditionLocked, isOutOfAction, pionsRetirables, retirerLEtat } from './poseDesEtats';
import { sansReactionAuxEtats } from './pionsDEtat';
import type { Applique } from './faits';

/** Cet État suit-il le porteur hors du combat ? Drapeau DÉCLARÉ sur l'entrée d'`etats.json`
 *  (`EtatData.persistsAfterCombat`) : le moteur lit le champ, il n'énumère aucun id. Un État absent du
 *  catalogue (marqueur narratif sans entrée) est transitoire par défaut. */
export function isPersistentCondition(id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return entreeDe('etats', id, cat)?.persistsAfterCombat === true;
}

/**
 * Report d'un champ de `Combatant` entre le héros du groupe et son combattant (#2312) :
 * - `sort: true` : le combattant EST le héros pendant le combat ; sa valeur revient au groupe ;
 * - `sort: 'etats-persistants'` : les États que `purgerEtatsDeRencontre` ne purge pas reviennent, et entrent ;
 * - `sort: false` : propre à la rencontre ; le héros du groupe garde la sienne. `raison` : la raison
 *   d'ingénierie, ou `REGLE` pour une règle du livre dont la réf nue est en commentaire au site.
 * `entree` : la valeur posée à l'entrée en combat (`entreeEnRencontre`) ; absente, celle du groupe entre.
 */
export type Report<V = unknown> =
  | { sort: true; entree?: V; raison?: string }
  | { sort: 'etats-persistants' }
  | { sort: false; raison: string; entree?: V };

const PERSISTE = { sort: true } as const satisfies Report;
const rencontre = <V = never>(raison: string, entree?: V): Report<V> => (entree === undefined ? { sort: false, raison } : { sort: false, raison, entree });

const TOUR = 'compteur du tour ou du Round de combat';
const COQUE = 'coque, poste ou équipage d’un combat naval, jamais porté par un héros du groupe';
const POSITION = 'placement sur la grille de la rencontre';
const DERIVE = 'dérivé des `items`, re-dérivé à l’entrée (`recomputeLoadout`)';
const RELATION = 'relation à un autre combattant de la rencontre';
const CAMP = 'camp tenu dans la rencontre, posé par l’appelant après l’entrée, comme la position (#5252)';
const REGLE = 'règle de jeu bornée à la rencontre';
const SUIT_LA_BASCULE = 'garde d’unicité d’une bascule (`notifySlain`), qui suit le combattant hors de la rencontre et se recalcule à l’entrée (`entreeEnRencontre`)';

/** Table TOTALE des champs de `Combatant` (#2312) : un champ ajouté au type sans classement ne compile pas. */
export const REPORT_DE_COMBATTANT = {
  id: PERSISTE, idDeRoster: PERSISTE, label: PERSISTE, camp: rencontre(CAMP), followsCharacterRules: PERSISTE, creatureId: PERSISTE, porteurDeFiche: PERSISTE,
  crewIds: rencontre(COQUE), reserveDAbordage: rencontre(COQUE), postes: rencontre(COQUE), saboteurDR: rencontre(COQUE), propulsionVoulue: rencontre(COQUE), cargoEnc: rencontre(COQUE), carene: rencontre(COQUE),
  lastShantyQuart: rencontre(COQUE), upgrades: rencontre(COQUE), mannedPoste: rencontre(COQUE),
  singingShanty: rencontre(REGLE), // MDG 39 l.38
  commandePar: rencontre(REGLE), // AA 86 l.29-35 ; CRB 021 l.720
  patron: PERSISTE, // LDB 75 l.11
  gages: PERSISTE, // LDB 75 l.5
  conscience: PERSISTE, // AA 74 l.186-206
  tirages: PERSISTE, // GMB 36 l.154-209 ; GMI 01 l.38-64
  species: PERSISTE, career: PERSISTE, faction: PERSISTE, planDeCarriere: PERSISTE, careerHistory: PERSISTE, niveauxPris: PERSISTE, offrandeAuNiveau: PERSISTE, passagesOuverts: PERSISTE,
  offTerrain: rencontre(POSITION), dansLEau: rencontre(POSITION), escalade: rencontre(POSITION), surSesPonts: rencontre(POSITION), size: PERSISTE, footprint: PERSISTE, bodyShape: PERSISTE,
  structureEdge: rencontre(COQUE), conduite: rencontre('allure d’une coque ou d’une monture'), inert: rencontre(COQUE), aTire: rencontre(COQUE), aiControlled: rencontre('pilotage d’un allié PNJ de la rencontre'),
  effondree: rencontre(REGLE), // AA 77 l.35
  zoneTenue: rencontre(REGLE), // VDM 27 l.112
  causesPeur: PERSISTE, causesTerreur: PERSISTE, psychImmune: PERSISTE,
  psychState: rencontre(REGLE), // LDB 21 l.9
  groups: PERSISTE, aiDoctrine: PERSISTE, psychTraits: PERSISTE, terreursSubies: PERSISTE, traits: PERSISTE, liveTraits: PERSISTE, swarm: PERSISTE,
  mountable: PERSISTE,
  mountId: rencontre(REGLE), // LDB 14 l.173-185
  riderId: rencontre(REGLE), // LDB 14 l.173-185
  rangDeCombat: PERSISTE, travelRole: PERSISTE, shipRole: PERSISTE, station: PERSISTE,
  pendingFreeAttacks: rencontre(TOUR), chargedThisTurn: rencontre(TOUR), aCouru: rencontre(TOUR), chargeAvecAvantage: rencontre(TOUR), elanDeCharge: rencontre(TOUR),
  approachMoves: rencontre(REGLE), approcheEprouvee: rencontre(TOUR), // LDB 21 l.27
  freeAttacksThisTurn: rencontre(TOUR),
  freeAttacksThisRound: rencontre(TOUR),
  servisCeRound: rencontre(TOUR),
  effortRounds: rencontre(REGLE), // LDB 16 l.97
  dispelledThisRound: rencontre(REGLE), // LDB 46 l.159
  incanteCeRound: rencontre(REGLE), // EDOC 105 l.17
  characteristics: PERSISTE, wounds: PERSISTE,
  advantage: rencontre(REGLE, ELAN_NUL), // LDB 14 l.217
  elanDePoste: rencontre(REGLE), // DPG 34 l.407
  chancePretee: PERSISTE,
  conditions: { sort: 'etats-persistants' },
  weapons: rencontre(DERIVE), armour: rencontre(DERIVE), items: PERSISTE, encumbrance: rencontre(DERIVE),
  skills: PERSISTE, talents: PERSISTE, loadouts: PERSISTE, activeLoadoutId: PERSISTE, barre: PERSISTE,
  spells: PERSISTE, sortsParDomaine: PERSISTE, prodiges: PERSISTE, sinPoints: PERSISTE, dernierPeche: PERSISTE, masteredWeapons: PERSISTE, echecsDApprentissage: PERSISTE, expertConnu: PERSISTE, casier: PERSISTE, revenusInterditsAux: PERSISTE, enfants: PERSISTE, contacts: PERSISTE, // CRB 048 l.88 ; DSLF 085 l.11 ; Salzenmund 71 l.96 ; DSLF 050 l.5
  castPenalties: PERSISTE,
  activeEffects: PERSISTE, // LDB 46 l.96, CRB 070 l.27
  focus: PERSISTE, // LDB 46 l.133 ; VDM 10 l.131-139 ; CRB 070 l.59
  traitement: rencontre('estampille au Round de la rencontre'), // LDB 67 l.13 ; CRB 091 l.9
  dispel: rencontre('cumul du Test étendu de Dissipation mené pendant la rencontre'), // LDB 46 l.161-165
  ouvrages: PERSISTE, movement: PERSISTE,
  fate: PERSISTE, destinee: PERSISTE, fortune: PERSISTE, resilience: PERSISTE, resolve: PERSISTE, fortuneDeBase: PERSISTE, usagesDeSeance: PERSISTE,
  motivation: PERSISTE, culteBorne: PERSISTE, mentions: PERSISTE, entrepriseDeDepart: PERSISTE, personnage: PERSISTE, star: PERSISTE, details: PERSISTE, criticalWounds: PERSISTE,
  tookCriticalThisFight: rencontre(REGLE, false), // LDB 20 l.86
  critEntriesSuffered: PERSISTE,
  critiquesEnCours: PERSISTE, amputationsDues: PERSISTE,
  woundDressed: rencontre(REGLE, false), // LDB 09 l.260
  traumas: PERSISTE, handGates: PERSISTE, corruption: PERSISTE, derniereCorruption: PERSISTE, sortsSubis: PERSISTE, mutations: PERSISTE, damned: PERSISTE, retraite: PERSISTE, nightmares: PERSISTE,
  attenteExposee: rencontre('Une rencontre interrompt la série d’attentes sous le même péril'), // CRB 037 l.55
  cadences: PERSISTE, actesReconnus: PERSISTE, appelsEnAttente: PERSISTE, infractionsConsenties: rencontre(TOUR),
  blessuresDExposition: PERSISTE, // MSRC 10 l.115
  soinJusqua: PERSISTE, // LDB 43 l.20
  caracteristiquesPerdues: PERSISTE, // LRCC 23 l.301
  recuperationsEnAttente: PERSISTE, // CRB 038 l.13, Tests reportés (#253)
  etapeDeRepos: PERSISTE, // EDOC 053 l.50
  guerisonDuJour: PERSISTE, // MSRC 10 l.177, l.201
  plaieOuverte: PERSISTE, infectionsDePlaie: PERSISTE, // CRB 038 l.31, CRB 039 l.175
  diseases: PERSISTE, hunger: PERSISTE, thirst: PERSISTE, trainDeVie: PERSISTE, gitePaye: PERSISTE, maladiesSurvecues: PERSISTE, protectionsDeMaladie: PERSISTE, finsDeSymptome: PERSISTE, residualDiseaseTestMod: PERSISTE, regimeDeBord: PERSISTE,
  diseaseExposure: PERSISTE, // LDB 20 l.25 ; LRCC 65 l.59
  corruptionExposure: rencontre(REGLE), // LDB 19 l.40
  corruptionContenue: rencontre(REGLE), // VDM 27 l.254
  malusDeLAction: rencontre(REGLE), // LDB 14 l.26 ; CRB 036 l.88
  loseNextAction: rencontre(REGLE), // LDB 14 l.28
  loseNextMovement: rencontre(REGLE), // LDB 14 l.27
  actLastNextRound: rencontre(REGLE), // LDB 14 l.25
  roundsAtZero: rencontre(TOUR, 0),
  mortEnSuspens: PERSISTE, // LDB 17 l.29 ; CRB 042 l.55
  roundsAvantMortParCritiques: PERSISTE, // CRB 038 l.92
  suffocationCountdown: rencontre(REGLE), // LDB 18 l.344
  breathHoldSeconds: rencontre(REGLE), // LDB 18 l.344
  wateredThisRound: rencontre(TOUR),
  soinRencontreUtilise: { sort: true, entree: false }, // LDB 09 l.260
  perteDePBDansLaRencontre: rencontre(REGLE), // CRB 038 l.17
  dosesDeRencontre: { sort: true, entree: [] }, // LDB 72 l.24, l.30
  premiersDeRencontre: { sort: true, entree: [] }, // CRB 021 l.624
  premiersDuJour: PERSISTE, // ADE II 21 l.483, l.501
  premiersDeLAube: PERSISTE, // RM 48 l.153
  prieresDeRencontre: { sort: true, entree: {} }, // LDB 41 l.17
  marquesDeDose: PERSISTE, // LDB 72 l.22, l.28
  usagesComptes: PERSISTE, // TOS 21 l.23
  dosesDuJour: PERSISTE, // MSRC 10 l.55, l.77, l.141
  dead: PERSISTE, deces: PERSISTE, slainNotified: { sort: true, raison: SUIT_LA_BASCULE }, important: PERSISTE, meurtSubitement: PERSISTE, nemesis: PERSISTE,
  mortNotifiee: { sort: true, raison: SUIT_LA_BASCULE },
  zeroNotifie: { sort: true, raison: SUIT_LA_BASCULE },
  blessuresRegagnees: { sort: true, raison: SUIT_LA_BASCULE },
  misHorsDeCombatPar: rencontre('auteur de la mise hors de combat, lu par le balayage de la rencontre'),
  reduitAZero: rencontre('chute à 0 Blessure, lue par le balayage de la rencontre'),
  blessePar: rencontre('auteurs de ses Blessures dans la rencontre, lus par la condition `relation`'),
  dernierCoup: rencontre('dernier coup d’arme encaissé, lu par le balayage de la rencontre'),
  misHorsDeCombat: { sort: true, entree: [] }, // #5347
  cadavresRencontres: rencontre(REGLE, []), // LDB 85 l.17 ; #5576
  corpsConsacre: PERSISTE, // LDB 42 l.110 ; CRB 067 l.93
  corpsPerdu: PERSISTE, // HEPG 42 l.151, l.213
  ameBannie: PERSISTE, // HEPG 42 l.201
  outOfRencontre: rencontre(REGLE), // LDB 17 l.31
  exitReason: rencontre(REGLE), // LDB 17 l.31
  summon: PERSISTE, // LDB 46 l.96, l.163
  shotsThisTurn: rencontre(TOUR),
  modeDeTouche: rencontre(REGLE), // LDB 62 l.270-272 ; CRB 021 l.63
  passifsProjetes: rencontre(REGLE), // LDB 85 l.262
  jauges: PERSISTE,
  xp: PERSISTE, xpGagnes: PERSISTE, charAdvances: PERSISTE, careerLevel: PERSISTE, careerSlotChoices: PERSISTE, choixDeDotation: PERSISTE,
  progression: PERSISTE, casesDeCarriere: PERSISTE, suitSonPlan: PERSISTE,
  pos: rencontre(POSITION), altitude: rencontre(POSITION), initiative: rencontre('Initiative de la rencontre'),
  gainedAdvThisRound: rencontre(TOUR), sansGainDElan: rencontre(TOUR), perteDeFinDeRound: rencontre(TOUR), usedShieldReactionRound: rencontre(TOUR), partDeSort: rencontre(TOUR), chefDeGuerreRound: rencontre(TOUR), ripostesThisRound: rencontre(TOUR),
  influencesDeRencontre: rencontre(REGLE, {}), // LDB 09 l.108, l.219
  neCraintPlus: rencontre(REGLE), // LDB 09 l.287
  defensiveStance: rencontre(TOUR), dualStrikeDefensePenalty: rencontre(TOUR), bouclierAFrappe: rencontre(TOUR), aiming: rencontre(TOUR), pointage: rencontre(TOUR),
  tache: rencontre(REGLE), // MDG 70 l.25
  abri: rencontre(REGLE), // AA 52 l.13-15
  ciel: rencontre(REGLE), // EDOC 052 l.33 ; MDG 63 l.26
  bloc: rencontre(RELATION), // MyEdO/game#5275
  engagedWith: rencontre(RELATION, []), engagesDuRoundPasse: rencontre(RELATION), meleeThisRound: rencontre(RELATION, []), attackedThisRound: rencontre(RELATION), observation: rencontre(TOUR),
  contactWith: rencontre(RELATION), grapplingWith: rencontre(RELATION), prisesParMembre: rencontre(RELATION), prisesDepuisSonTour: rencontre(TOUR),
  limiteDEncombrement: rencontre('Limite d’une Structure, que porte la rencontre'), // AA 77 l.33
  materielUse: rencontre('usure du matériel d’un véhicule, que garde `CampaignVessel.materielUse`'),
  reparationsEnCours: rencontre('ouvrage entamé sur un véhicule, que garde `CampaignVessel.reparationsEnCours`'),
  appearance: PERSISTE, appearanceOverride: PERSISTE,
} satisfies { [K in keyof Combatant]-?: Report<Combatant[K]> };

const CHAMPS = Object.entries(REPORT_DE_COMBATTANT) as [keyof Combatant, Report][];

/** Ce qui ne sort pas de la rencontre : un État qui dure la rencontre (LDB 18 l.53), ou transitoire et sans verrou qui tienne (LDB 18 l.15). */
function purgerEtatsDeRencontre(c: Combatant, a: Applique, cat: Catalogue): void {
  const tient = new Set(c.conditions.filter((x) => isConditionLocked(x, c, cat)));
  // CRB 038 l.114+155+170. Seul un retrait partiel renumérote les pions restants.
  for (const x of c.conditions) {
    if (!x.pionsLies || x.finDeRencontre || tient.has(x) || isPersistentCondition(x.id, cat)) continue;
    const libres = pionsRetirables(c, x.id, false, cat);
    if (libres === x.value - (x.derivedFrom?.stacks ?? 0)) continue;
    a.push(...retirerLEtat(c, x.id, libres, cat));
    tient.add(x);
  }
  a.push(...purgerLesEtats(c, (x) => !!x.finDeRencontre || (!isPersistentCondition(x.id, cat) && !tient.has(x)), cat));
}

/** Couture de RETOUR (fin de combat, `finalizeBattle`) : tout ce qui sort du combattant vers le héros du
 *  groupe, selon `REPORT_DE_COMBATTANT`, lu sur une copie sans élan dont les États de rencontre sont purgés (`purgerLesEtats`),
 *  et les effets bornés à la rencontre (`ActiveEffect.finDeRencontre`, liés à une aire du champ de bataille (`ActiveEffect.aire`), ou comptés en Turns) retirés, leurs sorties
 *  émises dans `a`, sans réaction de combat. Copie défensive. CRB 021 l.63 ; CRB 021 l.199 */
export function carryOverState(c: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus()): Partial<Combatant> {
  const copie: Combatant = { ...c, advantage: ELAN_NUL, conditions: structuredClone(c.conditions) };
  sansReactionAuxEtats(() => purgerEtatsDeRencontre(copie, a, cat));
  const portes: Applique = [];
  const echus = removeActiveEffects(copie, (e) => !!e.finDeRencontre || !!e.aire || e.duration.scale === 'tours', portes, cat);
  a.push(...echus.map((e) => finDEffet(copie, e)), ...portes);
  return champsQuiSortent(copie);
}

/** `c` sorti de la scène : ses effets bornés à elle (`ActiveEffect.finDeScene`) retirés, leurs sorties émises dans `a`.
 *  Copie quand il en porte. HEPG 44 l.195 */
export function horsDeLaScene(c: Combatant, a: Applique, cat: Catalogue): Combatant {
  if (!c.activeEffects?.some((e) => e.finDeScene)) return c;
  const copie = structuredClone(c);
  const portes: Applique = [];
  const echus = removeActiveEffects(copie, (e) => !!e.finDeScene, portes, cat);
  a.push(...echus.map((e) => finDEffet(copie, e)), ...portes);
  return copie;
}

/** Les champs de `c` qui sortent d'une rencontre (`REPORT_DE_COMBATTANT`), en copie, ses États tels quels. */
function champsQuiSortent(c: Combatant): Partial<Combatant> {
  const out: Record<string, unknown> = {};
  for (const [cle, r] of CHAMPS) {
    if (r.sort === 'etats-persistants') out[cle] = structuredClone(c.conditions);
    else if (r.sort) out[cle] = structuredClone(c[cle]);
  }
  return out as Partial<Combatant>;
}

/** `h` sous les champs `champs` (`carryOverState`), ses armes re-dérivées de ses objets (`recomputeLoadout`) ou de son profil. */
export function sousLesChamps(h: Combatant, champs: Partial<Combatant>, cat: Catalogue): Combatant {
  const sorti = { ...h, ...champs };
  if (sorti.loadouts?.length || sorti.items?.length || h.loadouts?.length || h.items?.length) recomputeLoadout(sorti, cat);
  else synchroniserArmesDuProfil(sorti, h.traits, cat);
  return sorti;
}

/** Le héros du groupe `h` au sortir de la rencontre où il a vécu en `c` (`carryOverState`, sorties d'États dans `a`) :
 *  la sortie d'une bataille (`finalizeBattle`) et celle d'une série d'attaques subies. */
export function sortieDeRencontre(h: Combatant, c: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus()): Combatant {
  return sousLesChamps(h, carryOverState(c, a, cat), cat);
}

/** La fiche `h` sous la fiche gardée `c` d'un PNJ de scène, hors de toute rencontre : chaque champ de `c`, en copie, sauf
 *  sa place sur la grille (`POSITION`), qui reste celle de `h`. La relecture de la fiche gardée (`ficheDuPnjDeScene`).
 *  #2333 #5350 */
export function ficheSousLaGardee(h: Combatant, c: Readonly<Combatant>, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const gardes: Record<string, unknown> = {};
  for (const [cle, r] of CHAMPS) if (r.sort || r.raison !== POSITION) gardes[cle] = structuredClone(c[cle]);
  return sousLesChamps(h, gardes as Partial<Combatant>, cat);
}

/** Couture d'ENTRÉE (`lancerLeCombat`) : le combattant né du héros du groupe, selon `REPORT_DE_COMBATTANT`, ses États
 *  de rencontre purgés (`purgerLesEtats`), leurs sorties émises dans `a`, sans réaction de combat, et marqué déjà notifié
 *  s'il entre hors de combat, mort ou à 0 Blessure (`slainNotified`, `mortNotifiee`, `zeroNotifie`). Copie défensive ; la position reste à poser par
 *  l'appelant. */
export function entreeEnRencontre(h: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const c = structuredClone(h);
  const champs = c as unknown as Record<string, unknown>;
  const crb = regimeDesBlessures(cat).regime === 'crb';
  if (crb) c.perteDePBDansLaRencontre = false;
  for (const [cle, r] of CHAMPS) {
    if (crb && cle === 'soinRencontreUtilise') continue;
    if (r.sort !== 'etats-persistants' && r.entree !== undefined) champs[cle] = structuredClone(r.entree);
  }
  sansReactionAuxEtats(() => purgerEtatsDeRencontre(c, a, cat));
  // #5347 : une mise hors de combat d'avant la rencontre n'en est pas une de la rencontre.
  if (isOutOfAction(c, cat)) c.slainNotified = true; else delete c.slainNotified;
  if (c.dead) c.mortNotifiee = true; else delete c.mortNotifiee;
  if (c.wounds.current <= 0) c.zeroNotifie = true; else delete c.zeroNotifie;
  return c;
}

/** Les COMPTEURS DE RENCONTRE de `REPORT_DE_COMBATTANT` : les champs qui sortent de la rencontre (`sort: true`) avec une
 *  valeur d'entrée (`entree`). */
const COMPTEURS_DE_RENCONTRE = CHAMPS.flatMap(([cle, r]) => (r.sort === true && r.entree !== undefined ? [[cle, r.entree] as const] : []));

/** `c` aux valeurs d'entrée de ses compteurs de rencontre, ses autres champs intacts (sans purge d'États, à la différence
 *  d'`entreeEnRencontre`). Copie. LDB 09 l.260 ; LDB 41 l.17 ; LDB 72 l.24, l.30 */
export function compteursDeRencontreRemis(c: Combatant, cat: Catalogue): Combatant {
  const remis = { ...c } as unknown as Record<string, unknown>;
  const crb = regimeDesBlessures(cat).regime === 'crb';
  for (const [cle, entree] of COMPTEURS_DE_RENCONTRE) {
    if (crb && cle === 'soinRencontreUtilise') continue;
    remis[cle] = structuredClone(entree);
  }
  return remis as unknown as Combatant;
}
