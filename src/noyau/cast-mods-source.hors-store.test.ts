import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { imposerLesD100 } from './battleRng.testkit';
import { ouvrirLeBanc, catalogueDuJeu5e, type Banc } from './banc.testkit';
import {
  resolveCasting,
  castLandProbability,
  castTestDRModsInconditionnels,
  castTestDRModsSurReussite,
  drDuJetDeFocalisation,
  lignesDuTestDeMagie,
} from '../engine/testDeMagie';
import { castingValue, incantationArcane } from '../engine/canauxDeMagie';
import type { SpellLike } from '../engine/canauxDeMagie';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { evaluateTest, cibleDuTest, estJete } from '../engine/tests';
import { setDesFixes } from '../engine/fixedDie';
import { findSpellById } from '../data/index';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { previewCast } from './combat/apercu';
import { actorIn } from './monde/combatants';
import type { Combatant } from '../engine/types';
import { deFixe } from '../engine/dice.testkit';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { garanti } from '../lib/garanti';
import { d100 } from '../engine/dice';
import { idDeLIncantation, incantationPosee } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * UNE fonction applique les modificateurs des Tests de la famille Incantation (`withCastTestDRMods`) — à DÉ
 * ÉGAL, les TROIS voies d'un même jet rendent le MÊME DR :
 *   1. dé NATUREL (d100 du moteur), et l'estimation qui l'énumère (`castLandProbability`) ;
 *   2. dé SAISI (option de confort « Dés fixés ») ;
 *   3. dé de RÉSILIENCE (LDB 17 l.68 : « au lieu de lancer les dés pour un Test, vous choisissez le
 *      résultat »), au-dessus de son plancher.
 * Mesuré sur l'incantation et la Focalisation : Talent lié et armure. LDB 46 l.22-24, l.133, l.153 ; LDB 10 l.19 ;
 * CRB 024 l.58-63. Au cœur 5e : le `describe` « cœur 5e » en fin de fichier. Les trois voies du Contre-sort, sur sa
 * bande : `contre-sort-en-etapes.hors-store.test.ts`.
 */
const PA = 2;
/** Diction instinctive ×1 : « +1 DR pour toute utilisation réussie de la Compétence liée au Talent »
 *  (LDB 10 l.19) — la Compétence liée est Langue (Magick). */
const TALENT = 1;
/** Dé COMMUN aux trois voies : `bestForcedRoll` rend 01 en policy standard, seule valeur que la voie
 *  Résilience choisit d'elle-même. */
const DE = 1;
/** Sort du lanceur : NI 0 (`flechette`) — le plancher « le Sort PART » de la Résilience ne masque pas
 *  le DR mesuré non plus. */
const SPELL_ID = 'flechette';
/** RNG qui ne rend que le dé COMMUN — les voies naturelles se mesurent sur le même d100 que les deux autres. */
const RNG_DE = deFixe(DE);

const mk = (id: string, camp: Combatant['camp'] = 'groupe'): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, camp,
  characteristics: { force: 40, dexterite: 40, agilite: 40, endurance: 40, 'force-mentale': 40, 'capacite-de-combat': 45, 'capacite-de-tir': 45, initiative: 40, intelligence: 40, sociabilite: 40 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], traumas: [],
  resilience: 3, fortune: 2, weapons: [],
  items: [{ id: 'a1', kind: 'armor', qualities: [], label: 'Plastron', equipped: true, pa: PA, locs: ['corps'] }],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 1 }],
  talents: [{ talentId: 'diction-instinctive', times: TALENT }],
  movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
}) as unknown as Combatant);

const st = () => banc.getState() as unknown as Record<string, (...a: unknown[]) => void>;
const castOf = () => incantationEnCours(banc.getState())!.result as { roll: number; sl: number };

let VALEUR = 0;
/** DR du dé COMMUN sans aucun modificateur (ce que rendrait une voie DÉBRANCHÉE de la source). */
let DR_NU = 0;
/** DR attendu des trois voies de l'INCANTATION : Talent lié et armure. */
let DR_INCANTATION = 0;

