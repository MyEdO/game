/**
 * « Comment ça a pu rater ? » (LDB 17 l.32) : le coup nié ne laisse rien sur le porteur — Blessures, Blessures
 * critiques, séquelles, historique des Critiques, États —, le Point de Destin reste dépensé ; « Meurs un autre jour »
 * (l.31) garde les effets du coup hors Hémorragique. #3988 ; #5693
 */
import { crochetsDeCorruption } from './corruptionFlow';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLElan } from '../engine/elan';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueDeCibleInconsciente, frapper, horsBataille } from './coupHorsBataille.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE } from './banc.testkit';
import {
  avanceEtapeCascade,
  draineCascade,
  poseSurDeNonTombe,
  tirerLesLocalisations,
} from './cascade.testkit';
import { faitsDuJournal } from './combatLog.testkit';
import { heroDuDuel, heroFaceAUnEnnemi, INCANTATION_CRITIQUE, MELEE, ouvrirLeDuel, SORT_A_DEGATS } from './combatDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { fireTriggers } from './declenchement';
import { createHero } from '../engine/character';
import { setEngaged } from '../engine/engagement';
import { empoigner, membreDeLaPrise } from '../engine/grapple';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { testScene } from '../scenes/scene.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant, Weapon } from '../engine/types';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponFromItem } from '../engine/items/lots';
import { findTrappingById } from '../data';
import { nomDe } from '../engine/nom';
import { drFixe } from '../engine/tests.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { t } from '../i18n';
import { PASSE } from './laissezPasser.testkit';
import { corruptionDue, corruptionsDues } from './corruptionDue.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { COND } from '../engine/etatsNommes';

afterEach(() => { vi.restoreAllMocks(); });

/** Ce que le coup écrit sur le porteur. */
const etatDuPorteur = (c: Combatant) => ({
  wounds: c.wounds.current, criticalWounds: c.criticalWounds ?? 0, traumas: structuredClone(c.traumas ?? []),
  critEntriesSuffered: [...(c.critEntriesSuffered ?? [])], conditions: structuredClone(c.conditions),
});

/** En bataille, le héros à 1 Blessure frappé d'un double qui le dépasse : deux Blessures critiques (LDB 18 l.53),
 *  Mâchoire fracturée (Tête 51-55) puis Décapitation (100), la mort suspendue au Destin. */
function coupADeuxCritiques(poser: (h: Combatant, e: Combatant) => void = () => {}, des = [11, 90, 1]) {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  poserLesBlessures(H, { ...H.wounds, current: 1 });
  poser(H, E);
  const avant = { ...etatDuPorteur(H), fate: H.fate ?? 0 };
  expect(avant.fate).toBeGreaterThan(0);
  frapper(banc, E, H, des, MELEE);
  // La Localisation, puis les deux fenêtres de Blessure critique, chaque sévérité posée, puis « Subir ».
  tirerLesLocalisations(banc.getState);
  expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(53), () => 'subir')).toBe('deviation');
  expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir')).toBe('deviation');
  expect(H.critEntriesSuffered, 'chemin : les deux Critiques subis').toHaveLength(2);
  expect(H.traumas?.length, 'chemin : la séquelle du premier posée').toBeGreaterThan(0);
  expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit', cause: { genre: 'coup', assaillantId: E.id } });
  return { banc, H, E, avant, apresLeCoup: etatDuPorteur(H) };
}

