import { findTableEntry } from '../engine/tables';
import { axesTires, rangeesDuCiel } from '../engine/ciel';
import { tableDeLAxe } from './tirageDuCiel';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { surfaceDeLEtape, surfaceDesEtapes, surfaceOf } from './surfaceDesJets';
import { buildBand } from './bandes';
import { monoStep } from './rollSeam';
import { worldStep } from './etapesSansTest';
import { t } from '../i18n';
import { actorIn } from './monde/combatants';
import { runCascadeImmediate } from './piloteDeCascade';
import { lireDeEtape } from './jetDeLEtape';
import { tableStepDef, rollTableStep } from './tableDEtape';
import { naturalRollForTableRow } from './naturelsDeTable';
import { fixtureText } from '../i18n/fixtureText';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import type { CascadeStep } from './pendings/cascade';
import { campDuJet, entreeDeNarration, type EntreeDuJournal } from '../engine/journal';
import { buildAuthorPerilSteps } from './authorPerils';
import type { MapRoute } from './worldMap';
import { canFixDie } from './netOwnership';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { seatOwns } from './sieges';
import { setDesFixes, resetDesFixes } from '../engine/fixedDie';
import { setCadence, resetCadence } from '../engine/cadence';
import { seedBattleRng } from './battleRng';
import { vendreALaHalle } from './marcheTerrestre/vente';
import { ouvrirLeMarche } from './landMarketFlow';
import { persistCarriersCargo } from './carriers';
import { createHero, skillCharacteristicById } from '../engine/character';
import { buildScene } from './mapSpec';
import type { Combatant, SkillInstance } from '../engine/types';
import type { WorldMap } from './worldMap';
import type { LandMarketProfile } from '../engine/landCargo';
import type { CargoLot } from '../engine/cargo';
import type { Possession } from '../engine/possession';
import { avanceEtapeCascade, draineCascadeDifferee, TESTE_DE_TEST } from './cascade.testkit';
import { cleDeFixture } from './noyau.testkit';
import type { GenreDEtape } from './tablesPosees';
import { deFixe } from '../engine/dice.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { faitsDe } from '../engine/faits';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { validerLeLotDeDes, lotOuvert } from './cargaison.testkit';
import { banc, get, poserLeBanc, set } from './deDeMonde.testkit';
import { emptyScene } from './monde/sceneNeuve';

poserLeBanc();

type Surface = ReturnType<typeof surfaceDeLEtape>;

/** Le dé de MONDE tel que `openWorldTest` le monte (`worldStep`), et sa surface par la couture de ses
 *  ouvreurs (`surfaceDeLEtape`, cf. `ouvrirLEtape`). */
const surfaceMonde = (): Surface => surfaceDeLEtape(get, worldStep({
  id: 'x', kind: cleDeFixture('x'), worldOwner: true, label: fixtureText('Trouver un acheteur'), cible: 40,
  verdict: { reussite: t('seuil.survient'), echec: t('seuil.evite') },
}));

/** Le jet d'un HÉROS tel que `openRoll` le monte pour un côté `actorId` (`monoStep`, porteur = le héros),
 *  et sa surface par la même couture. */
const surfaceHerosDe = (h: Combatant, kind: GenreDEtape = cleDeFixture('x'), label = 'Test de héros'): Surface => surfaceDeLEtape(get, monoStep({
  id: kind, kind, label: fixtureText(label), actor: h, difficulty: 'intermediaire',
  ligne: { valeur: 40 }, teste: TESTE_DE_TEST, stake: { key: { dataset: 'combat', kind: 'mutation' } },
})!);