const openCast = (roll: number, target: number) => banc.setState({
  ...incantationPosee({
    casterId: 'A', targetId: 'E', spellId: SPELL_ID, missile: false,
    result: { cast: false, roll, target, sl: evaluateTest(roll, cibleDuTest(target)).sl, isCritical: false, isFumble: false },
  }),
} as never);

beforeEach(() => {
  const A = mk('A'), E = mk('E', 'ennemis');
  banc.setState({
    party: [A],
    battle: { combatants: [A, E], log: [], order: ['A', 'E'], turn: 0, round: 1 } as never,
    net: { mode: 'local', mySeat: 0, roomCode: null, seatNames: {}, presence: {}, ownership: {} } as never,
  } as never);
  VALEUR = castingValue(A, incantationArcane());
  DR_NU = evaluateTest(DE, cibleDuTest(VALEUR)).sl;
  DR_INCANTATION = DR_NU + TALENT - PA;
  setDesFixes(true);
});

describe('modificateurs d’un Test d’incantation — une source, trois voies (#948)', () => {
  it('les DR attendus sont discernables du DR nu ET de tout plancher', () => {
    expect(DR_NU, 'le dé commun ne porte aucun DR à modifier').toBeGreaterThan(0);
    expect(DR_INCANTATION, 'incantation : DR attendu confondu avec le DR nu (modificateur inerte)').not.toBe(DR_NU);
    expect(DR_INCANTATION, 'incantation : le DR attendu n’atteint pas le NI du Sort — il serait mesuré au plancher « le Sort PART »').toBeGreaterThanOrEqual(findSpellById(SPELL_ID)!.cn ?? 0);
  });

  // ---- Incantation du lanceur (LDB 46 l.22-24) : Talent lié ET armure ---------------------------
  it('incantation — voie 1 : le dé NATUREL passe par la source', () => {
    const A = banc.getState().party[0];
    const res = resolveCasting(A, findSpellById(SPELL_ID)!, d100(RNG_DE), undefined, undefined, undefined, undefined, {});
    expect(res.roll).toBe(DE);
    expect(res.sl, 'jet naturel : DR autre que Talent lié et armure').toBe(DR_INCANTATION);
  });

  it('incantation — voie 2 : le dé SAISI passe par la source', () => {
    openCast(88, VALEUR);
    st().jetImposerLeResultat('cascade', DE, idDeLIncantation(banc.getState()));
    const r = castOf();
    expect(r.roll).toBe(DE);
    expect(r.sl, 'dé fixé : DR autre que Talent lié et armure').toBe(DR_INCANTATION);
  });

  it('incantation — voie 3 : la RÉSILIENCE passe par la source (dé par défaut, puis dé choisi)', () => {
    openCast(88, VALEUR);
    st().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
    const r = castOf();
    expect(r.roll, 'la Résilience n’a pas pris son dé par défaut').toBe(DE);
    expect(r.sl, 'Résilience : DR autre que Talent lié et armure').toBe(DR_INCANTATION);

    st().jetImposerLeResultat('cascade', DE, idDeLIncantation(banc.getState()));
    expect(castOf().sl, 'Résilience + dé choisi : DR autre que Talent lié et armure').toBe(DR_INCANTATION);
  });
});

/**
 * GATES par COMPOSANTE de la source unique — chaque famille de modificateur est mesurée SEULE
 * (les autres à zéro), sur les trois `kind`, avec son contrôle POSITIF non nul : une composante
 * silencieusement débranchée, ou branchée sur le mauvais `kind`, tombe ici.
 */
