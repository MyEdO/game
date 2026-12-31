/** Une table de monde sous le curseur : les portes qui l'ouvrent, la fenêtre qui la joue. MyEdO/game#1426 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { tableStep } from './etapesATable';
import { displayStep } from './etapesSansTest';
import { startCascade, pushStep, suspendActiveCascade, curseurPose } from './cascade';
import { stepReady } from './jetDeLEtape';
import { fixtureText } from '../i18n/fixtureText';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { type Scene } from './monde/scene';
import { campaignStart } from '../engine/clock';
import { allumerLesEtapes } from './reglesDeLaPartie.testkit';
import { runSeaDay } from './voyageEnMer/journee';
import type { CascadeStep } from './pendings/cascade';
import { type Weather } from '../engine/travelStages';
import { refDuDegre } from '../engine/ciel';
import { entreeDeDonnee } from '../engine/journal';
import { canFixDie } from './netOwnership';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { seatOwns } from './sieges';
import { setDesFixes } from '../engine/fixedDie';
import { setCadence } from '../engine/cadence';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { seedBattleRng, battleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import type { WorldMap } from './worldMap';
import { avanceEtapeCascade, type PoseDe } from './cascade.testkit';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import type { GenreDEtape, GenreDeCascade } from './tablesPosees';
import { tablesDuJeu } from './tablesDuJeu';
import { deDeLaTableTiree } from '../engine/tables';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { banc, get, poserLeBanc, set } from './deDeMonde.testkit';
import { emptyScene } from './monde/sceneNeuve';

poserLeBanc();

/**
 * UNE TABLE SE JOUE DANS SA FENÊTRE, QUEL QUE SOIT SON PORTEUR (#1426).
 *
 * Météo d'Étape (`etapesDuJour`) et Événement de bord (`voyageEnMer/`) poussent une étape à TABLE de
 * MONDE. Elle est une ÉTAPE comme celle d'un héros : sa rangée s'affiche, le siège qui la POSSÈDE
 * lance (`CascadeModal`, branche `'table'`), et l'option « Dés fixés » n'ajoute que la POSE. Quand
 * aucun siège n'est à la manœuvre (`cadenceAuto`), le SEAM du pilote (`cascade.poserLeCurseur`, joué
 * par les quatre portes du curseur) la résout au RANG de l'étape — jamais au build — et
 * `advanceCascade` la franchit dans le même geste : une porte qui l'oublierait laisserait la séquence
 * plantée dessus, `jetValider('cascade')` en no-op.
 */