/** Le porteur vivant du combat (après `eviter`). */
const vivant = (banc: ReturnType<typeof ouvrirLeBanc>, id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;

/** Chaque lien Engagé, « au contact » et Empoigné du héros, porté aussi par l'autre côté. */
function liensReciproques(banc: ReturnType<typeof ouvrirLeBanc>, h: Combatant): void {
  for (const cle of ['engagedWith', 'contactWith', 'grapplingWith'] as const) {
    for (const id of h[cle] ?? []) expect(vivant(banc, id)[cle], `${cle} réciproque de ${id}`).toContain(h.id);
  }
}

describe('« Comment ça a pu rater ? » rend au porteur son état d’avant le coup : LDB 17 l.32', () => {
  it('mort-auto d’un Inconscient qui portait déjà un Critique (LDB 16 l.113) : son Critique et ses séquelles d’avant restent', () => {
    const { banc, H: blesse, E } = horsBataille(testScene(), catalogueDeCibleInconsciente('mort-auto'));
    frapper(banc, E, blesse, [22, 12, 1, 53]);
    draineCascade(banc.getState);
    const [H] = banc.getState().party;
    expect(banc.getState().pendingFateSave).toBeNull();
    expect([H.criticalWounds, H.critEntriesSuffered], 'chemin : un Critique antérieur porté').toEqual([1, ['machoire-fracturee']]);
    expect(H.traumas?.length, 'chemin : sa séquelle portée').toBeGreaterThan(0);
    poserLesBlessures(H, { ...H.wounds, current: 0 });
    if (!H.conditions.some((c) => c.id === COND.inconscient)) poserLEtat(H, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    const avant = etatDuPorteur(H);
    const fate = H.fate ?? 0;
    frapper(banc, E, H, [30]);
    expect(banc.getState().pendingFateSave, 'chemin : la mort-auto suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect(etatDuPorteur(H)).toEqual(avant);
    expect(H.fate).toBe(fate - 1);
    expect(H.dead).toBeFalsy();
  });

  it('coup à deux Critiques, létal : Blessures, Critiques, séquelles, historique et États d’avant le coup ; Destin −1', () => {
    const { banc, H, avant } = coupADeuxCritiques();
    const l0 = banc.getState().battle!.log.length;
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect(banc.getState().pendingFateSave).toBeNull();
    expect({ ...etatDuPorteur(H), fate: H.fate }).toEqual({ ...avant, fate: avant.fate - 1 });
    expect(H.dead).toBeFalsy();
    expect(banc.getState().battle!.log.slice(l0).map((e) => e.entree), 'EXACTEMENT le Point de Destin sacrifié et le Point de Chance qu’il contenait, nommés par son option (LDB 17 l.7)').toEqual([
      { sorte: 'fait', fait: { genre: 'reserve', cible: H.id, camp: 'groupe', champ: 'fate', valeur: -1, total: avant.fate - 1 }, nom: nomDe(H), source: { libelle: t('journal.destin.eviter') } },
      { sorte: 'fait', fait: { genre: 'reserve', cible: H.id, camp: 'groupe', champ: 'fortune', valeur: -1, total: avant.fate - 1 }, nom: nomDe(H), source: { libelle: t('journal.destin.eviter') } },
    ]);
  });

  it('le héros Surpris perd l’État à la tentative, et le Destin ne le lui rend pas ; le retrait est dit une fois (LDB 16 l.139 ; LDB 17 l.32)', () => {
    const { banc, H } = coupADeuxCritiques((h) => { poserLEtat(h, COND.surpris, 1, catalogueDuBanc(SANS_DEROUTE)); }, [11, 1]);
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect(hasCondition(H, COND.surpris)).toBe(false);
    expect(faitsDuJournal(banc.getState().battle!.log, 'etat').filter(({ fait }) => fait.id === COND.surpris && fait.cible === H.id).map(({ fait }) => fait))
      .toEqual([{ genre: 'etat', cible: H.id, camp: 'groupe', id: COND.surpris, valeur: -1 }]);
  });

  it('« Meurs un autre jour » (l.31 ; arbitrage #5693) : les effets du coup restent sur le porteur hors Hémorragique, 1 Blessure au moins, Destin −1', () => {
    const { banc, H, avant, apresLeCoup } = coupADeuxCritiques();
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    const { conditions, ...reste } = etatDuPorteur(H);
    const { conditions: conditionsDuCoup, ...resteDuCoup } = apresLeCoup;
    expect(reste).toEqual({ ...resteDuCoup, wounds: Math.max(1, resteDuCoup.wounds) });
    expect(conditions).toEqual(expect.arrayContaining(conditionsDuCoup.filter((c) => c.id !== COND.hemorragique)));
    expect(conditions.some((c) => c.id === COND.hemorragique)).toBe(false);
    expect(H.fate).toBe(avant.fate - 1);
    expect(H.outOfRencontre).toBe(true);
    expect(faitsDuJournal(banc.getState().battle!.log, 'presence'), 'la sortie de la rencontre, dite').toEqual([{ kind: 'information', fait: { genre: 'presence', cible: H.id, camp: 'groupe', raison: 'destin', valeur: -1 } }]);
  });
});

describe('« Comment ça a pu rater ? » en bataille : les liens du héros rétablis des deux côtés (LDB 13 l.169-171), son Avantage d’avant le coup', () => {
  it('mort-auto (LDB 16 l.113) : Engagé H↔E des deux côtés', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDeCibleInconsciente('mort-auto', SANS_DEROUTE) });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    poserLesBlessures(H, { ...H.wounds, current: 0 });
    poserLEtat(H, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    frapper(banc, E, H, [30]);
    expect(banc.getState().pendingFateSave, 'chemin : la mort-auto suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    const h = vivant(banc, H.id);
    expect(h.engagedWith, 'chemin : le héros reste Engagé').toContain(E.id);
    liensReciproques(banc, h);
  });

  it('coup à deux Critiques sur un Hémorragique, hors de combat à 0 Blessure : Engagé H↔E des deux côtés', () => {
    const { banc, H, E } = coupADeuxCritiques((h) => poserLEtat(h, COND.hemorragique, 1, catalogueDuProcessus(), { auteur: null }));
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    const h = vivant(banc, H.id);
    expect(h.engagedWith, 'chemin : le héros reste Engagé').toContain(E.id);
    liensReciproques(banc, h);
  });

  it('tenu par le Tentacule de E, le héros qui évite le coup y reste tenu par ce Tentacule (LDB 85 l.405)', () => {
    const { banc, H, E } = coupADeuxCritiques((h, e) => empoigner(e, h, 'tentacules'));
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    const h = vivant(banc, H.id);
    expect(membreDeLaPrise(vivant(banc, E.id), h)).toBe('tentacules');
    liensReciproques(banc, h);
  });

  const AVANT = 3;
  for (const [cas, poser] of [
    ['attaquant sans Renversement', () => {}],
    ['attaquant à Renversement (LDB 10)', (_h: Combatant, e: Combatant) => { e.talents = [...e.talents, { talentId: 'renversement', times: 1 }]; }],
    ['héros Porte-Bouclier paré au Bouclier (LDB 10 l.968)', (h: Combatant) => {
      h.talents = [...h.talents, { talentId: 'porte-bouclier', times: 1 }];
      h.weapons = [weaponFromItem(itemFromTrappingById('bouclier', idsDeTest, findTrappingById)!)];
    }],
  ] as const) it(`${cas} : l’Avantage d’avant le coup rendu`, () => {
    const { banc, H } = coupADeuxCritiques((h, e) => { poserLElan(h, AVANT); poser(h, e); });
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect(vivant(banc, H.id).advantage).toBe(AVANT);
  });
});

/** Six Points d'Armure à chaque Localisation : un Critique sur le héros tenu s'y suspend à l'étape Dévier/Subir (LDB 63 l.30). */
const blinde = (c: Combatant) => { c.armour = { tete: 6, brasG: 6, brasD: 6, corps: 6, jambeG: 6, jambeD: 6 }; };

/** Chaque étape de la séquence jouée en « Subir » jusqu'à la mort suspendue au Destin ; rend le nombre d'étapes
 *  Dévier/Subir `self` (Critique sec suspendu) jouées. */
function subirJusquAuDestin(banc: ReturnType<typeof ouvrirLeBanc>): number {
  let self = 0;
  for (let i = 0; i < 8 && banc.getState().pendingCascade && !banc.getState().pendingFateSave; i++) {
    tirerLesLocalisations(banc.getState);
    const p = banc.getState().pendingCascade!;
    const etape = p.participants[p.cursor];
    if (etape?.critSeverity?.mode === 'self' && etape.options) self++;
    avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir');
  }
  expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ source: 'hit' });
  return self;
}

