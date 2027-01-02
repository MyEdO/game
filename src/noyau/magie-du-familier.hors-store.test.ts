/**
 * #7465 — la magie du familier créé. L'Assistant magique soutient son créateur de +20, sans Augmentation, à 4 mètres ; un
 * porteur d'Empreint de (Vent) donne +1 DR à toute incantation réussie d'un Sort de son Domaine à 8 mètres, la sienne et
 * celle d'un ennemi comprises, une seule fois. VDM 83 l.81, l.104-134 ; LDB 12 l.189-198
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { castLandProbability } from '../engine/testDeMagie';
import { incantationArcane } from '../engine/canauxDeMagie';
import type { Possession } from '../engine/possession';
import { assistantsDe, hasSkillAdvance, peutTenter, soutienDe, testValue, testValueParts, type TestDesigne } from '../engine/skills';
import { combatSubstitute } from '../engine/skillCombatApps';
import { substitutionJetee } from '../engine/modeDeCombat';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { categoryByKey } from './codex/registry';
import { applyLeafOps } from './effets/ops';
import { runFlow } from './effets/effets';
import { buildAiInput } from './combat/vueIA';
import { castSpell } from './combat/incantation';
import { etapeDeFrenesie } from './combat/etapes';
import { inBattleId, porteurParId } from './monde/combatants';
import { testFlow } from './monde/flow';
import { roundsDeFocalisationAttendus } from './progresEtendu';
import { EMPTY_FLOW } from '../engine/flowCore';
import { tableTotale } from '../lib/tableTotale';
import { seedBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { testOuvert } from './testDeScene.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

type Bete = Possession & { nature: 'bete' };
type Skills = Combatant['skills'];
const POUVOIR = 'familier-de-pouvoir';
const COMBAT = 'familier-de-combat';
const SORT = 'cauteriser';
const FOCALISATION: TestDesigne = { skill: { id: 'focalisation', spec: 'feu' } };
const MAGIE: TestDesigne = { skill: { id: 'savoir', spec: 'magie' } };
const MAGICK: TestDesigne = incantationArcane();

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  g().ensemencerLeTirage(7);
});
const g = () => banc.getState();
const cat = () => g().catalogue;
const lu = (id: string) => porteurParId(g(), id)!;
const etape = () => g().pendingCascade!.participants[g().pendingCascade!.cursor];

const SAVOIRS = [
  { id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 10 },
  { id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 10 },
  { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 },
] as Skills;
const mage = (label: string, seed: number, valeur: number): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label, seed, careerTalent: { id: 'magie-mineure' } }, cat());
  return {
    ...h, characteristics: { ...h.characteristics, intelligence: valeur, 'force-mentale': valeur }, spells: [SORT], skills: SAVOIRS,
    talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }],
  };
};
/** Le créateur à 35, un autre mage, et les familiers `fiches`, nés du Domaine du Feu par l'op du Rituel. */
const poser = (fiches: readonly (typeof POUVOIR | typeof COMBAT)[], valeur = 35): { maitre: Combatant; autre: Combatant; betes: string[] } => {
  const [maitre, autre] = [mage('Maître', 1, valeur), mage('Autre', 2, valeur)];
  banc.setState({ battle: null, party: [{ ...maitre, aiControlled: true }, autre], possessions: [] });
  for (const id of fiches) {
    applyLeafOps(g, banc.setState, g().party[0], { type: 'ops', on: 'caster', ops: [{ op: 'naitreLeFamilier', creation: { creature: { id }, domain: { id: 'feu' }, traits: [] } }] },
      { idNeuf: idsDeTest, auteurId: maitre.id });
  }
  banc.setState({ party: g().party.map(({ aiControlled: _, ...h }) => h as Combatant) });
  return { maitre, autre, betes: (g().possessions as Bete[]).map((p) => p.uid) };
};
/** Engage le combat au tour du maître, chaque `metres[id]` à cette distance de lui ; tout autre combattant est au loin. */
const engager = (maitre: Combatant, metres: Record<string, number>) => {
  const { possessions } = g();
  seedBattleRng(7);
  g().lancerLaScene({ ...testScene(), metresPerTile: 1 });
  banc.setState({ possessions });
  g().lancerLeCombat('enc-mutants');
  draineEtapes(g);
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const battle = g().battle!;
  const { x, y } = inBattleId(battle, maitre.id)!.pos!;
  for (const c of battle.combatants) if (c.id !== maitre.id) c.pos = { x: x + (metres[c.id] ?? 60), y };
  banc.setState({ pendingCascade: null, pendingRoundStart: null, battle: { ...battle, order: [maitre.id, ...battle.order.filter((id) => id !== maitre.id)], turn: 0, acted: false } });
};
/** Le DR de l'incantation de `sort` par `lanceur`, au d100 `de`. */
const drDe = (lanceur: string, de: number, sort = SORT): number => {
  imposerLesD100(de);
  banc.setState({ pendingCascade: null });
  castSpell(g, banc.setState, lu(lanceur), lu(lanceur), sort, null);
  expect(g().refus?.raison).toBeUndefined();
  if (!incantationEnCours(g())!.result) jeterLIncantation(g());
  return incantationEnCours(g())!.result!.sl;
};

