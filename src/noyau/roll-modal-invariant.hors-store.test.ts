import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLElan } from '../engine/elan';
import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';

/**
 * Garde-fou « un Test REMONTE à un humain vs se résout INLINE » — au CHOKE-POINT du prédicat, pas par
 * grep+whitelist. La décision de surfaçage suit QUI CONTRÔLE le camp, jamais le camp porté : deux
 * prédicats d'AFFORDANCE LOCALE vivent dans `netOwnership` (`pilotedByHuman`/
 * `aiDriven`) et un prédicat de SURFACE, seat-agnostique, vit dans `rollSeam` (`surfaceOf`, #1262 —
 * le porteur d'un AUTRE siège surface aussi). Quatre volets :
 *  (a) STATIQUE minimal : chaque site de surfaçage connu référence CELUI des trois prédicats qu'il
 *      déclare (table `SURFACING`) ;
 *  (b) BEHAVIORAL : un Test de combattant piloté-humain par contexte (défense, manœuvre, upkeep, psy,
 *      maladie/exposition, corruption, test déclenché) OUVRE un `pending*` influençable ;
 *  (c) FLIP LOCAL : poser le rôle MJ (`net.gmSeat`) fait REMONTER le Test déclenché d'un ennemi conduit
 *      (`actorId===enemyId`) ; le retirer (ou un héros `aiControlled`) le résout inline ;
 *  (d) GARDE-DU-GARDE : sous un stub qui re-silencie (`pilotedByHuman → false`), le volet (b) DOIT échouer.
 */

// Ré-silençage RÉEL (volet d) : quand `silence` est vrai, on marque le combattant testé `aiControlled` —
// `pilotedByHuman` renvoie alors false PAR LE PRÉDICAT (pas un mock).
// Prouve que le plancher behavioral (b) DÉPEND du prédicat de contrôleur.
let silence = false;

import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { openRoundEndCascade } from './combat/passageDuTour';
import { openCombatEndCascade } from './combat/finDeCombat';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { firedWeapon } from './combat/arme';
import { resolveAttack } from './combat/resolution';
import { attackerFumbled } from './combat/focalisation';
import { ouvrirLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { gainCorruption } from './corruptionFlow';
import { createHero } from '../engine/character';
import { buildWeapon } from '../engine/items/arme';
import { seedBattleRng } from './battleRng';
import { poserLEtat } from '../engine/poseDesEtats';
import { projeterLesEtats } from '../engine/conditions';

import { testScene } from '../scenes/scene.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { corruptionDue } from './corruptionDue.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaquePosee } from './attaque.testkit';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

function accepterMachoires(): void {
  const cascade = get().pendingCascade;
  const choix = cascade?.participants[cascade.cursor];
  if (choix?.kind !== 'choixDeclenche') return;
  get().jetRegler('cascade', 'choix', 'oui', choix.id);
  get().jetValider('cascade');
}

// ── Volet (a) — statique minimal ────────────────────────────────────────────────────────────────
const DOSSIER = dirname(fileURLToPath(import.meta.url));
/** Retire commentaires de bloc et de ligne — un prédicat CITÉ en prose (« cf. `defenseSurfaced` ») n'est
 *  PAS un câblage : sans ce strip, la garde reste verte alors que le câblage a été débranché (mutation D
 *  du juge). */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((l) => { const i = l.indexOf('//'); return i >= 0 ? l.slice(0, i) : l; })
    .join('\n');
}
const readCode = (...fichiers: string[]) => fichiers.map((f) => stripComments(readFileSync(join(DOSSIER, f), 'utf8'))).join('\n');
const codeDuCombat = () => readCorpus(['src/noyau/combat']).map(({ text }) => stripComments(text)).join('\n');
const SRC: Record<string, string> = {
  get combat() { return codeDuCombat(); },
  combatManeuvers: readCode('../noyau/combatManeuvers.ts', '../noyau/effetsDeManoeuvre.ts', '../noyau/battement.ts'),
  prolongations: readCode('../noyau/combat/prolongations.ts'),
  roundHooks: readCode('../noyau/combat/roundHooks.ts'),
  testDeclenche: readCode('../noyau/combat/triggeredTest.ts', '../noyau/combat/jetDuTestDeclenche.ts', '../noyau/combat/choixDuFlux.ts', '../noyau/combat/testsSubis.ts'),
  triggeredEffects: readCode('../noyau/triggeredEffects.ts', '../noyau/declenchement.ts'),
};