describe('#1426 socle — un siège qui POSSÈDE le monde VOIT son dé (porteur MONDE de `monoStep`)', () => {
  it('le siège local possède le monde → M : il VOIT son dé, option de pose ÉTEINTE (elle ne gate que la POSE)', () => {
    expect(seatOwns(get(), 0, WORLD_STEP_OWNER), 'précondition : le siège 0 possède le monde en solo').toBe(true);
    expect(canFixDie(get(), WORLD_STEP_OWNER), 'option OFF : rien à poser').toBe(false);
    expect(surfaceMonde(), 'et pourtant la fenêtre s’ouvre : posséder, c’est voir').toBe('M');
  });

  it('CONTRÔLE POSITIF — la surface d’un jet de monde est celle d’un jet de HÉROS, même montage', () => {
    const h = tousLesHerosDeScenario(idsDeTest)[0];
    set({ party: [h], battle: null });
    const series = (surface: () => Surface) => {
      resetDesFixes(); resetCadence();
      const manuelOff = surface();
      setDesFixes(true);
      const manuelOn = surface();
      setCadence('rapide');
      const auto = surface();
      resetDesFixes(); resetCadence();
      return { manuelOff, manuelOn, auto };
    };
    const surfaceHeros = () => surfaceHerosDe(h);
    expect(series(surfaceMonde), 'un porteur MONDE et un porteur HÉROS traversent le MÊME prédicat').toEqual(series(surfaceHeros));
    expect(series(surfaceMonde), 'et la série discrimine bien la cadence').toEqual({ manuelOff: 'M', manuelOn: 'M', auto: 'I' });
  });

  it('la cadence AUTO domine toujours : auto + option ON reste I (le précédent ne se renverse pas)', () => {
    setDesFixes(true);
    setCadence('rapide');
    expect(surfaceMonde()).toBe('I');
  });

  /**
   * HÔTE-MJ (#1479) — le montage le plus courant hors coop dédiée : le siège 0 est à la fois l'hôte,
   * le MJ et le siège à qui les héros sont attribués (`net.ownership`). « Le siège MJ possède tous les
   * porteurs » y est VRAI pour un héros — et rendait donc V, la fenêtre « que le MJ voit et lance »,
   * là où c'est SON joueur qui doit la jouer. V ne se décide pas sur la POSSESSION seule mais sur la
   * ROUTE de possession (`conduitParLeSiegeDuMonde` : monde, ennemi de bac-à-sable).
   */
  it('HÔTE-MJ (`gmSeat` === siège du héros) : le héros garde SA fenêtre (M) ; le dé de MONDE, lui, rend V', () => {
    const h = tousLesHerosDeScenario(idsDeTest)[0];
    set({ party: [h], battle: null });
    set({ net: { ...get().net, mode: 'hote', mySeat: 0, gmSeat: 0, ownership: { [h.id]: 0 } } });
    expect(seatOwns(get(), 0, h.id), 'précondition : le siège MJ POSSÈDE bien ce héros').toBe(true);
    expect(surfaceHerosDe(h, cleDeFixture('x'), 'Résistance'), 'possédé par le siège MJ n’est pas CONDUIT par lui — le joueur roule son héros').toBe('M');
    const bande = buildBand(get, {
      stake: { authored: 'Le Test.' },
      id: 'b', kind: cleDeFixture('x'), label: fixtureText('Bande'), difficulty: 'intermediaire',
      porteurs: [{ actor: h, ligne: { test: { skill: { id: 'resistance' }, characteristic: 'endurance' } } }],
    })!;
    expect(surfaceDesEtapes(get, [bande]), 'la SÉQUENCE répond comme la requête — même calcul').toBe('M');
    expect(surfaceMonde(), 'CONTRÔLE : le dé de MONDE, même montage, revient au MJ').toBe('V');
    set({ net: { ...get().net, ownership: {} } });
  });

  it('coop AVEC siège MJ : V (le MJ voit/lance), et la possession du monde SUIT ce siège', () => {
    set({ net: { ...get().net, mode: 'hote', mySeat: 0, gmSeat: 1 } });
    expect(surfaceMonde()).toBe('V');
    expect(seatOwns(get(), 1, WORLD_STEP_OWNER), 'la fenêtre appartient au siège MJ').toBe(true);
    expect(seatOwns(get(), 0, WORLD_STEP_OWNER), 'et plus à l’hôte').toBe(false);
    setDesFixes(true);
    expect(surfaceMonde(), 'l’option ne déplace pas une fenêtre déjà due au MJ').toBe('V');
  });

  /**
   * IL N'Y A PLUS DE CLASSE DE JET (#1479) — un Test SUBI (Scorbut, maladie, péril) est un Test : sa
   * surface se dérive de son PORTEUR, exactement comme celle d'un jet volontaire. Utilisateur
   * (2026-08-24) : « On a pas 36 types de jets différents dans l'application […] A partir du moment ou
   * je dois faire un jet, il doit apparaitre. Y'a pas de "classe spéciale" si je suis a l'initiative,
   * que je le subit, face a un adversaire ou face a ... une maladie ». Ce qui DIFFÈRE entre les deux
   * séries ci-dessous n'est donc pas la « classe » mais QUI TIENT le dé : le siège MJ tient le monde
   * (V), le joueur tient son héros (M).
   */
  it('un Test SUBI et un jet volontaire du MÊME porteur rendent la MÊME série (la classe a disparu)', () => {
    const h = tousLesHerosDeScenario(idsDeTest)[0];
    set({ party: [h], battle: null });
    const requete = (actionLabel: string) => (): Surface => surfaceHerosDe(h, cleDeFixture('x'), actionLabel);
    const serie = (surface: () => Surface) => {
      resetCadence();
      set({ net: { ...get().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
      const solo = surface();
      set({ net: { ...get().net, mode: 'hote', mySeat: 0, gmSeat: 1 } });
      const mj = surface();
      set({ net: { ...get().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
      setCadence('rapide');
      const auto = surface();
      resetCadence();
      return { solo, mj, auto };
    };
    const subiParHeros = serie(requete('Scorbut'));
    expect(subiParHeros, 'l’intitulé du jet ne change pas sa surface — seul le porteur la décide')
      .toEqual(serie(requete('Ragot')));
    expect(subiParHeros, 'un jet que le joueur doit faire APPARAÎT, subi ou non').toEqual({ solo: 'M', mj: 'M', auto: 'I' });
    // Et le PORTEUR discrimine bien : le dé du MONDE revient au siège MJ quand il existe (V).
    expect(serie(surfaceMonde), 'le dé de monde va au siège qui le tient').toEqual({ solo: 'M', mj: 'V', auto: 'I' });
  });
});

/** Un ennemi minimal EN FILE — de quoi juger qui le TIENT, rien de plus. */
const ennemiDeSonde = (): Combatant =>
  combattantDeTest({ id: 'e-sonde', camp: 'ennemis', label: 'Sonde', pos: { x: 0, y: 0 }, conditions: [], skills: [], wounds: blessuresDeBase(5) });
const enFile = (cs: Combatant[]) => ({ combatants: cs, order: cs.map((c) => c.id), turn: 0, round: 1, log: [], over: null } as never);

/**
 * LA SURFACE SE JUGE SUR L'ID DU PORTEUR (#1426) — `surfaceOf` ne reçoit qu'un id, et la résolution de
 * cet id (`sieges.tenuParUnHumain`) décide seule. Deux vérités que cette résolution doit tenir,
 * et qu'une recherche « file de combat OU groupe » (`actorIn`) ou une lecture de possession brute
 * (`seatOwns`) rendraient fausses :
 *  - un héros du GROUPE resté hors de la file d'un combat ouvert reste tenu par son siège ;
 *  - un ennemi sans siège MJ est POSSÉDÉ par repli (l'hôte exécute pour l'automate qui le conduit) sans
 *    être TENU par un humain — son étape se résout d'office.
 */
describe('#1426 socle — la surface se juge sur l’ID du porteur (combat comme hors combat)', () => {
  it('héros du GROUPE resté hors de la file d’un combat OUVERT : son siège le tient → surfacé', () => {
    const [h1, h2] = tousLesHerosDeScenario(idsDeTest);
    set({ party: [h1!, h2!], battle: enFile([h1!, ennemiDeSonde()]) });
    expect(actorIn(get(), h2!.id), 'précondition : la recherche « file OU groupe » ne le trouve pas').toBeUndefined();
    expect(surfaceOf(get, h2!.id), 'il est pourtant dans le groupe, tenu par le siège 0').toBe(true);
  });

  it('ennemi sans siège MJ : possédé par REPLI, tenu par personne → d’office (et surfacé dès qu’un MJ siège)', () => {
    const e = ennemiDeSonde();
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), battle: enFile([e]) });
    expect(seatOwns(get(), 0, e.id), 'le repli de possession rend vrai — c’est l’ACTION, pas la tenue du dé').toBe(true);
    expect(surfaceOf(get, e.id), 'aucun humain ne le tient : son étape se résout d’office').toBe(false);
    set({ net: { ...get().net, mode: 'hote', mySeat: 0, gmSeat: 1 } });
    expect(surfaceOf(get, e.id), 'un siège MJ le tient : elle se surface').toBe(true);
  });

  it('porteur nommé mais INCONNU (mort, hors partie) : aucun siège → d’office', () => {
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), battle: null });
    expect(surfaceOf(get, 'porteur-fantome')).toBe(false);
  });
});