describe('« Comment ça a pu rater ? » ne dépend pas du chemin du Critique : subi d’office ou suspendu à l’étape Dévier/Subir (LDB 17 l.32)', () => {
  for (const [cas, armer, etapesSelf] of [['nu, Critique subi d’office', () => {}, 0], ['blindé, Critique suspendu à l’étape Dévier/Subir', blinde, 1]] as const) {
    it(`${cas} : l’Avantage d’avant le coup rendu, plus celui de l’échange que H a gagné (LDB 14 l.3)`, () => {
      const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
      const { H, E } = heroFaceAUnEnnemi(banc, testScene());
      poserLElan(H, 3);
      armer(H);
      frapper(banc, E, H, [22, 5, 1, 100, 100, 100], MELEE);
      expect(subirJusquAuDestin(banc), 'chemin : étapes Dévier/Subir du Critique sec').toBe(etapesSelf);
      banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
      expect(vivant(banc, H.id).advantage).toBe(4);
      expect(banc.getState().critiquesSuspendus, 'aucune Blessure critique restée suspendue').toEqual([]);
    });
  }
});

/** Deux héros blindés, H et T, face au lanceur E (Diction instinctive : aucune Imparfaite, LDB 46 l.32). */
function deuxHerosBlindes() {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  const { H, E, T } = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel(), createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'T', seed: 2 })] }, 'enc-mutants', 'groupe');
  E.talents = [...E.talents, { talentId: 'diction-instinctive', times: 1 }];
  for (const c of [H, T!]) blinde(c);
  return { banc, H, E, T: T! };
}

/** L'Incantation critique du Sort à Dégâts de E sur `cibles` (LDB 46 l.30), chaque Critique à la Tête (01) et Décapitation (100). */
function sortCritique(banc: ReturnType<typeof ouvrirLeBanc>, E: Combatant, [cible, ...autres]: Combatant[]): void {
  imposerLesD100(...[cible, ...autres].flatMap(() => [1, 100]));
  applyCast(banc.getState, banc.setState, PASSE, E, [cible, ...autres], SORT_A_DEGATS, INCANTATION_CRITIQUE, false, 'critique');
}

