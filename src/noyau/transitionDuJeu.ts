/** Transition du jeu (#2817 D7) : ce que le propriétaire de l'état applique après CHAQUE écriture,
 *  par sa seule observation de l'état avant/après. */
import { blessuresReconciliees } from '../engine/characteristics';
import { combattantsReecrits } from './combattantsDeLEtat';
import { releaseRecomposedRanks } from './monde/seating';
import { computeStateVisible, exploreAvec } from './visionState';
import { memoriserLesPersonnesVues } from './visionDuGroupe';
import type { EtatDeJeu } from './etat';
import { brouillonTenu } from './acteDeSoin';
import { aurasDuCombat } from './monde/auras';
import { herosPlaces, hommesDeMainDe, membresDeLaCompagnieDuGroupe, placeDuHeros } from './compagnies';
import { maxBy } from '../engine/pick';
import { testValue } from '../engine/skills';
import { ecrireActeur } from './monde/combatants';
import { siegeDuHeros } from './sieges';
import { terrainsDElectionDe } from '../engine/conditions';
import type { Combatant } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { ouSeTient, trouveDans } from './worldMap';
import { tileAt } from './monde/scene';

/** L'état observé, et le catalogue de la partie quand son propriétaire le porte. */
type EtatObserve = EtatDeJeu & { readonly catalogue?: Catalogue };

/**
 * Rend l'écriture que la transition de `prev` à `s` appelle, ou `null`. Elle compose neuf
 * observations de la même écriture : les Blessures des combattants touchés (`blessuresSuivies`),
 * l'occupation des sièges (`chaisesLevees`), le meneur désigné qui a quitté le groupe (`meneurParti`), le payeur désigné
 * du panier qui l'a quitté (`payeurParti`), le patron qui a quitté sa place ou qui est mort (`patronsTombes`, sur les
 * Blessures réconciliées), les auras de combat (`aurasSuivies`), projetées sur le combat que ces écritures rendent,
 * les terrains d'élection où se tient chacun (`terrainsSuivis`), puis la mémoire de la vue (`memoireDeLaVue`), lue sur l'état que les sept premières rendent : la vision qu'elles changent est celle que le
 * propriétaire va poser ; enfin le brouillon du soin de l'infirmerie (`brouillonTenu`), sur les Blessures réconciliées.
 */
export function transitionDuJeu(prev: EtatObserve, s: EtatObserve): Partial<EtatDeJeu> | null {
  const scene = chaisesLevees(prev, s);
  const ecriture = { ...blessuresSuivies(prev, s), ...(scene ? { scene } : {}), ...meneurParti(prev, s), ...payeurParti(prev, s) };
  Object.assign(ecriture, patronsTombes(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, aurasSuivies(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, terrainsSuivis(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, memoireDeLaVue(prev, { ...s, ...ecriture }));
  Object.assign(ecriture, brouillonTenu({ ...s, ...ecriture }));
  return Object.keys(ecriture).length ? ecriture : null;
}

/**
 * L'AURA SUIT SON PORTEUR (LDB 85 l.262 ; LRCC 23 l.411) : toute écriture qui remplace le combat ou la scène reprojette
 * les auras (`aurasDuCombat`) sur la position, les États et les effets qu'elle rend, sans s'accrocher à aucun écrivain
 * (déplacement, lancer, dissipation, fin de Round). Les `auraMods` se posent EN PLACE sur le combattant : un flux qui tient
 * un combattant le garde, l'aura changeant à chaque pas près d'une source. Le combat n'est rendu, copié en surface sans
 * copier son tableau `combatants` (à la différence de `touchActors`), que si une aura a bougé ; rejouée sans changement,
 * l'observation ne rend rien (réentrance structurelle).
 */
function aurasSuivies(prev: EtatDeJeu, s: EtatDeJeu): Partial<EtatDeJeu> {
  const battle = s.battle;
  if (!battle || (battle === prev.battle && s.scene === prev.scene)) return {};
  const auras = aurasDuCombat(s.scene, battle.combatants);
  let change = false;
  for (const c of battle.combatants) {
    const voulu = auras.get(c.id);
    if (JSON.stringify(voulu) === JSON.stringify(c.auraMods)) continue;
    c.auraMods = voulu;
    change = true;
  }
  return change ? { battle: { ...battle } } : {};
}

/** Ce que lit le terrain où se tient chacun (`terrainsSuivis`). */
const ENTREES_DES_TERRAINS = ['scene', 'battle', 'party', 'partyPos', 'worldMap', 'compagnies', 'compagnieDuGroupe', 'travelPlan', 'catalogue'] as const satisfies readonly (keyof EtatObserve)[];

/** Les milieux où se tient un porteur posé en `pos` : ceux que déclare la scène, sinon ceux du site du groupe sur la carte
 *  (`milieuxAuSite`), et ceux du sol de sa case ; en route, hors du combat, ceux de la route seuls. CRB 115 l.292 */
function milieuxDuPorteur(s: EtatObserve, pos: Combatant['pos'] | null): readonly string[] {
  const ou = ouSeTient(s);
  const cat = catalogueDu(s);
  const duSite = () => milieuxAuSite(s.worldMap, ou, cat);
  if (!s.scene || (!s.battle && ou && 'route' in ou)) return duSite();
  const sol = pos ? entreeDe('terrains', tileAt(s.scene, pos.x, pos.y, pos.z, cat), cat)?.milieux ?? [] : [];
  return [...(s.scene.milieux ?? duSite()), ...sol];
}

/** Un porteur posé dans les milieux `presents` est-il dans le terrain d'élection `terrain` ? CRB 115 l.292 */
const auTerrainDElection = (presents: readonly string[], terrain: string, cat: Catalogue): boolean =>
  trouveDans(presents, entreeDe('terrainsDElection', terrain, cat)?.milieux ?? [], cat);

/**
 * LE TERRAIN D'ÉLECTION SUIT SON PORTEUR (CRB 115 l.292), par la même observation qu'`aurasSuivies` : au combat, chacun à sa
 * case et EN PLACE ; hors du combat, le groupe à la sienne. Rejouée sans changement, elle ne rend rien.
 */
function terrainsSuivis(prev: EtatObserve, s: EtatObserve): Partial<EtatDeJeu> {
  if (ENTREES_DES_TERRAINS.every((k) => s[k] === prev[k])) return {};
  const cat = catalogueDu(s);
  /** Les terrains où se tient `c` ; `null` : ceux qu'il porte déjà. */
  const nouveaux = (c: Combatant, pos: Combatant['pos'] | null): { dansSesTerrains: string[] | undefined } | null => {
    const siens = terrainsDElectionDe(c, cat);
    const presents = siens.length ? milieuxDuPorteur(s, pos) : [];
    const tenus = siens.filter((t) => auTerrainDElection(presents, t, cat));
    return tenus.join() === (c.dansSesTerrains ?? []).join() ? null : { dansSesTerrains: tenus.length ? tenus : undefined };
  };
  if (s.battle) {
    const change = s.battle.combatants.filter((c) => {
      const ecrit = nouveaux(c, c.pos);
      if (ecrit) Object.assign(c, ecrit);
      return ecrit;
    });
    return change.length ? { battle: { ...s.battle } } : {};
  }
  const party = s.party.map((h) => { const ecrit = nouveaux(h, s.partyPos); return ecrit ? { ...h, ...ecrit } : h; });
  return party.some((h, i) => h !== s.party[i]) ? { party } : {};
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