// ── PARITÉ TERRE/MER du commerce : `vendreALaHalle` passe par `openWorldTest` ─────────────────────

function skill(c: Combatant, skillId: string, advances: number): void {
  const ex = c.skills.find((s) => s.id === skillId && s.spec == null);
  if (ex) ex.advances = Math.max(ex.advances, advances);
  else c.skills.push({ id: skillId, characteristic: skillCharacteristicById(skillId), advances } as SkillInstance);
}

const CARRIER_ID = 'convoi-1';
const profile = (extra: Partial<LandMarketProfile> = {}): LandMarketProfile => ({ taille: 4, richesse: 4, produits: ['commerce-terre', 'vin-eau-de-vie'], ...extra });
const lot: CargoLot = { uid: 'lot-1', cargoId: 'vin-eau-de-vie', enc: 40, basePriceGold: 10 };
const marche = (id: string, label: string) => buildScene({ id, label, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });

function carte(): WorldMap {
  return {
    id: 'm', label: 'Le Reik',
    places: [{ id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'marche-b' }, taille: 4, richesse: 4, market: { produits: ['commerce-terre', 'vin-eau-de-vie'] } }],
    routes: [],
  };
}

/** Marché ouvert à Altdorf, un lot de 40 Enc sur le convoi, option « Dés fixés » ACTIVE (le dé se pose). */
function marcheAvecLot(): void {
  seedBattleRng(7);
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'marchand', label: 'Artur', seed: 11, id: 't-artur' });
  skill(h, 'marchandage', 60);
  get().fixerLeGroupe([h]);
  get().chargerLeProjet({ scenes: [marche('marche-b', 'Altdorf')], entryId: 'marche-b', worldMap: carte(), projet: null });
  const convoi: Possession = { uid: CARRIER_ID, ownerId: h.id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] };
  set({
    landMarket: { placeId: lieuDeTest('B'), label: 'Altdorf', market: profile(), offers: [] },
    rumeurs: [], journal: [], pendingCascade: null, possessions: [convoi],
  });
  set(persistCarriersCargo(get(), [{ carrierId: CARRIER_ID, cargo: [{ ...lot }] }]));
}

/** Pose le dé de l'étape COURANTE puis valide — le geste exact qu'offre la fenêtre au siège du monde. */
function poser(roll: number): void {
  avanceEtapeCascade(get, () => roll);
  banc.reprendreLesEnAttente();
  validerLeLotDeDes(get);
}

/** Le geste SANS option de pose : « Lancer » puis valider — tout ce que la fenêtre offre alors. */
function lancer(): void {
  avanceEtapeCascade(get);
  banc.reprendreLesEnAttente();
  validerLeLotDeDes(get);
}

/**
 * FLUX RNG — l'invariant que la surface ne doit PAS payer : l'ordre des dés consommés par la vente
 * (acheteur → marchand → Marchandage opposé) ne dépend NI de l'option de pose, NI de la fenêtre. Le
 * dé d'acheteur est un dé de MONDE : il se joue dans sa fenêtre (« Lancer ») au lieu de tomber en
 * silence, mais il tombe au MÊME rang — donc le MÊME gain sous la MÊME graine. Aucun autre test du
 * dépôt ne verrouille cet ordre pour le marché TERRESTRE : `land-market-flow.hors-store.test.ts` compare des
 * gains ENTRE EUX (rumeur ×2), ce qu'un décalage de flux laisse passer intact.
 */
