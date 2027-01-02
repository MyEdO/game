/**
 * #7465 — ce que le familier créé apprend, et n'apprend pas : les Compétences et les Talents que son espèce s'interdit, par
 * chaque voie d'apprentissage, et les Sorts que son maître lui enseigne. VDM 82 l.104, l.110, VDM 83 l.81, l.173 ; VDM 13 l.24
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { entrainementOptions, learnableTalents, learnOptionOf } from '../engine/apprentissage';
import { coutDeLAugmentation } from '../engine/advancement';
import { designateSlot, interditALEspece, parseRefKey, refKey, skillSlots, talentSlotsUpTo } from '../engine/careerSlots';
import { createHero } from '../engine/character';
import { sourceDeLaGraine } from './rollSeam';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { choixProposes, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import type { Possession } from '../engine/possession';
import type { Combatant, TalentInstance } from '../engine/types';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { finalizeBattle } from './combat/victoire';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { refusDAcquerirLeTalent } from './depenseDePx';
import { buildAdvancementView, offresDeSort } from './monde/advancement';
import { inBattleId, porteurParId } from './monde/combatants';
import { naitreDOffice } from './cascade.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';

type Bete = Possession & { nature: 'bete' };

const UID = 'pos-cree';
const CAT = catalogueDuBanc();
const [COMBAT, SORTS, POUVOIR] = ['familier-de-combat', 'familier-de-sorts', 'familier-de-pouvoir'];
const NIVEAUX = [1, 2, 3, 4];
/** Le Domaine du maître, dont le familier est créé. VDM 83 l.27 */
const FEU = { domaine: 'feu' };
const ARCANES: TalentInstance = { talentId: 'magie-des-arcanes', spec: FEU.domaine, times: 1 };

/** Un maître du Domaine du Feu au Niveau `duMaitre`, qui connaît `enseignes`, et son familier de la fiche `fiche`, né en
 *  Personnage, au Niveau `careerLevel`, à `xp` PX, qui connaît `connus` et a acquis les Talents `acquis`. */
function banc(fiche: string, { careerLevel = 1, duMaitre = 1, enseignes = [] as string[], connus = [] as string[], xp = 100_000, acquis = [] as TalentInstance[] } = {}) {
  const b = ouvrirLeBanc({ graine: 7, desFixes: true });
  const cat = b.getState().catalogue;
  const nu = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Maître', seed: 1 }, cat);
  const maitre: Combatant = { ...nu, careerLevel: duMaitre, spells: enseignes };
  const nue: Bete = { uid: UID, nature: 'bete', ownerId: maitre.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: fiche } };
  const nee = naitreEnPersonnage(nue, choixProposes(nue, cat, FEU), sourceDeLaGraine, cat, FEU);
  b.setState({ party: [maitre], possessions: [{ ...nee, corps: { ...nee.corps, xp, careerLevel, talents: [...nee.corps!.talents!, ...acquis], spells: connus } }], battle: null, journal: [] });
  const g = b.getState;
  const bete = () => porteurParId(g(), UID)!;
  return { b, g, cat, bete, vue: () => buildAdvancementView(g(), bete()), offres: () => offresDeSort(g(), bete()), corps: () => (g().possessions[0] as Bete).corps! };
}

/** Les refs concrètes que les interdits de `quoi` visent chez l'espèce de la fiche `fiche` : chaque spécialisation d'un
 *  « toutes ». */
function interdits(fiche: string, quoi: 'skills' | 'talents'): RefDesignee[] {
  const liste = entreeDe('species', entreeDe('creatures', fiche, CAT)!.especeDeNaissance!.id, CAT)!.interdits![quoi];
  return liste.flatMap((r): RefDesignee[] => r.choix === 'toutes' ? poolDeSpecs(entreeDe(quoi, r.id, CAT)!, CAT).map((spec) => ({ id: r.id, spec })) : [{ id: r.id, ...(r.spec ? { spec: r.spec } : {}) }]);
}
const cle = (r: RefDesignee) => refKey(r.id, r.spec);
const REFUSE = { motif: 'progressionRefusee', raison: { motif: 'interditALEspece' } };

