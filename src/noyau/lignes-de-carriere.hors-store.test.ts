/** Les lignes de carrière d'un héros : cinq niveaux, une carrière qui en prolonge une autre, un niveau alternatif. LDB 07 l.111-148 ;
 *  LDB 23 l.33 ; EDO 79 l.15 ; #7492 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { contexteDeChangement } from './depenseDePx';
import { designationDeCompetence } from './progressionDuHeros';
import { devisDeCloture } from './verdictsDInterlude/cloture';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { lignesDeTest } from '../data/carriereDeTest.testkit';
import { ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import { changeCareer, contexteDeCarriere, niveauAcheve, type AdvanceResult } from '../engine/advancement';
import { entrainementOptions, learnableTalents } from '../engine/apprentissage';
import { competenceDeGain, designateSlot, designationsFor, parseRefKey, refKey } from '../engine/careerSlots';
import { createHero } from '../engine/character';
import { combattantDeTest, profilDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';
import { heroDeFiche, type FicheDeHeros } from '../engine/heroDeFiche';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { porterAuParcours, refusDuParcours, type ParcoursDeCarriere } from '../engine/pnjDeCarriere';
import { perdreUnStanding, statutTenu } from '../engine/social';
import { CHAR_KEYS, type Combatant } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { sourceDeLaGraine } from './rollSeam';

const { etude, suite, autre, variante, livre } = lignesDeTest();
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const sk = (nom: string) => ({ id: `ligne-${nom}` });
const auChoix = (...noms: string[]) => ({ of: noms.map(sk) });
const NOYAU = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

/** Les Compétences et le Talent de chaque niveau ; `variante` et le niveau 2 qu'elle remplace offrent le même choix. */
const CONTENU: Record<string, { skills?: object[]; gain?: object; talents?: object[] }> = {
  [`${etude}-1`]: { skills: [...NOYAU.map(sk), auChoix('h', 'i')], gain: sk('a') },
  [`${etude}-2`]: { skills: [auChoix('j', 'k')] },
  [`${etude}-3`]: { skills: [auChoix('l', 'm')] },
  [`${suite}-3`]: { skills: [auChoix('n', 'o'), sk('p')], gain: sk('p') },
  [`${suite}-4`]: { skills: [sk('q')] },
  [`${suite}-5`]: { talents: [{ of: [{ id: `ligne-talent-${suite}-5` }, { id: `ligne-talent-${autre}-1` }] }] },
  [variante]: { skills: [auChoix('j', 'k')] },
};
const NOMS = 'abcdefghijklmnopq'.split('');
const niveaux = livre['careerLevels.json'];
const talentDe = (niveau: string) => `ligne-talent-${niveau}`;
const CAT = catalogueAvec({
  'careers.json': livre['careers.json'].map((c) => ({ ...c, ...(c.id === suite ? { races: ['humain'] } : {}) })),
  'careerLevels.json': niveaux.map((n) => ({
    ...n, skills: [], talents: [{ id: talentDe(n.id) }], ...CONTENU[n.id], ...(n.id === `${suite}-3` ? { augmentationsDeCaracteristique: 5 } : {}),
  })),
  'skills.json': NOMS.map((n) => ({ id: `ligne-${n}`, type: 'skills', label: `Compétence ${n}`, characteristic: 'intelligence', acces: 'base', specs: [], source: SOURCE })),
  'talents.json': niveaux.map((n) => ({ id: talentDe(n.id), type: 'talents', label: talentDe(n.id), max: 1, test: null, specs: [], source: SOURCE })),
} as never);

const HUMAIN = 'humains-reiklander';
/** Un héros aux Caractéristiques à `carac` Augmentations, aux Compétences `noms` à `comp`, riche et tenant chaque Talent. */
const heros = (career: string, careerLevel: number, carac: number, comp: number, noms: readonly string[] = [...NOYAU, 'h'], over: SurchargeDeCombattant = {}): Combatant =>
  combattantDeTest({
    species: HUMAIN, career, careerLevel, xp: 5000, charAdvances: tableTotale(CHAR_KEYS, () => carac),
    skills: noms.map((n) => ({ id: `ligne-${n}`, characteristic: 'intelligence' as const, advances: comp })),
    talents: niveaux.map((n) => ({ talentId: talentDe(n.id), times: 1 })), ...over,
  });