const carteMonde: WorldMap = {
  id: 'cm', label: 'Reikland',
  places: [
    { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'monde-a' } },
    { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'monde-b' } },
  ],
  routes: [{ id: 'rt', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 400, modes: ['pied'], perilDie: 0 }],
};
const carteMer: WorldMap = {
  id: 'cmer', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'monde-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'monde-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
  ],
  routes: [{ id: 'rmer', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};
const scenePlate = (id: string): Scene => { const s = emptyScene('scene-test', 6, 6); s.id = id; s.label = id; return s; };

/** Siège local qui POSSÈDE le monde (solo : siège 0). L'OPTION de pose n'est PAS touchée ici : elle se
 *  pose AVANT l'ouverture de la journée — c'est à l'ouverture que le socle tranche. */
function siegeDuMonde(): void {
  set({ net: { ...get().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
  expect(seatOwns(get(), 0, WORLD_STEP_OWNER), 'le siège local possède bien le monde').toBe(true);
}

/**
 * État d'un voyage TERRESTRE prêt à partir (règle « Voyage par Étapes » active, RNG ensemencé).
 *
 * LE RNG S'ENSEMENCE EN TÊTE, avant tout montage — un montage qui TIRE (la mer : `buildSeaPlan`
 * roule la météo du 1ᵉʳ jour) partirait sinon de la graine d'ouverture du banc, pas de `seed`. Le bloc
 * porte son état COMPLET : il n'hérite de rien.
 */
function prepareJourTerrestre(seed: number): void {
  seedBattleRng(seed);
  siegeDuMonde();
  allumerLesEtapes();
  set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 3), gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, suspendedCascades: [], travelRecap: null, journal: [], battle: null });
  get().chargerLeProjet({ scenes: [scenePlate('monde-a'), scenePlate('monde-b')], entryId: 'monde-a', worldMap: carteMonde, projet: null });
  set({ gameTime: campaignStart() });
}
const ouvreJourTerrestre = (seed: number): void => { prepareJourTerrestre(seed); get().partirEnVoyage('rt', 'pied', { cadence: 'jourParJour' }); };

/** État d'une traversée dont le compteur d'événement de bord échoit AUJOURD'HUI (l'étape à table
 *  existe). RNG ensemencé EN TÊTE, pour la raison dite sur `prepareJourTerrestre` : `buildSeaPlan`
 *  TIRE la météo du 1ᵉʳ jour, et c'est elle qui décide du contenu de la journée (Affaler, Mal de mer
 *  de tempête…). */
function prepareJourMaritime(seed: number): void {
  seedBattleRng(seed);
  siegeDuMonde();
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: scenePlate('monde-a') as never,
    battle: null, worldMap: carteMer, travelPlan: null, travelRecap: null,
    pendingRest: null, pendingCascade: null, suspendedCascades: [],
    gameTime: 8 * 60, lastUpkeepDay: 0, journal: [],
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() },
  } as never);
  const plan = planEnMer(get, 'rmer', lieuDeTest('A'), lieuDeTest('B'), carteMer.routes[0], { cadence: 'jourParJour' })!;
  set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: plan });
}

/** L'étape SOUS LE CURSEUR (celle que la fenêtre montre), ou `undefined`. */
const etapeCourante = (): CascadeStep | undefined => {
  const p = get().pendingCascade;
  return p ? p.participants[p.cursor] : undefined;
};

/**
 * ENREGISTRE tous les tirages du RNG PARTAGÉ (`battleRng`, source unique) à partir de maintenant —
 * le FLUX lui-même, pas les résultats d'étapes : l'option de pose déplace des jets de héros de
 * l'inline vers la fenêtre (c'est son objet), une comparaison bâtie sur les seules étapes prendrait ce
 * changement de SURFACE pour un changement de FLUX. À installer APRÈS le dernier `seedBattleRng`
 * (réensemencer remplace l'objet RNG).
 */
function traceDesTirages(): number[] {
  const rng = battleRng() as { int: (min: number, max: number) => number };
  const brut = rng.int.bind(rng);
  const trace: number[] = [];
  rng.int = (min, max) => { const v = brut(min, max); trace.push(v); return v; };
  return trace;
}

/**
 * Pilote de test d'UNE JOURNÉE de voyage (la halte de nuit la clôt), chaque étape jouée par
 * `avanceEtapeCascade` — `pose:false` REFUSE le dé de table (`PoseDe` à `null`) : il tranche les choix,
 * roule les jets et les bandes, mais ne lance JAMAIS une table. Une journée qui se draine ainsi prouve
 * que la table de MONDE a été résolue par le SOCLE, pas par un geste. `pose:true` = le geste du joueur
 * qui ne triche pas (il TIRE, il ne force aucune valeur). Rend le `kind` de l'étape sur laquelle la
 * séquence a BLOQUÉ — la même étape reste sous le curseur après son geste — (`undefined` = la journée
 * est allée au bout).
 */
const refuseLaTable: PoseDe = (etape) => (etape.table ? null : undefined);
function draineJour(pose: boolean): string | undefined {
  for (let i = 0; i < 200 && get().pendingCascade && !get().pendingRest; i++) {
    const cur = etapeCourante();
    avanceEtapeCascade(get, pose ? undefined : refuseLaTable);
    if (cur && etapeCourante()?.id === cur.id) return cur.kind;
  }
  return undefined;
}

