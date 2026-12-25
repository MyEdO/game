/** Transition du jeu (#2817 D7) : ce que le propriétaire de l'état applique après CHAQUE écriture,
 *  par sa seule observation de l'état avant/après. */
import { blessuresReconciliees } from '../engine/characteristics';
import { synchroniserLesPiecesRecoltees } from '../engine/harvest';
import { synchroniserLaMagieDesObjets } from '../engine/magieDesObjets';
import { combattantsReecrits, type ChampAuxCombattants } from './combattantsDeLEtat';
import { faitsDuLieu } from './faitsDuLieu';
import { combatConditionCtx } from './combat/flowEval';
import { evalCondition } from '../engine/flowCore';
import { syncDerivedConditions } from '../engine/conditions';
import { passiveMods } from '../engine/trauma';
import { synchroniserLesTraitsConferes } from '../engine/traitsConferes';
import { circonstancesDuGroupe } from './meteoDuLieu';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { releaseRecomposedRanks } from './monde/seating';
import { computeStateVisible, exploreAvec } from './visionState';
import { memoriserLesPersonnesVues } from './visionDuGroupe';
import type { EtatDeJeu, PorteurDObjectif } from './etat';
import { brouillonTenu } from './acteDeSoin';
import { aurasDuCombat, passifsDesZones } from './monde/auras';
import { avecLesZonesPosees, sansLesSortis, sceneApresLeCombat, zonesEnJeu } from './monde/zones';
import { altitudeDe, positionPosee } from './monde/spawn';
import { porteParLaScene } from './monde/footprint';
import { isStructure } from '../engine/structures';
import { passifsDesPassages } from './monde/passages';
import { passifsDuSeulPorteur } from './tenebres';
import { herosPlaces, hommesDeMainDe, membresDeLaCompagnieDuGroupe, placeDuHeros } from './compagnies';
import { maxBy } from '../engine/pick';
import { tableTotale } from '../lib/tableTotale';
import { sansSesGages } from '../engine/gages';
import { testValue } from '../engine/skills';
import { estLieeAuMaitre } from '../engine/possession';
import { apresLeReport, ecrireActeur, inBattleId } from './monde/combatants';
import { tablesPosees } from './tablesPosees';
import { siegeDuHeros } from './sieges';
import { passifsDesRolesABord } from './shipCrew';
import { passifsDuVoyage } from './voyageursDuTrajet';
import type { PassiveMod } from '../engine/ops';
import { solsDesZones } from './monde/zones';
import { passifsDesAvantages, passifsDuPersonnel } from './entreprises';
import type { Combatant } from '../engine/types';

/**
 * Rend l'écriture que la transition de `prev` à `s` appelle, ou `null`. Elle compose dix
 * observations de la même écriture : l'état des objets portés (`objetsSuivis`), les Blessures des combattants touchés
 * (`blessuresSuivies`),
 * l'occupation des sièges (`chaisesLevees`), les zones d'un combat fini (`zonesDuCombatRendues`) et les sols qu'elles tiennent (`solsRendus`), le meneur désigné qui a quitté le groupe (`meneurParti`), le payeur désigné
 * du panier qui l'a quitté (`payeurParti`), le patron qui a quitté sa place ou qui est mort (`patronsTombes`, sur les
 * Blessures réconciliées), les Ambitions prises par un héros sorti (`prisesSansPorteur`), les passifs projetés (`passifsProjetesSuivis`) sur le combat et les héros que ces écritures rendent,
 * puis la mémoire de la vue (`memoireDeLaVue`), lue sur l'état que les huit premières rendent : la vision qu'elles changent est celle que le
 * propriétaire va poser ; enfin le brouillon du soin de l'infirmerie (`brouillonTenu`), sur les Blessures réconciliées.
 */