const changer = (h: Combatant, career: string, level: number, alternatif?: string): AdvanceResult => {
  const completed = niveauAcheve(h, h.career ?? '', h.careerLevel ?? 1, CAT);
  return changeCareer(h, career, level, contexteDeChangement(h, career, level, completed, CAT, alternatif), CAT, alternatif);
};
const contexte = (h: Combatant) => contexteDeCarriere(h, h.career!, h.careerLevel!, CAT);
/** Désigne `ligne-<nom>` au premier emplacement de `h` qui l'offre. */
const designer = (h: Combatant, nom: string) => {
  const { skillSlots } = contexte(h);
  const slot = skillSlots.filter((s) => s.needsChoice && s.options.some((o) => o.optionId === sk(nom).id)).pop()!;
  expect(designateSlot(h, h.career!, slot, sk(nom).id, undefined, skillSlots, CAT)).toEqual({ ok: true });
};
const joue = (banc: ReturnType<typeof ouvrirLeBanc>) => devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).retrogradations.map((r) => r.niveau);

describe('une carrière à cinq niveaux', () => {
  it('se crée au niveau 5, chaque niveau déclaré en dessous achevé', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: HUMAIN, careerId: etude, label: 'Recrue', seed: 3, careerLevel: 5 }, CAT);
    expect([1, 2, 3, 4, 5].map((n) => niveauAcheve(h, etude, n, CAT))).toEqual([true, true, true, true, false]);
  });

  it('passe de 4 à 5 au coût du passage, et s’achève à 25 Augmentations', () => {
    const h = heros(etude, 4, 20, 20);
    designer(h, 'h');
    expect(changer(h, etude, 5)).toEqual({ ok: true, cost: 100 });
    expect([h.careerLevel, niveauAcheve(h, etude, 5, CAT)]).toEqual([5, false]);
    const fini = heros(etude, 5, 25, 25, undefined, { careerSlotChoices: h.careerSlotChoices });
    expect(niveauAcheve(fini, etude, 5, CAT)).toBe(true);
  });
});