describe('« Comment ça a pu rater ? » sur le Critique d’un Sort à Dégâts suspendu à l’étape Dévier/Subir (LDB 46 l.30 ; LDB 17 l.32)', () => {
  it('un héros : `eviter` rend aussi les Blessures d’avant le Sort', () => {
    const { banc, H, E } = deuxHerosBlindes();
    const avant = etatDuPorteur(H);
    sortCritique(banc, E, [H]);
    expect(vivant(banc, H.id).wounds.current, 'chemin : les Dégâts du Sort posés').toBe(avant.wounds - 3);
    expect(subirJusquAuDestin(banc), 'chemin : le Critique suspendu à l’étape Dévier/Subir').toBe(1);
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect(etatDuPorteur(vivant(banc, H.id))).toEqual(avant);
  });

  it('deux héros, deux Critiques en attente dans la même séquence : chaque `eviter` rend son propre instantané', () => {
    const { banc, H, E, T } = deuxHerosBlindes();
    poserLesBlessures(T, { ...T.wounds, current: T.wounds.current - 2 });
    const avant = { [H.id]: etatDuPorteur(H), [T.id]: etatDuPorteur(T) };
    sortCritique(banc, E, [H, T]);
    expect(banc.getState().critiquesSuspendus.map((c) => c.porteurId), 'chemin : deux Critiques suspendus').toEqual([H.id, T.id]);
    for (const c of [H, T]) {
      subirJusquAuDestin(banc);
      expect(banc.getState().pendingFateSave?.heroId).toBe(c.id);
      banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
      expect(etatDuPorteur(vivant(banc, c.id)), c.label).toEqual(avant[c.id]);
    }
    expect(banc.getState().critiquesSuspendus).toEqual([]);
  });
});

describe('« Comment ça a pu rater ? » : un lien vers un combattant tombé dans l’échange n’est pas rétabli (LDB 13 l.169-171)', () => {
  it('Engagé à E et à T, T hors de combat avant `eviter` : seul E↔H revient, aucun lien unilatéral', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    const { H, E, T } = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel()] }, 'enc-mutants', 'ennemis');
    setEngaged(H, E);
    setEngaged(H, T!);
    poserLesBlessures(H, { ...H.wounds, current: 1 });
    frapper(banc, E, H, [11, 90, 1], MELEE);
    tirerLesLocalisations(banc.getState);
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(53), () => 'subir')).toBe('deviation');
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir')).toBe('deviation');
    expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
    vivant(banc, T!.id).dead = true;
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    const h = vivant(banc, H.id);
    expect(h.engagedWith).toEqual([E.id]);
    liensReciproques(banc, h);
  });
});