export function transitionDuJeu(prev: EtatDeJeu, s: EtatDeJeu): Partial<EtatDeJeu> | null {
  const objets = objetsSuivis(prev, s);
  const scene = solsRendus({ ...s, scene: zonesDuCombatRendues(prev, chaisesLevees(prev, s), s) ?? s.scene });
  const ecriture = { ...objets, ...blessuresSuivies(prev, { ...s, ...objets }), ...(scene !== s.scene ? { scene } : {}), ...meneurParti(prev, s), ...payeurParti(prev, s), ...prisesSansPorteur(prev, s) };
  Object.assign(ecriture, patronsTombes(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, passifsProjetesSuivis(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, memoireDeLaVue(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, brouillonTenu({ ...s, ...ecriture }));
  return Object.keys(ecriture).length ? ecriture : null;
}

/** LES ZONES POSÉES PASSENT AU COMBAT QUI S'ENGAGE (`BattleState.zones`), CELLES D'UN COMBAT FINI RESTENT EN SCÈNE (`sceneApresLeCombat`), quelle que soit l'écriture qui le finit ; `scene`, déjà réécrite par la
 *  même transition, sinon. #6255 */
function zonesDuCombatRendues(prev: EtatDeJeu, scene: EtatDeJeu['scene'], s: EtatDeJeu): EtatDeJeu['scene'] {
  const enJeu = scene ?? s.scene;
  if (s.battle?.zones && enJeu?.zonesPosees) return avecLesZonesPosees(enJeu, []);
  if (!prev.battle?.zones || s.battle || !enJeu || enJeu.id !== prev.scene?.id) return scene;
  const rendue = sceneApresLeCombat(enJeu, prev.battle.zones, s.gameTime);
  return rendue === enJeu ? scene : rendue;
}

/** Porte le corps posé `c` à la hauteur que ses passifs lui donnent, ou l'en redescend ; rend s'il a bougé. VDM 06 l.391 */
function suivreSonAltitude(scene: EtatDeJeu['scene'], c: Combatant, cat: Catalogue): boolean {
  const { pos } = c, altitude = altitudeDe(c, cat);
  if (!pos || isStructure(c) || porteParLaScene(c, cat) || (altitude === 0 && !pos.h)) return false;
  const voulue = positionPosee(scene, pos, cat, altitude);
  if (Math.abs((voulue.h ?? 0) - (pos.h ?? 0)) < 1e-9) return false;
  c.pos = voulue;
  return true;
}

/** Les entrées de la vision du groupe (`VisionInput`, `visionState.ts`). */
const ENTREES_DE_LA_VISION = ['scene', 'battle', 'party', 'meneurChoisi', 'partyPos', 'gameTime', 'lightLevel', 'travelPlan', 'tourDeCampagne', 'compagnieDuGroupe'] as const satisfies readonly (keyof EtatDeJeu)[];

/** Les champs qui gardent la fiche d'un PNJ hors d'une rencontre. */
const CHAMPS_DES_PNJ = ['fichesDesPnj', 'pnjsHeberges'] as const satisfies readonly ChampAuxCombattants[];

/** Ce que lit la projection des passifs (`passifsProjetesSuivis`), le lieu où un `tantQue` se juge compris (`faitsDuLieu`). */
const ENTREES_DES_PASSIFS = [...ENTREES_DE_LA_VISION, 'compagnies', 'compagnieDuGroupe', 'possessions', 'vessel', 'travelPlan', 'tourDeCampagne', 'worldMap', 'entreprises', 'interlude', 'ravitaillementEchange', 'detenus', ...CHAMPS_DES_PNJ] as const satisfies readonly (keyof EtatDeJeu)[];

/**
 * LA MAGIE D'UN OBJET SUIT LE LIEU, L'HEURE ET SON PORTEUR (ADE II 04 l.159-172, l.293), L'ÉTAT D'UNE PIÈCE RÉCOLTÉE SON ÂGE (ZI 13 l.388-398) : une écriture qui change l'heure,
 * la scène, le combat ou le voyage juge les objets de tout combattant de l'état ; une autre, ceux des champs qu'elle a
 * remplacés. Objet reçu, équipé, identifié ou enchanté, Péché, repos, rechargement : aucun écrivain n'a à le dire. Le
 * jugement (`synchroniserLaMagieDesObjets`, `synchroniserLesPiecesRecoltees`) écrit EN PLACE, comme les auras : un flux qui tient un combattant le garde ;
 * seul le champ qui le porte est rendu, copié en surface. Rejouée sans changement, l'observation ne rend rien.
 */
function objetsSuivis(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Partial<EtatDeJeu> {
  const ou = circonstancesDuGroupe(s);
  const avant = circonstancesDuGroupe(prev);
  const cat = catalogueDu(s);
  const touches = new Set<ChampAuxCombattants>();
  combattantsReecrits(s, (c, champ) => {
    const recoltees = synchroniserLesPiecesRecoltees(c, ou.gameTime, cat);
    if (synchroniserLaMagieDesObjets(c, ou, cat) || recoltees) touches.add(champ);
    return c;
  }, ou.gameTime === avant.gameTime && ou.pleinAir === avant.pleinAir ? prev : undefined);
  return tableTotale([...touches], (champ) => {
    const valeur = s[champ];
    return Array.isArray(valeur) ? [...valeur] : { ...valeur };
  }) as Partial<EtatDeJeu>;
}

/**
 * LE PASSIF PROJETÉ SUIT SON PORTEUR : toute écriture qui remplace une de ses entrées (`ENTREES_DES_PASSIFS`) reprojette
 * les auras (`aurasDuCombat` ; LDB 85 l.262 ; LRCC 23 l.411) sur la position, les États et les effets qu'elle rend, sans s'accrocher à aucun écrivain
 * (déplacement, lancer, dissipation, fin de Round), et les passifs des rôles à bord (`passifsDesRolesABord` ; MDG 14 l.187-202),
 * du voyage (`passifsDuVoyage` ; LSS 35 l.55), du porteur de la seule lumière (`passifsDuSeulPorteur` ; LSS 38 l.76), des
 * passages (`passifsDesPassages` ; LSS 38 l.13-27) et des avantages d'une Entreprise (`passifsDesAvantages` ; ADE3 10 à 19). En combat, les `passifsProjetes` se posent EN PLACE sur le combattant : un flux qui tient
 * un combattant le garde, l'aura changeant à chaque pas près d'une source. Le combat n'est rendu, copié en surface sans
 * copier son tableau `combatants` (à la différence de `touchActors`), que si un passif a bougé ; rejouée sans changement,
 * l'observation ne rend rien (réentrance structurelle).
 * Chaque héros placé hors de la file, ou reporté d'elle (`apresLeReport`), reçoit l'aura de ses bêtes liées qui sont avec
 * lui (`avec-son-proprietaire`, comme `compagnonsDuHeros`), et l'aide des employés de son Entreprise
 * (`passifsDuPersonnel`) : il est copié (`combattantsReecrits`). ADE3 70 l.27 ; ADE3 71 l.15 ; ADE3 11 l.21
 * Un `tantQue` se juge là où se tient qui le reçoit : reçu d'autrui et tenu, il se projette déplié ; du porteur lui-même et tenu, il se
 * projette tel quel, et `passifsSousCondition` en sert les passifs ; ceux d'une zone (`passifsDesZones`) aussi, sous un `tantQue` toujours tenu. Les Traits prêtés suivent (`synchroniserLesTraitsConferes`), et en combat les États dérivés (`syncDerivedConditions`).
 * La bête d'un héros placé, hors de la file, et la fiche gardée d'un PNJ (`CHAMPS_DES_PNJ`) reçoivent les leurs de même.
 * LRCC 23 l.429 ; LDB 48 l.595-603 ; VDM 08 l.259-272
 */
function passifsProjetesSuivis(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Partial<EtatDeJeu> {
  if (ENTREES_DES_PASSIFS.every((k) => s[k] === prev[k])) return {};
  const { battle, possessions } = s;
  const cat = catalogueDu(s);
  const desAvantages = passifsDesAvantages(s);
  const portes = [passifsDesRolesABord(s), passifsDuVoyage(s), passifsDuSeulPorteur(s), desAvantages];
  const lieu = faitsDuLieu(() => s);
  const tenu = (c: Combatant, { op, de }: PassiveMod): boolean => op.op === 'tantQue'
    && evalCondition(op.si, combatConditionCtx(c, { caster: inBattleId(battle, de) ?? c, now: s.gameTime, catalogue: cat }, lieu), cat);
  const surPlace = battle?.combatants ?? s.party.map((h) => ({ ...h, pos: s.partyPos }));
  const enJeu = zonesEnJeu(s), zones = sansLesSortis(enJeu, surPlace, s.scene, cat);
  const suivies = zones === enJeu ? {} : battle ? { battle: { ...battle, zones } } : s.scene ? { scene: avecLesZonesPosees(s.scene, zones) } : {};
  const desZones = passifsDesZones(s.scene, surPlace, zones, cat);
  const voulusPour = (c: Combatant, ...places: readonly ReadonlyMap<string, PassiveMod[]>[]): Combatant['passifsProjetes'] => {
    const recus = [...places, ...portes].flatMap((x) => x.get(c.id) ?? []);
    const projetes = [
      ...recus.flatMap((m) => (m.op.op !== 'tantQue' ? [m] : tenu(c, m) ? m.op.passive.map((op) => ({ ...m, op })) : [])),
      ...(desZones.get(c.id) ?? []).flatMap((m): PassiveMod[] => (m.op.op !== 'tantQue' ? [{ ...m, op: { op: 'tantQue', si: { kind: 'always' }, passive: [m.op] } }] : tenu(c, m) ? [m] : [])),
      ...structuredClone(passiveMods(c, cat).filter((m) => tenu(c, m))), // #2097
    ];
    return projetes.length ? projetes : undefined;
  };
  const memes = (c: Combatant, voulus: Combatant['passifsProjetes']): boolean => (!voulus && !c.passifsProjetes) || JSON.stringify(voulus) === JSON.stringify(c.passifsProjetes);
  const sansPret = (c: Combatant): boolean => !c.traits?.some((t) => t.donneur !== undefined);
  let change = false;
  const etats: EtatDeJeu['pendingLogQueue'] = [];
  if (battle) {
    const auras = aurasDuCombat(s.scene, battle.combatants, possessions, cat);
    const desPassages = passifsDesPassages(s.scene, battle.combatants, cat);
    for (const c of battle.combatants) {
      const voulus = voulusPour(c, auras, desPassages);
      const inchange = memes(c, voulus);
      c.passifsProjetes = voulus;
      change = suivreSonAltitude(s.scene, c, cat) || change;
      if (inchange && sansPret(c)) continue;
      if (!synchroniserLesTraitsConferes(c, cat) && inchange) continue;
      etats.push(...syncDerivedConditions(c, cat, s.gameTime).map((entree) => ({ entree, cid: c.id })));
      change = true;
    }
  }
  const enFile = new Set(apresLeReport(s) ? [] : battle?.combatants.map((c) => c.id));
  const libres = new Set(herosPlaces(s).filter((h) => !enFile.has(h.id)).map((h) => h.id));
  // Hors rencontre, une aura n'unit qu'un maître et ses bêtes liées (`aurasDuCombat`) : un héros se projette sans les autres.
  const seul = (c: Combatant): ReturnType<typeof aurasDuCombat> => {
    const siennes = possessions.filter((p) => p.ownerId === c.id);
    const betes = siennes.flatMap((p) => {
      const bete = !enFile.has(p.uid) && !p.destroyed && p.location.kind === 'avec-son-proprietaire' && p.nature === 'bete' && tablesPosees().projeterLaBeteHorsRencontre(p, cat);
      return bete ? [{ bete, liee: estLieeAuMaitre(p, cat) }] : [];
    });
    const auras = aurasDuCombat(null, betes.length ? [c, ...betes.flatMap(({ bete, liee }) => (liee ? [bete] : []))].map((x) => ({ ...x, pos: undefined })) : [c], siennes, cat);
    // La projection d'une bête est une par version de sa possession (`laBeteHorsRencontre`) : ses passifs s'y posent en place.
    for (const { bete } of betes) {
      bete.passifsProjetes = voulusPour(bete, auras);
      synchroniserLesTraitsConferes(bete, cat);
    }
    return auras;
  };
  const duPersonnel = passifsDuPersonnel(s);
  const memeProjection = (a: ReadonlyMap<string, PassiveMod[]>, b: ReadonlyMap<string, PassiveMod[]>): boolean => JSON.stringify([...a]) === JSON.stringify([...b]);
  const memeAide = memeProjection(duPersonnel, passifsDuPersonnel(prev)) && memeProjection(desAvantages, passifsDesAvantages(prev));
  // Sans navire et à même aide des Entreprises, l'écriture d'un héros ou d'une compagnie ne touche que les passifs de ceux qu'elle remplace.
  const { battle: _file, ...ecriture } = combattantsReecrits({ ...s, battle: null }, (c, champ) => {
    const pnj = CHAMPS_DES_PNJ.some((x) => x === champ) && !enFile.has(c.id);
    if (!pnj && !libres.has(c.id)) return c;
    const voulus = pnj ? voulusPour(c) : voulusPour(c, seul(c), duPersonnel);
    const inchange = memes(c, voulus);
    if (inchange && sansPret(c)) return c;
    const rapproche = { ...c, passifsProjetes: voulus };
    return synchroniserLesTraitsConferes(rapproche, cat) || !inchange ? rapproche : c;
  }, !battle && !s.vessel && memeAide && ENTREES_DES_PASSIFS.every((k) => k === 'party' || k === 'compagnies' || s[k] === prev[k]) ? prev : undefined);
  return { ...ecriture, ...suivies, ...(change ? { battle: { ...battle!, ...suivies.battle } } : {}), ...(etats.length ? { pendingLogQueue: [...s.pendingLogQueue, ...etats] } : {}) };
}

/**
 * LE MAXIMUM DES BLESSURES SUIT SES PORTEURS (LDB 05 l.1001, LDB 48 l.23, LDB 48 l.27). Tout champ de
 * premier niveau que l'écriture a remplacé voit chaque combattant qu'il porte réconcilié par
 * `blessuresReconciliees`, à chaque chemin de `CHEMINS_DES_COMBATTANTS` — dérivé du type `EtatDeJeu`
 * (`scripts/gen-combattants-de-l-etat.mjs`), aucune collection nommée ici —, hors ceux d'un élément de tableau
 * intermédiaire identique à celui de `prev` : un élément gardé dit que rien sous lui n'a changé. Un acteur muté
 * EN PLACE garde son objet (`touchActors`) : c'est le champ remplacé qui dit qu'il a pu changer, jamais
 * l'identité du combattant. Seul un combattant dont les Blessures bougent est copié, avec ses
 * conteneurs ; tout autre objet rendu est celui reçu, et une écriture déjà réconciliée ne rend rien
 * (réentrance structurelle).
 */
function blessuresSuivies(prev: EtatDeJeu, s: EtatDeJeu): Partial<EtatDeJeu> {
  return combattantsReecrits(s, (c) => {
    const wounds = blessuresReconciliees(c);
    return wounds === c.wounds ? c : { ...c, wounds };
  }, prev);
}

/**
 * OCCUPATION AU RUNTIME — LA CHAISE SUIT LE CORPS. COUTURE UNIQUE, et PAR CONSTRUCTION : elle ne
 * s'accroche pas aux écrivains de `party` (un seul oublié rouvrirait le défaut), elle observe la
 * TRANSITION d'état. Tout ce qui recompose le groupe — `recruterLeHeros`/`renvoyerLeHeros`/
 * `remplacerLeHeros`, `fixerLeGroupe` en bloc, devtools, un écran de test, un snapshot coop, une permutation
 * écrite à la main — y passe sans le savoir : le corps présent à chaque emplacement ASSIS est comparé
 * avant/après, et l'emplacement dont le corps a changé (ou disparu) se lève.
 * Ce qui décide n'est PAS la scène (une scène patchée dans la même écriture reste la même partie),
 * c'est l'OCCUPATION EN VIGUEUR : on réconcilie quand l'écriture n'a pas apporté une occupation
 * NEUVE. Une occupation neuve — chargement de save, `lancerLaScene`, `quitterLaScene`, snapshot coop,
 * élagage, geste d'assise — arrive avec sa propre vérité, déjà élaguée à sa source ; il n'y a alors
 * rien à réconcilier. C'est aussi ce qui rend la réentrance structurelle : l'écriture de libération
 * rendue ici produit une occupation neuve, donc ne se rejoue pas. Les ids du groupe ne bougent pas
 * avec ses Blessures : la chaise se lit sur `s`, dans la même transition.
 * Rend la scène aux chaises levées, ou `null` quand aucune ne se lève.
 */
function chaisesLevees(prev: EtatDeJeu, s: EtatDeJeu): EtatDeJeu['scene'] {
  const scene = s.scene;
  if (s.party === prev.party || !scene?.seatAssignments || scene.seatAssignments !== prev.scene?.seatAssignments) return null;
  const debout = releaseRecomposedRanks(scene, prev.party, s.party);
  return debout === scene ? null : debout;
}

/** LE SOL D'UNE ZONE PART AVEC ELLE : hors combat, la scène ne garde que les sols de ses zones posées et ceux d'aucune zone
 *  (`solsDesZones`). VDM 04 l.329 */
const solsRendus = ({ scene, battle }: Pick<EtatDeJeu, 'scene' | 'battle'>): EtatDeJeu['scene'] => (scene && (scene.solsPoses || scene.zonesPosees) && !battle ? solsDesZones(scene, scene.zonesPosees) : scene);

/**
 * LE MENEUR DÉSIGNÉ QUI QUITTE LE GROUPE N'EN EST PLUS LE MENEUR (#4530), par la même observation de transition que
 * `chaisesLevees` : tout écrivain de `party` y passe. Un héros à terre reste du groupe et garde sa désignation.
 */
function meneurParti(prev: EtatDeJeu, s: EtatDeJeu): Pick<EtatDeJeu, 'meneurChoisi'> | null {
  const { meneurChoisi } = s;
  return s.party === prev.party || meneurChoisi === null || s.party.some((h) => h.id === meneurChoisi) ? null : { meneurChoisi: null };
}

/** LE PAYEUR DÉSIGNÉ DU PANIER QUI QUITTE LA COMPAGNIE DU GROUPE N'EN EST PLUS LE PAYEUR (#5219, MyEdO/game#5251) : le
 *  panier revient à la cotisation du groupe, par la même observation que `meneurParti`, sur les membres
 *  (`membresDeLaCompagnieDuGroupe`). */
function payeurParti(prev: EtatDeJeu, s: EtatDeJeu): Pick<EtatDeJeu, 'merchant'> | null {
  const m = s.merchant;
  const memes = s.party === prev.party && s.compagnies === prev.compagnies && s.compagnieDuGroupe === prev.compagnieDuGroupe;
  return memes || !m?.payeur || membresDeLaCompagnieDuGroupe(s).some((h) => h.id === m.payeur) ? null : { merchant: { ...m, payeur: undefined } };
}

/** L'AMBITION PRISE PAR UN HÉROS QUI N'A PLUS DE PLACE (`placeDuHeros`) S'OUBLIE (`Jeu.ambitionsPrises`), comme la place
 *  d'Ambition qu'il a reçue (`Jeu.placesDAmbition`), par la même observation que `meneurParti` : renvoyé, remplacé, à la
 *  retraite. MyEdO/game#7318 */
function prisesSansPorteur(prev: EtatDeJeu, s: EtatDeJeu): Partial<Pick<EtatDeJeu, 'ambitionsPrises' | 'placesDAmbition'>> | null {
  if (s.party === prev.party && s.compagnies === prev.compagnies && s.detenus === prev.detenus) return null;
  const tenue = ({ porteur }: { porteur?: PorteurDObjectif }): boolean => !porteur || !('heros' in porteur) || !!placeDuHeros(s, porteur.heros);
  return {
    ...(s.ambitionsPrises.every(tenue) ? {} : { ambitionsPrises: s.ambitionsPrises.filter(tenue) }),
    ...(s.placesDAmbition.every(tenue) ? {} : { placesDAmbition: s.placesDAmbition.filter(tenue) }),
  };
}

/** LES HOMMES DE MAIN D'UN PATRON TOMBÉ, par la même observation que `meneurParti`, sur les héros placés
 *  (`placeDuHeros`) :
 *  - le patron qui a quitté sa place (renvoyé, remplacé sous un autre id) n'a plus d'Hommes de main : chacun reprend le
 *    siège que son patron tenait (`net.ownership` de `prev`) ;
 *  - sous la succession que le jeu déclare (`successionDuPatron`), le patron mort n'en a plus : son meilleur Homme de
 *    main vivant pour ce critère (`testValue`, l'ordre des héros placés départageant) lui succède à son siège, son contrat
 *    fini (`sansSesGages`), et les autres le prennent pour patron. Sans déclaration, le patron mort garde ses Hommes de main.
 *  La succession se lit sur l'état, jamais sur la différence avec `prev` : une mort s'écrit en place sur le héros placé
 *  (`touchActors`), que `prev` porte déjà. LDB 75 l.11 ; MyEdO/game#5276 */
function patronsTombes(prev: EtatDeJeu, s: EtatDeJeu): Partial<EtatDeJeu> | null {
  if (s.party === prev.party && s.compagnies === prev.compagnies) return null;
  const places = herosPlaces(s);
  const ownership = { ...s.net.ownership };
  const patrons = new Map<string, string | undefined>();
  const successeurs = new Set<string>();
  for (const h of places.filter((x) => x.patron !== undefined && !placeDuHeros(s, x.patron))) {
    ownership[h.id] = siegeDuHeros(prev.net, h);
    patrons.set(h.id, undefined);
  }
  const critere = s.successionDuPatron;
  for (const mort of critere === null ? [] : places.filter((p) => p.dead)) {
    const hommes = hommesDeMainDe(s, mort.id);
    const successeur = maxBy(hommes.filter((h) => !h.dead), (h) => testValue(h, critere!))?.item;
    if (!successeur) continue;
    ownership[successeur.id] = siegeDuHeros(s.net, mort);
    for (const h of hommes) patrons.set(h.id, h === successeur ? undefined : successeur.id);
    successeurs.add(successeur.id);
  }
  if (!patrons.size) return null;
  return {
    ...ecrireActeur(s, [...patrons.keys()], ({ patron: _ancien, ...h }) => {
      const patron = patrons.get(h.id);
      const place = successeurs.has(h.id) ? sansSesGages(h) : h;
      return patron === undefined ? place : { ...place, patron };
    }),
    net: { ...s.net, ownership },
  };
}

/**
 * @contrat Méthodes
 * La mémoire de carte de la partie (`explored`, les cases explorées par scène) s'accumule dans le noyau : chaque
 * écriture qui change une entrée de la vision du groupe y fond les cases vues (`memoireDeLaVue`,
 * `src/noyau/transitionDuJeu.ts`). Le pont et Godot n'appellent rien pour la tenir.
 */
/**
 * LES CASES VUES S'AJOUTENT À LA MÉMOIRE DE CARTE, quelle que soit l'écriture qui a changé la vision : un
 * pas (chacun des pas d'une marche passe par sa propre écriture), une heure, une lumière, un combat, une
 * entrée en scène, un chargement, un instantané coop. La vision ne se calcule que si une de ses entrées
 * (`ENTREES_DE_LA_VISION`) a changé de RÉFÉRENCE, et par le calcul mémoïsé que le rendu lit aussi
 * (`computeStateVisibleAndLight`). La mémoire des personnes vues relève de la même transition (#4017).
 * L'écriture des deux mémoires ne change aucune entrée de la vision.
 */
function memoireDeLaVue(prev: EtatDeJeu, s: EtatDeJeu): Partial<EtatDeJeu> {
  if (ENTREES_DE_LA_VISION.every((k) => s[k] === prev[k])) return {};
  const explored = exploreAvec(s, computeStateVisible(s));
  const personnesVues = memoriserLesPersonnesVues(s);
  return { ...(explored ? { explored } : {}), ...(personnesVues ? { personnesVues } : {}) };
}