/** Corps `{ … }` équilibré d'une fonction nommée (déclaration `function`/`export function`). */
function bodyOf(src: string, name: string): string {
  const re = new RegExp(`(?:export\\s+)?(?:async\\s+)?function\\s+${name}\\s*\\(`);
  const m = re.exec(src);
  if (!m) throw new Error(`fonction ${name} introuvable`);
  let pd = 0, i = m.index + m[0].length - 1; // au '(' des paramètres
  for (; i < src.length; i++) { if (src[i] === '(') pd++; else if (src[i] === ')') { if (--pd === 0) { i++; break; } } }
  // Type de RETOUR possiblement objet (`): { res: … } | null {`) : une accolade précédée d'un opérateur de
  // TYPE (`:`/`|`/`&`/`,`/`<`/`=`) n'est pas le corps — on la saute (bloc équilibré) et on continue.
  let open = src.indexOf('{', i);
  for (;;) {
    let k = open - 1;
    while (k >= 0 && /\s/.test(src[k])) k--;
    if (!':|&,<='.includes(src[k])) break;
    let d = 1, x = open + 1;
    while (x < src.length && d > 0) { if (src[x] === '{') d++; else if (src[x] === '}') d--; x++; }
    open = src.indexOf('{', x);
  }
  let depth = 1, j = open + 1;
  while (j < src.length && depth > 0) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
  return src.slice(open + 1, j);
}

/** Sites de surfaçage connus (B1/B2 + Famille A) → prédicat de contrôleur qu'ils DOIVENT référencer. */
const SURFACING: { file: keyof typeof SRC; fn: string; pred: RegExp }[] = [
  { file: 'combat', fn: 'verdictDeDefenseReactive', pred: /defenseSurfaced/ }, // la porte de `maybeOpenDefense`
  { file: 'combat', fn: 'openSurfacedDefense', pred: /surfacedDefensePending/ },
  { file: 'combat', fn: 'resolveDualSecond', pred: /defenseSurfaced/ }, // #998 : la 2ᵉ frappe d'un défenseur surfacé passe par SA fenêtre
  { file: 'combat', fn: 'resolveAttack', pred: /defenseSurfaced/ },
  { file: 'combat', fn: 'autoCleave', pred: /aiDriven/ },
  { file: 'combat', fn: 'maybeHeroCleave', pred: /tenuParUnHumain/ }, // #1426 : la SURFACE, pas l'affordance locale
  { file: 'combat', fn: 'ouvrirLaFinDeRencontre', pred: /surfaceOf/ }, // #1262 V1 lot 5c : la SURFACE, pas l'affordance locale
  { file: 'combat', fn: 'passeDePsy', pred: /surfaceRow/ }, // #1262 V1 lot 5c : idem ; LDB 21 l.9, l.25
  { file: 'combat', fn: 'applySurprise', pred: /surfaceOf/ }, // #3005 : l'embusqueur tenu jette dans sa fenêtre
  { file: 'combat', fn: 'confronterLesGuetteurs', pred: /surfaceDuJet/ }, // #1262 V1 lot 5c : le guetteur d'un autre siège entre dans la bande
  { file: 'combat', fn: 'eprouverLApproche', pred: /surfaceDuJet/ }, // #1262 V1 lot 5c : idem pour le craintif
  { file: 'combat', fn: 'openRoundEndCascade', pred: /collectHeroRoundEndUpkeep/ },
  { file: 'roundHooks', fn: 'collectHeroRoundEndUpkeep', pred: /attendSonPorteur/ }, // #1262 V1 lot 2 ; #5385
  { file: 'prolongations', fn: 'etapesDesProlongations', pred: /surfaceDuChoix/ }, // #5385 ; #7854 ; #5459
  { file: 'testDeclenche', fn: 'resolveFlowTest', pred: /surfaceDuJet/ }, // #1262 V1 lot 3 : la SURFACE, pas l'affordance locale
  { file: 'testDeclenche', fn: 'resolveFlowChoice', pred: /surfaceDuChoix/ }, // #1262 V1 lot 3 : décider revient au siège du décideur ; #7854
  { file: 'triggeredEffects', fn: 'exercerSurLaCible', pred: /surfaceDuJet/ }, // #1262 V1 lot 2 (voie `deferInteractiveTest`) + lot 3 (l'opt-in)
];