describe('« Comment ça a pu rater ? » emporte les Tests que le coup a posés (LDB 17 l.32 ; LDB 18 l.53)', () => {
  const REGLES = { ...SANS_DEROUTE, 'combat-deviation-critique': false };
  /** Le héros casqué, à `pb` Blessures, face à E. */
  const casque = (pb: number, catalogue = catalogueDuBanc(REGLES)) => {
    const banc = ouvrirLeBanc({ catalogue });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    poserLInventaire(H, [{ ...itemFromTrappingById('heaume', idsDeTest, findTrappingById)!, equipped: true }]);
    recomputeLoadout(H, catalogue);
    poserLesBlessures(H, { ...H.wounds, current: pb });
    return { banc, H, E };
  };
  /** Les Tests que `id` doit encore, et les dés qui les précèdent : les dents que le coup a brisées. LDB 18 l.75 */
  const enAttente = (banc: ReturnType<typeof ouvrirLeBanc>, id: string) =>
    (banc.getState().pendingCascade?.participants ?? []).filter((x) => x.actorId === id && ['testDeclenche', 'operationsDe'].includes(x.kind) && !x.committed).map((x) => x.id);
  /** Le Destin évite, aucun Test du coup n'attend plus, puis chaque étape encore posée se joue à `de`, raté par défaut. */
  const eviterPuisDrainer = (banc: ReturnType<typeof ouvrirLeBanc>, de = 100) => {
    const id = banc.getState().pendingFateSave!.heroId;
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect(enAttente(banc, id), 'aucun Test du coup évité en attente').toEqual([]);
    draineCascade(banc.getState, 50, poseSurDeNonTombe(de));
  };
  /** Les genres des effets du coup qui attendent le choix. */
  const effetsEnAttente = (banc: ReturnType<typeof ouvrirLeBanc>) => { const p = banc.getState().pendingFateSave; return p?.source === 'hit' ? (p.effets ?? []).map((e) => e.genre) : []; };
  const relire = (banc: ReturnType<typeof ouvrirLeBanc>) => { vi.restoreAllMocks(); chargerSurLeBanc(banc, sauverLeBanc(banc)); };

  for (const relue of [false, true]) {
    it.each([69, 73, 81, 85, 89])(`sévérité %i, puis Décapitation${relue ? ', partie relue avant `eviter`' : ''} : l’état d’avant le coup`, (severite) => {
      const { banc, H, E } = casque(1);
      const avant = { ...etatDuPorteur(H), fate: H.fate };
      frapper(banc, E, H, [22, 90], MELEE);
      tirerLesLocalisations(banc.getState, 1);
      expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(severite))).toBe('deviation');
      expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100))).toBe('deviation');
      expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
      expect(enAttente(banc, H.id), 'chemin : le Test de la première Blessure critique en attente').toHaveLength(1);
      if (relue) relire(banc);
      eviterPuisDrainer(banc);
      const h = vivant(banc, H.id);
      expect({ ...etatDuPorteur(h), fate: h.fate }).toEqual({ ...avant, fate: avant.fate! - 1 });
      expect([banc.getState().pendingCascade, banc.getState().critiquesSuspendus]).toEqual([null, []]);
    });
  }

  it('le Test d’un Atout de l’arme attend le choix, puis ne se pose pas (Assommante, LDB 62 l.233)', () => {
    const { banc, H, E } = casque(1);
    const avant = etatDuPorteur(H);
    frapper(banc, E, H, [10, 90], { ...MELEE, qualities: [{ id: 'assommante' }] });
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100))).toBe('deviation');
    expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
    expect([enAttente(banc, H.id), effetsEnAttente(banc)], 'chemin : la touche attend').toEqual([[], expect.arrayContaining(['touche'])]);
    eviterPuisDrainer(banc);
    expect(etatDuPorteur(vivant(banc, H.id))).toEqual(avant);
    expect(banc.getState().critiquesSuspendus).toEqual([]);
  });

  it.each([['sans Déviation', REGLES], ['le Critique subi à sa fenêtre', SANS_DEROUTE]])('le choix de l’assaillant tenu par le MJ (Constricteur, LDB 85), dont « Renoncer » empêtre aussi : %s', (_cas, regles) => {
    const { banc, H, E } = casque(1, catalogueDuBanc(regles));
    banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }));
    E.traits = [...(E.traits ?? []), { id: 'constricteur' }];
    const avant = etatDuPorteur(H);
    frapper(banc, E, H, [10, 90], MELEE);
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir')).toBe('deviation');
    expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
    const choix = () => (banc.getState().pendingCascade?.participants ?? []).filter((x) => x.kind === 'choixDeclenche').map((x) => x.actorId);
    expect([choix(), effetsEnAttente(banc)], 'chemin : la touche attend').toEqual([[], expect.arrayContaining(['touche'])]);
    eviterPuisDrainer(banc);
    expect(etatDuPorteur(vivant(banc, H.id))).toEqual(avant);
  });

  it('le Test qu’un Sort à Dégâts pose avant son Critique létal (LDB 46 l.30)', () => {
    const { banc, H, E } = casque(6);
    E.talents = [...E.talents, { talentId: 'diction-instinctive', times: 1 }];
    const avant = etatDuPorteur(H);
    const sonne = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: COND.sonne }, value: 1 }] } };
    const sort = { ...(SORT_A_DEGATS as object), effects: { kind: 'sequence', etapes: [
      ...(SORT_A_DEGATS as { effects: { etapes: object[] } }).effects.etapes,
      { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: combatStakeRef('piege-lame-force', undefined, catalogueDuProcessus()) }, reussite: { kind: 'sequence', etapes: [] }, echec: sonne },
    ] } } as never;
    applyCast(banc.getState, banc.setState, PASSE, E, [H], sort, INCANTATION_CRITIQUE, false, 'critique');
    expect(avanceEtapeCascade(banc.getState, () => 100)).toBe('testDeclenche');
    expect(H.conditions, 'chemin : le Test du Sort joué et raté').toEqual([expect.objectContaining({ id: COND.sonne })]);
    imposerLesD100(100);
    tirerLesLocalisations(banc.getState, 1);
    if (!banc.getState().pendingFateSave) expect(avanceEtapeCascade(banc.getState, () => 100, () => 'subir')).toBe('deviation');
    expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
    eviterPuisDrainer(banc);
    expect(etatDuPorteur(vivant(banc, H.id))).toEqual(avant);
  });

  /** Tout ce que porte `c`, hors le Point de Destin dépensé et le Point de Chance qu'il contenait. LDB 17 l.7 */
  const entier = (c: Combatant) => ({ ...structuredClone(c), fate: null, fortune: null });

  describe('la Maladresse du héros sur le coup que son Destin évite ne se joue pas (LDB 14 l.36 ; LDB 17 l.32)', () => {
    const ASSOMMANTE: Weapon = { ...MELEE, qualities: [{ id: 'assommante' }] };
    const cas: [string, (H: Combatant, E: Combatant) => [Combatant, Combatant, number[], Weapon], ((E: Combatant) => Partial<Combatant>)?][] = [
      ['parade à 99', (H, E) => [E, H, [10, 99], MELEE]],
      ['parade à 99, un Test de l’Atout en attente', (H, E) => [E, H, [10, 99], ASSOMMANTE]],
      ['attaque à 99, le Critique de la défense adverse', (H, E) => [H, E, [99, 11, 100], H.weapons[0]!], (E) => ({ attackedThisRound: [E.id] })],
    ];
    for (const de of [5, 25, 45, 65, 75, 95]) it.each(cas)(`%s, Oups à ${de}`, (_cas, coup, duRound) => {
      const { banc, H, E } = casque(1);
      for (const c of [H, E]) c.weapons = [{ ...MELEE, uid: `arme-${c.id}` }];
      const avant = entier(H);
      frapper(banc, ...coup(H, E));
      for (let i = 0; i < 4 && !banc.getState().pendingFateSave; i++) avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100));
      expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
      eviterPuisDrainer(banc, de);
      expect(entier(vivant(banc, H.id))).toEqual({ ...avant, engagedWith: [E.id], meleeThisRound: [E.id], ...duRound?.(E) });
      expect(banc.getState().pendingCascade).toBeNull();
    });
  });

  it('le Test d’un autre coup reste et se joue, partie relue entre le coup et `eviter`', () => {
    const { banc, H, E } = casque(12, catalogueDeCibleInconsciente('mort-auto', REGLES));
    frapper(banc, E, H, [22, 90], MELEE);
    tirerLesLocalisations(banc.getState, 1);
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(69))).toBe('deviation');
    const [precedent, ...autres] = enAttente(banc, H.id);
    expect([!!precedent, autres], 'chemin : un seul Test, du premier coup').toEqual([true, []]);
    poserLesBlessures(H, { ...H.wounds, current: 0 });
    poserLEtat(H, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    const avant = etatDuPorteur(H);
    frapper(banc, E, H, [30]);
    expect(banc.getState().pendingFateSave, 'chemin : la mort-auto suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
    relire(banc);
    banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
    expect(etatDuPorteur(vivant(banc, H.id))).toEqual(avant);
    expect(enAttente(banc, H.id)).toEqual([precedent]);
    draineCascade(banc.getState, 50, poseSurDeNonTombe(100));
    expect(faitsDuJournal(banc.getState().battle!.log, 'etat').filter(({ fait }) => fait.id === COND.sonne).map(({ fait }) => [fait.cible, fait.valeur]), 'le Test raté a sa conséquence').toEqual([[H.id, 1]]);
    expect(banc.getState().critiquesSuspendus).toEqual([]);
  });

  it('un Test né hors d’un coup, en attente quand le coup létal tombe, reste', () => {
    // La mort-auto d'un Inconscient se joue sans étape : le coup létal devance le Test en attente.
    const { banc, H, E } = casque(0, catalogueDeCibleInconsciente('mort-auto', REGLES));
    const { getState: get, setState: set } = banc;
    fireTriggers(get, E, 'onHit', { victim: H, weapon: { ...MELEE, qualities: [{ id: 'assommante' }] }, location: 'tete', set });
    const [ancien] = enAttente(banc, H.id);
    poserLEtat(H, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    frapper(banc, E, H, [30]);
    expect(get().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
    expect(enAttente(banc, H.id), 'chemin : le Test ancien encore en attente').toContain(ancien);
    get().fenetreChoisir('destin', 'issue', 'eviter');
    expect([!!ancien, enAttente(banc, H.id)]).toEqual([true, [ancien]]);
  });

  it('joué, le Test d’un coup survécu ne reste pas suspendu', () => {
    const { banc, H, E } = casque(12);
    frapper(banc, E, H, [22, 90], MELEE);
    tirerLesLocalisations(banc.getState, 1);
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(81))).toBe('deviation');
    expect(banc.getState().critiquesSuspendus.map((c) => c.etapeId), 'chemin : suspendu à son coup').toEqual(enAttente(banc, H.id));
    draineCascade(banc.getState, 50, poseSurDeNonTombe(100));
    expect(banc.getState().critiquesSuspendus).toEqual([]);
  });
});

