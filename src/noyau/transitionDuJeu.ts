/** Transition du jeu (#2817 D7) : ce que le propriétaire de l'état applique après CHAQUE écriture,
 *  par sa seule observation de l'état avant/après. */
import { blessuresReconciliees } from '../engine/characteristics';
import { synchroniserLesPiecesRecoltees } from '../engine/harvest';
import { jugerLesRunesVoisines, synchroniserLaMagieDesObjets, type CirconstancesDeLaMagie, type ObjetPresent } from '../engine/magieDesObjets';
import { combattantsReecrits, type ChampAuxCombattants } from './combattantsDeLEtat';
import { isIndoor } from './monde/scene';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { releaseRecomposedRanks } from './monde/seating';
import { computeStateVisible, exploreAvec } from './visionState';
import { memoriserLesPersonnesVues } from './visionDuGroupe';
import type { EtatDeJeu } from './etat';
import { brouillonTenu } from './acteDeSoin';
import { aurasDuCombat, objetsPoses } from './monde/auras';
import { herosPlaces, hommesDeMainDe, membresDeLaCompagnieDuGroupe, placeDuHeros, possessionLaOuEstLeGroupe } from './compagnies';
import { maxBy } from '../engine/pick';
import { testValue } from '../engine/skills';
import { ecrireActeur, inBattleId } from './monde/combatants';
import { siegeDuHeros } from './sieges';
import { recomputeLoadout, rederiverLArmeTenue } from '../engine/items';
import { possessionLabel } from '../engine/possession';
import { nomDe } from '../engine/nom';
import type { EntreeDuJournal } from '../engine/journal';
import type { ItemInstance } from '../engine/types';
import { sceneMetresPerTile } from '../geometry/grid';
import { distanceDeCombat } from './monde/footprint';
import type { CibleVisee } from './monde/lineOfSight';

/**
 * Rend l'écriture que la transition de `prev` à `s` appelle, ou `null` ; ce qu'elle dit au journal va dans `dits`. Elle compose dix
 * observations de la même écriture : l'état des objets portés (`objetsSuivis`), le sommeil des runes voisines
 * (`runesSuivies`), les Blessures des combattants touchés
 * (`blessuresSuivies`),
 * l'occupation des sièges (`chaisesLevees`), le meneur désigné qui a quitté le groupe (`meneurParti`), le payeur désigné
 * du panier qui l'a quitté (`payeurParti`), le patron qui a quitté sa place ou qui est mort (`patronsTombes`, sur les
 * Blessures réconciliées), les auras (`aurasSuivies`), projetées sur le combat ou le groupe que ces écritures rendent,
 * puis la mémoire de la vue (`memoireDeLaVue`), lue sur l'état que les huit premières rendent : la vision qu'elles changent est celle que le
 * propriétaire va poser ; enfin le brouillon du soin de l'infirmerie (`brouillonTenu`), sur les Blessures réconciliées.
 */