const SORT = (domainId: string): SpellLike => ({ id: 's', label: 'S', ecole: 'Magie des Arcanes', famille: 'arcane', domain: { id: domainId }, cn: 0 });
const mage = (over: Record<string, unknown>) => ({ ...(mk('M') as unknown as Record<string, unknown>), ...over } as unknown as Combatant);
/** Aucun modificateur porté : isole la composante fournie par le CONTEXTE (mer, vent, lieu). */
const NU = () => mage({ items: [], talents: [] });
/** Armure seule (PA 2), aucun Talent. */
const ARME = () => mage({ talents: [] });
/** Diction instinctive ×2 (Langue (Magick)), sans armure. */
const DICTION = () => mage({ items: [], talents: [{ talentId: 'diction-instinctive', times: 2 }] });
/** Harmonisation aethyrique ×2 (Focalisation), sans armure. */
const HARMO = () => mage({ items: [], talents: [{ talentId: 'harmonisation-aethyrique', times: 2 }] });
const TEMPETE = { atSea: true, wind: 'violente-tempete' };
/** Pierre gardienne d'atténuation (VDM 86 l.52) : −2 DR d'Incantation, +2 DR de Dissipation. */
const ATTENUATION = { phenomena: [{ id: 'pierre-gardienne-attenuation' }] };

const INC = castTestDRModsInconditionnels;
const SUR = castTestDRModsSurReussite;