describe('une carrière qui en prolonge une autre', () => {
  const EXIGE = { motif: 'carriereAProlonger', carriere: { id: etude }, niveau: 2 };

  it('n’est jamais celle d’une création', () => {
    expect(() => createHero({ idNeuf: idsDeTest, speciesId: HUMAIN, careerId: suite, label: 'Recrue', seed: 3, careerLevel: 3 }, CAT)).toThrow(/Niveau 1 absent/);
  });

  it('se refuse, carrière et rang nommés, à qui n’a pas achevé le rang ou n’est jamais entré dans la carrière prolongée', () => {
    expect(changer(heros(autre, 4, 50, 50), suite, 3)).toMatchObject({ ok: false, reason: EXIGE });
    expect(changer(heros(etude, 1, 50, 50), suite, 3)).toMatchObject({ ok: false, reason: EXIGE });
    expect(changer(heros(etude, 2, 9, 10), suite, 3)).toMatchObject({ ok: false, reason: EXIGE });
  });

  /** Entré dans `suite` depuis le niveau 2 achevé de `etude`, ses emplacements désignés. */
  const entre = (): Combatant => {
    const h = heros(etude, 2, 10, 10);
    designer(h, 'h');
    expect(changer(h, suite, 3)).toEqual({ ok: true, cost: 100 });
    return h;
  };

  it('s’ouvre au premier niveau depuis le rang achevé, même depuis une troisième carrière', () => {
    expect(entre()).toMatchObject({ career: suite, careerLevel: 3, careerHistory: { [etude]: 2, [suite]: 3 } });
    const detour = heros(autre, 1, 10, 10, undefined, { careerHistory: { [etude]: 2, [autre]: 1 }, careerSlotChoices: entre().careerSlotChoices });
    expect(changer(detour, suite, 3).ok).toBe(true);
    expect(changer(heros(etude, 2, 10, 10, undefined, { careerSlotChoices: entre().careerSlotChoices }), suite, 4)).toMatchObject({ ok: false, reason: { motif: 'newCareerFirstLevel' } });
  });

  it('garde de carrière les Compétences prolongées et leurs désignations, ni Caractéristique ni Talent', () => {
    const h = entre();
    const ctx = contexte(h);
    expect(ctx.skillSlots.map((s) => s.niveau)).toEqual([...Array<number>(8).fill(1), 2, 3, 3]);
    expect(Object.values(ctx.designations)).toEqual(['ligne-h']);
    expect(ctx.careerChars).toEqual(niveaux.find((n) => n.id === `${suite}-3`)!.characteristics);
    expect(ctx.talentSlots.map((s) => s.options[0].optionId)).toEqual([talentDe(`${suite}-3`)]);
    const offerts = entrainementOptions(h, CAT).map((o) => o.id);
    expect(['ligne-a', 'ligne-j', 'ligne-l'].map((id) => offerts.includes(id))).toEqual([false, false, true]);
  });

  it('écrit la désignation d’un emplacement prolongé sous la carrière courante, sans recopier les autres', () => {
    const h = entre();
    const r = designationDeCompetence({ ...h, careerSlotChoices: h.careerSlotChoices }, 2, sk('j'), CAT);
    expect('refus' in r).toBe(false);
    const ecrit = (r as { heros: Combatant }).heros;
    expect(Object.values(ecrit.careerSlotChoices![suite])).toEqual(['ligne-j']);
    expect(Object.values(designationsFor(ecrit, suite, CAT)).sort()).toEqual(['ligne-h', 'ligne-j']);
    expect(Object.values(designationsFor(ecrit, etude, CAT))).toEqual(['ligne-h']);
  });

  it('s’achève au rang 3 à 5 Augmentations de Caractéristique et 15 de Compétence', () => {
    const { careerSlotChoices } = entre();
    const acheve = (carac: number, comp: number) => niveauAcheve(heros(suite, 3, carac, comp, undefined, { careerSlotChoices }), suite, 3, CAT);
    expect([acheve(5, 15), acheve(4, 15), acheve(5, 14)]).toEqual([true, false, false]);
    expect(niveauAcheve(heros(suite, 4, 19, 20, undefined, { careerSlotChoices }), suite, 4, CAT), 'le rang 4 : 5 par rang').toBe(false);
  });

  it('remonte à son premier niveau, au coût du passage, qui est tombé dessous', () => {
    expect(changer(heros(suite, 2, 0, 0, undefined, { careerHistory: { [etude]: 2, [suite]: 3 } }), suite, 3)).toEqual({ ok: true, cost: 100 });
    for (const progression of [undefined, '5e'] as const) expect(changer(heros(etude, 0, 0, 0, undefined, { progression }), etude, 1), progression).toEqual({ ok: true, cost: 100 });
  });

  it('exige le rang achevé même de qui est allé plus haut', () => {
    const plusHaut = (augmentations: number) => {
      const h = heros(etude, 4, augmentations, augmentations);
      designer(h, 'h');
      return changer(h, suite, 3);
    };
    expect(plusHaut(9)).toMatchObject({ ok: false, reason: EXIGE });
    expect(plusHaut(10).ok).toBe(true);
  });

  it('gagne par la Compétence de gain de son premier niveau, et ne descend pas dessous', () => {
    expect(competenceDeGain({ career: suite }, CAT)?.options[0].optionId).toBe('ligne-p');
    expect(changer(heros(suite, 3, 50, 50), suite, 2)).toMatchObject({ ok: false, reason: { motif: 'unknownLevel' } });
  });
});