describe('#1426 — le flux RNG de la vente terrestre ne dépend pas de l’option de pose', () => {
  it('sous graine FIXE, la vente jouée AU LANCER rend un gain EXACT (un dé de plus/de moins le change)', () => {
    marcheAvecLot();
    seedBattleRng(3);
    vendreALaHalle(get, set, lot.uid);
    expect(get().pendingCascade, 'le siège du monde tient la fenêtre : elle s’ouvre même sans option de pose').toBeTruthy();
    lancer(); // 1ʳᵉ tentative : le dé se LANCE (aucune pose), c'est le geste sans option
    lancer(); // la 1ʳᵉ ayant raté sous cette graine, « Proposer la moitié » (MSRC 40 l.142) : aucun dé
    lancer(); // 2ᵉ tentative (moitié du lot)
    lancer(); // la conclusion à la Mise à prix, « Marchander » (MSRC 40 l.154) : aucun dé, le marchand figé à l'ouverture
    lancer(); // le Marchandage, son jet de marchandeur lancé contre celui du marchand
    lancer(); // la conclusion, « Conclure » (MSRC 40 l.154) : aucun dé
    expect(get().pendingCascade).toBeNull();
    const faits = faitsDe(get().journal);
    expect(faits.flatMap((f) => (f.genre === 'chargement' ? [f.valeur] : [])), 'la vente a bien eu lieu, sur la moitié du lot').toEqual([-20]);
    // Valeur MESURÉE sur la graine 3 : elle ne vaut que par sa STABILITÉ — inverser deux tirages
    // (marchand avant acheteur, ou un dé consommé en trop) la déplace.
    // Graine 3 : le 1ᵉʳ dé d'acheteur RATE, le 2ᵉ passe sur la moitié du lot — donc la BRANCHE de
    // reprise est jouée, puis la valeur et le jet du marchand à l'ouverture du Marchandage, et le jet du
    // marchandeur à son lancer, dans cet ordre.
    expect(faits.reduce((gain, f) => gain + (f.genre === 'argent' ? f.valeur : 0), 0)).toBe(252 * 240);
    expect(get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'prix' ? [e.fait.valeur] : []))).toEqual([20]);
  });
});

describe('#1426 — « Trouver un acheteur » terrestre passe par la porte (MSRC 40 l.142, parité portFlow)', () => {
  beforeEach(() => { setDesFixes(true); });

  it('le dé d’acheteur OUVRE une étape de MONDE (plus aucune résolution muette au journal)', () => {
    marcheAvecLot();
    vendreALaHalle(get, set, lot.uid);
    const p = get().pendingCascade;
    expect(p, 'la vente ouvre une fenêtre au lieu de trancher en silence').toBeTruthy();
    const step = p!.participants[p!.cursor];
    expect(step.kind).toBe('acheteurATerre');
    expect(step.worldOwner, 'étape de MONDE : aucun acteur ne la porte, le sentinel la route au siège').toBe(true);
    expect(step.actorId).toBeUndefined();
    // La cible EST la Demande du Lieu (Taille 4 × 10 + 30 Commerce) — posée par le call-site en
    // `cible` (`openWorldTest`), jamais recalculée par la porte.
    expect(step.target).toBe(70);
  });

  it('1ʳᵉ tentative RÉUSSIE : la vente se conclut, SANS le message de moitié', () => {
    marcheAvecLot();
    vendreALaHalle(get, set, lot.uid);
    poser(1); // ≤ 70 → acheteur trouvé
    lancer(); // « Marchander »
    lancer(); // le Marchandage
    lancer(); // la conclusion, « Conclure »
    expect(faitsDe(get().journal).flatMap((f) => (f.genre === 'chargement' ? [f.valeur] : []))).toEqual([-40]); // le lot ENTIER part
  });

  it('1ʳᵉ ratée → 2ᵉ tentative sur la MOITIÉ du lot, à la MÊME Demande (MSRC 40 l.142 verbatim)', () => {
    marcheAvecLot();
    vendreALaHalle(get, set, lot.uid);
    poser(99); // > 70 → pas d'acheteur pour tout le lot
    lancer(); // « Proposer la moitié »
    const p = get().pendingCascade;
    expect(p, 'la 2ᵉ tentative est une SECONDE étape posable').toBeTruthy();
    const step = p!.participants[p!.cursor];
    expect(step.kind).toBe('acheteurATerre');
    expect(step.target, '« lancez à nouveau le dé en l’opposant au nombre précédemment obtenu »').toBe(70);
    expect(step.meta?.sellEnc, 'la MOITIÉ du lot, pas la moitié de la Demande').toBe(20);
  });

  it('2ᵉ tentative RÉUSSIE : la vente ne porte que sur la moitié du lot, dite par son seul chargement', () => {
    marcheAvecLot();
    vendreALaHalle(get, set, lot.uid);
    poser(99);
    lancer(); // « Proposer la moitié »
    poser(1);
    lancer(); // « Marchander »
    lancer(); // le Marchandage
    lancer(); // la conclusion, « Conclure »
    expect(faitsDe(get().journal).flatMap((f) => (f.genre === 'chargement' ? [f.valeur] : []))).toEqual([-20]);
  });

  it('les DEUX tentatives ratées : aucun acheteur, les rangées seules disent l’échec et le journal ne redit rien', () => {
    marcheAvecLot();
    vendreALaHalle(get, set, lot.uid);
    poser(99);
    lancer(); // « Proposer la moitié »
    poser(99);
    expect(get().journal.filter((e) => e.sorte !== 'dePose')).toEqual([]); // la trace des dés posés, seule
    expect(get().pendingCascade).toBeNull();
  });
});

// ── Q1 : LE VERBE `stopSequence` ────────────────────────────────────────────────────────────────

/**
 * `stopSequence` — le verbe SYMÉTRIQUE d'`insert` que le contrat d'applier n'avait pas. Une boucle
 * `for (peril) { … break }` savait s'arrêter ; une SÉQUENCE d'étapes ne le savait pas, et c'est
 * précisément ce qui manquait pour transformer les périls d'auteur en dés posables sans changer le
 * flux RNG : sans troncature, les périls suivants rejoueraient leurs dés après le combat.
 */