describe.each([COMBAT, SORTS, POUVOIR].flatMap((f) => NIVEAUX.map((n) => [f, n] as const)))('les interdits de « %s », Niveau %i', (fiche, careerLevel) => {
  const competences = interdits(fiche, 'skills');
  const talents = interdits(fiche, 'talents');

  it('la fiche d’avancement n’en offre aucun, ni en rangée ni dans un emplacement, et n’ouvre pas d’emplacement vide', () => {
    const vue = banc(fiche, { careerLevel }).vue();
    const offertes = [...vue.skills.map((s) => cle(s.skill)), ...vue.skillSlotsOpen.flatMap((s) => s.options.map((o) => cle(o.skill)))];
    const offerts = vue.talents.flatMap((t) => (t.options ? t.options.map((o) => o.refKey) : [refKey(t.talentId, t.spec)]));
    expect(offertes.length).toBeGreaterThan(0);
    expect(offerts.length).toBeGreaterThan(0);
    expect(offertes.filter((k) => competences.some((r) => cle(r) === k))).toEqual([]);
    expect(offerts.filter((k) => talents.some((r) => cle(r) === k))).toEqual([]);
    expect([...vue.skillSlotsOpen, ...vue.talents].filter((s) => s.options?.length === 0)).toEqual([]);
  });

  it('l’achat d’une Compétence, ou d’un Talent, est refusé avec sa raison et ne coûte rien', () => {
    const j = banc(fiche, { careerLevel });
    const c = j.bete();
    const avant = structuredClone(j.bete());
    for (const r of competences) {
      j.b.setState({ refus: null });
      j.g().acheterLaCompetence(UID, r);
      expect(['progressionRefusee', 'skillNotAcquirable'], cle(r)).toContain(j.g().refus?.raison.motif);
      expect(coutDeLAugmentation(c, { kind: 'competence', competence: r }, true, 0, j.cat)).toEqual({ ok: false, raison: { motif: 'interditALEspece' } });
    }
    for (const r of talents) {
      j.b.setState({ refus: null });
      j.g().acheterLeTalent(UID, r);
      expect(['progressionRefusee', 'talentOutOfCareer'], cle(r)).toContain(j.g().refus?.raison.motif);
      expect(refusDAcquerirLeTalent(c, r.id, r.spec, j.cat)).toMatchObject(REFUSE);
    }
    expect(j.bete()).toEqual(avant);
  });

  it('aucun emplacement au choix ne se désigne sur l’un d’eux', () => {
    const j = banc(fiche, { careerLevel });
    const c = j.bete();
    const niveaux = levelsForCareer(c.career!, j.cat);
    const slots = [...skillSlots(niveaux, careerLevel, j.cat), ...talentSlotsUpTo(niveaux, careerLevel, j.cat)].filter((s) => s.needsChoice);
    for (const s of slots) for (const r of s.kind === 'skill' ? competences : talents) {
      const nue = { ...c, careerSlotChoices: undefined };
      expect(designateSlot(nue, c.career!, s, r.id, r.spec, slots, j.cat).ok, `${s.key} ${cle(r)}`).toBe(false);
      expect(nue.careerSlotChoices).toBeUndefined();
    }
  });

  it('ni l’Entraînement ni l’Apprentissage particulier ne les enseignent', () => {
    const j = banc(fiche, { careerLevel });
    const c = j.bete();
    const enseignees = entrainementOptions(c, j.cat).map((o) => refKey(o.id, o.spec));
    expect(enseignees.length).toBeGreaterThan(0);
    expect(enseignees.filter((k) => competences.some((r) => cle(r) === k))).toEqual([]);
    const appris = learnableTalents(c, j.cat).map((o) => o.id);
    expect(appris.length).toBeGreaterThan(0);
    expect(appris.filter((id) => talents.some((r) => r.id === id))).toEqual([]);
    for (const r of talents) expect(learnOptionOf(c, r.id, j.cat), cle(r)).toBeUndefined();
  });
});

