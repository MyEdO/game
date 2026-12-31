/** Les entrées de Niveau en jeu, par la vue d'avancement et les verbes du noyau : un alternatif et le niveau qu'il remplace, l'entrée
 *  dans une carrière qui en prolonge une autre, le plan automatique. LDB 07 l.111-148 ; LDB 23 l.139 ; CRB 048 l.45 ; #7492 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { humanizeRefus } from './codex/refus';
import { autresCarrieres, buildAdvancementView, changementVers, type CareerTarget } from './monde/advancement';
import { exigenceDuNiveau, niveauSuivant, planDuNiveau } from './monde/planDuNiveau';
import { emptyScene } from './monde/scene';
import { valeurDuCombattant } from './valeurDuCombattant';
import { activiteDuChangement } from './verdictsDInterlude/accueil';
import { alternatifDeTest, lignesDeTest, niveauxDeTest } from '../data/carriereDeTest.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { niveauAcheve } from '../engine/advancement';
import { effetDeLActivite } from '../engine/effetsDActivite';
import { combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { CHAR_KEYS, type Combatant } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { sourceDeLaGraine } from './rollSeam';

const { etude, suite, autre, variante, livre } = lignesDeTest();
/** La seconde carrière avancée et le second alternatif : de la donnée seule. */
const seconde = idDeFixture('career', 'seconde-suite-de-test');
const secondeVariante = 'seconde-variante-de-test';
const BETE_DE_LA_VARIANTE = 'cheval';
const SOURCE = sourceDuCoeur('4e');
const COMPETENCES = 'abcdefgh'.split('').map((n) => ({ id: `entree-${n}` }));
const talentDe = (niveau: string) => `entree-talent-${niveau}`;
const bete = (id: string) => [{ id, type: 'creature' }];

const niveaux = [...livre['careerLevels.json'], ...niveauxDeTest(seconde, 4, 5), alternatifDeTest(secondeVariante, [`${autre}-3`], { races: ['humain'] })]
  .map((n) => ({ ...n, talents: [{ id: talentDe(n.id) }] }));
const CONTENU: Record<string, object> = {
  [`${etude}-1`]: { skills: COMPETENCES }, [`${autre}-1`]: { skills: COMPETENCES }, [`${suite}-3`]: { augmentationsDeCaracteristique: 5 },
  [`${etude}-2`]: { trappings: bete('chien') }, [variante]: { races: ['nain'], trappings: bete(BETE_DE_LA_VARIANTE) },
};
const CAT = catalogueAvec({
  'careers.json': [...livre['careers.json'].map((c) => ({ ...c, races: ['humain', 'nain'] })), { ...livre['careers.json'][0], id: seconde, label: seconde, races: ['humain'], prolonge: { id: autre } }],
  'careerLevels.json': niveaux.map((n) => ({ ...n, ...CONTENU[n.id] })),
  'skills.json': COMPETENCES.map(({ id }) => ({ id, type: 'skills', label: id, characteristic: 'intelligence', acces: 'base', specs: [], source: SOURCE })),
  'talents.json': niveaux.map((n) => ({ id: talentDe(n.id), type: 'talents', label: talentDe(n.id), max: 1, test: null, specs: [], source: SOURCE })),
  'activities.json': (['niveau', 'carriere'] as const).map((porte) => ({ id: `entree-${porte}`, type: 'activities', label: porte, desc: 'Activité de test.', temps: { activites: 1 }, flow: { kind: 'effet', effet: { type: 'changerDeCarriere', porte } }, contexts: ['interlude'], source: sourceDuCoeur('5e') })),
} as never);