describe('un niveau alternatif', () => {
  const nain = (rang: number, augmentations = 10) => {
    const h = heros(etude, rang, augmentations, augmentations, undefined, { species: 'nains', careerHistory: { [etude]: rang } });
    designer(h, 'h');
    return h;
  };

  it('se refuse à un autre peuple, l’alternatif d’un autre rang aussi', () => {
    const humain = heros(etude, 1, 10, 10);
    designer(humain, 'h');
    expect(changer(humain, etude, 2, variante)).toMatchObject({ ok: false, reason: { motif: 'niveauFerme' } });
    expect(changer(nain(2), etude, 3, variante)).toMatchObject({ ok: false, reason: { motif: 'unknownLevel' } });
  });

  it('laisse à son niveau l’offrande faite, qu’un autre niveau efface', () => {
    const offrandes = [[2, variante], [3, undefined]] as const;
    expect(offrandes.map(([rang, alternatif]) => {
      const h = Object.assign(nain(2), { offrandeAuNiveau: true as const });
      expect(changer(h, etude, rang, alternatif).ok).toBe(true);
      return h.offrandeAuNiveau;
    })).toEqual([true, undefined]);
  });

  it('se prend au même rang, niveau courant achevé, au coût du passage ; on y revient ; l’entrée tenue se refuse', () => {
    expect(changer(nain(2, 9), etude, 2, variante)).toMatchObject({ ok: false, cost: 100, reason: { motif: 'levelNotCompleted' } });
    const h = nain(2);
    expect(changer(h, etude, 2)).toMatchObject({ ok: false, reason: { motif: 'sameLevel' } });
    expect(changer(h, etude, 2, variante)).toEqual({ ok: true, cost: 100 });
    expect([h.niveauxPris, statutTenu(h, CAT)]).toEqual([{ [etude]: [`${etude}-2`, variante] }, { tier: 'argent', standing: 1 }]);
    expect(evalCondition({ kind: 'status', atLeast: { tier: 'argent', standing: 1 } }, { flags: {}, gameTime: 0, party: [h] }, CAT)).toBe(true);
    expect(changer(h, etude, 2, variante)).toMatchObject({ ok: false, reason: { motif: 'sameLevel' } });
    expect(changer(h, etude, 2)).toEqual({ ok: true, cost: 100 });
    expect([h.niveauxPris, statutTenu(h, CAT)]).toEqual([{ [etude]: [variante, `${etude}-2`] }, { tier: 'bronze', standing: 2 }]);
  });

  it('pris d’emblée, il tient seul son rang ; le niveau d’origine se prend ensuite', () => {
    const h = nain(1);
    expect(changer(h, etude, 2, variante)).toEqual({ ok: true, cost: 100 });
    expect(h.niveauxPris).toEqual({ [etude]: [variante] });
    expect(ligneDuHeros(h, etude, CAT).map((l) => l.id)).toEqual([`${etude}-1`, variante, `${etude}-3`, `${etude}-4`, `${etude}-5`]);
    expect(contexte(h).talentSlots.map((s) => s.options[0].optionId)).toEqual([talentDe(variante)]);
    expect(learnableTalents({ ...h, talents: [] }, CAT).map((t) => t.id)).not.toContain(talentDe(variante));
    expect(changer(h, etude, 2)).toEqual({ ok: true, cost: 100 });
    expect(h.niveauxPris).toEqual({ [etude]: [variante, `${etude}-2`] });
  });

  it('un passage sans alternatif n’écrit rien', () => {
    const h = nain(1);
    expect(changer(h, etude, 2).ok).toBe(true);
    expect(h.niveauxPris).toBeUndefined();
  });

  it('désigne ses emplacements à part de ceux du niveau remplacé', () => {
    const h = nain(2);
    designer(h, 'j');
    expect(changer(h, etude, 2, variante).ok).toBe(true);
    const libres = contexte(h).skillSlots.filter((s) => s.niveau === 2 && !contexte(h).designations[s.key]);
    expect(libres).toHaveLength(1);
    expect(designateSlot(h, etude, libres[0], 'ligne-k', undefined, contexte(h).skillSlots, CAT)).toEqual({ ok: true });
    expect(Object.values(designationsFor(h, etude, CAT)).map((k) => parseRefKey(k).id).sort()).toEqual(['ligne-h', 'ligne-j', 'ligne-k']);
  });
});