describe('le refus en carrière dit que l’espèce ne l’apprend jamais', () => {
  it.each([[1, { id: 'focalisation', spec: 'feu' }], [1, { id: 'langue', spec: 'magick' }], [2, { id: 'langue', spec: 'magick' }]] as const)('familier de pouvoir, Niveau %i, %o', (careerLevel, r) => {
    const j = banc(POUVOIR, { careerLevel });
    j.g().acheterLaCompetence(UID, r);
    expect(j.g().refus?.raison).toMatchObject(REFUSE);
  });

  it('familier de pouvoir, Magie des Arcanes au Niveau 2, à l’achat comme à la désignation', () => {
    const j = banc(POUVOIR, { careerLevel: 2 });
    const r = { id: 'magie-des-arcanes', spec: 'feu' };
    j.g().acheterLeTalent(UID, r);
    expect(j.g().refus?.raison).toMatchObject(REFUSE);
    const slot = talentSlotsUpTo(levelsForCareer(SORTS, j.cat), 2, j.cat).find((s) => s.options.some((o) => o.optionId === r.id))!;
    j.g().designerLeCreneau(UID, slot.key, r);
    expect(j.g().refus?.raison).toMatchObject({ motif: 'designateRefused', raison: { motif: 'interditALEspece' } });
  });

  it('un ajout à la carrière n’en ouvre aucun : Marque de Tzeentch et Talent Sorcier (MDG 34 l.58 ; LDB 10 l.887)', () => {
    const j = banc(POUVOIR);
    const marque = { ...j.bete(), traits: [...j.bete().traits!, { id: 'marque-de-tzeentch' }], talents: [...j.bete().talents, { talentId: 'sorcier', times: 1 }] };
    const vue = buildAdvancementView(j.g(), marque);
    const offerts = vue.talents.map((t) => t.talentId);
    expect(offerts).toContain('magie-du-chaos');
    expect(offerts.filter((id) => id === 'magie-mineure' || id === 'magie-des-arcanes')).toEqual([]);
    expect(vue.skills.filter((x) => x.skill.spec === 'magick')).toEqual([]);
  });

  it('le familier de sorts, lui, achète sa Focalisation, le Magick et la Magie des Arcanes de son Domaine', () => {
    const j = banc(SORTS, { careerLevel: 2 });
    expect(j.vue().skills.find((s) => s.skill.id === 'focalisation')).toMatchObject({ skill: { spec: 'feu' }, inCareer: true, refus: null });
    for (const r of [{ id: 'focalisation', spec: 'feu' }, { id: 'langue', spec: 'magick' }]) j.g().acheterLaCompetence(UID, r);
    j.g().acheterLeTalent(UID, { id: 'magie-des-arcanes', spec: 'feu' });
    expect(j.g().refus).toBeNull();
    expect(j.corps().talents).toContainEqual({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 });
  });
});

it('seules les espèces à qui leur livre ferme quelque chose s’interdisent, jamais un familier animal, et seul un familier créé borne ses sorts (ADE II 16 ; Lustria 67 l.113)', () => {
  const fermees = collectionDuCatalogue('species', CAT).filter((e) => e.interdits).map((e) => e.id);
  expect(fermees.sort()).toEqual(['cameleons-joueurs', 'familiers-de-combat', 'familiers-de-pouvoir', 'familiers-de-sorts', 'ogres', 'skinks-joueurs']);
  expect(collectionDuCatalogue('species', CAT).filter((e) => e.sortsDuMaitre !== undefined).map((e) => [e.id, e.sortsDuMaitre])).toEqual([['familiers-de-sorts', 4], ['familiers-de-pouvoir', 0]]);
  expect(interditALEspece({ species: 'humains-reiklander' }, 'talent', parseRefKey('magie-mineure'), CAT)).toBe(false);
});