/** Table de sonde : deux lignes, un d100 — de quoi observer le PILOTE, jamais une règle. */
const TABLE_SONDE = 'table-sonde-porteur';
/** Étape à TABLE portée par le MONDE (aucun acteur nommé). Le `kind` route l'applier de sonde. */
const etapeTableMonde = (id: string, kind: GenreDEtape = cleDeFixture('sonde-table')): CascadeStep => tableStep({
  id, kind, worldOwner: true,
  label: fixtureText('Table de monde'), table: { tableId: TABLE_SONDE },
  stake: { key: { dataset: 'combat', kind: 'mutation' } },
})!;
/** Étape d'AFFICHAGE (rien à lancer) — `kind` libre : c'est lui qui route l'applier de sonde. */
const etapeAffichage = (id: string, kind: GenreDeCascade = cleDeFixture('sonde-affichage')): CascadeStep =>
  displayStep({ id, kind, label: fixtureText('Étape muette'), worldOwner: true });

/** Assez d'étapes pour qu'un seul geste en franchisse une SUITE, et pour que la profondeur de pile
 *  ait le temps de dériver si le franchissement récursait (une frame par étape). */
const PAS_DE_CHARGE = 200;
/** Profondeur de pile relevée au COMMIT de chaque étape de charge, dans l'ordre des rangs. */
const profondeurs: number[] = [];
/** Les sondes du fichier, posées pour chaque test : la table de sonde et les appliers qui observent le
 *  PILOTE (profondeur de pile, suspension, trace d'un seuil). */
beforeEach(() => {
  avecLesTables({
    tablesTirables: { ...tablesDuJeu().tablesTirables, [TABLE_SONDE]: {
      label: fixtureText('Table de sonde'),
      die: deDeLaTableTiree({ die: { n: 1, sides: 100 } }),
      rows: [{ id: 'basse', min: 1, max: 50 }, { id: 'haute', min: 51, max: 100 }],
      lines: () => ['ligne de sonde'],
    } },
    appliers: {
      ...tablesDuJeu().appliers,
      'sonde-charge': () => {
        const limite = Error.stackTraceLimit;
        Error.stackTraceLimit = Infinity;
        profondeurs.push(new Error().stack!.split('\n').length);
        Error.stackTraceLimit = limite;
      },
      'sonde-suspend': (g, s2) => { suspendActiveCascade(g, s2); },
      'sonde-seuil-trace': () => undefined,
    },
  });
});

// ── LES PORTES DU CURSEUR : une seule, et elle tient la charge ───────────────────────────────

/** Le LITTÉRAL objet qui suit la position `depuis` (accolades équilibrées), ou `undefined` si la
 *  valeur n'en est pas un (appel de la porte, variable, `null`). */
function litteralApres(src: string, depuis: number): string | undefined {
  let i = depuis;
  while (i < src.length && /\s/.test(src[i]!)) i++;
  if (src[i] !== '{') return undefined;
  let prof = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') prof++;
    else if (src[j] === '}' && --prof === 0) return src.slice(i, j + 1);
  }
  return src.slice(i);
}

/** Les sites `fichier:ligne` qui publient un `pendingCascade` LITTÉRAL portant son propre `cursor:`. */
function sitesCurseurALaMain(): string[] {
  const pilote = 'src/noyau/piloteDeCascade.ts';
  const fautifs: string[] = [];
  for (const { rel, text } of readCorpus(['src'])) {
    if (rel === pilote) continue;
    const re = /pendingCascade\s*:/g;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const bloc = litteralApres(text, m.index + m[0].length);
      if (bloc && /\bcursor\s*:/.test(bloc)) fautifs.push(`${rel}:${text.slice(0, m.index).split('\n').length}`);
    }
  }
  return fautifs;
}