/** Un héros `species` aux Caractéristiques et Compétences à `augmentations`, qui tient chaque Talent. */
const heros = (species: string, career: string, careerLevel: number, augmentations: number, over: SurchargeDeCombattant = {}): Combatant => combattantDeTest({
  id: 'h', label: 'Recrue', camp: 'groupe', species, career, careerLevel, xp: 5000, charAdvances: tableTotale(CHAR_KEYS, () => augmentations),
  skills: COMPETENCES.map(({ id }) => ({ id, characteristic: 'intelligence' as const, advances: augmentations })), talents: niveaux.map((n) => ({ talentId: talentDe(n.id), times: 1 })), ...over,
});
const NAIN = 'nains';
const HUMAIN = 'humains-reiklander';
const bancDe = (h: Combatant): Banc => ouvrirLeBanc({ catalogue: CAT, etat: { party: [h] } });
const lui = (banc: Banc): Combatant => banc.getState().party[0];
const vueDe = (banc: Banc) => buildAdvancementView(banc.getState(), lui(banc));
const ids = (cibles: readonly CareerTarget[]) => cibles.map((x) => x.id);
const cible = (banc: Banc, id: string) => vueDe(banc).targets.find((x) => x.id === id)!;
/** Joue la cible `id` que la vue offre sans refus. */
function prendre(banc: Banc, id: string): void {
  const offre = cible(banc, id);
  expect(offre.refus).toBeNull();
  banc.actions.changerDeCarriere(...offre.geste.args);
}
const offreDe = (banc: Banc, career: string) => {
  const o = autresCarrieres(banc.getState(), lui(banc), vueDe(banc)).flatMap((c) => c.offres).find((x) => x.id === career)!;
  return { ...o, ...changementVers(banc.getState(), lui(banc), vueDe(banc), career, o.niveau) };
};

describe('un niveau alternatif', () => {
  it('s’offre après l’origine au peuple visé, qui prend l’un puis l’autre au coût du passage', () => {
    const banc = bancDe(heros(NAIN, etude, 1, 10));
    expect(ids(vueDe(banc).targets)).toEqual([`${etude}-2`, variante]);
    prendre(banc, variante);
    expect(lui(banc)).toMatchObject({ careerLevel: 2, xp: 4900, niveauxPris: { [etude]: [variante] } });
    expect([vueDe(banc).levelLabel, vueDe(banc).status]).toEqual(['Variante', 'Argent 1']);
    expect(ids(vueDe(banc).targets)).toEqual([`${etude}-1`, `${etude}-2`, `${etude}-3`]);
    prendre(banc, `${etude}-2`);
    expect(lui(banc)).toMatchObject({ careerLevel: 2, xp: 4800, niveauxPris: { [etude]: [variante, `${etude}-2`] } });
    expect(ids(vueDe(banc).targets)).toEqual([`${etude}-1`, variante, `${etude}-3`]);
  });

  it('tenu, il est le niveau suivant de qui est redescendu, et le plan y remonte', () => {
    const redescendu = (niveauxPris?: Record<string, string[]>) => bancDe(heros(NAIN, etude, 1, 10, { careerHistory: { [etude]: 2 }, niveauxPris }));
    const suivants = [undefined, { [etude]: [variante] }, { [etude]: [variante, `${etude}-2`] }, { [etude]: [`${etude}-2`, variante] }].map((pris) => niveauSuivant(vueDe(redescendu(pris)))!.id);
    expect(suivants).toEqual([`${etude}-2`, variante, `${etude}-2`, variante]);
    const banc = redescendu({ [etude]: [variante] });
    expect(ids(vueDe(banc).targets)).toEqual([variante, `${etude}-2`]);
    expect(planDuNiveau(lui(banc), sourceDeLaGraine, undefined, CAT).pop()).toMatchObject({ genre: 'niveau', geste: { args: ['h', etude, 2, variante] } });
    banc.actions.suivreLePlanDuHeros('h');
    expect(lui(banc).niveauxPris).toEqual({ [etude]: [variante] });
    expect(lui(banc).careerLevel).toBeGreaterThan(1);
  });

  it('chaque entrée de plus prise à un rang vaut un passage de niveau', () => {
    const valeur = (pris?: string[]) => valeurDuCombattant(heros(NAIN, etude, 2, 10, pris && { niveauxPris: { [etude]: pris } }), CAT)!;
    expect([valeur([variante]) - valeur(), valeur([`${etude}-2`, variante]) - valeur()]).toEqual([0, 100]);
  });

  it('au même rang, exige le niveau courant achevé', () => {
    const banc = bancDe(heros(NAIN, etude, 2, 9));
    const { refus, geste } = cible(banc, variante);
    expect(refus).toMatchObject({ motif: 'careerRefused', raison: { motif: 'levelNotCompleted' } });
    banc.actions.changerDeCarriere(...geste.args);
    expect(banc.getState().refus?.raison).toEqual(refus);
    expect(lui(banc).niveauxPris).toBeUndefined();
  });

  it('ne se montre à aucun autre peuple, et le verbe le lui refuse', () => {
    const banc = bancDe(heros(HUMAIN, etude, 1, 10));
    expect(ids(vueDe(banc).targets)).toEqual([`${etude}-2`]);
    banc.actions.changerDeCarriere('h', etude, 2, variante);
    expect(banc.getState().refus?.raison).toMatchObject({ motif: 'careerRefused', raison: { motif: 'niveauFerme' } });
    expect(lui(banc).careerLevel).toBe(1);
  });

  it('un second alternatif, d’une autre carrière et d’un autre peuple, se prend de même', () => {
    const banc = bancDe(heros(HUMAIN, autre, 2, 10));
    expect(ids(vueDe(banc).targets)).toEqual([`${autre}-1`, `${autre}-3`, secondeVariante]);
    prendre(banc, secondeVariante);
    expect(lui(banc).niveauxPris).toEqual({ [autre]: [secondeVariante] });
  });

  it('joue à l’intermède l’Activité du passage de niveau, un autre rang celle du changement', () => {
    const h = heros(NAIN, etude, 2, 10, { progression: '5e' });
    const porte = (career: string, niveau: number) => effetDeLActivite(activiteDuChangement(h, career, niveau, CAT)!, 'changerDeCarriere')?.porte;
    expect([porte(etude, 2), porte(etude, 3), porte(etude, 1), porte(autre, 2)]).toEqual(['niveau', 'niveau', 'carriere', 'carriere']);
  });

  it('dote le héros de ses possessions, pas de celles du niveau qu’il remplace', () => {
    const banc = bancDe(heros(NAIN, etude, 2, 10, { niveauxPris: { [etude]: [variante] } }));
    banc.actions.lancerLaScene(emptyScene('salle', 4, 4));
    expect(banc.getState().possessions).toMatchObject([{ nature: 'bete', ref: { id: BETE_DE_LA_VARIANTE } }]);
  });
});