/** Des sorts du maître : de Magie mineure, et du Domaine du Feu. */
const MINEURS = ['flechette', 'choc'];
const DU_FEU = ['cauteriser', 'couronne-de-flammes', 'mur-de-feu'];

describe('les Sorts que le maître enseigne au familier de sorts (VDM 82 l.104)', () => {
  const [autreDomaine, commun] = [
    collectionDuCatalogue('spells', CAT).find((s) => s.domain?.id === 'cieux' && !s.isRitual)!.id,
    collectionDuCatalogue('spells', CAT).find((s) => s.famille === 'arcane' && s.commun && !s.isRitual)!.id,
  ];
  const enseignes = [...MINEURS, ...DU_FEU, autreDomaine, commun];

  it('n’offre que les sorts connus du maître : mineurs sans Domaine, puis ceux du sien et les communs', () => {
    expect(banc(SORTS, { duMaitre: 4, enseignes }).offres().map((o) => o.id).sort()).toEqual([...MINEURS].sort());
    expect(banc(SORTS, { duMaitre: 4, enseignes, acquis: [ARCANES] }).offres().map((o) => o.id).sort()).toEqual([...MINEURS, ...DU_FEU, refKey(commun, 'feu')].sort());
    expect(banc(SORTS, { duMaitre: 4 }).offres()).toEqual([]);
  });

  it('refuse un sort que le maître ignore, sans rien coûter', () => {
    const j = banc(SORTS, { duMaitre: 4, enseignes });
    const avant = structuredClone(j.bete());
    j.g().acheterLeSort(UID, 'drain');
    expect(j.g().refus?.raison).toMatchObject({ motif: 'sortInconnuDuMaitre', sort: { id: 'drain' } });
    expect(j.bete()).toEqual(avant);
  });

  it.each([[1, 1], [2, 2], [3, 3], [4, 4]])('maître au Niveau %i : %i sorts, puis l’offre se ferme avec sa raison', (duMaitre, plafond) => {
    const j = banc(SORTS, { duMaitre, enseignes, acquis: [ARCANES] });
    const achats: string[] = [];
    for (let o = j.offres().find((x) => !x.refus); o; o = j.offres().find((x) => !x.refus)) {
      const avant = j.corps().xp!;
      j.g().acheterLeSort(UID, o.id);
      expect(avant - j.corps().xp!).toBe(o.cout);
      achats.push(o.id);
    }
    expect(achats).toHaveLength(plafond);
    expect(j.corps().spells).toEqual(achats.map((k) => parseRefKey(k).id));
    const raison = { motif: 'sortsDuMaitreAtteints', n: plafond };
    const fermees = j.offres();
    expect(fermees.length).toBeGreaterThan(0);
    for (const o of fermees) expect(o.refus).toMatchObject(raison);
    j.g().acheterLeSort(UID, fermees[0].id);
    expect(j.g().refus?.raison).toMatchObject(raison);
    expect(j.corps().spells).toHaveLength(plafond);
  });

  it('le maître qui gagne un Niveau ouvre un sort de plus', () => {
    const j = banc(SORTS, { duMaitre: 1, enseignes, connus: ['flechette'] });
    expect(j.offres().map((o) => o.refus?.motif)).toEqual(['sortsDuMaitreAtteints']);
    j.b.setState({ party: j.g().party.map((h) => ({ ...h, careerLevel: 2 })) });
    expect(j.offres().map((o) => [o.id, o.refus])).toEqual([['choc', null]]);
  });

  it('les sorts mineurs inclus au Talent restent gratuits, dans la même borne (LDB 10 l.711)', () => {
    const j = banc(SORTS, { duMaitre: 4, enseignes, xp: 0 });
    expect(j.offres().map((o) => [o.cout, o.refus])).toEqual([[0, null], [0, null]]);
    for (const id of MINEURS) j.g().acheterLeSort(UID, id);
    expect(j.corps().spells).toEqual(MINEURS);
  });

  it('un Rituel s’apprend comme un sort : connu du maître, à ses PX imprimés, dans la même borne', () => {
    const rituel = collectionDuCatalogue('spells', CAT).find((s) => s.ritual?.domains?.includes('feu') && !s.ritual.reduced)!;
    const j = banc(SORTS, { duMaitre: 1, enseignes: [rituel.id], acquis: [ARCANES] });
    expect(j.offres()).toMatchObject([{ id: rituel.id, cout: rituel.ritual!.xp, refus: null }]);
    j.g().acheterLeSort(UID, rituel.id);
    expect(j.corps().spells).toEqual([rituel.id]);
    expect(banc(SORTS, { duMaitre: 1, enseignes: MINEURS, acquis: [ARCANES] }).offres().map((o) => o.id)).not.toContain(rituel.id);
  });

  it('la Magie du Chaos n’apprend aucun sort au familier de pouvoir (VDM 82 l.110)', () => {
    const [chaos, sort] = [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }, 'trahison-de-tzeentch'];
    expect(banc(SORTS, { enseignes: [sort], acquis: [chaos] }).offres().map((o) => o.id), 'témoin').toEqual([sort]);
    const j = banc(POUVOIR, { duMaitre: 4, enseignes: [sort], acquis: [chaos] });
    expect(j.offres()).toEqual([]);
    j.g().acheterLeSort(UID, sort);
    expect(j.g().refus?.raison).toMatchObject({ motif: 'sortInapprenable' });
  });

  it.each([POUVOIR, COMBAT])('« %s » n’apprend aucun sort de son maître (VDM 82 l.110, VDM 83 l.81, VDM 83 l.173)', (fiche) => {
    for (const careerLevel of NIVEAUX) {
      const j = banc(fiche, { careerLevel, duMaitre: 4, enseignes });
      expect(j.offres()).toEqual([]);
      for (const id of enseignes) {
        j.b.setState({ refus: null });
        j.g().acheterLeSort(UID, id);
        expect(j.g().refus?.raison).toMatchObject({ motif: 'sortInapprenable' });
      }
      expect(j.corps().spells).toEqual([]);
    }
  });
});