describe('#1426 Q1 — `stopSequence` TRONQUE la séquence au goulot partagé (parité du `break`)', () => {
  /** La trace du dé de seuil du péril `libelle`, lue de son étape rendue. */
  const J = (libelle: string, verdict: 'survient' | 'évité', step: CascadeStep): EntreeDuJournal => ({
    sorte: 'jet', camp: campDuJet(null, { libelle: fixtureText(libelle) }, { roll: step.result!.roll!, target: step.target! }),
    reussi: verdict === 'survient', contexte: { id: 'seuil', verdict: t(verdict === 'survient' ? 'seuil.survient' : 'seuil.evite') },
  });
  const N = (texte: string): EntreeDuJournal => entreeDeNarration(fixtureText(texte));
  /** Route à 3 périls d'auteur À 100 % ; le rang `interrompt` porte une `transition`. */
  const routeAvecPerils = (interrompt: number): MapRoute => ({
    id: 'r1', a: { id: 'A' }, b: { id: 'B' }, km: 10, modes: ['pied'],
    perils: [0, 1, 2].map((i) => ({
      label: `P${i}`, chance: 100,
      effects: i === interrompt ? [{ type: 'transition' as const, scene: { id: 'clairiere' } }] : [{ type: 'journal' as const, desc: `note ${i}` }],
    })),
  } as MapRoute);

  function planSur(route: MapRoute): void {
    get().chargerLeProjet({ scenes: [emptyScene('route', 2, 2), emptyScene('clairiere', 2, 2)], entryId: 'route', worldMap: { id: 'm', label: 'm', places: [], routes: [route] }, projet: null });
    set({
      journal: [],
      travelPlan: { routeId: 'r1', fromPlaceId: 'A', toPlaceId: 'B', mode: 'pied', hoursPerDay: 8, km: 10, kmDone: 0, interrupted: false } as never,
    });
  }

  it('le 1ᵉʳ péril qui INTERROMPT tronque : les suivants ne sont NI résolus NI préservés', () => {
    const route = routeAvecPerils(0);
    planSur(route);
    seedBattleRng(5);
    const steps = runCascadeImmediate(get, set, [...buildAuthorPerilSteps(get, route, 'voyage-mer')])!;
    // UN seul dé tombé : la séquence est tronquée à l'étape courante (3 étapes construites, 1 gardée).
    expect(steps).toHaveLength(1);
    expect(steps[0].result?.roll).toBeGreaterThan(0);
    expect(get().travelPlan!.interrupted).toBe(true);
    // Et RIEN n'est mis de côté pour plus tard : un reste préservé rejouerait ses dés au retour.
    expect(get().suspendedCascades).toEqual([]);
    expect(get().journal.filter((e) => e.sorte === 'jet')).toEqual([J('P0', 'survient', steps[0])]);
  });

  it('sans interruption, les TROIS périls se jouent : chaque dé, puis l’effet du péril survenu (la troncature ne s’applique pas d’elle-même)', () => {
    const route = routeAvecPerils(-1);
    planSur(route);
    seedBattleRng(5);
    const steps = runCascadeImmediate(get, set, [...buildAuthorPerilSteps(get, route, 'voyage-mer')])!;
    expect(steps).toHaveLength(3);
    expect(get().travelPlan!.interrupted).toBe(false);
    expect(get().journal).toEqual([
      J('P0', 'survient', steps[0]), N('note 0'), J('P1', 'survient', steps[1]), N('note 1'), J('P2', 'survient', steps[2]), N('note 2'),
    ]);
  });

  it('l’ORDRE d’authoring EST le flux RNG : permuter les périls change qui reçoit quel dé', () => {
    const des = (perils: MapRoute['perils']) => {
      const route = { ...routeAvecPerils(-1), perils } as MapRoute;
      planSur(route);
      set({ journal: [] });
      seedBattleRng(5);
      return runCascadeImmediate(get, set, [...buildAuthorPerilSteps(get, route, 'voyage-mer')])!
        .map((s2) => ({ qui: String(s2.label), de: s2.result!.roll }));
    };
    const base = routeAvecPerils(-1).perils!;
    const direct = des(base);
    const permute = des([base[2], base[1], base[0]]);
    expect(direct).not.toEqual(permute);
    // Le FLUX de dés ne bouge pas (même graine, même nombre de tirages) — seuls leurs PORTEURS changent.
    expect(direct.map((x) => x.de)).toEqual(permute.map((x) => x.de));
    expect(direct.map((x) => x.qui)).toEqual([...permute.map((x) => x.qui)].reverse());
  });

  it('JOURNAL — un péril ÉVITÉ se lit à la trace de son dé : 3 périls ratés = 3 traces, et rien d’autre', () => {
    const brut = routeAvecPerils(-1);
    const route = { ...brut, perils: brut.perils!.map((p2) => ({ ...p2, chance: 0 })) } as MapRoute;
    planSur(route);
    set({ journal: [] });
    seedBattleRng(5);
    const steps = runCascadeImmediate(get, set, [...buildAuthorPerilSteps(get, route, 'voyage-mer')])!;
    expect(get().journal).toEqual([J('P0', 'évité', steps[0]), J('P1', 'évité', steps[1]), J('P2', 'évité', steps[2])]);
  });
});

// ── Q2 : ÉVALUATION « SEUIL PUR » ───────────────────────────────────────────────────────────────