/** Sites AUTORISÉS à faire jouer une défense (jet du défenseur / choix de sa meilleure défense RAW à
 *  distance) dans `noyau/combat/` — INVENTAIRE EXPLICITE. Toute nouvelle fonction qui roule une défense
 *  échoue la garde : la défense d'un défenseur SURFACÉ doit passer par une FENÊTRE. */
const DEFENDER_ROLL_SITES = new Set([
  'defenseAuTir',         // le choix lui-même, jamais un jet : ses appelants sont inventoriés ici
  'resolveAttack',        // repli non surfacé seulement (`defenseSurfaced` → undefined / defense:'none')
  'defenseAutoDuTir',     // repli non surfacé du tir, partagé par `resolveAttack` et `resolveDualSecond` (`defenseSurfaced` → undefined)
  'maybeOpenDefense',     // OUVRE la fenêtre (chemin instantané : IA, gratuites, balayage)
  'openSurfacedDefense',  // OUVRE la fenêtre (chemin piloté : la validation de l'attaque)
  'resolveDualSecond',    // repli non surfacé seulement (2ᵉ frappe, LDB 10 l.769 ; surfacé → la validation de l'attaque interpose, #998)
]);
/** Les chemins d'attaque hors du geste d'attaque : tous passent par la couture du coup (#989, #1474). */
const PORTEURS_DE_COUP = ['runCleaveChain', 'applyTalentFreeAttack', 'doAttack'];