describe('statut et rétrogradation', () => {
  it('un rang sous le premier niveau se lit au premier niveau ; l’entrée d’une carrière aussi', () => {
    expect(statutTenu({ career: suite }, CAT)).toEqual({ tier: 'bronze', standing: 3 });
    expect(statutTenu({ career: suite, careerLevel: 5 }, CAT)).toEqual({ tier: 'bronze', standing: 5 });
    const entree = (standing: number) => evalCondition({ kind: 'status', carriere: 'entree', atLeast: { tier: 'bronze', standing } }, { flags: {}, gameTime: 0, party: [combattantDeTest({ career: suite, careerLevel: 5 })] }, CAT);
    expect([entree(3), entree(4)]).toEqual([true, false]);
  });

  it('perdre ses Standings ne descend pas sous le premier niveau', () => {
    const perdu = (careerLevel: number) => {
      const h = combattantDeTest({ career: suite, careerLevel });
      let niveau: number | null = null;
      while (niveau === null) niveau = perdreUnStanding(h, 'Devoirs', CAT);
      return niveau;
    };
    expect([perdu(4), perdu(3)]).toEqual([3, 3]);
  });

  it('sans Revenus, les deux derniers niveaux déclarés redescendent d’un, jamais sous le premier', () => {
    const redescendus = (career: string, rangs: number[]) => rangs.map((careerLevel) => {
      const banc = ouvrirLeBanc({ graine: 7, catalogue: CAT, etat: { party: [combattantDeTest({ id: 'h', camp: 'groupe', species: HUMAIN, career, careerLevel })] } });
      banc.actions.ouvrirLInterlude(2);
      return joue(banc);
    });
    expect(redescendus(etude, [3, 4, 5])).toEqual([[], [3], [4]]);
    expect(redescendus(suite, [3, 4, 5])).toEqual([[], [3], [4]]);
    expect(redescendus(autre, [2, 3, 4])).toEqual([[], [2], [3]]);
  });
});

describe('PNJ et fiche dans les deux carrières', () => {
  const PARCOURS: ParcoursDeCarriere = { carrieres: { [etude]: 2, [suite]: 4 }, competencesDeCarriere: { [etude]: [sk('h'), sk('j')], [suite]: [sk('n')] } };

  it('le PNJ reçoit +5 par niveau atteint, les Compétences prolongées depuis le premier niveau de la seconde', () => {
    const c = combattantDeTest({ id: 'pnj' });
    porterAuParcours(c, PARCOURS, sourceDeLaGraine, CAT);
    const avances = (n: string) => c.skills.find((s) => s.id === `ligne-${n}`)?.advances;
    expect(['a', 'h', 'j', 'n', 'p', 'q', 'l'].map(avances)).toEqual([20, 20, 15, 10, 10, 5, undefined]);
    // CC : première marque des deux carrières ; Agilité : hors des niveaux atteints de `etude`.
    expect([c.charAdvances?.[CHAR_KEYS[0]], c.charAdvances?.[CHAR_KEYS[4]]]).toEqual([20, 10]);
    expect([c.career, c.careerLevel]).toEqual([suite, 4]);
  });

  it('le parcours se refuse si la carrière prolongée n’est pas avant elle à son rang', () => {
    const refus = (carrieres: Record<string, number>) => refusDuParcours({ carrieres }, { size: 'moyenne' }, CAT);
    const EXIGE = { motif: 'parcoursCarriereAProlonger', carriere: suite, prolongee: etude, niveau: 2 };
    expect([refus({ [suite]: 3 }), refus({ [etude]: 1, [suite]: 3 }), refus({ [suite]: 3, [etude]: 2 })]).toEqual([EXIGE, EXIGE, EXIGE]);
    expect(refus({ [etude]: 2, [suite]: 3 })).toBeUndefined();
  });

  it('la fiche désigne chaque emplacement une fois, au rang de son niveau', () => {
    const fiche: FicheDeHeros = {
      speciesId: HUMAIN, parcours: { carrieres: { [etude]: 2, [suite]: 5 } }, id: 'fiche-de-ligne', label: 'Fiche', initiales: profilDeTest(), charAdvances: {},
      skills: ['a', 'h', 'j', 'n'].map((n) => ({ ...sk(n), advances: 10 })), talents: [{ id: talentDe(`${suite}-5`), times: 1 }], trappings: [], spells: [], fate: 1, resilience: 1,
    };
    const h = heroDeFiche(fiche, idsDeTest, CAT);
    expect(Object.fromEntries(Object.entries(h.careerSlotChoices!).map(([c, d]) => [c, Object.values(d)]))).toEqual({ [etude]: ['ligne-h', 'ligne-j'], [suite]: ['ligne-n', talentDe(`${suite}-5`)] });
    expect(Object.values(designationsFor(h, suite, CAT))).toEqual([...['h', 'j', 'n'].map((n) => refKey(`ligne-${n}`)), talentDe(`${suite}-5`)]);
  });
});