/**
 * LE CURSEUR NE SE POSE QUE PAR LA PORTE (#1426).
 *
 * `cascade.poserLeCurseur` est le seam qui décide ce qui se passe quand le curseur ATTEINT une étape
 * (une table qu'aucun siège ne joue s'y résout d'office). Un site qui écrit `cursor:` à la main dans
 * `pendingCascade` court-circuite ce seam : la table reste non tirée, `stepReady` la refuse et
 * `jetValider('cascade')` devient un no-op DÉFINITIF — la séquence est perdue avec le geste du joueur.
 *
 * Deux cas : la PORTE publique (`curseurPose`) fait le travail, et aucun site de production
 * de `src/**` ne l'écrit à la main (garde STRUCTURELLE ci-dessous — un `cursor:` de plus la rougit).
 */
describe('#1426 — les portes du curseur', () => {
  it('la PORTE publique pose le curseur ET résout la table qu’aucun siège ne joue', () => {
    setCadence('rapide');
    seedBattleRng(11);
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), pendingCascade: null, suspendedCascades: [], battle: null });
    startCascade(get, set, {
      title: fixtureText('Portes'), purpose: 'test',
      steps: [etapeAffichage('p0'), etapeTableMonde('p1')],
    });
    const casc = get().pendingCascade!;
    expect(casc.participants[1].table!.result, 'la table n’est pas tirée au BUILD').toBeUndefined();
    set({ pendingCascade: curseurPose(get, casc, 1) });
    const apres = get().pendingCascade!;
    expect(apres.cursor).toBe(1);
    expect(apres.participants[1].table!.result, 'posé le curseur, le socle a tiré au RANG de l’étape').toBeTruthy();
    expect(stepReady(apres.participants[1], banc.getState()), 'et l’étape est franchissable : « Suivant » n’est pas un no-op').toBe(true);
  });

  /**
   * PÉRIMÈTRE : TOUT `src/**\/*.ts(x)` — récursif, tests exclus, et le PILOTE lui-même
   * (`noyau/cascade.ts`) exclu puisque la porte y vit. Le scan lit le LITTÉRAL entier qui suit
   * `pendingCascade:` (accolades équilibrées), pas la ligne : un `cursor:` posé une ligne plus bas que
   * le `pendingCascade: {` passait sous un scan ligne à ligne, et c'est la forme qu'un auteur écrit
   * naturellement dès que l'objet dépasse la marge.
   * ANGLE MORT du scan textuel : un objet monté en VARIABLE puis publié (`const suite = { ...p,
   * cursor: i }; set({ pendingCascade: suite })`) n'est pas vu — seule la forme littérale l'est.
   */
  it('GARDE STRUCTURELLE — aucun site de `src/**` n’écrit `cursor:` dans un littéral `pendingCascade` hors du pilote', () => {
    const fautifs = sitesCurseurALaMain();
    expect(fautifs, 'poser le curseur passe par `cascade.curseurPose` — sinon le seam du pilote est court-circuité').toEqual([]);
  });

  /**
   * Le sujet n'est pas un VOLUME, c'est la FORME du franchissement : `advanceCascade` enchaîne les
   * étapes résolues d'office par une BOUCLE, donc la profondeur de pile au commit d'une étape ne
   * dépend pas de son rang — une récursion y ajoute une frame par étape, et la séquence finit en
   * `RangeError`, cascade OUVERTE sur son curseur. La déviation se lit sur la PROFONDEUR dès la
   * deuxième étape ; par le seul volume il faut dépasser la pile, mesuré entre 9 000 et 12 800
   * étapes sur cet arbre (sonde du 2026-09-11, ~20 s pour 20 000 : le pas de commit est en O(n) du
   * nombre d'étapes). `PAS_DE_CHARGE` n'a donc à couvrir que la CLÔTURE d'une séquence qu'un seul
   * geste franchit.
   */
  it('CHARGE — les étapes résolues d’office se franchissent à profondeur de pile CONSTANTE, et la séquence se ferme', () => {
    setCadence('rapide');
    seedBattleRng(13);
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), pendingCascade: null, suspendedCascades: [], battle: null });
    profondeurs.length = 0;
    const steps = [...Array(PAS_DE_CHARGE)].map((_, i) => etapeTableMonde(`charge-${i}`, cleDeFixture('sonde-charge')));
    startCascade(get, set, { title: fixtureText('Charge'), purpose: 'test', steps });
    expect(get().pendingCascade!.participants[0].table!.result, 'la 1ʳᵉ est tirée à l’ouverture').toBeTruthy();
    get().jetValider('cascade'); // UN geste : le socle franchit toutes les suivantes
    expect(get().pendingCascade, 'la séquence est allée jusqu’à son dénouement').toBeNull();
    expect(profondeurs, 'chaque étape a été commitée une fois').toHaveLength(PAS_DE_CHARGE);
    const creuse = Math.min(...profondeurs);
    const profonde = Math.max(...profondeurs);
    expect(profonde - creuse, `la pile CROÎT avec le rang de l’étape (${creuse} → ${profonde} frames) : le franchissement n’est pas une boucle`).toBe(0);
  });
});