/**
 * Un pourcentage RAW n'est pas un Test. Le RAW écrit « Lancez un d100 : si le résultat est inférieur
 * ou égal au chiffre final, un acheteur est trouvé » (MSRC 40 l.142) et « Lancez 1d100 et si le
 * résultat est inférieur ou égal au nombre visé » (MDG 81 l.55) — quand il veut un Test, il écrit
 * « Test de Ragot Complexe (–10) » trois lignes plus haut, sur la même page.
 *
 * Lu comme un Test, ce dé recevait deux règles que le RAW ne lui donne pas : les bandes automatiques
 * (LDB 12 l.28 — 01-05 réussit, 96-00 échoue quoi qu'il arrive) et l'écrêtage de la cible à 99.
 */
describe('#1426 Q2 — le pourcentage d’auteur se lit « dé ≤ nombre visé », et rien d’autre', () => {
  const faces = [...Array(100)].map((_, i) => i + 1);

  it('nombre visé 100 = 100 % : les 100 faces passent (en Test, 5 échoueraient d’office)', () => {
    expect(faces.filter((r) => lireDeEtape(r, 100, 'seuil').success)).toHaveLength(100);
    expect(faces.filter((r) => lireDeEtape(r, 100).success)).toHaveLength(95);
  });

  it('les bandes automatiques inventent des issues que le seuil ignore (nombre visé bas)', () => {
    const divergentes = faces.filter((r) => lireDeEtape(r, 2, 'seuil').success !== lireDeEtape(r, 2).success);
    expect(divergentes).toEqual([3, 4, 5]); // 01-05 réussit d'office EN TEST, pas sous 2 en seuil
  });

  it('AUCUN Degré de Réussite : un pourcentage n’en a pas (le Test, si)', () => {
    expect(lireDeEtape(11, 70, 'seuil').sl).toBe(0);
    expect(lireDeEtape(11, 70).sl).toBe(6);
  });

  it('la recherche d’acheteur ne parle JAMAIS de DR — ni sur l’étape jouée, ni au journal', () => {
    marcheAvecLot();
    resetDesFixes();
    seedBattleRng(3);
    vendreALaHalle(get, set, lot.uid);
    // Le dé d'acheteur est un dé de MONDE : il se joue dans SA fenêtre (#1426). Ce que le joueur LIT
    // de ce dé, c'est donc l'étape (sa rangée + son dénouement), pas une ligne de journal.
    // L'étape AVEC son dé tombé, telle que la fenêtre la montre : relue à chaque état du banc.
    const jouees = new Map<string, CascadeStep>();
    const desabonne = banc.subscribe((s) => { for (const st of s.pendingCascade?.participants ?? []) if (st.result) jouees.set(st.id, st); });
    draineCascadeDifferee(get, () => banc.reprendreLesEnAttente(), 5); // « Lancer » : le geste offert SANS option de pose
    desabonne();
    const des = [...jouees.values()].filter((st) => st.kind === 'acheteurATerre');
    expect(des.length, 'le dé d’acheteur a bien été joué dans sa fenêtre').toBeGreaterThan(0);
    for (const st of des) {
      expect(st.evaluation, 'un pourcentage RAW n’est pas un Test').toBe('seuil');
      expect(st.result!.sl, 'et un seuil n’a aucun Degré de Réussite').toBe(0);
    }
    for (const l of get().journal) {
      expect(texteRedige(l)).not.toMatch(/\bDR\b/);
      expect(l.sorte === 'jet' ? l.camp.dr : undefined, JSON.stringify(l)).toBeUndefined();
    }
  });

  it('la TRACE d’un seuil résolu sans fenêtre dit le VERDICT de l’étape, jamais « réussi/échec » (#2389)', () => {
    seedBattleRng(3);
    set({ battle: null, party: [], pendingCascade: null, suspendedCascades: [], journal: [] } as never);
    const verdict = { reussite: t('seuil.survient'), echec: t('seuil.evite') };
    const st = worldStep({ id: 'w', kind: cleDeFixture('sonde-seuil-trace'), worldOwner: true, label: fixtureText('Désertion'), rollLabel: 'Désertion', cible: 50, verdict });
    const [joue] = runCascadeImmediate(get, set, [st])!;
    const traces = get().journal.filter((x) => x.sorte === 'jet');
    expect(traces, 'le dé sans fenêtre a sa trace, au verdict de l’étape').toEqual([{
      sorte: 'jet', camp: { nom: null, sujet: { libelle: 'Désertion' }, roll: joue!.result!.roll, cible: 50 },
      reussi: joue!.result!.success, contexte: { id: 'seuil', verdict: joue!.result!.success ? verdict.reussite : verdict.echec },
    }]);
  });

  it('un seuil sans intitulé de dé porte le libellé de sa situation sur sa rangée (MyEdO/game#7392)', () => {
    const st = worldStep({ id: 'w', kind: cleDeFixture('sonde-seuil-intitule'), worldOwner: true, label: fixtureText('Désertion'), cible: 50, verdict: { reussite: t('seuil.survient'), echec: t('seuil.evite') } });
    expect(st.rollLabel).toBe('Désertion');
  });
});

// ── LES TABLES DE MONDE : la pose fonctionne sur chacune ─────────────────────────────────────────

/**
 * Une table de monde n'est utile que si le joueur peut y POSER un dé — et poser un dé n'a de sens que
 * si CHAQUE ligne de la table est atteignable. `naturalRollForTableRow` rend le dé NATUREL à saisir
 * pour viser une ligne, `mod` compris ; `null` = ligne hors d'atteinte.
 *
 * Le piège que ces cas ferment : la Météo a une table PAR SAISON. Si la saison avait été implémentée
 * comme un MODIFICATEUR sur une table unique, le décalage aurait rendu des lignes faussement
 * inatteignables (un `mod` de +30 tue les 30 premiers naturels). Ici la saison choisit la TABLE : sans
 * événement, `mod` vaut 0 et les quatre saisons offrent toutes leurs lignes. Le seul `mod` est celui d'un
 * événement (EDOC 054 l.51), que la dernière rangée, ouverte en haut, reçoit au-delà de 100.
 */