describe('castTestDRModsInconditionnels et castTestDRModsSurReussite — gates par composante (#948)', () => {
  it('armure (LDB 46 l.153) : INCONDITIONNELLE en Incantation et Focalisation, ABSENTE en Dissipation', () => {
    expect(INC(ARME(), 'incantation', { spell: SORT('feu'), env: {} }), 'armure gatée sur la réussite en Incantation').toBe(-PA);
    expect(INC(ARME(), 'focalisation', { spell: SORT('feu'), env: {} }), 'armure absente de la Focalisation (l.153 la nomme)').toBe(-PA);
    expect(INC(ARME(), 'dissipation', { env: {} }), 'armure appliquée au Contre-sort (l.22-24 · l.159)').toBe(0);
    for (const kind of ['incantation', 'focalisation', 'dissipation'] as const) {
      expect(SUR(ARME(), kind, { spell: SORT('feu'), env: {} }), `${kind} : armure rangée dans la part de réussite`).toBe(0);
    }
  });

  it('Talent lié (LDB 10 l.19) : indexé sur la COMPÉTENCE du kind, et dans la seule part de réussite', () => {
    expect(SUR(DICTION(), 'incantation', { spell: SORT('feu'), env: {} }), 'Diction instinctive ×2 muette au Test de Langue (Magick)').toBe(2);
    expect(SUR(DICTION(), 'dissipation', { env: {} }), 'Diction instinctive ×2 muette au Contre-sort (même Compétence)').toBe(2);
    expect(SUR(DICTION(), 'focalisation', { spell: SORT('feu'), env: {} }), 'un Talent de Langue (Magick) fuit vers la Focalisation').toBe(0);
    expect(SUR(HARMO(), 'focalisation', { spell: SORT('feu'), env: {} }), 'Harmonisation aethyrique ×2 muette au Test de Focalisation').toBe(2);
    expect(SUR(HARMO(), 'incantation', { spell: SORT('feu'), env: {} }), 'un Talent de Focalisation fuit vers l’Incantation').toBe(0);
    expect(INC(DICTION(), 'incantation', { spell: SORT('feu'), env: {} }), 'Talent appliqué à un Test RATÉ').toBe(0);
    expect(INC(DICTION(), 'dissipation', { env: {} }), 'Talent appliqué à un Contre-sort RATÉ').toBe(0);
  });

  it('mer (MDG 11 l.11-15) : le kind choisit la VARIANTE, réussite comme échec, la Dissipation n’en a aucune', () => {
    expect(INC(NU(), 'incantation', { spell: SORT('cieux'), sea: TEMPETE, env: {} }), 'Cieux en Violente tempête : +1 DR d’Incantation muet').toBe(1);
    expect(INC(NU(), 'focalisation', { spell: SORT('cieux'), sea: TEMPETE, env: {} }), 'la variante d’Incantation fuit vers la Focalisation').toBe(0);
    expect(INC(NU(), 'focalisation', { spell: SORT('feu'), sea: TEMPETE, env: {} }), 'Feu en mer : −1 DR de Focalisation muet').toBe(-1);
    expect(INC(NU(), 'incantation', { spell: SORT('feu'), sea: TEMPETE, env: {} }), 'la variante de Focalisation fuit vers l’Incantation').toBe(0);
    expect(INC(NU(), 'incantation', { spell: SORT('cieux'), sea: { atSea: false, wind: 'violente-tempete' }, env: {} }), 'modificateur de mer appliqué à TERRE').toBe(0);
    expect(INC(NU(), 'dissipation', { spell: SORT('cieux'), sea: TEMPETE, env: {} }), 'le Contre-sort a hérité du Domaine d’un Sort').toBe(0);
    expect(SUR(NU(), 'incantation', { spell: SORT('cieux'), sea: TEMPETE, env: {} }), 'modificateur de mer rangé dans la part de réussite').toBe(0);
  });

  it('vent du Domaine (VDM 23 l.27) : Incantation ET Focalisation, réussies comme ratées, jamais la Dissipation', () => {
    expect(INC(NU(), 'incantation', { spell: SORT('lumiere'), env: {} }), 'Hysh : −1 DR d’Incantation muet').toBe(-1);
    expect(INC(NU(), 'focalisation', { spell: SORT('lumiere'), env: {} }), 'Hysh : −1 DR de Focalisation muet').toBe(-1);
    expect(INC(NU(), 'dissipation', { spell: SORT('lumiere'), env: {} }), 'le Contre-sort a hérité du Vent d’un Sort').toBe(0);
    expect(SUR(NU(), 'incantation', { spell: SORT('lumiere'), env: {} }), 'vent du Domaine rangé dans la part de réussite').toBe(0);
  });

  it('lieu (VDM 86 l.52) : chaque kind lit SA clé, sous l’option, réussite comme échec', () => {
    reglerLaPartie('magie-vdm-environnementale', true);
    expect(INC(NU(), 'incantation', { spell: SORT('feu'), env: ATTENUATION }), 'Atténuation : −2 DR d’Incantation muet').toBe(-2);
    expect(INC(NU(), 'dissipation', { env: ATTENUATION }), 'Atténuation : +2 DR de Dissipation muet').toBe(2);
    expect(INC(NU(), 'focalisation', { spell: SORT('feu'), env: ATTENUATION }), 'la clé d’Incantation fuit vers la Focalisation').toBe(0);
    expect(SUR(NU(), 'dissipation', { env: ATTENUATION }), 'modificateur de lieu rangé dans la part de réussite').toBe(0);
    retablirLaPartie('magie-vdm-environnementale');
    expect(INC(NU(), 'dissipation', { env: ATTENUATION }), 'option désactivée : le lieu modifie quand même le Test').toBe(0);
  });

  it('chaque ligne nomme ce qui la porte et ouvre sa fiche', () => {
    reglerLaPartie('magie-vdm-environnementale', true);
    const lignes = (c: Combatant, part: 'toujours' | 'reussite', sort: string) =>
      lignesDuTestDeMagie(c, 'incantation', part, { spell: SORT(sort), sea: TEMPETE, env: { ...ATTENUATION, saturationLevelId: 'basse' } })
        .map((l) => [l.label, l.dr, l.ref?.category, l.ref?.id]);
    const LIEU = [['Saturation : Basse', -1, 'arcanePhenomena', 'basse'], [expect.any(String), -2, 'arcanePhenomena', 'pierre-gardienne-attenuation']];
    expect(lignes(ARME(), 'toujours', 'lumiere')).toEqual([['Armure', -PA, 'regles', 'repousser-les-vents'], ['Vent : Hysh', -1, 'domains', 'lumiere'], ...LIEU]);
    expect(lignes(NU(), 'toujours', 'cieux')).toEqual([['Azyr en mer', 1, 'domains', 'cieux'], ...LIEU]);
    expect(lignes(DICTION(), 'reussite', 'feu')).toEqual([['Diction instinctive', 2, 'talents', 'diction-instinctive']]);
    retablirLaPartie('magie-vdm-environnementale');
  });

  it('la fenêtre d’incantation d’un sorcier en armure, porteur d’un objet et sous une aura, donne trois lignes liées', () => {
    const op = { op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, bonus: 1 } as const;
    const medaille = { ...garanti(itemFromTrappingById('medaille-magique', idsDeTest), 'medaille-magique', 'objet du catalogue'), equipped: true, passive: [{ ...op, surReussite: true }] };
    const sorcier = mage({ talents: [], items: [...(mk('A').items ?? []), medaille] });
    const allie = { ...mk('B'), pos: { x: 1, y: 0 } } as Combatant;
    applyOps(allie, [{ op: 'aura', affects: 'allies', rangeChar: 'force-mentale', passive: [op] }],
      { auteurId: null, idNeuf: idsDeTest, label: 'Waaagh', source: { kind: 'sort', id: 'waaagh' } });
    banc.setState({ scene: null, battle: { combatants: [sorcier, allie, mk('E', 'ennemis')], log: [], order: ['M', 'B', 'E'], turn: 0, round: 1 } } as never);
    const lu = (id: string) => garanti(actorIn(banc.getState(), id), id, 'combattant');
    const sort = garanti(findSpellById(SPELL_ID), SPELL_ID, 'sort');
    expect(previewCast(banc.getState(), { missile: false }, lu('M'), lu('E'), sort, null, banc.getState().catalogue).modsDR?.map((l) => [l.label, l.dr, l.ref])).toEqual([
      ['Armure', -PA, { category: 'regles', id: 'repousser-les-vents' }],
      [garanti(findSpellById('waaagh'), 'waaagh', 'sort').label, 1, { category: 'spells', id: 'waaagh' }],
      [`${medaille.label}, si le Test réussit`, 1, { category: 'trappings', id: 'medaille-magique' }],
    ]);
  });

  it('+DR de Domaine pour la prochaine aventure (CRB 046 l.17) : l’Incantation et la Focalisation du seul Domaine visé', () => {
    const augure = NU();
    applyOps(augure, [
      { op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, domain: { id: 'cieux' }, bonus: 1, pourLaProchaineAventure: 'pendant' },
      { op: 'skillDRBonus', skill: { id: 'focalisation' }, domain: { id: 'cieux' }, bonus: 1, pourLaProchaineAventure: 'pendant' },
    ], { auteurId: null, idNeuf: idsDeTest, label: 'Augures' });
    for (const kind of ['incantation', 'focalisation'] as const) {
      expect(INC(augure, kind, { spell: SORT('cieux'), env: {} }) - INC(NU(), kind, { spell: SORT('cieux'), env: {} }), `${kind} d’un sort des Cieux`).toBe(1);
      expect(INC(augure, kind, { spell: SORT('feu'), env: {} }) - INC(NU(), kind, { spell: SORT('feu'), env: {} }), `${kind} d’un sort d’un autre Domaine`).toBe(0);
    }
    expect(INC(augure, 'dissipation', { env: {} }), 'le Contre-sort n’a pas de Domaine').toBe(0);
  });
});