export function transitionDuJeu(prev: EtatDeJeu, s: EtatDeJeu, dits: EntreeDuJournal[] = []): Partial<EtatDeJeu> | null {
  const objets = objetsSuivis(prev, s);
  Object.assign(objets, runesSuivies(prev, { ...s, ...objets }, dits));
  const scene = chaisesLevees(prev, s);
  const ecriture = { ...objets, ...blessuresSuivies(prev, { ...s, ...objets }), ...(scene ? { scene } : {}), ...meneurParti(prev, s), ...payeurParti(prev, s) };
  Object.assign(ecriture, patronsTombes(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, aurasSuivies(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, memoireDeLaVue(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, brouillonTenu({ ...s, ...ecriture }));
  return Object.keys(ecriture).length ? ecriture : null;
}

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
  return Object.fromEntries([...touches].map((champ) => {
    const valeur = s[champ];
    return [champ, Array.isArray(valeur) ? [...valeur] : { ...valeur }];
  }));
}

/** Les champs dont dépendent les objets runiques présents et leurs écarts. */
const PLACES_DES_OBJETS = ['battle', 'scene', 'party', 'partyPos', 'objetsAuSol', 'possessions', 'compagnies', 'detenus'] as const satisfies readonly (keyof EtatDeJeu)[];

/** Chaque objet de `s` et le corps auprès duquel il est, `null` loin de tous : ceux des combattants et leurs engins en poste, des
 *  héros placés, des possessions, puis du sol. Hors combat, le groupe et ce qui le suit sont à sa case. DPG 33 l.37, l.43 */
function objetsPresents(s: EtatDeJeu & Partial<CatalogueDeLaPartie>): ObjetPresent<CibleVisee | null>[] {
  const { battle, party, scene, objetsAuSol } = s;
  const cat = catalogueDu(s);
  const groupe: CibleVisee = { pos: s.partyPos, footprint: 1 };
  const enJeu = (id: string): CibleVisee | undefined => inBattleId(battle, id);
  const de = (objets: readonly ItemInstance[] | undefined, ou: CibleVisee | null, porteur?: string) =>
    (objets ?? []).map((objet) => ({ objet, ou, ...(porteur === undefined ? {} : { porteur }) }));
  const combattants = battle?.combatants ?? [];
  const auSol = Object.values(objetsAuSol).flat();
  return [
    ...combattants.flatMap((c) => [...de(c.items, c, nomDe(c)), ...de(c.postes?.map((p) => p.item), c, nomDe(c))]),
    ...combattants.flatMap((c) => de(c.mannedPoste && [c.mannedPoste.item], c, nomDe(c))),
    ...herosPlaces(s).flatMap((h) => de(h.items, battle ? enJeu(h.id) ?? null : party.includes(h) ? groupe : null, nomDe(h))),
    ...s.possessions.flatMap((p) => {
      const proprietaire = enJeu(p.ownerId);
      const suit = possessionLaOuEstLeGroupe(s, p) || (!p.destroyed && !!proprietaire && p.location.kind === 'avec-son-proprietaire');
      return de(p.items, enJeu(p.uid) ?? (suit ? proprietaire ?? groupe : null), possessionLabel(p, cat));
    }),
    ...objetsPoses(scene, objetsAuSol, cat).filter(({ objet }) => auSol.includes(objet)).map(({ objet, pos }) => ({ objet, ou: { pos, footprint: 1 } })),
    ...de(auSol, null),
  ];
}

/**
 * LES RUNES VOISINES SE TAISENT (DPG 33 l.35-43) : toute écriture qui déplace un porteur ou change ce qu'il porte, le sol ou une
 * possession rejuge les objets runiques présents (`jugerLesRunesVoisines`, EN PLACE), et re-dérive les armes de leurs porteurs.
 * Rejouée sans changement, l'observation ne rend rien.
 */
function runesSuivies(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>, dits: EntreeDuJournal[]): Partial<EtatDeJeu> {
  if (PLACES_DES_OBJETS.every((k) => s[k] === prev[k])) return {};
  const cat = catalogueDu(s);
  const { battle, scene, party, objetsAuSol, possessions, compagnies, detenus } = s;
  const ecart = (a: CibleVisee | null, b: CibleVisee | null): number => (!a || !b ? Infinity : a === b ? 0 : distanceDeCombat(scene, a, b, cat) * sceneMetresPerTile(scene));
  const juges = jugerLesRunesVoisines(objetsPresents(s), ecart, cat);
  if (!juges.touches.size) return {};
  dits.push(...juges.dits);
  for (const c of [...(battle?.combatants ?? []), ...herosPlaces(s)]) {
    if (c.items?.some((it) => juges.touches.has(it))) recomputeLoadout(c, cat);
    const piece = c.mannedPoste && juges.touches.has(c.mannedPoste.item) ? c.weapons.find((w) => w.uid === c.mannedPoste!.item.uid) : undefined;
    if (piece) rederiverLArmeTenue(c, piece, cat);
  }
  return { ...(battle ? { battle: { ...battle } } : {}), party: [...party], objetsAuSol: { ...objetsAuSol }, possessions: [...possessions], compagnies: [...compagnies], detenus: [...detenus] };
}

/** L'heure, et si le groupe est en plein air : en voyage hors d'un combat, ou là où aucune scène n'est un intérieur. ADE II 04 l.167 */
const circonstancesDuGroupe = (s: EtatDeJeu): CirconstancesDeLaMagie =>
  ({ gameTime: s.gameTime, pleinAir: (s.travelPlan !== null && !s.battle) || !s.scene || !isIndoor(s.scene) });

/**
 * L'AURA SUIT SON PORTEUR (LDB 85 l.262 ; LRCC 23 l.411 ; DPG 34 l.265) : toute écriture qui remplace le combat, la scène ou les
 * objets au sol, et hors combat le groupe ou sa case, reprojette les auras (`aurasDuCombat`) sur les combattants, hors combat
 * sur les héros du groupe à sa case, selon la position, les États et les effets qu'elle rend, sans s'accrocher à aucun écrivain
 * (déplacement, lancer, dissipation, fin de Round). Les `auraMods` se posent EN PLACE sur le combattant : un flux qui tient
 * un combattant le garde, l'aura changeant à chaque pas près d'une source. Le combat (copié en surface, son tableau
 * `combatants` gardé, à la différence de `touchActors`) ou le groupe n'est rendu que si une aura a bougé ; rejouée sans changement,
 * l'observation ne rend rien (réentrance structurelle).
 */
function aurasSuivies(prev: EtatDeJeu, s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Partial<EtatDeJeu> {
  const { battle, scene, party, partyPos, objetsAuSol } = s;
  if (battle === prev.battle && scene === prev.scene && objetsAuSol === prev.objetsAuSol && (battle || (party === prev.party && partyPos === prev.partyPos))) return {};
  const presents = battle?.combatants ?? party;
  const auras = aurasDuCombat(scene, battle ? presents : presents.map((h) => ({ ...h, pos: partyPos })), objetsPoses(scene, objetsAuSol, catalogueDu(s)), catalogueDu(s));
  let change = false;
  for (const c of presents) {
    const voulu = auras.get(c.id);
    if (JSON.stringify(voulu) === JSON.stringify(c.auraMods)) continue;
    c.auraMods = voulu;
    change = true;
  }
  if (!change) return {};
  return battle ? { battle: { ...battle } } : { party: [...party] };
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

/** LES HOMMES DE MAIN D'UN PATRON TOMBÉ, par la même observation que `meneurParti`, sur les héros placés
 *  (`placeDuHeros`) :
 *  - le patron qui a quitté sa place (renvoyé, remplacé sous un autre id) n'a plus d'Hommes de main : chacun reprend le
 *    siège que son patron tenait (`net.ownership` de `prev`) ;
 *  - sous la succession que le jeu déclare (`successionDuPatron`), le patron mort n'en a plus : son meilleur Homme de
 *    main vivant pour ce critère (`testValue`, l'ordre des héros placés départageant) lui succède à son siège, et les
 *    autres le prennent pour patron. Sans déclaration, le patron mort garde ses Hommes de main.
 *  La succession se lit sur l'état, jamais sur la différence avec `prev` : une mort s'écrit en place sur le héros placé
 *  (`touchActors`), que `prev` porte déjà. LDB 75 l.11 ; MyEdO/game#5276 */
function patronsTombes(prev: EtatDeJeu, s: EtatDeJeu): Partial<EtatDeJeu> | null {
  if (s.party === prev.party && s.compagnies === prev.compagnies) return null;
  const places = herosPlaces(s);
  const ownership = { ...s.net.ownership };
  const patrons = new Map<string, string | undefined>();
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
  }
  if (!patrons.size) return null;
  return {
    ...ecrireActeur(s, [...patrons.keys()], ({ patron: _ancien, ...h }) => {
      const patron = patrons.get(h.id);
      return patron === undefined ? h : { ...h, patron };
    }),
    net: { ...s.net, ownership },
  };
}

/** Les entrées de la vision du groupe (`VisionInput`, `visionState.ts`). */
const ENTREES_DE_LA_VISION = ['scene', 'battle', 'party', 'meneurChoisi', 'partyPos', 'gameTime', 'lightLevel'] as const satisfies readonly (keyof EtatDeJeu)[];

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