describe('#1426 — la POSE fonctionne sur les tables de monde migrées', () => {
  const tablesDuCiel = () => get().catalogue['weather.json'].saisons.flatMap(({ id, decalages }) => axesTires(id, get().catalogue).map((axe) => {
    const tableId = tableDeLAxe(axe, id), def = tableStepDef(tableId)!;
    expect(def, `table du ciel « ${tableId} » enregistrée`).toBeTruthy();
    return { tableId, def, faces: def.die.sides, mods: decalages ? Object.values(decalages.saison) : [0], degre: (total: number) => findTableEntry(rangeesDuCiel(id, axe, get().catalogue), total).id };
  }));

  it('Météo : chaque table du ciel couvre son dé d’un seul tenant, sa dernière rangée ouverte en haut (EDOC 052 l.7-14, EDOC 054 l.51 ; MDG 63 l.11)', () => {
    for (const { tableId, def } of tablesDuCiel()) {
      expect(def.rows[0].min, tableId).toBe(1);
      expect(def.rows[def.rows.length - 1].max, `${tableId} : la dernière rangée lit au-delà de la dernière face`).toBe(Number.POSITIVE_INFINITY);
      for (let i = 1; i < def.rows.length; i++) expect(def.rows[i].min, tableId).toBe(def.rows[i - 1].max + 1);
    }
  });

  it('Météo à +40 (EDOC 054 l.51) : chaque naturel lit une rangée, un total au-delà du dé la dernière de sa table', () => {
    for (const { tableId, def: { rows }, faces, degre } of tablesDuCiel()) {
      const derniere = rows[rows.length - 1];
      for (let face = 1; face <= faces; face++) {
        const r = rollTableStep({ tableId, mod: 40, forcedRoll: face }, deFixe(face));
        expect(r.id, `${tableId}, naturel ${face}`).toBe(face + 40 > faces ? derniere.id : degre(face + 40));
      }
    }
  });

  it('Météo : CHAQUE ligne de CHAQUE table du ciel est atteignable à la pose, au décalage d’une saison pour qui en porte (MDG 63 l.5-7)', () => {
    const inatteignables: string[] = [];
    for (const { tableId, def, mods, degre } of tablesDuCiel()) {
      for (const row of def.rows) {
        const poses = mods.map((mod) => ({ mod, nat: naturalRollForTableRow({ tableId, mod }, row) })).filter(({ nat }) => nat !== null);
        if (!poses.length) inatteignables.push(`${tableId}/${row.id}`);
        for (const { mod, nat } of poses) expect(degre(nat! + mod)).toBe(row.id); // le naturel proposé DONNE bien cette ligne
      }
    }
    expect(inatteignables, 'une ligne qu’aucun dé ne peut viser rend la pose menteuse').toEqual([]);
  });

  it('Météo : le dé POSÉ décide de la météo — la table et le résolveur d’origine s’accordent', () => {
    for (const { tableId, faces, degre } of tablesDuCiel())
      for (let face = 1; face <= faces; face++) expect(rollTableStep({ tableId, forcedRoll: face }, deFixe(face)).id).toBe(degre(face));
  });

  it('Événement de bord : l’Humeur de Manann DÉPLACE la fenêtre atteignable de la table (MDG 79 l.7)', () => {
    const def = tableStepDef('evenements-de-bord')!;
    expect(def, 'table des événements de bord enregistrée').toBeTruthy();
    // La table court de −9999 à +9999 : le d100 seul n'en atteint qu'une TRANCHE, et l'Humeur la
    // déplace. Une ligne est visable exactement quand sa plage croise [1+mod, 100+mod] — c'est le RAW
    // (une Humeur très haute rend le naufrage inatteignable, une très basse rend la manne impossible).
    const visable = (mod: number, id: string) => {
      const row = def.rows.find((r) => r.id === id)!;
      return naturalRollForTableRow({ tableId: 'evenements-de-bord', ...(mod ? { mod } : {}) }, row) != null;
    };
    expect(visable(0, 'triton'), 'sans Humeur, les lignes très négatives sont hors du d100').toBe(false);
    expect(visable(-200, 'triton'), 'Humeur très basse : le triton devient atteignable').toBe(true);
    expect(visable(0, 'manne-de-manann'), 'sans Humeur, la manne est hors d’atteinte').toBe(false);
    expect(visable(200, 'manne-de-manann'), 'Humeur très haute : la manne s’ouvre').toBe(true);
    // Et à Humeur nulle, la tranche 1..100 offre bien des lignes à viser (la pose n'est pas morte).
    const offertes = def.rows.filter((r) => naturalRollForTableRow({ tableId: 'evenements-de-bord' }, r) != null);
    expect(offertes.length, 'au moins une ligne visable sans Humeur').toBeGreaterThan(0);
  });
});

// ── LA FENÊTRE DE LOT D'UN ÉTAL ─────────────────────────────────────────────────────────────────

/**
 * Les dés d'ouverture d'un étal (marchand présent, quantités, prix) sont des dés de MONDE, mais ils
 * ne forment pas une séquence : ils naissent tous ensemble, avant l'écran. D'où la fenêtre de LOT —
 * une rangée posable par dé, validée d'un bloc.
 *
 * Ce que ces cas verrouillent, dans l'ordre où ça peut casser :
 *  (a) option OFF : l'étal est celui d'avant, à l'octet — la fenêtre n'existe pas ;
 *  (b) poser un dé change l'offre correspondante ;
 *  (c) l'ordre des rangées EST l'ordre des dés (permuter = étal différent) ;
 *  (d) option ON + validation sans aucune pose : étal IDENTIQUE au OFF — la fenêtre ne change rien
 *      par sa seule existence.
 */