/**
 * TROIS VOIES × DEUX NIVEAUX D'ARMURE, sur le chemin RÉEL du noyau — la portée de l'armure
 * (LDB 46 l.153 · l.22-24) se mesure ici par la DIFFÉRENCE entre PA 0 et PA 2, sur chacune des trois voies. Une voie
 * qui n'appliquerait pas la source rendrait le même DR aux deux niveaux.
 */
const PAS = [0, 2] as const;
/** Sort de Focalisation : Domaine Bête (`bete`), NI 3 — le sorcier possède Focalisation (bete). */
const FOCUS_SPELL = 'langue-bestiale';
const FOCUS_TARGET = 41;

const focalisateur = (pa: number) => ({
  ...(mk('A') as unknown as Record<string, unknown>),
  items: pa ? [{ id: 'a1', kind: 'armor', qualities: [], label: 'Plastron', equipped: true, pa, locs: ['corps'] }] : [],
  skills: [{ id: 'focalisation', spec: 'bete', characteristic: 'force-mentale', advances: 1 }],
  talents: [{ talentId: 'harmonisation-aethyrique', times: 1 }],
  spells: [FOCUS_SPELL],
} as unknown as Combatant);

const lanceur = (pa: number) => ({
  ...(mk('A') as unknown as Record<string, unknown>),
  items: pa ? [{ id: 'a1', kind: 'armor', qualities: [], label: 'Plastron', equipped: true, pa, locs: ['corps'] }] : [],
} as unknown as Combatant);