describe('une carrière qui en prolonge une autre', () => {
  it.each([[suite, etude, 2, 3], [seconde, autre, 3, 4]])('%s : la liste « autres carrières » y entre à son premier niveau, l’autre achevée', (career, prolongee, rang, premier) => {
    const banc = bancDe(heros(HUMAIN, prolongee, rang, 5 * rang));
    const offre = offreDe(banc, career);
    expect([offre.refus, offre.geste.args]).toEqual([null, ['h', career, premier]]);
    banc.actions.changerDeCarriere(...offre.geste.args);
    expect(lui(banc)).toMatchObject({ career, careerLevel: premier });
  });

  it.each([[suite, etude, 2], [seconde, autre, 3]])('%s : la vue et le verbe refusent, la carrière et le rang nommés', (career, prolongee, rang) => {
    const banc = bancDe(heros(HUMAIN, prolongee, rang, 5 * rang - 1));
    const offre = offreDe(banc, career);
    banc.actions.changerDeCarriere(...offre.geste.args);
    expect(banc.getState().refus?.raison).toEqual(offre.refus);
    expect(offre.refus).toMatchObject({ motif: 'careerRefused', raison: { motif: 'carriereAProlonger', carriere: { id: prolongee }, niveau: rang } });
    expect(humanizeRefus(offre.refus, CAT)).toContain(`le niveau ${rang} de la carrière « ${prolongee} »`);
    expect(lui(banc).career).toBe(prolongee);
  });

  it('une Faveur rompue la fait descendre au plus d’un niveau sous son premier', () => {
    const banc = bancDe(heros(HUMAIN, suite, 3, 10));
    const rompre = () => {
      banc.actions.accorderLaFaveur('h', 'mineure', 'un aubergiste', 'Un service', 'due');
      banc.actions.rompreLaFaveur('h', banc.getState().favors[0].id);
      return lui(banc).careerLevel;
    };
    expect([rompre(), rompre()]).toEqual([2, 2]);
  });

  it('sous son premier niveau, une carrière n’est pas achevée : en changer coûte 200 PX, y remonter 100', () => {
    const banc = bancDe(heros(HUMAIN, etude, 0, 50));
    expect([vueDe(banc).completed, cible(banc, `${etude}-1`)]).toMatchObject([false, { cost: 100, refus: null }]);
    const offre = offreDe(banc, autre);
    expect([offre.cout, offre.refus]).toEqual([200, null]);
    banc.actions.changerDeCarriere(...offre.geste.args);
    expect(lui(banc)).toMatchObject({ career: autre, careerLevel: 1, xp: 4800 });
  });

  it('y entrer vaut un changement de carrière, aucun passage de niveau', () => {
    const valeur = (careerHistory: Record<string, number>) => valeurDuCombattant(heros(HUMAIN, etude, 2, 10, { careerHistory }), CAT)!;
    expect(valeur({ [etude]: 2, [suite]: 3 }) - valeur({ [etude]: 2 })).toBe(100);
    expect(valeur({ [etude]: 2, [suite]: 5 }) - valeur({ [etude]: 2 })).toBe(300);
  });
});