describe('#1426 — la fenêtre de LOT d’un étal (halle terrestre)', () => {
  /** Ouvre la halle sous graine fixe et rend l'étal produit (forme comparable à l'octet). */
  const etal = () => (get().landMarket?.offers ?? []).map((o) => `${o.cargoId}:${o.enc}:${o.basePrice}`);

  function halle(): void {
    marcheAvecLot();
    set({ landMarket: null, pendingCascade: null });
    seedBattleRng(9);
  }

  it('(a) option OFF : la fenêtre s’ouvre quand même — un siège tient le monde — mais AUCUN dé n’y est posable', () => {
    halle();
    resetDesFixes();
    ouvrirLeMarche(get, set);
    expect(lotOuvert(get()), 'la fenêtre suit la SURFACE du monde, pas l’option de confort').toBeTruthy();
    expect(canFixDie(get(), WORLD_STEP_OWNER), 'option OFF : la pose n’est pas offerte').toBe(false);
    get().jetValider('cascade');
    expect(get().landMarket, 'l’étal existe après validation').toBeTruthy();
  });

  it('(a’) cadence AUTO — aucun siège à la manœuvre : plus de fenêtre, l’étal se génère d’un bloc', () => {
    halle();
    setDesFixes(true); // l’option ne rattrape rien : la cadence domine la surface
    setCadence('auto');
    ouvrirLeMarche(get, set);
    expect(lotOuvert(get()), 'cadence auto : rien à montrer, rien à poser').toBeNull();
    expect(get().landMarket, 'l’étal existe').toBeTruthy();
  });

  it('(d) validation SANS aucune pose : l’étal est celui de la cadence AUTO, à l’identique (option OFF comme ON)', () => {
    halle();
    setDesFixes(true);
    setCadence('auto');
    ouvrirLeMarche(get, set);
    const sansFenetre = etal();

    for (const option of [false, true]) {
      halle();
      resetCadence();
      setDesFixes(option);
      ouvrirLeMarche(get, set);
      const lot = lotOuvert(get());
      expect(lot, 'la fenêtre de lot s’ouvre AVANT l’écran').toBeTruthy();
      expect(lot!.participants.length, 'un lot vide n’aurait rien à poser').toBeGreaterThan(0);
      get().jetValider('cascade');
      expect(lotOuvert(get()), 'la validation referme la fenêtre').toBeNull();
      expect(etal(), `option ${option ? 'ON' : 'OFF'} : la fenêtre ne change RIEN par sa seule existence`).toEqual(sansFenetre);
    }
  });

  it('(b) poser un dé change l’étal — et seul le dé posé bouge', () => {
    halle();
    setDesFixes(true);
    ouvrirLeMarche(get, set);
    const avant = (() => { const g = get(); return lotOuvert(g)!.participants.map((r) => r.value); })();
    // On pose le DERNIER dé (un prix/une quantité, jamais la présence du marchand) à une valeur
    // franchement différente : l'étal doit suivre.
    const parts0 = lotOuvert(get())!.participants;
    const dernier = parts0[parts0.length - 1];
    const neuf = dernier.value === dernier.spec.n * dernier.spec.sides ? dernier.spec.n : dernier.spec.n * dernier.spec.sides;
    get().jetImposerLeResultat('lotDeDes', neuf, dernier.id);
    const apres = lotOuvert(get())!.participants.map((r) => r.value);
    expect(apres[apres.length - 1], 'la valeur saisie est la valeur posée').toBe(neuf);
    expect(apres.slice(0, -1), 'aucun autre dé n’a bougé').toEqual(avant.slice(0, -1));
    get().jetValider('cascade');
    expect(get().landMarket, 'l’étal est ouvert après validation').toBeTruthy();
  });

  it('(c) l’ORDRE des rangées est l’ordre des dés : permuter deux valeurs change l’étal', () => {
    halle();
    setDesFixes(true);
    ouvrirLeMarche(get, set);
    const lot = lotOuvert(get())!;
    // Il faut deux dés de valeurs DIFFÉRENTES pour que la permutation se voie.
    const paire = lot.participants.findIndex((r, i) => i > 0 && r.value !== lot.participants[i - 1].value);
    if (paire < 1) return; // graine dégénérée : rien à permuter, le cas ne dit rien
    get().jetValider('cascade');
    const direct = etal();

    halle();
    setDesFixes(true);
    ouvrirLeMarche(get, set);
    const l2 = lotOuvert(get())!;
    const a = l2.participants[paire - 1];
    const b = l2.participants[paire];
    get().jetImposerLeResultat('lotDeDes', b.value, a.id);
    get().jetImposerLeResultat('lotDeDes', a.value, b.id);
    get().jetValider('cascade');
    expect(etal(), 'deux dés permutés ne peuvent pas rendre le même étal').not.toEqual(direct);
  });

  it('le lot NOMME chaque dé : un dé sans nom ne serait pas posable', () => {
    halle();
    setDesFixes(true);
    ouvrirLeMarche(get, set);
    for (const r of lotOuvert(get())!.participants) {
      expect(r.label.length, 'chaque rangée dit ce que son dé décide').toBeGreaterThan(0);
      expect(r.value).toBeGreaterThanOrEqual(r.spec.n);
      expect(r.value).toBeLessThanOrEqual(r.spec.n * r.spec.sides);
    }
  });
});