const poser = (hero: Combatant, extra: Record<string, unknown> = {}) => banc.setState({
  party: [hero],
  battle: { combatants: [hero, mk('E', 'ennemis')], log: [], order: ['A', 'E'], turn: 0, round: 1 } as never,
  net: { mode: 'local', mySeat: 0, roomCode: null, seatNames: {}, presence: {}, ownership: {} } as never,
 pendingCascade: null,
  ...extra,
} as never);

/** Ouvre la Focalisation de `hero` hors combat (`focaliserLeSort`) et jette son dé, imposé à `de` s'il est donné ; rend
 *  l'id de son étape. */
const openFocus = (hero: Combatant, de?: number): string => {
  poser(hero, { battle: null });
  banc.getState().focaliserLeSort('A', FOCUS_SPELL);
  const id = garanti(etapeDeFocalisation(), 'A', 'étape de Focalisation').id;
  if (de !== undefined) imposerLesD100(de);
  banc.getState().jetLancer('cascade', id);
  vi.restoreAllMocks();
  return id;
};
/** Le jet NATUREL de Focalisation de `hero` au dé `de`. */
const auDeNaturel = (hero: Combatant, de: number) => { openFocus(hero, de); return focusOf(hero); };
const etapeDeFocalisation = () => banc.getState().pendingCascade?.participants.find((e) => e.kind === 'focalisation');
/** Le jet de l'étape de Focalisation, et le DR qu'il ajoute (`drDuJetDeFocalisation`, l'applier). */
const focusOf = (hero: Combatant) => {
  const r = etapeDeFocalisation()?.result;
  if (!estJete(r)) throw new Error('Focalisation non jetée');
  return { roll: r.roll, success: r.success, dr: drDuJetDeFocalisation(hero, findSpellById(FOCUS_SPELL)!, r, false, {}).dr };
};

describe('Focalisation — trois voies, même DR à dé égal (#948)', () => {
  for (const pa of PAS) {
    it(`PA ${pa} : dé naturel === dé saisi === Résilience`, () => {
      const hero = focalisateur(pa);
      poser(hero);
      setDesFixes(true);
      // Voie 1 — dé NATUREL : DR 4 du dé 01 sous 41, +1 du Talent, −1 par PA. LDB 12 l.92 ; LDB 10 l.19 ; LDB 46 l.153
      const attendu = 4 + 1 - pa;
      const naturel = auDeNaturel(hero, DE);
      expect([naturel.roll, naturel.dr], 'dé naturel : DR hors de la source').toEqual([DE, attendu]);

      // Voie 2 — dé SAISI (option « Dés fixés »).
      const id = openFocus(hero);
      expect(etapeDeFocalisation()?.target, 'cible de l’étape autre que celle du jet naturel').toBe(FOCUS_TARGET);
      banc.getState().jetImposerLeResultat('cascade', DE, id);
      const saisi = focusOf(hero);
      expect(saisi.roll, 'le dé saisi n’est pas celui appliqué').toBe(DE);

      // Voie 3 — RÉSILIENCE (dé par défaut = le meilleur, 01 en policy standard).
      banc.getState().jetForcerLaReussite('cascade', openFocus(hero));
      const resil = focusOf(hero);
      expect(resil.roll, 'la Résilience n’a pas pris son dé par défaut').toBe(DE);

      expect(saisi.dr, 'dé saisi : DR hors de la source').toBe(attendu);
      expect(resil.dr, 'Résilience : DR hors de la source').toBe(attendu);
    });
  }

  it('l’armure fait bien BOUGER le DR de Focalisation (contrôle positif de la mesure)', () => {
    const drDe = (pa: number) => auDeNaturel(focalisateur(pa), DE).dr;
    expect([drDe(0), drDe(2)], 'armure inerte en Focalisation (LDB 46 l.153)').toEqual([5, 3]);
  });
});

