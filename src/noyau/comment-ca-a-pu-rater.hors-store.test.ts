/**
 * « Comment ça a pu rater ? » (LDB 17 l.32) : le coup nié ne laisse rien sur le porteur — Blessures, Blessures
 * critiques, séquelles, historique des Critiques, États —, le Point de Destin reste dépensé ; « Meurs un autre jour »
 * (l.31) garde les effets du coup hors Hémorragique. #3988 ; #5693
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLElan } from '../engine/elan';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueDeCibleInconsciente, frapper, horsBataille } from './coupHorsBataille.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE } from './banc.testkit';
import { draineCascade, avanceEtapeCascade, poseSurDeNonTombe, tirerLesLocalisations } from './cascade.testkit';
import { faitsDuJournal } from './combatLog.testkit';
import { heroDuDuel, heroFaceAUnEnnemi, INCANTATION_CRITIQUE, MELEE, ouvrirLeDuel, SORT_A_DEGATS } from './combatDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { applyCast } from './combatFlow';
import { createHero } from '../engine/character';
import { setEngaged } from '../engine/engagement';
import { empoigner, membreDeLaPrise } from '../engine/grapple';
import { testScene } from '../scenes/test-fixture';
import { COND, hasCondition, poserLEtat } from '../engine/conditions';
import type { Combatant } from '../engine/types';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, weaponFromItem } from '../engine/items';
import { findTrappingById } from '../data';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';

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
  H.wounds.current = 1;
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
    H.wounds.current = 0;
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
    expect(banc.getState().battle!.log.slice(l0).map((e) => e.entree), 'EXACTEMENT le Point de Destin sacrifié, nommé par son option').toEqual([
      { sorte: 'fait', fait: { genre: 'reserve', cible: H.id, camp: 'groupe', champ: 'fate', valeur: -1, total: avant.fate - 1 }, nom: nomDe(H), source: { libelle: t('journal.destin.eviter') } },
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
    H.wounds.current = 0;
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
    ['héros Porte-Bouclier paré au Bouclier (LDB 10 l.972)', (h: Combatant) => {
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
    if (p.participants[p.cursor]?.deviation?.mode === 'self') self++;
    avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir');
  }
  expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ source: 'hit' });
  return self;
}

describe('« Comment ça a pu rater ? » ne dépend pas du chemin du Critique : subi d’office ou suspendu à l’étape Dévier/Subir (LDB 17 l.32)', () => {
  for (const [cas, armer, etapesSelf] of [['nu, Critique subi d’office', () => {}, 0], ['blindé, Critique suspendu à l’étape Dévier/Subir', blinde, 1]] as const) {
    it(`${cas} : l’Avantage d’avant le coup rendu`, () => {
      const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
      const { H, E } = heroFaceAUnEnnemi(banc, testScene());
      poserLElan(H, 3);
      armer(H);
      frapper(banc, E, H, [22, 5, 1, 100, 100, 100], MELEE);
      expect(subirJusquAuDestin(banc), 'chemin : étapes Dévier/Subir du Critique sec').toBe(etapesSelf);
      banc.getState().fenetreChoisir('destin', 'issue', 'eviter');
      expect(vivant(banc, H.id).advantage).toBe(3);
      expect(banc.getState().critiquesSuspendus, 'aucune Blessure critique restée suspendue').toEqual([]);
    });
  }
});

/** Deux héros blindés, H et T, face au lanceur E (Diction instinctive : aucune Imparfaite, LDB 46 l.32). */
function deuxHerosBlindes() {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  const { H, E, T } = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel(), createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'T', seed: 2 })] }, 'enc-mutants', 'heros');
  E.talents = [...E.talents, { talentId: 'diction-instinctive', times: 1 }];
  for (const c of [H, T!]) blinde(c);
  return { banc, H, E, T: T! };
}

/** L'Incantation critique du Sort à Dégâts de E sur `cibles` (LDB 46 l.30), chaque Critique à la Tête (01) et Décapitation (100). */
function sortCritique(banc: ReturnType<typeof ouvrirLeBanc>, E: Combatant, [cible, ...autres]: Combatant[]): void {
  imposerLesD100(...[cible, ...autres].flatMap(() => [1, 100]));
  applyCast(banc.getState, banc.setState, E, [cible, ...autres], SORT_A_DEGATS, INCANTATION_CRITIQUE, false, 'critique');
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
    T.wounds.current -= 2;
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
    const { H, E, T } = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel()] }, 'enc-mutants', 'ennemi');
    setEngaged(H, E);
    setEngaged(H, T!);
    H.wounds.current = 1;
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