describe('le plan automatique', () => {
  const sansRien = (career: string, careerLevel: number, over: SurchargeDeCombattant = {}) => heros(HUMAIN, career, careerLevel, 0, { xp: 100_000, talents: [], ...over });

  it.each([[etude, 1], [suite, 3]])('mène %s de son premier niveau à son terme, achevé', (career, premier) => {
    const banc = bancDe(sansRien(career, premier, { careerHistory: { [etude]: 2, [career]: premier } }));
    banc.actions.suivreLePlanDuHeros('h');
    expect([lui(banc).careerLevel, niveauAcheve(lui(banc), career, 5, CAT)]).toEqual([5, true]);
  });

  it.each([[etude, 0], [suite, 2]])('%s au rang %i, sous son premier niveau : y remonte d’abord, sans autre achat', (career, rang) => {
    const h = sansRien(career, rang, { careerHistory: { [etude]: 2, [career]: 3 } });
    expect(planDuNiveau(h, sourceDeLaGraine, undefined, CAT)).toMatchObject([{ genre: 'niveau', cout: 100, geste: { args: ['h', career, rang + 1] } }]);
    const banc = bancDe({ ...h, xp: 100 });
    banc.actions.suivreLePlanDuHeros('h');
    expect(lui(banc)).toMatchObject({ careerLevel: rang + 1, xp: 0 });
  });

  it('s’arrête au passage qui prend une Activité, hors de toute Période intermédiaire ; ses PX restent (CRB 048 l.43-45)', () => {
    const banc = bancDe(sansRien(etude, 1, { progression: '5e' }));
    banc.actions.suivreLePlanDuHeros('h');
    const h = lui(banc);
    expect([h.careerLevel, niveauAcheve(h, etude, 1, CAT), h.xp! > 0, h.xp! < 100_000]).toEqual([1, true, true, true]);
  });

  it('passe au rang suivant par le niveau d’origine', () => {
    const banc = bancDe(heros(NAIN, etude, 1, 0, { xp: 100_000 }));
    banc.actions.suivreLePlanDuHeros('h');
    expect([lui(banc).careerLevel, lui(banc).niveauxPris]).toEqual([5, undefined]);
  });

  it('porte Caractéristiques et Compétences chacune à son seuil', () => {
    const h = sansRien(suite, 3, { careerHistory: { [etude]: 2, [suite]: 3 } });
    expect(exigenceDuNiveau(h, CAT)).toMatchObject({ points: { caracteristiques: 5, competences: 15 } });
    const total = (genre: 'carac' | 'competence') => {
      const points: Record<string, number> = {};
      for (const e of planDuNiveau(h, sourceDeLaGraine, undefined, CAT)) if (e.genre === genre) points[e.label] = (points[e.label] ?? 0) + (e as { points: number }).points;
      return [...new Set(Object.values(points))];
    };
    expect([total('carac'), total('competence')]).toEqual([[5], [15]]);
  });
});