describe('« Comment ça a pu rater ? » emporte la Corruption que le coup doit encore (LDB 17 l.32 ; LDB 19 l.29, l.70)', () => {
  const REGLES = { ...SANS_DEROUTE, 'combat-deviation-critique': false };
  const MALEPIERRE = { ...MELEE, qualities: [{ id: 'malepierre' }] };
  /** Le héros à 1 Blessure, face à E. */
  const duel = (catalogue = catalogueDuBanc(REGLES)) => {
    const banc = ouvrirLeBanc({ catalogue });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    poserLesBlessures(H, { ...H.wounds, current: 1 });
    return { banc, H, E };
  };
  type LeBanc = ReturnType<typeof ouvrirLeBanc>;
  /** Le niveau de chaque Exposition due, le slot puis la file ; `seuil` pour un Test de seuil. */
  const dues = ({ getState }: LeBanc) => corruptionsDues(getState()).flatMap((p) => (p ? [[p.heroId, p.niveau ?? 'seuil']] : []));
  const exposer = (banc: LeBanc, h: Combatant, level: 'moderee' | 'majeure') => crochetsDeCorruption(banc.getState, banc.setState).onCorruptionExposure(h, { niveau: level, auteurId: null }, 'physique', undefined, []);
  /** Le coup létal de E, la mort suspendue au Destin. */
  const coupLetal = (banc: LeBanc, H: Combatant, E: Combatant, arme: Weapon = MALEPIERRE) => {
    frapper(banc, E, H, [10, 90], arme);
    avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100));
    expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
  };
  const eviter = (banc: LeBanc) => banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
  /** La mort-auto de H Inconscient, suspendue au Destin sans aucune étape : les Expositions dues attendent encore. */
  const mortSansEtape = (banc: LeBanc, H: Combatant, E: Combatant) => {
    poserLesBlessures(H, { ...H.wounds, current: 0 });
    poserLEtat(H, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    frapper(banc, E, H, [30], MALEPIERRE);
    expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
  };

  for (const relue of [false, true]) {
    it(`l’Exposition du coup létal, seule due${relue ? ', partie relue avant `eviter`' : ''}`, () => {
      const { banc, H, E } = duel();
      const avant = { ...etatDuPorteur(H), corruption: H.corruption };
      coupLetal(banc, H, E);
      expect(dues(banc), 'elle attend le choix').toEqual([]);
      if (relue) { vi.restoreAllMocks(); chargerSurLeBanc(banc, sauverLeBanc(banc)); }
      eviter(banc);
      expect(dues(banc)).toEqual([]);
      const h = vivant(banc, H.id);
      expect({ ...etatDuPorteur(h), corruption: h.corruption }).toEqual(avant);
    });

    it(`les Expositions d’avant le coup restent dans leur ordre${relue ? ', partie relue avant `eviter`' : ''}`, () => {
      const { banc, H, E } = duel(catalogueDeCibleInconsciente('mort-auto', REGLES));
      exposer(banc, H, 'majeure');
      exposer(banc, H, 'moderee');
      mortSansEtape(banc, H, E);
      if (relue) { vi.restoreAllMocks(); chargerSurLeBanc(banc, sauverLeBanc(banc)); }
      eviter(banc);
      expect(dues(banc)).toEqual([[H.id, 'majeure'], [H.id, 'moderee']]);
    });
  }

  it('l’Exposition née hors du coup pendant le choix reste', () => {
    const { banc, H, E } = duel();
    coupLetal(banc, H, E);
    exposer(banc, H, 'majeure');
    eviter(banc);
    expect([corruptionDue(banc.getState())?.niveau, corruptionsDues(banc.getState()).slice(1)]).toEqual(['majeure', []]);
  });

  it('l’Exposition d’un coup précédent et celle d’un autre porteur restent', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDeCibleInconsciente('mort-auto', REGLES) });
    const { H, E, T } = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel(), createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'T', seed: 2 })] }, 'enc-mutants', 'groupe');
    poserLesBlessures(H, { ...H.wounds, current: 12 });
    const dUnAutreCoup = [[T!.id, 'mineure'], [H.id, 'mineure']];
    frapper(banc, E, T!, [10, 90], MALEPIERRE);
    frapper(banc, E, H, [13, 90], MALEPIERRE);
    expect([banc.getState().pendingFateSave, dues(banc)], 'chemin : deux coups survécus').toEqual([null, dUnAutreCoup]);
    mortSansEtape(banc, vivant(banc, H.id), E);
    eviter(banc);
    expect(dues(banc)).toEqual(dUnAutreCoup);
  });

  it.each([['eviter', false], ['survivre', true]] as const)('l’Exposition que le coup impose à un voisin de sa victime : %s', (issue, due) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(REGLES) });
    const { H, E, T } = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel(), createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'T', seed: 2 })] }, 'enc-mutants', 'groupe');
    poserLesBlessures(H, { ...H.wounds, current: 1 });
    const effet = { trigger: 'onHit', on: { near: 'victime', radiusM: 100, centreCompris: true }, flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] } } };
    coupLetal(banc, H, E, { ...MELEE, onHitEffects: [effet] } as Weapon);
    banc.getState().fenetreChoisir('destin', 'issue', issue);
    expect(dues(banc).some(([id]) => id === T!.id)).toBe(due);
  });

  /** Un coup de E qui ne laisse que son Exposition (Vomi corrupteur, arme Inoffensive, armure). */
  const coupSansTrace = (banc: LeBanc, E: Combatant, cible: Combatant) => {
    if (!E.traits?.some((x) => x.id === 'vomi-corrupteur')) E.traits = [...(E.traits ?? []), { id: 'vomi-corrupteur' }];
    const avant = etatDuPorteur(cible);
    frapper(banc, E, cible, [10, 90], { ...MELEE, damage: { flat: 0 }, qualities: [{ id: 'inoffensive' }] } as Weapon);
    expect([etatDuPorteur(cible), dues(banc).slice(-1)[0]], 'chemin : aucune trace que son Exposition').toEqual([avant, [cible.id, 'moderee']]);
  };

  for (const [voie, porter] of [
    ['une touche', (banc, H, E) => frapper(banc, E, H, [10, 90], { ...MELEE, damage: { flat: 30 } } as Weapon)],
    ['un Sort', (banc, H, E) => sortCritique(banc, E, [H])],
  ] as [string, (banc: LeBanc, H: Combatant, E: Combatant) => void][]) {
    it(`l’Exposition d’un premier coup sans trace reste, le second, ${voie}, évité ; celle d’un autre porteur aussi`, () => {
      const { banc, H, E, T } = deuxHerosBlindes();
      coupSansTrace(banc, E, T);
      coupSansTrace(banc, E, H);
      expect(dues(banc), 'chemin : une Exposition par héros, chacune à son coup').toEqual([[T.id, 'moderee'], [H.id, 'moderee']]);
      porter(banc, H, E);
      subirJusquAuDestin(banc);
      expect(banc.getState().pendingFateSave, 'chemin : la mort du second coup').toMatchObject({ heroId: H.id });
      eviter(banc);
      expect(dues(banc)).toEqual([[T.id, 'moderee'], [H.id, 'moderee']]);
    });
  }

  it('l’Exposition que l’attaquant doit d’un coup sans trace reste quand il évite le Critique de la défense (LDB 13 l.183)', () => {
    const { banc, H, E } = deuxHerosBlindes();
    H.weapons = [MELEE];
    applyAttackResult(banc.getState, banc.setState, H, E, MELEE, { hit: false, attackerRoll: 90, netSL: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST }, { suite: { passe: PASSE } });
    coupSansTrace(banc, E, H);
    imposerLesD100(1, 100);
    applyAttackResult(banc.getState, banc.setState, H, E, MELEE, {
      hit: false, attackerRoll: 90, netSL: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST, parryWeapon: { ...MELEE, uid: 'parade' } as Weapon,
      defenderDetail: { roll: 11, target: 60, sl: drFixe(5), success: true, mode: 'parade' },
    } as never, { suite: { passe: PASSE } });
    subirJusquAuDestin(banc);
    expect(banc.getState().pendingFateSave, 'chemin : le Critique de la défense').toMatchObject({ heroId: H.id });
    eviter(banc);
    expect(dues(banc)).toEqual([[H.id, 'moderee']]);
  });

  /** L'Incantation critique d'un Sort à Dégâts de E qui expose aussi H, son Critique suspendu à l'étape Dévier/Subir. */
  const sortQuiExpose = (banc: LeBanc, E: Combatant, H: Combatant) => {
    const sort = { ...(SORT_A_DEGATS as object), effects: { kind: 'sequence', etapes: [
      ...(SORT_A_DEGATS as { effects: { etapes: object[] } }).effects.etapes,
      { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] } },
    ] } } as never;
    imposerLesD100(1, 100);
    applyCast(banc.getState, banc.setState, PASSE, E, [H], sort, INCANTATION_CRITIQUE, false, 'critique');
  };

  for (const entreDeux of [false, true]) {
    it(`l’Exposition posée avant le choix Dévier/Subir tombe avec le coup${entreDeux ? ', un autre coup venu avant le choix' : ''}`, () => {
      const { banc, H, E } = deuxHerosBlindes();
      sortQuiExpose(banc, E, H);
      expect([dues(banc), banc.getState().critiquesSuspendus.length], 'chemin : l’Exposition due avant le choix').toEqual([[[H.id, 'mineure']], 2]);
      if (entreDeux) applyAttackResult(banc.getState, banc.setState, E, H, MELEE, { hit: false, attackerRoll: 90, netSL: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST }, { suite: { passe: PASSE } });
      expect(subirJusquAuDestin(banc), 'chemin : le Critique suspendu à l’étape Dévier/Subir').toBe(1);
      eviter(banc);
      expect(dues(banc)).toEqual([]);
    });
  }

  it.each([['eviter', [], 20], ['survivre', ['seuil'], 21]] as const)('le Test de seuil que le coup ouvre (LDB 19 l.70) : %s', (issue, niveaux, corruption) => {
    const { banc, H, E } = duel();
    H.corruption = 20;
    const op = { trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruption', amount: 1 }] } } };
    coupLetal(banc, H, E, { ...MELEE, onHitEffects: [op] } as Weapon);
    banc.getState().fenetreChoisir('destin', 'issue', issue);
    expect([dues(banc), vivant(banc, H.id).corruption]).toEqual([niveaux.map((n) => [H.id, n]), corruption]);
  });

  it('« Meurs un autre jour » (l.31) : l’Exposition du coup subi reste due', () => {
    const { banc, H, E } = duel();
    coupLetal(banc, H, E);
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    expect(dues(banc)).toEqual([[H.id, 'mineure']]);
  });
});