/** Nom de la fonction top-level ENGLOBANTE d'un index de caractère (déclarations `function`). */
function enclosingFn(src: string, at: number): string {
  const decls = [...src.matchAll(/^(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(/gm)];
  let name = '<top-level>';
  for (const d of decls) { if (d.index! < at) name = d[1]; else break; }
  return name;
}

describe('Défense JAMAIS roulée en silence — inventaire des rouleurs (#989)', () => {
  it('aucun appel à `rollMeleeDefender`/`bestRangedDefense`/`defenseAuTir` hors des sites enregistrés', () => {
    const offenders = [...SRC.combat.matchAll(/\b(rollMeleeDefender|bestRangedDefense|defenseAuTir)\s*\(/g)]
      .map((m) => ({ fn: enclosingFn(SRC.combat, m.index!), call: m[1] }))
      .filter((x) => !DEFENDER_ROLL_SITES.has(x.fn));
    expect(offenders.map((o) => `${o.fn} → ${o.call}`)).toEqual([]);
  });

  it('les coups portés hors du geste d’attaque passent par `porterLeCoup`, qui ouvre la fenêtre (`maybeOpenDefense`) avant de résoudre', () => {
    for (const fn of PORTEURS_DE_COUP)
      expect(bodyOf(SRC.combat, fn), `${fn} doit passer par porterLeCoup`).toMatch(/porterLeCoup\(/);
    expect(bodyOf(SRC.combat, 'porterLeCoup')).toMatch(/maybeOpenDefense\(/);
  });
});

describe('Surfaçage « remonte-à-un-humain » — statique au choke-point (a)', () => {
  it('chaque site de surfaçage connu route vers le prédicat de contrôleur', () => {
    for (const { file, fn, pred } of SURFACING)
      expect(pred.test(bodyOf(SRC[file], fn)), `${file}.${fn} doit référencer ${pred}`).toBe(true);
    // La défense de manœuvre de zone (split défenseurs surfacés/IA) vit dans un gros résolveur — on
    // vérifie que le module la route par le prédicat de SURFACE des défenses (#989), jamais par le
    // `kind` ni par une affordance LOCALE : deux tables de vérité pour « qui peut se défendre » et le
    // défenseur d'un siège distant tombe en silence chez l'hôte.
    expect(SRC.combatManeuvers).toMatch(/defenseSurfaced/);
    expect(SRC.combatManeuvers, 'la défense de zone ne se gate pas sur l’affordance LOCALE').not.toMatch(/pilotedByHuman\(/);
  });
});

// ── Harness de combat (calqué sur round-upkeep-cascade / maneuver-defense-cascade) ───────────────
function freshCombat() {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  set({ party: [hero] });
  get().lancerLaScene(testScene());
  get().lancerLeCombat('enc-mutants');
  get().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = get().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  H.aiControlled = silence; // volet (d) : ré-silençage réel (contrôleur ≠ humain → pas de remontée)
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  const E = enemies[0];
  enemies.slice(1).forEach((e) => (e.dead = true)); // une seule source ennemie
  H.pos = { x: 10, y: 10 };
  E.pos = { x: 20, y: 20 };
  set({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [], net: { ...get().net, gmSeat: undefined } });
  return { H, E };
}

/**
 * BEHAVIORAL FLOOR (partagé par b/d) : chaque contexte fait un Test d'un combattant piloté-humain et
 * DOIT ouvrir un `pending*`. `assert` = un `expect` qui LÈVE en cas de silence → le volet (d) l'attend.
 * L'ordre commence par un contexte gaté `pilotedByHuman` (poison) : sous le stub, il échoue d'emblée.
 */
function behavioralFloor(): void {
  // 1) Upkeep de fin de Round (Empoisonné, RAW LDB 16) — gaté `pilotedByHuman`.
  {
    seedBattleRng(3);
    const { H } = freshCombat();
    poserLEtat(H, COND.empoisonne, 2, catalogueDuProcessus(), { auteur: null });
    openRoundEndCascade(get, set);
    expect(get().pendingCascade?.participants.some((s) => s.kind === 'testDeclenche' && s.actorId === H.id), 'upkeep Empoisonné doit REMONTER').toBeTruthy();
  }
  // 2) Psychologie de fin de Round (Peur en Ligne de Vue, LDB 21) — gaté `pilotedByHuman`.
  {
    seedBattleRng(2);
    const { H, E } = freshCombat();
    E.pos = { x: 11, y: 10 };
    E.causesPeur = 2; // H craint E (adjacent, LdV dégagée)
    openRoundEndCascade(get, set);
    expect(get().pendingCascade?.participants.some((s) => s.kind === 'psychologieDeCombat' && s.participants?.some((p) => p.id === H.id)), 'Peur de fin de Round doit REMONTER').toBeTruthy();
  }
  // 3) Exposition à la Corruption de fin de combat (LDB 19) — gaté `pilotedByHuman`.
  {
    seedBattleRng(4);
    const { H, E } = freshCombat();
    E.traits = [{ id: 'corruption', arg: 'mineure' }];
    openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
    expect(get().pendingCascade?.participants.some((s) => s.kind === 'expositionALaCorruption' && s.actorId === H.id), 'exposition Corruption doit REMONTER').toBeTruthy();
  }
  // 4) Test déclenché (Mâchoires d'acier onGainCondition, LDB 10) — gaté `pilotedByHuman`.
  {
    seedBattleRng(7);
    const { H } = freshCombat();
    H.talents = [...(H.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];
    poserLEtat(H, COND.sonne, 2, catalogueDuProcessus());
    accepterMachoires();
    expect(get().pendingCascade?.participants.some((s) => s.kind === 'testDeclenche' && s.actorId === H.id), 'Test déclenché (Mâchoires) doit REMONTER').toBeTruthy();
  }
  // 5) Défense réactive de mêlée (LDB 13) — gaté `defenseSurfaced` (cadence-agnostique).
  {
    seedBattleRng(1);
    const { H, E } = freshCombat();
    E.pos = { x: 11, y: 10 };
    E.weapons = [buildWeapon({ label: 'Épée', attackKind: 'arme', damage: { plusBF: true, flat: 4 }, uid: 'epee' })];
    projeterLesEtats(H, []); // pas Surpris → peut se défendre
    expect(ouvrirLaDefense(get, set, E, H, E.weapons[0], { passe: PASSE }), 'attaque IA sur héros doit OUVRIR la défense').toBe(true);
    expect(get().pendingCascade?.participants.some((s) => s.kind === 'jetDeDefense' && s.actorId === H.id), 'défense réactive doit REMONTER').toBeTruthy();
  }
  // 6) Défense d'une manœuvre de ZONE (Souffle, LDB 85) — gaté `defenseSurfaced` (cadence-agnostique).
  {
    seedBattleRng(2);
    const { H, E } = freshCombat();
    E.traits = [{ id: 'souffle', value: 14, arg: 'feu' }];
    poserLElan(E, 2); E.characteristics['capacite-de-tir'] = 85; E.characteristics.endurance = 40; E.pos = { x: 5, y: 5 };
    H.pos = { x: 5, y: 8 };
    H.characteristics.agilite = 1; H.skills = H.skills.filter((s) => s.id !== 'esquive'); projeterLesEtats(H, []);
    set({ battle: { ...get().battle!, turn: get().battle!.order.indexOf(E.id), acted: true } });
    aiCreatureFreeAttacks(get, E);
    expect(get().pendingCascade?.participants.some((s) => s.kind === 'defenseDeManoeuvre' && s.actorId === H.id), 'défense de manœuvre doit REMONTER').toBeTruthy();
  }
  // 7) Corruption au seuil (LDB 19 l.70) — gaté `tenuParUnHumain` (surface, cadence-agnostique, modale).
  {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'C', seed: 1 });
    hero.aiControlled = silence; // volet (d) : ré-silençage réel
    hero.characteristics.endurance = 1; hero.characteristics['force-mentale'] = 1; hero.corruption = 5; // seuil 0 → dépassé
    set({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [], net: { ...get().net, gmSeat: undefined } });
    gainCorruption(get, set, hero, 1);
    expect(corruptionDue(get()), 'seuil de Corruption doit REMONTER').toBeTruthy();
  }
}

describe('Surfaçage « remonte-à-un-humain » — behavioral (b) + garde-du-garde (d)', () => {
  beforeEach(() => { silence = false; set({ battle: null, pendingCascade: null }); });
  afterEach(() => { silence = false; });

  it('(b) chaque contexte d’un combattant piloté-humain OUVRE un pending influençable', () => {
    behavioralFloor();
  });

  it('(d) combattant ré-silencié (contrôleur ≠ humain) → le plancher behavioral ÉCHOUE', () => {
    silence = true;
    try {
      expect(() => behavioralFloor()).toThrow();
    } finally {
      silence = false;
    }
  });
});

// ── Volet (c) — preuve par FLIP LOCAL (le surfaçage suit le CONTRÔLEUR, jamais le kind) ───────────
describe('Surfaçage « remonte-à-un-humain » — flip local (c)', () => {
  beforeEach(() => { set({ battle: null, pendingCascade: null }); });

  it('un ENNEMI assigné à un siège humain fait REMONTER son Test déclenché (actorId===enemyId)', () => {
    seedBattleRng(7);
    const { E } = freshCombat();
    E.talents = [...(E.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];
    set({ net: { ...get().net, gmSeat: 0 } }); // rôle MJ posé sur le siège 0 (bac-à-sable) → conduit les ennemis
    poserLEtat(E, COND.sonne, 2, catalogueDuProcessus()); // onGainCondition → routeTriggeredTest → resolveFlowTest → pilotedByHuman(E)=true
    const c = get().pendingCascade;
    expect(c, 'l’ennemi assigné doit ouvrir une cascade').toBeTruthy();
    accepterMachoires();
    expect(get().pendingCascade?.participants.some((s) => s.kind === 'testDeclenche' && s.actorId === E.id), 'le Test REMONTE au nom de l’ennemi assigné').toBe(true);
  });

  it('le même ennemi NON assigné → Test déclenché résolu INLINE (aucune cascade)', () => {
    seedBattleRng(5);
    const { E } = freshCombat();
    E.characteristics.endurance = 90; // Résistance réussie → retrait inline
    E.talents = [...(E.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];
    set({ net: { ...get().net, gmSeat: undefined } });
    poserLEtat(E, COND.sonne, 2, catalogueDuProcessus());
    expect(get().pendingCascade, 'ennemi IA → jamais de cascade').toBeNull();
  });

  it('la Maladresse d’un ENNEMI conduit (MJ) REMONTE en cascade via jetValider (pas perdue — risque #2 du plan)', () => {
    const { H, E } = freshCombat();
    E.pos = { x: 10, y: 10 }; H.pos = { x: 11, y: 10 }; // adjacents (mêlée)
    E.weapons = [buildWeapon({ label: 'Épée', attackKind: 'arme', damage: { plusBF: true, flat: 4 }, uid: 'epee' })];
    E.characteristics['capacite-de-combat'] = 20; // CC basse → un double ≥ 22 rate = Maladresse (LDB 14 l.48)
    set({ net: { ...get().net, gmSeat: 0 }, pendingCascade: null }); // rôle MJ → E est CONDUIT (controlsCombatant(E)=vrai)
    // Graine DÉTERMINISTE produisant une Maladresse de E (double raté) — via le VRAI résolveur d'attaque.
    let seed = 0;
    for (let sd = 1; sd <= 500 && !seed; sd++) {
      seedBattleRng(sd);
      const r = resolveAttack(get, E, H, firedWeapon(findTrappingById, get().scene, E, H, undefined, get().battle?.combatants), jeterLeD100);
      if (r && attackerFumbled(r.res, r.weapon)) seed = sd;
    }
    expect(seed, 'une graine de Maladresse existe').toBeGreaterThan(0);
    seedBattleRng(seed);
    const r = resolveAttack(get, E, H, firedWeapon(findTrappingById, get().scene, E, H, undefined, get().battle?.combatants), jeterLeD100)!; // résultat de Maladresse RÉEL (pas fabriqué)
    set({ ...attaquePosee({ passe: PASSE, attackerId: E.id, targetId: H.id, location: r.res.location ?? null, result: r.res, defenseEnv: r.defenseEnv, weaponUid: E.weapons[0].uid }) });
    get().jetValider('cascade');
    // La défense du héros est SURFACÉE (#989) : la validation de l'attaque interpose SA fenêtre — le héros défend,
    // PUIS l'application reprend et la Maladresse de l'ennemi conduit remonte au nom de l'ennemi.
    expect(defenseEnCours(get())?.defenderId, 'la défense du héros s’interpose').toBe(H.id);
    jouerLaDefense(get);
    const c = get().pendingCascade;
    expect(c?.participants.some((s) => s.kind === 'jetDeMaladresse' && s.actorId === E.id), 'la Maladresse de l’ennemi conduit REMONTE au nom de l’ennemi').toBe(true);
  });

  it('un HÉROS `aiControlled` → Test déclenché résolu INLINE (contrôleur ≠ humain)', () => {
    seedBattleRng(5);
    const { H } = freshCombat();
    H.aiControlled = true; H.characteristics.endurance = 90;
    H.talents = [...(H.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];
    set({ net: { ...get().net, gmSeat: undefined } });
    poserLEtat(H, COND.sonne, 2, catalogueDuProcessus());
    expect(get().pendingCascade, 'héros piloté-IA → pas de cascade').toBeNull();
  });
});