describe('Assistant magique (VDM 83 l.128-134)', () => {
  it.each([['Focalisation', FOCALISATION], ['Savoir (Magie)', MAGIE], ['Langue (Magick)', MAGICK]] as const)('%s : +20 au créateur, sans Augmentation du familier', (_nom, sujet) => {
    const { maitre, autre, betes } = poser([POUVOIR]);
    if (sujet !== MAGIE) expect(hasSkillAdvance(lu(betes[0]), sujet.skill!, cat())).toBe(false);
    expect(assistantsDe(lu(maitre.id), sujet)).toEqual(betes);
    expect(soutienDe(lu(maitre.id), sujet, betes, cat())).toMatchObject({ count: 1, bonus: 20, ids: betes });
    expect(assistantsDe(lu(autre.id), sujet)).toEqual([]);
  });

  it('ni Recherche, ni un autre Savoir, ni un autre familier', () => {
    const { maitre } = poser([POUVOIR]);
    for (const skill of [{ id: 'recherche' }, { id: 'savoir', spec: 'herbes' }, { id: 'langue', spec: 'classique' }]) expect(assistantsDe(lu(maitre.id), { skill })).toEqual([]);
    expect(assistantsDe(lu(poser([COMBAT]).maitre.id), MAGICK)).toEqual([]);
  });

  it('le plafond compte les aidants, chacun au sien', () => {
    const { maitre, betes } = poser([POUVOIR, POUVOIR], 15);
    expect(soutienDe(lu(maitre.id), MAGICK, betes, cat())).toMatchObject({ count: 1, bonus: 20 });
    const deux = poser([POUVOIR, POUVOIR]);
    expect(soutienDe(lu(deux.maitre.id), MAGICK, [...deux.betes, deux.autre.id], cat())).toMatchObject({ count: 3, bonus: 50 });
  });

  it('au Test de scène, à la Focalisation et à l’Incantation hors combat', () => {
    const { maitre } = poser([POUVOIR]);
    banc.setState({ party: g().party.slice(0, 1) });
    runFlow(g, banc.setState, testFlow({ ...MAGIE, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect([testOuvert(g())!.support?.bonus, testOuvert(g())!.target]).toEqual([20, 65]);
    banc.setState({ pendingCascade: null });
    g().focaliserLeSort(maitre.id, SORT);
    expect(etape()).toMatchObject({ target: 65 });
    banc.setState({ pendingCascade: null });
    drDe(maitre.id, 31);
    expect(incantationEnCours(g())!.result!.target).toBe(65);
  });

  it.each([[4, 65], [5, 45]] as const)('en combat, à %i mètres : cible %i', (metres, cible) => {
    const { maitre, autre, betes } = poser([POUVOIR]);
    engager(maitre, { [betes[0]]: metres, [autre.id]: metres });
    expect(assistantsDe(lu(autre.id), FOCALISATION), 'l’allié au contact du familier').toEqual([]);
    g().focaliserLeSort(maitre.id, SORT);
    expect(etape().target).toBe(cible);
    banc.setState({ pendingCascade: null });
    drDe(maitre.id, 31);
    expect(incantationEnCours(g())!.result!.target).toBe(cible);
  });
});

describe('Empreint de (Vent) (VDM 83 l.104-110)', () => {
  /** L'incantation d'un maître sans familier : 45 pour cible. */
  const NU = { reussi: 1, rate: -5 };
  const empreint = (id: string) => banc.setState({ party: g().party.map((h) => (h.id === id ? { ...h, talents: [...h.talents, { talentId: 'empreint-d-aqshy', times: 1 }] } : h)) });

  it('hors combat : sans porteur 0, un familier +1, deux +1, raté 0', () => {
    expect(drDe(poser([]).maitre.id, 31)).toBe(NU.reussi);
    expect(drDe(poser([COMBAT]).maitre.id, 31)).toBe(NU.reussi + 1);
    expect(drDe(poser([COMBAT, COMBAT]).maitre.id, 31)).toBe(NU.reussi + 1);
    expect(drDe(poser([COMBAT]).maitre.id, 95)).toBe(NU.rate);
  });

  it('un porteur sans familier y gagne +1, et le groupe avec lui ; son familier empreint n’y ajoute rien', () => {
    const { maitre, autre } = poser([]);
    const drs = () => [drDe(maitre.id, 31), drDe(autre.id, 31)];
    expect(drs()).toEqual([NU.reussi, NU.reussi]);
    empreint(maitre.id);
    expect(drs()).toEqual([NU.reussi + 1, NU.reussi + 1]);
    const avec = poser([COMBAT]);
    empreint(avec.maitre.id);
    expect(drDe(avec.maitre.id, 31)).toBe(NU.reussi + 1);
  });

  it('un Sort d’un autre Domaine n’y gagne rien', () => {
    const autreVent = collectionDuCatalogue('spells', cat()).find((s) => s.domain?.id === 'vie' && s.target?.kind === 'count')!.id;
    const sous = (fiches: Parameters<typeof poser>[0]) => {
      const { maitre } = poser(fiches);
      banc.setState({ party: g().party.map((h) => (h.id === maitre.id ? { ...h, spells: [autreVent], talents: [{ talentId: 'magie-des-arcanes', spec: 'vie', times: 1 }] } : h)) });
      return drDe(maitre.id, 31, autreVent);
    };
    expect(sous([COMBAT])).toBe(sous([]));
  });

  it.each([[8, 1], [9, 0]] as const)('en combat, à %i mètres : +%i au maître, à un allié et à un ennemi', (metres, plus) => {
    const lancerDe = (qui: 'maitre' | 'autre' | 'ennemi') => {
      const { maitre, autre, betes } = poser([COMBAT]);
      engager(maitre, {});
      const { battle } = g();
      const ennemi = battle!.combatants.find((c) => c.camp === 'ennemis')!;
      Object.assign(ennemi, { skills: SAVOIRS, spells: [SORT], talents: maitre.talents });
      ennemi.characteristics.intelligence = 35;
      const lanceur = { maitre: maitre.id, autre: autre.id, ennemi: ennemi.id }[qui];
      const { x, y } = lu(lanceur).pos!;
      inBattleId(battle!, betes[0])!.pos = { x: x + metres, y };
      banc.setState({ battle: { ...battle! } });
      return drDe(lanceur, 31);
    };
    expect([lancerDe('maitre'), lancerDe('autre'), lancerDe('ennemi')]).toEqual([NU.reussi + plus, NU.reussi + plus, NU.reussi + plus]);
  });
});

describe('la Compétence à la place d’une autre (VDM 83 l.110-126)', () => {
  /** Un héros aux Caractéristiques de 30, Focalisation (`vent`) à 50, sans autre Compétence, qui porte `talentId`. */
  const porteur = (talentId: string, vent: string): Combatant => {
    const h = mage('Porteur', 1, 30);
    return {
      ...h, characteristics: tableTotale(Object.keys(h.characteristics), () => 30) as Combatant['characteristics'],
      talents: [{ talentId, times: 1 }], skills: [{ id: 'focalisation', spec: vent, characteristic: 'force-mentale', advances: 20 }] as Skills,
    };
  };
  const PORTEURS = () => collectionDuCatalogue('talents', cat()).flatMap((x) => (x.passive ?? []).flatMap((op) => (op.op === 'competenceALaPlace' && op.skill ? [{ id: x.id, op, vent: op.skill.spec! }] : [])));

  it('les huit Talents d’Empreint, chaque Test remplacé à la valeur de la Focalisation, sa ligne le dit', () => {
    expect(PORTEURS()).toHaveLength(8);
    for (const { id, op, vent } of PORTEURS()) {
      const c = porteur(id, vent);
      for (const { skill, characteristic, psychType: psych } of op.tests) {
        const sujet = { ...(skill ? { skill } : {}), ...(characteristic ? { characteristic } : {}), ...(psych ? { psych: psych.id } : {}) };
        expect([id, testValue(c, sujet, undefined, cat())]).toEqual([id, 50]);
        expect(testValueParts(c, sujet, undefined, cat()).map((l) => [l.label, l.value])).toContainEqual([expect.stringMatching(/^Focalisation \(.+\) à la place$/), 20]);
        if (skill) expect([id, peutTenter(c, { skill }, cat())]).toEqual([id, true]);
      }
    }
  });

  it('Empreint de Shyish : la Focalisation sert d’Intimidation en défense contre qui il effraie (LDB 09 l.287)', () => {
    const c = porteur('empreint-de-shyish', 'mort');
    const effraye = combattantDeTest({ ...porteur('empreint-de-hysh', 'lumiere'), id: 'effraye', psychState: [{ type: 'peur', sourceId: c.id, cause: 'intimider' }] });
    expect(combatSubstitute(c, effraye, 'defense', cat())).toContainEqual({ skillId: 'intimidation', gate: 'peur' });
    expect(substitutionJetee(c, { id: 'intimidation' }, cat())).toMatchObject({ base: 50, label: 'Focalisation (Shyish)' });
  });

  it('une valeur propre meilleure reste, un autre Test aussi', () => {
    const { id, op, vent } = PORTEURS().find((p) => p.op.tests.some((x) => x.skill))!;
    const skill = op.tests.find((x) => x.skill)!.skill!;
    const c = porteur(id, vent);
    c.skills.push({ ...skill, characteristic: 'intelligence', advances: 40 } as Skills[number]);
    expect(testValue(c, { skill }, undefined, cat())).toBe(70);
    expect(testValueParts(c, { skill }, undefined, cat())).toEqual([]);
    expect(testValue(c, { skill: { id: 'recherche' } }, undefined, cat())).toBe(30);
  });

  it('Empreint d’Aqshy donne Frénésie, dont l’entrée se teste à la Focalisation (Aqshy), et elle seule (VDM 83 l.124)', () => {
    const c = porteur('empreint-d-aqshy', 'feu');
    expect(effectiveTalents(c, cat()).map((x) => x.talentId)).toContain('frenesie');
    banc.setState({ battle: null, party: [c] });
    expect(etapeDeFrenesie(g, g().party[0])).toMatchObject({ base: 30, mods: expect.arrayContaining([expect.objectContaining({ label: 'Focalisation (Aqshy) à la place', value: 20 })]) });
    expect(testValue(c, { characteristic: 'force-mentale' }, undefined, cat())).toBe(30);
  });
});

describe('l’estimation de l’IA compte le Soutien (VDM 83 l.134)', () => {
  it('l’Assistant magique à portée relève la chance de lancer, celle hors de portée non', () => {
    const [pres, loin] = [4, 5].map((metres) => {
      const { maitre, betes } = poser([POUVOIR]);
      engager(maitre, { [betes[0]]: metres });
      const { id } = maitre;
      const offert = buildAiInput(lu(id), g).spells.find((s) => s.id === SORT)!;
      const seul = castLandProbability(lu(id), entreeDe('spells', SORT, cat())!, { env: {} }, cat());
      return { offert: offert.landProb(null), seul, focus: offert.focusState };
    });
    expect(loin.offert).toBe(loin.seul);
    expect(pres.offert).toBeGreaterThan(pres.seul);
    const c = lu(g().party[0].id);
    const sort = entreeDe('spells', SORT, cat())!;
    expect(roundsDeFocalisationAttendus(c, sort, { env: {}, soutien: { count: 1, bonus: 20, ids: ['x'] } }, cat())!).toBeLessThan(roundsDeFocalisationAttendus(c, sort, { env: {} }, cat())!);
  });
});

describe('la donnée', () => {
  it('chaque Domaine à empreinte donne son Talent, dont l’aura sert ce Domaine', () => {
    const domaines = collectionDuCatalogue('domains', cat()).filter((d) => d.empreinte);
    expect(domaines).toHaveLength(8);
    for (const d of domaines) {
      expect(entreeDe('talents', d.empreinte!.id, cat())!.aura).toEqual({
        rangeM: 8, affects: 'tous', porteurCompris: true, sourceUnique: true, passive: [{ op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, domain: { id: d.id }, bonus: 1, surReussite: true }],
      });
    }
  });

  it('le Codex dit les deux auras', () => {
    const dit = (id: string) => categoryByKey('talents')!.items.find((i) => i.id === id)!.sections!.flatMap((s) => s.rows ?? []);
    expect(dit('assistant-magique')).toContainEqual({ t: 'text', text: 'projette une aura à 4 mètres à la ronde sur son maître : reçoit son Soutien de +20 aux Tests de Focalisation, Savoir (Magie), Langue (Magick), même sans la Compétence' });
    expect(JSON.stringify(dit('empreint-d-aqshy'))).toContain('à 8 mètres à la ronde sur les autres et lui-même, une seule fois quel que soit le nombre de sources : ');
  });
});