/**
 * PORTÉE de l'armure sur les TROIS voies de l'incantation (#948, cf. `withCastTestDRMods`, `engine/testDeMagie.ts`) : à dé
 * égal, PA 0 et PA 2 rendent un DR d'Incantation qui DIFFÈRE de 2. LDB 46 l.153
 */
describe('portée de l’armure — trois voies × PA 0/2 (#948)', () => {
  const incDR = (pa: number) => {
    const hero = lanceur(pa);
    const cible = castingValue(hero, incantationArcane());
    const naturel = resolveCasting(hero, findSpellById(SPELL_ID)!, d100(RNG_DE), undefined, undefined, undefined, undefined, {}).sl;
    const pending = { casterId: 'A', targetId: 'E', spellId: SPELL_ID, missile: false,
      result: { cast: false, roll: 88, target: cible, sl: evaluateTest(88, cibleDuTest(cible)).sl, isCritical: false, isFumble: false } };
    poser(hero, { ...incantationPosee(pending) });
    setDesFixes(true);
    st().jetImposerLeResultat('cascade', DE, idDeLIncantation(banc.getState()));
    const saisi = castOf().sl;
    poser(hero, { ...incantationPosee(pending) });
    st().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
    const resil = castOf().sl;
    return { naturel, saisi, resil };
  };

  it('incantation : les trois voies s’accordent, et l’armure retire bien 2 DR (PA 0 − PA 2 = 2)', () => {
    const a = incDR(0), b = incDR(2);
    expect(a.saisi, 'PA 0 — dé saisi hors de la source').toBe(a.naturel);
    expect(a.resil, 'PA 0 — Résilience hors de la source').toBe(a.naturel);
    expect(b.saisi, 'PA 2 — dé saisi hors de la source').toBe(b.naturel);
    expect(b.resil, 'PA 2 — Résilience hors de la source').toBe(b.naturel);
    expect(a.naturel - b.naturel, 'armure inerte à l’Incantation (LDB 46 l.153)').toBe(2);
  });
});

/**
 * Au 5e, le Talent et l'armure entrent ensemble dans le DR qui juge le dé (CRB 024 l.58-63) : un dé que l'armure ferait
 * échouer réussit par le Talent, sur chaque voie mesurée. Dés choisis pour que le Talent décide de l'issue.
 */