it('le familier de sorts lance en combat, à son tour, le sort qu’il a acheté, et le garde après', () => {
  const j = banc(SORTS, { enseignes: ['flechette'] });
  const { b, g } = j;
  g().acheterLeSort(UID, 'flechette');
  const { possessions } = g();
  g().lancerLaScene(testScene());
  naitreDOffice(g);
  b.setState({ possessions });
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  const battle = g().battle!;
  const cible = battle.combatants.find((c) => c.camp === 'ennemis')!;
  inBattleId(battle, UID)!.pos = { x: 10, y: 10 };
  cible.pos = { x: 12, y: 10 };
  b.setState({ battle: { ...battle, turn: battle.order.indexOf(UID) } });
  g().incanterLeSort(UID, 'flechette');
  expect(g().refus).toBeNull();
  expect(g().battle).toMatchObject({ action: 'incantation', selectedSpellId: 'flechette' });
  cliquerSurLeCombattant(g, cible.id, { confirm: true });
  expect(incantationEnCours(g())).toMatchObject({ casterId: UID, targetId: cible.id });
  imposerLesD100(1);
  jeterLIncantation(g());
  expect(incantationEnCours(g())?.result).toMatchObject({ cast: true });
  g().jetValider('cascade');
  expect(incantationEnCours(g())).toBeNull();
  finalizeBattle(g, b.setState);
  expect(j.corps().spells).toEqual(['flechette']);
});