describe('#1426 LOT 1 — table sous le curseur : la fenêtre la joue quand un siège la fixe, la cadence auto la résout', () => {
  it('(a) TERRE — cadence manuelle, option OFF : la Météo d’Étape n’est pas un vrai choix, elle se tire et va au journal (#3534)', () => {
    ouvreJourTerrestre(11);
    expect(get().pendingCascade?.purpose).toBe('travelDay');
    const meteo = get().pendingCascade!.participants.find((st) => st.kind === 'etape-meteo')!;
    expect(meteo.worldOwner, 'aucun acteur ne la porte : le sentinel la route au siège').toBe(true);
    expect(canFixDie(get(), undefined), 'option OFF : le siège qui possède le monde n’a rien à poser').toBe(false);
    expect(meteo.table!.result, 'le socle l’a tirée sans arrêt').toBeTruthy();
    expect(etapeCourante()!.kind, 'la journée s’arrête au premier vrai choix, après elle').not.toBe('etape-meteo');
    expect(get().journal, 'la Météo d’Étape est au journal').toContainEqual(entreeDeDonnee(refDuDegre('temps', meteo.table!.result!.id as Weather)));
    expect(draineJour(false), 'aucune autre table ne retient la journée').toBeUndefined();
    expect(get().pendingRest, 'la journée va jusqu’à la halte de nuit').toBeTruthy();
  });

  it('(a) MER — même règle pour l’Événement de bord : tiré sans arrêt, raconté à la clôture du jour (#3534)', () => {
    prepareJourMaritime(4);
    // d100 à 60 : « Navigation ordinaire », le seul événement de bord sans conséquence.
    lesDesA(5, 60, () => {
      runSeaDay(get, set);
      expect(draineJour(false), 'aucune table ne retient la journée').toBeUndefined();
    });
    // Le jour CLOS déplace ses events dans sa carte de récap (`travelPlan.evenements` se vide).
    expect(get().travelPlan!.log![0].events, 'l’événement de bord a été raconté').toHaveLength(1);
  });

  it('(b) option ON : la POSE s’AJOUTE au « Lancer » — le socle ne tire toujours pas', () => {
    setDesFixes(true);
    ouvreJourTerrestre(11);
    const meteo = etapeCourante()!;
    expect(meteo.kind).toBe('etape-meteo');
    expect(canFixDie(get(), undefined), 'option ON + siège qui possède le monde : la pose est offerte').toBe(true);
    expect(meteo.table!.result, 'la pose ne tire pas non plus : c’est le joueur qui pose').toBeUndefined();
    const avant = get().pendingCascade;
    get().jetValider('cascade');
    expect(get().pendingCascade, 'aucune avancée tant que la table n’est pas tirée').toBe(avant);
    get().jetImposerLeResultat('cascadeTirage', 7, meteo.id);
    expect(etapeCourante()!.table!.result!.roll).toBe(7);
    get().jetValider('cascade');
    expect(get().pendingCascade!.cursor, 'la pose débloque la séquence').toBeGreaterThan(0);
  });

  it('(b) COOP — le siège MJ (distant) tient la fenêtre : l’hôte n’a PAS tiré à sa place', () => {
    setDesFixes(true);
    prepareJourTerrestre(11);
    set({ net: { ...get().net, mode: 'hote', mySeat: 0, gmSeat: 1 } });
    expect(seatOwns(get(), 1, WORLD_STEP_OWNER), 'le monde appartient au siège MJ').toBe(true);
    expect(seatOwns(get(), 0, WORLD_STEP_OWNER), 'et plus à l’hôte').toBe(false);
    expect(canFixDie(get(), undefined), 'l’hôte ne pose pas le dé d’un siège qu’il ne tient pas').toBe(false);
    get().partirEnVoyage('rt', 'pied');
    const meteo = etapeCourante()!;
    expect(meteo.kind).toBe('etape-meteo');
    expect(meteo.table!.result, 'la pose viendra de CE client : l’hôte attend').toBeUndefined();
    expect(draineJour(false), 'et rien ne franchit l’étape sans son geste').toBe('etape-meteo');
  });

  it('(c) cadence AUTO — aucun siège à la manœuvre : le socle résout au rang de l’étape, sans geste', () => {
    setCadence('rapide');
    ouvreJourTerrestre(11);
    const meteo = get().pendingCascade!.participants.find((st) => st.kind === 'etape-meteo')!;
    expect(meteo.table!.result, 'le socle l’a tirée quand le curseur s’y est posé').toBeTruthy();
    expect(draineJour(false), 'la journée entière se draine sans qu’un seul dé soit posé').toBeUndefined();
    expect(get().pendingRest).toBeTruthy();
  });

  it('(c) cadence AUTO — la table est FRANCHIE dans le même geste que l’étape qui la précède', () => {
    setCadence('rapide');
    seedBattleRng(3);
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), pendingCascade: null, suspendedCascades: [], battle: null });
    startCascade(get, set, {
      title: fixtureText('Franchissement'), purpose: 'test',
      steps: [etapeAffichage('av'), etapeTableMonde('t'), etapeAffichage('ap')],
    });
    expect(get().pendingCascade!.cursor).toBe(0);
    get().jetValider('cascade');
    expect(get().pendingCascade!.cursor, 'la table n’a pas retenu le curseur : franchie au même geste').toBe(2);
    expect(get().pendingCascade!.participants[1].table!.result, 'et elle porte bien son dé').toBeTruthy();
    set({ pendingCascade: null, suspendedCascades: [] });
  });

  it('(c) REPRISE — une séquence parquée qui revient SUR une table (cadence auto) avance encore', () => {
    setCadence('rapide');
    seedBattleRng(5);
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), pendingCascade: null, suspendedCascades: [], battle: null });
    startCascade(get, set, {
      title: fixtureText('Reprise'), purpose: 'test',
      steps: [etapeAffichage('sus', cleDeFixture('sonde-suspend')), etapeTableMonde('t2'), etapeAffichage('fin')],
    });
    // L'applier SUSPEND la séquence en plein vol ; la couture de CLÔTURE (`dispatchCascadeDone`,
    // combat/clotureDeLaCascade) la REPREND aussitôt — slot libre, hors combat : c'est la reprise du jeu réel.
    get().jetValider('cascade');
    expect(get().suspendedCascades, 'la pile est rendue').toHaveLength(0);
    expect(get().pendingCascade!.cursor, 'la reprise se pose SUR la table').toBe(1);
    expect(etapeCourante()!.table!.result, 'que le seam de reprise a résolue').toBeTruthy();
    get().jetValider('cascade');
    expect(get().pendingCascade!.cursor, 'et la séquence continue (jamais un no-op définitif)').toBe(2);
    set({ pendingCascade: null, suspendedCascades: [] });
  });

  it('(c) `pushStep` — une table APPENDUE sous le curseur (cadence auto) naît résolue', () => {
    setCadence('rapide');
    seedBattleRng(7);
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), pendingCascade: null, suspendedCascades: [], battle: null });
    pushStep(set, etapeTableMonde('t3'), 'test');
    expect(get().pendingCascade!.cursor).toBe(0);
    expect(etapeCourante()!.table!.result, 'l’append est une porte du curseur comme les autres').toBeTruthy();
    set({ pendingCascade: null, suspendedCascades: [] });
  });

  it('(d) CONTRÔLE POSITIF — cadence manuelle : une table d’ACTEUR attend sa fenêtre, exactement comme celle du monde', () => {
    siegeDuMonde();
    seedBattleRng(3);
    const heros = tousLesHerosDeScenario(idsDeTest)[0];
    set({ party: [heros], pendingCascade: null, suspendedCascades: [], battle: null });
    const etape = tableStep({
      id: 'ctrl-1', kind: cleDeFixture('ctrl-table'), actorId: heros.id,
      label: fixtureText('Table d’acteur'), table: { tableId: TABLE_SONDE },
      stake: { key: { dataset: 'combat', kind: 'mutation' } },
    })!;
    startCascade(get, set, { title: fixtureText('Contrôle'), purpose: 'test', steps: [etape] });
    expect(etapeCourante()!.table!.result, 'une table d’ACTEUR reste à la main de son porteur').toBeUndefined();
    const avant = get().pendingCascade;
    get().jetValider('cascade');
    expect(get().pendingCascade, 'et elle continue de retenir la séquence').toBe(avant);
    set({ pendingCascade: null, suspendedCascades: [] });
  });

  it('(e) PARITÉ RNG terre — le FLUX de dés est le même, option OFF et option ON', () => {
    prepareJourTerrestre(23);
    const off = traceDesTirages();
    get().partirEnVoyage('rt', 'pied');
    const arretOff = draineJour(true);
    const offGele = [...off]; // la trace est VIVANTE : la geler avant que le second montage ne tire

    setDesFixes(true);
    prepareJourTerrestre(23);
    const on = traceDesTirages();
    get().partirEnVoyage('rt', 'pied');
    const arretOn = draineJour(true);
    expect({ arretOff, arretOn }, 'les deux journées vont jusqu’à la halte').toEqual({ arretOff: undefined, arretOn: undefined });
    expect(offGele.length, 'la journée a bien consommé des dés').toBeGreaterThan(3);
    expect([...on]).toEqual(offGele);
  });

  it('(e) PARITÉ RNG mer — idem sur la journée maritime', () => {
    prepareJourMaritime(6);
    const off = traceDesTirages();
    runSeaDay(get, set);
    const arretOff = draineJour(true);
    const offGele = [...off]; // la trace est VIVANTE : la geler avant que le second montage ne tire

    setDesFixes(true);
    prepareJourMaritime(6);
    const on = traceDesTirages();
    runSeaDay(get, set);
    const etape = get().pendingCascade!.participants.find((x) => x.kind === 'mer-evenement-de-bord')!;
    expect(etape.table!.result, 'option ON : le socle laisse la main').toBeUndefined();
    const arretOn = draineJour(true);
    expect({ arretOff, arretOn }, 'les deux journées vont jusqu’à la halte').toEqual({ arretOff: undefined, arretOn: undefined });
    expect(offGele.length, 'la journée a bien consommé des dés').toBeGreaterThan(3);
    expect([...on]).toEqual(offGele);
  });
});