describe('cœur 5e — les voies rendent le même DR à dé égal (CRB 024 l.58-63)', () => {
  const AU_DR = idDeFixture('talent', 'talent-au-dr-des-tests-de-magie');
  poserLeDataset('talents', (livre) => [...livre, {
    id: AU_DR, type: 'talents', label: 'Au DR', max: 2, source: { book: 'core-rulebook-5e', page: 1 },
    test: { raw: 'Tests de magie', matches: [{ skill: { id: 'langue', spec: 'magick' }, donne: 'drParNiveau' }, { skill: { id: 'focalisation' }, donne: 'drParNiveau' }] },
  } as unknown as (typeof livre)[number]]);
  /** Incantation : armure PA 2, le Talent ×1 ; sous l'armure, le dé 30 échoue sans le Talent. */
  const DE_INC = 30;
  /** Focalisation : armure PA 1, le Talent ×2 ; sous l'armure, le dé 40 échoue sans le Talent. */
  const DE_FOC = 40;
  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    setDesFixes(true);
  });

  it('incantation : naturel === saisi, et l’estimation compte les mêmes Sorts partis', () => {
    const hero = { ...lanceur(PA), talents: [{ talentId: AU_DR, times: 1 }] };
    const spell = findSpellById(SPELL_ID)!;
    const sansTalent = { ...hero, talents: [] };
    poser(sansTalent);
    expect(resolveCasting(sansTalent, spell, d100(deFixe(DE_INC)), undefined, undefined, undefined, undefined, {}).cast, 'prémisse : l’armure fait échouer le dé').toBe(false);
    poser(hero);
    const naturel = resolveCasting(hero, spell, d100(deFixe(DE_INC)), undefined, undefined, undefined, undefined, {});
    expect(naturel.cast, 'jet naturel : le Talent n’a pas jugé le dé').toBe(true);

    poser(hero, { ...incantationPosee({ casterId: 'A', targetId: 'E', spellId: SPELL_ID, missile: false, result: resolveCasting(hero, spell, d100(deFixe(88)), undefined, undefined, undefined, undefined, {}) }) });
    st().jetImposerLeResultat('cascade', DE_INC, idDeLIncantation(banc.getState()));
    expect(castOf().sl, 'dé saisi : DR autre que le jet naturel').toBe(naturel.sl);

    let partis = 0;
    for (let r = 1; r <= 100; r++) if (resolveCasting(hero, spell, d100(deFixe(r)), undefined, undefined, undefined, undefined, {}).cast) partis++;
    expect(castLandProbability(hero, spell, { env: {} }), 'estimation : autre compte que les cent jets naturels').toBe(partis / 100);
  });

  it('incantation, jet POSÉ : dé saisi === naturel ; Résilience avant le jet === naturel (CRB 025 l.32)', () => {
    const hero = { ...lanceur(PA), talents: [{ talentId: AU_DR, times: 1 }], fate: 3 };
    const spell = findSpellById(SPELL_ID)!;
    poser(hero);
    const pending = { casterId: 'A', targetId: 'E', spellId: SPELL_ID, missile: false, result: resolveCasting(hero, spell, d100(deFixe(88)), undefined, undefined, undefined, undefined, {}) };
    const issue = (r: { sl: number; cast: boolean }) => ({ sl: r.sl, cast: r.cast });
    for (const de of [1, 10, 20]) {
      poser(hero, { ...incantationPosee(pending) });
      st().jetImposerLeResultat('cascade', de, idDeLIncantation(banc.getState()));
      expect(issue(incantationEnCours(banc.getState())!.result as { sl: number; cast: boolean }), `dé saisi ${de} : issue autre que le jet naturel`).toEqual(issue(resolveCasting(hero, spell, d100(deFixe(de)), undefined, undefined, undefined, undefined, {})));
    }
    poser({ ...hero, fate: 1 }, { ...incantationPosee({ ...pending, result: null }) }); // CRB 025 l.32
    st().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState()), 'prémisse : la dépense est faite').toMatchObject({ forcee: true });
    const resil = castOf();
    expect(resil.sl, `Résilience (dé ${resil.roll}) : DR autre que le jet naturel`).toBe(resolveCasting(hero, spell, d100(deFixe(resil.roll)), undefined, undefined, undefined, undefined, {}).sl);
  });

  it('Focalisation : naturel === saisi === Résilience', () => {
    const hero = { ...(focalisateur(1) as unknown as Record<string, unknown>), talents: [{ talentId: AU_DR, times: 2 }] } as unknown as Combatant;
    expect(auDeNaturel({ ...hero, items: [] }, DE_FOC), 'prémisse : le dé réussit sans armure').toMatchObject({ roll: DE_FOC, success: true, dr: 2 });
    expect(auDeNaturel({ ...hero, talents: [] }, DE_FOC), 'prémisse : l’armure fait échouer le dé').toMatchObject({ success: false });
    expect(auDeNaturel(hero, DE_FOC), 'jet naturel : le Talent n’a pas jugé le dé').toMatchObject({ roll: DE_FOC, success: true, dr: 1 });

    banc.getState().jetImposerLeResultat('cascade', DE_FOC, openFocus(hero));
    expect(focusOf(hero), 'dé saisi : issue autre que le jet naturel').toMatchObject({ roll: DE_FOC, success: true, dr: 1 });

    banc.getState().jetForcerLaReussite('cascade', openFocus(hero));
    const resil = focusOf(hero);
    expect(resil.dr, `Résilience (dé ${resil.roll}) : DR autre que le jet naturel`).toBe(auDeNaturel(hero, resil.roll).dr);
    expect(resil.dr, 'DR du dé 01 : 4, −1 d’armure, +2 du Talent').toBe(5);
  });
});
