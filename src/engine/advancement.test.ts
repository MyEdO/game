import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { Combatant, CharKey } from './types';
import {
  coutDeLAugmentation,
  coutDuTalent,
  coutDuChangement,
  buyCharAdvance,
  buySkillAdvance,
  buyTalent,
  careerCompletionAdvances,
  isCareerLevelComplete,
  changeCareer,
  niveauNeuf,
  validateCareerChange,
  inCareerChar,
  mentorBlocks,
  type AdvanceResult,
} from './advancement';
import { skillSlots, talentSlots, type EmplacementsDuNiveau } from './careerSlots';
import type { AdvancementRef } from '../data';
import type { NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { garanti } from '../lib/garanti';

/** Fixtures : références d'avancement par id. */
const A = (ids: string[]): AdvancementRef[] => ids.map((id) => ({ id }));

const hero = (xp: number): Combatant =>
  (blessuresSurLeProfil({
    id: 'h',
    name: 'H',
    camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10),
    advantage: elanFixe(0),
    conditions: [],
    weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'discretion', characteristic: 'agilite', advances: 0 }],
    talents: [],
    movement: 4,
    xp,
    charAdvances: {},
  })) as unknown as Combatant;

/** Coût de la prochaine Augmentation (`coutDeLAugmentation`) d'un héros 4e ayant déjà `n` Augmentations de `kind`. */
function advanceCost(n: number, kind: 'caracteristique' | 'competence', inCareer = true): number {
  const h = hero(0);
  h.charAdvances = { agilite: n };
  h.skills[0].advances = n;
  const c = coutDeLAugmentation(h, kind === 'caracteristique' ? { kind, char: 'agilite' } : { kind, competence: { id: 'discretion' } }, inCareer);
  if (!c.ok) throw new Error(c.raison.motif);
  return c.cout;
}

/** La raison d'un refus d'avancement ; `null` s'il est accordé. */
const raisonDe = (r: AdvanceResult) => (r.ok ? null : r.reason);

/** Coût de la prochaine prise d'un Talent (`coutDuTalent`) par un héros 4e qui l'a déjà pris `n` fois. */
function talentCost(n: number): number {
  const h = hero(0);
  if (n) h.talents = [{ talentId: 'sang-froid', times: n }];
  return coutDuTalent(h, 'sang-froid');
}

describe('coutDeLAugmentation — Tableau de Coût (LDB 07 l.51-70), verbatim', () => {
  it('Caractéristique : coûts par bande (déjà-achetées → coût de la prochaine)', () => {
    expect(advanceCost(0, 'caracteristique')).toBe(25); // bande 0 à 5
    expect(advanceCost(5, 'caracteristique')).toBe(25);
    expect(advanceCost(6, 'caracteristique')).toBe(30); // bande 6 à 10
    expect(advanceCost(10, 'caracteristique')).toBe(30);
    expect(advanceCost(11, 'caracteristique')).toBe(40);
    expect(advanceCost(25, 'caracteristique')).toBe(70);
    expect(advanceCost(70, 'caracteristique')).toBe(450);
    expect(advanceCost(71, 'caracteristique')).toBe(520); // 71 et +
    expect(advanceCost(999, 'caracteristique')).toBe(520);
  });
  it('Compétence : coûts par bande', () => {
    expect(advanceCost(0, 'competence')).toBe(10);
    expect(advanceCost(5, 'competence')).toBe(10);
    expect(advanceCost(6, 'competence')).toBe(15);
    expect(advanceCost(11, 'competence')).toBe(20);
    expect(advanceCost(25, 'competence')).toBe(40);
    expect(advanceCost(71, 'competence')).toBe(440);
  });
  it('hors carrière : coût DOUBLE (LDB 07 l.91)', () => {
    expect(advanceCost(0, 'caracteristique', false)).toBe(50);
    expect(advanceCost(0, 'competence', false)).toBe(20);
    expect(advanceCost(11, 'caracteristique', false)).toBe(80);
  });
});

describe('Détection in-carrière (LDB 07 l.91 : hors-carrière → coût ×2)', () => {
  it('inCareerChar : vrai si la clé de la Caractéristique est listée au Niveau', () => {
    const chars: CharKey[] = ['capacite-de-tir', 'intelligence', 'sociabilite']; // Niveau « Pamphlétaire »
    expect(inCareerChar(chars, 'capacite-de-tir')).toBe(true);
    expect(inCareerChar(chars, 'intelligence')).toBe(true);
    expect(inCareerChar(chars, 'capacite-de-combat')).toBe(false);
    expect(inCareerChar(chars, 'force')).toBe(false);
  });
});

describe('coutDuTalent — 100 + 100 × déjà achetées (LDB 07 l.105)', () => {
  it('1ʳᵉ = 100, 2ᵉ = 200, 3ᵉ = 300', () => {
    expect(talentCost(0)).toBe(100);
    expect(talentCost(1)).toBe(200);
    expect(talentCost(2)).toBe(300);
  });
});

describe('Achat un par un (mutation du héros, PX déduits)', () => {
  it('buyCharAdvance : +1 valeur, +1 compteur, PX déduits ; coût escalade à l’achat suivant', () => {
    const h = hero(1000);
    const r1 = buyCharAdvance(h, 'capacite-de-combat');
    expect(r1).toEqual({ ok: true, cost: 25 });
    expect(h.characteristics['capacite-de-combat']).toBe(31);
    expect(h.charAdvances!['capacite-de-combat']).toBe(1);
    expect(h.xp).toBe(975);
    // on enchaîne jusqu'à 6 Augmentations : les 6 premières (compteur 0..5) coûtent 25 chacune
    for (let i = 0; i < 5; i++) buyCharAdvance(h, 'capacite-de-combat');
    expect(h.charAdvances!['capacite-de-combat']).toBe(6);
    expect(h.characteristics['capacite-de-combat']).toBe(36);
    expect(h.xp).toBe(1000 - 6 * 25); // 850
    // la 7ᵉ (compteur 6) coûte 30
    const r7 = buyCharAdvance(h, 'capacite-de-combat');
    expect(r7.cost).toBe(30);
    expect(h.xp).toBe(850 - 30);
  });
  it.each([
    ['Caractéristique', (h: Combatant) => buyCharAdvance(h, 'force')],
    ['Compétence', (h: Combatant) => buySkillAdvance(h, { id: 'discretion' })],
  ])('%s : l’achat sur une copie de surface laisse l’original entier, cases comprises', (_quoi, acheter) => {
    const original = { ...hero(1000), progression: '5e', career: 'soldat', careerLevel: 1, casesDeCarriere: { soldat: { 1: { achats: 1, dotations: [] } } } } as Combatant;
    const temoin = structuredClone(original);
    const copie = { ...original };
    expect(acheter(copie).ok).toBe(true);
    expect(copie).not.toEqual(temoin);
    expect(original).toEqual(temoin);
  });
  it('buyCharAdvance : PX insuffisants → refus, rien n’est appliqué', () => {
    const h = hero(10);
    const r = buyCharAdvance(h, 'force');
    expect(raisonDe(r)).toEqual({ motif: 'pxInsuffisants' });
    expect(h.characteristics.force).toBe(30); // inchangé
    expect(h.xp).toBe(10);
  });
  it('buySkillAdvance : +1 avance, coût selon avances déjà prises ; identité (name, spec)', () => {
    const h = hero(1000);
    const r = buySkillAdvance(h, { id: 'discretion' }); // 0 avance → 10 PX
    expect(r).toEqual({ ok: true, cost: 10 });
    expect(h.skills.find((s) => s.id === 'discretion')!.advances).toBe(1);
    expect(h.xp).toBe(990);
    expect(raisonDe(buySkillAdvance(h, { id: 'inconnue' }))).toEqual({ motif: 'unknownSkill' }); // compétence non connue
    // Une AUTRE spec du même groupe est une Compétence distincte (LDB 09 l.42).
    h.skills.push({ id: 'discretion', spec: 'urbaine', characteristic: 'agilite', advances: 0 });
    expect(raisonDe(buySkillAdvance(h, { id: 'discretion', spec: 'rurale' }))).toEqual({ motif: 'unknownSkill' }); // (Rurale) non connue
    expect(buySkillAdvance(h, { id: 'discretion', spec: 'urbaine' })).toEqual({ ok: true, cost: 10 });
    expect(h.skills.find((s) => s.spec === 'urbaine')!.advances).toBe(1);
    expect(h.skills.find((s) => !s.spec && s.id === 'discretion')!.advances).toBe(1); // inchangée
  });
  it('buySkillAdvance : remise −5 PX (talent Maître artisan…, LDB 10) in-carrière seulement', () => {
    const h = hero(1000);
    expect(buySkillAdvance(h, { id: 'discretion' }, true, 5)).toEqual({ ok: true, cost: 5 });
    expect(buySkillAdvance(h, { id: 'discretion' }, false, 5).cost).toBe(20); // ×2, pas de remise
  });
  it('buyTalent : crée à times 1 (100 PX), puis +1 (200 PX)', () => {
    const h = hero(1000);
    expect(buyTalent(h, 'sang-froid')).toEqual({ ok: true, cost: 100 });
    expect(h.talents.find((t) => t.talentId === 'sang-froid')!.times).toBe(1);
    expect(buyTalent(h, 'sang-froid')).toEqual({ ok: true, cost: 200 });
    expect(h.talents.find((t) => t.talentId === 'sang-froid')!.times).toBe(2);
    expect(h.xp).toBe(1000 - 100 - 200);
  });
  it('buyTalent : le coût compte les acquisitions du Talent, toutes utilisations (LDB 07 l.105 ; LDB 10 l.17-18)', () => {
    const h = hero(1000);
    h.talents.push({ talentId: 'haine', spec: 'peau-verte', times: 1 });
    expect(buyTalent(h, 'haine', 'mort-vivant')).toEqual({ ok: true, cost: 200 });
  });
  it('buyTalent : un Talent à son Maxi est refusé (talentMax), rien n’est payé (LDB 10 l.18)', () => {
    const h = hero(1000);
    const talent = garanti(collectionDuCatalogue('talents', catalogueDuProcessus()).find((e) => typeof e.max === 'number'), 'talents', 'Talent à Maxi chiffré');
    h.talents.push({ talentId: talent.id, times: talent.max as number });
    expect(raisonDe(buyTalent(h, talent.id))).toEqual({ motif: 'talentMax' });
    expect(h.xp).toBe(1000);
  });
  it('buyTalent : un nouveau Domaine est un nouveau Talent Magie des Arcanes (LDB 46 l.180)', () => {
    const h = hero(1000);
    h.talents.push({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 });
    expect(buyTalent(h, 'magie-des-arcanes', 'cieux')).toEqual({ ok: true, cost: 100 });
  });
});

describe('Compléter / Changer de Carrière (LDB 07 l.111-140, LDB 07 l.144)', () => {
  // Carrière factice à 2 niveaux : 9 compétences au Niveau 1, 2 talents.
  // Les fixtures utilisent les MÊMES ids ('s1'…, 't1'…) que `completedHero` : la comparaison est par id.
  const LEVELS: (EmplacementsDuNiveau & Pick<NiveauDeCarriere, 'characteristics'>)[] = [
    {
      niveau: 1,
      skills: A(['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9']),
      talents: A(['t1', 't2']),
      characteristics: ['capacite-de-combat', 'force', 'endurance'],
    },
    {
      niveau: 2,
      skills: A(['s10', 's11']),
      talents: A(['t3']),
      characteristics: ['agilite'],
    },
  ];
  const source = { book: 'livre-de-base' as const, page: 1 };
  const cat = catalogueAvec({
    'skills.json': LEVELS.flatMap((l) => l.skills as { id: string }[]).map(({ id }) => ({ id, type: 'skills' as const, label: id, characteristic: 'agilite' as const, acces: 'base' as const, specs: [], source })),
    'talents.json': LEVELS.flatMap((l) => l.talents as { id: string }[]).map(({ id }) => ({ id, type: 'talents' as const, label: id, max: 1, test: null, specs: [], source })),
  });
  const completionOpts = (level: number) => ({
    skillSlots: skillSlots(LEVELS, level, cat),
    talentSlots: talentSlots(LEVELS, level, cat),
    careerChars: LEVELS.filter((l) => l.niveau <= level).flatMap((l) => l.characteristics),
    designations: {},
  });

  // Héros qui COMPLÈTE le Niveau 1 : les 3 caracs DE CARRIÈRE à 5 Augmentations (et pas les
  // 7 autres — LDB 07 l.124 : « toutes les Caractéristiques… disponibles à votre Niveau »),
  // 8 compétences du Niveau à 5, 1 talent du Niveau.
  const completedHero = (xp: number): Combatant =>
    ({
      ...hero(xp),
      career: 'Test',
      charAdvances: { 'capacite-de-combat': 5, force: 5, endurance: 5 },
      skills: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].map((id) => ({ id, characteristic: 'agilite', advances: 5 })),
      talents: [{ talentId: 't1', times: 1 }],
      careerLevel: 1,
    }) as unknown as Combatant;

  it('careerCompletionAdvances = 5 × Niveau (l.127-132)', () => {
    expect(careerCompletionAdvances(1, catalogueDuProcessus())).toBe(5);
    expect(careerCompletionAdvances(2, catalogueDuProcessus())).toBe(10);
    expect(careerCompletionAdvances(4, catalogueDuProcessus())).toBe(20);
  });
  it('isCareerLevelComplete : vrai avec les 3 caracs DE CARRIÈRE + 8 compétences + 1 talent', () => {
    expect(isCareerLevelComplete(completedHero(0), 1, completionOpts(1), cat)).toBe(true);
  });
  it('isCareerLevelComplete : faux si une caractéristique DE CARRIÈRE sous le seuil', () => {
    const h = completedHero(0);
    h.charAdvances!.endurance = 4;
    expect(isCareerLevelComplete(h, 1, completionOpts(1), cat)).toBe(false);
  });
  it('isCareerLevelComplete : les caracs HORS carrière ne comptent pas', () => {
    const h = completedHero(0);
    h.charAdvances = { ...h.charAdvances, sociabilite: 0 }; // Soc hors carrière à 0 → sans effet
    expect(isCareerLevelComplete(h, 1, completionOpts(1), cat)).toBe(true);
  });
  it('isCareerLevelComplete : faux si moins de 8 compétences au seuil', () => {
    const h = completedHero(0);
    h.skills = h.skills.slice(0, 7);
    expect(isCareerLevelComplete(h, 1, completionOpts(1), cat)).toBe(false);
  });
  it('isCareerLevelComplete : faux sans aucun talent du Niveau', () => {
    const h = completedHero(0);
    h.talents = [];
    expect(isCareerLevelComplete(h, 1, completionOpts(1), cat)).toBe(false);
  });
  it('niveau 2 : seuil 10, compétences CUMULATIVES (l.78) mais talent du niveau COURANT (LDB 07 l.103)', () => {
    const h = completedHero(0);
    h.careerLevel = 2;
    h.charAdvances = { 'capacite-de-combat': 10, force: 10, endurance: 10, agilite: 10 };
    h.skills = h.skills.map((s) => ({ ...s, advances: 10 })); // 8 compétences du Niveau 1 à 10
    expect(isCareerLevelComplete(h, 2, completionOpts(2), cat)).toBe(false); // T1 n'est PAS du niveau 2
    h.talents = [{ talentId: 't3', times: 1 }];
    expect(isCareerLevelComplete(h, 2, completionOpts(2), cat)).toBe(true);
  });
  it('un emplacement « (Toutes) » est tenu par la mieux montée de ses spécialisations (CRB 018 l.107)', () => {
    const levels: EmplacementsDuNiveau[] = [{ niveau: 1, skills: [...A(['s1', 's2', 's3', 's4', 's5', 's6', 's7']), { id: 'savoir', choix: 'toutes' }], talents: A(['t1']) }];
    const opts = { ...completionOpts(1), skillSlots: skillSlots(levels, 1, cat), talentSlots: talentSlots(levels, 1, cat) };
    const h = completedHero(0);
    h.skills = [
      ...h.skills.slice(0, 7),
      { id: 'savoir', spec: 'region', characteristic: 'intelligence', advances: 3 },
      { id: 'savoir', spec: 'remedes', characteristic: 'intelligence', advances: 4 },
    ] as Combatant['skills'];
    expect(isCareerLevelComplete(h, 1, opts, cat)).toBe(false);
    h.skills[8] = { ...h.skills[8], advances: 5 };
    expect(isCareerLevelComplete(h, 1, opts, cat)).toBe(true);
  });
  it('coutDuChangement : 100 si complété, 200 sinon (l.120)', () => {
    expect(coutDuChangement(hero(0), true)).toBe(100);
    expect(coutDuChangement(hero(0), false)).toBe(200);
  });
  it('validateCareerChange : niveau suivant EXIGE la complétion (l.137) ; pas de saut', () => {
    const h = completedHero(500);
    expect(validateCareerChange(h, 'Test', 2, { completed: true, sameClass: true, targetLevelExists: true }).ok).toBe(true);
    expect(raisonDe(validateCareerChange(h, 'Test', 2, { completed: false, sameClass: true, targetLevelExists: true }))).toEqual({ motif: 'levelNotCompleted' });
    expect(raisonDe(validateCareerChange(h, 'Test', 3, { completed: true, sameClass: true, targetLevelExists: true }))).toEqual({ motif: 'jumpNeedsGm' }); // saut
  });
  it('validateCareerChange : autre carrière → niveau 1 imposé (LDB 07 l.144), +100 hors Classe', () => {
    const h = completedHero(500);
    expect(raisonDe(validateCareerChange(h, 'Érudit', 2, { completed: true, sameClass: true, targetLevelExists: true }))).toEqual({ motif: 'newCareerFirstLevel' });
    expect(validateCareerChange(h, 'Érudit', 1, { completed: true, sameClass: true, targetLevelExists: true }).cost).toBe(100);
    expect(validateCareerChange(h, 'Érudit', 1, { completed: true, sameClass: false, targetLevelExists: true }).cost).toBe(200);
    expect(validateCareerChange(h, 'Érudit', 1, { completed: false, sameClass: false, targetLevelExists: true }).cost).toBe(300);
  });
  it('validateCareerChange : Niveau absent, même Niveau, Espèce fermée, descente fermée au 5e — chacun son motif (LDB 07 l.137 ; CRB 048 l.72)', () => {
    const h = completedHero(500);
    const ctx = { completed: true, sameClass: true, targetLevelExists: true };
    expect(raisonDe(validateCareerChange(h, 'Test', 2, { ...ctx, targetLevelExists: false }))).toEqual({ motif: 'unknownLevel' });
    expect(raisonDe(validateCareerChange(h, 'Test', 1, ctx))).toEqual({ motif: 'sameLevel' });
    expect(raisonDe(validateCareerChange(h, 'Érudit', 1, { ...ctx, especeFermee: true }))).toEqual({ motif: 'especeFermee' });
    const h5 = { ...completedHero(500), progression: '5e', careerLevel: 2 } as Combatant;
    expect(raisonDe(validateCareerChange(h5, 'Test', 1, ctx))).toEqual({ motif: 'descenteFermee' });
  });
  it('validateCareerChange : redescendre à un niveau inférieur de la même carrière', () => {
    const h = completedHero(500);
    h.careerLevel = 2;
    expect(validateCareerChange(h, 'Test', 1, { completed: false, sameClass: true, targetLevelExists: true })).toMatchObject({ ok: true, cost: 200 });
  });
  it('changeCareer : déduit le coût et met à jour carrière + niveau ; refus si PX insuffisants', () => {
    const h = completedHero(150);
    const r = changeCareer(h, 'Érudit', 1, { completed: true, sameClass: true, targetLevelExists: true });
    expect(r).toEqual({ ok: true, cost: 100 });
    expect(h.career).toBe('Érudit');
    expect(h.careerLevel).toBe(1);
    expect(h.xp).toBe(50);
    const poor = hero(50);
    poor.career = 'Test';
    const refused = changeCareer(poor, 'Soldat', 1, { completed: false, sameClass: true, targetLevelExists: true }); // 200 PX requis
    expect(raisonDe(refused)).toEqual({ motif: 'pxInsuffisants' });
  });

  it("changeCareer : `careerHistory` garde chaque Carrière portée à son plus haut Niveau atteint, qu'une rétrogradation ne baisse pas (AA 85 l.5 ; EDOC 095 l.13)", () => {
    const h = completedHero(1000); // career: 'Test', Niveau 1
    const ctx = { completed: true, sameClass: true, targetLevelExists: true };
    for (const [career, level] of [['Érudit', 1], ['Érudit', 2], ['Test', 1]] as const) expect(changeCareer(h, career, level, ctx).ok).toBe(true);
    expect(h.careerHistory).toEqual({ Test: 1, 'Érudit': 2 });
    expect([niveauNeuf(h, 'Érudit', 1), niveauNeuf(h, 'Érudit', 2), niveauNeuf(h, 'Érudit', 3)]).toEqual([false, false, true]);
    expect(changeCareer(h, 'Érudit', 1, ctx).ok).toBe(true);
    expect(h.careerHistory).toEqual({ Test: 1, 'Érudit': 2 });
  });

  it('gmJump : SAUT de Niveau supérieur non-adjacent — refusé sans accord MJ, permis avec (l.140)', () => {
    const h = completedHero(500); // Test niv.1 complété
    expect(raisonDe(validateCareerChange(h, 'Test', 3, { completed: true, sameClass: true, targetLevelExists: true }))).toEqual({ motif: 'jumpNeedsGm' });
    expect(validateCareerChange(h, 'Test', 3, { completed: true, sameClass: true, targetLevelExists: true, gmJump: true })).toMatchObject({ ok: true, cost: 100 });
  });
  it('gmJump : MÊME Niveau d’une autre Carrière de la Classe — exige complétion + même Classe (l.148)', () => {
    const h = completedHero(500); // niv.1
    // Sans accord MJ : autre carrière → niveau 1 seulement (le niveau courant ≠ 1 refusé)
    h.careerLevel = 2;
    expect(raisonDe(validateCareerChange(h, 'Érudit', 2, { completed: true, sameClass: true, targetLevelExists: true }))).toEqual({ motif: 'newCareerFirstLevel' });
    // Avec accord MJ + complété + même Classe : accès au MÊME niveau (2) pour 100 PX
    expect(validateCareerChange(h, 'Érudit', 2, { completed: true, sameClass: true, targetLevelExists: true, gmJump: true })).toMatchObject({ ok: true, cost: 100 });
    // Classe différente : refusé même avec accord MJ (le même-niveau exige la MÊME Classe)
    expect(raisonDe(validateCareerChange(h, 'Érudit', 2, { completed: true, sameClass: false, targetLevelExists: true, gmJump: true }))).toEqual({ motif: 'newCareerFirstLevel' });
    // Non complété : refusé
    expect(raisonDe(validateCareerChange(h, 'Érudit', 2, { completed: false, sameClass: true, targetLevelExists: true, gmJump: true }))).toEqual({ motif: 'newCareerFirstLevel' });
  });
});

describe('mentorBlocks — Augmentation hors carrière + mentor (LDB 07 l.89)', () => {
  it('bloque une Augmentation hors carrière quand la règle est active et sans mentor', () => {
    expect(mentorBlocks(false, true, false)).toBe(true); // hors carrière, règle ON, pas de mentor
    expect(mentorBlocks(false, true, true)).toBe(false); // mentor présent
    expect(mentorBlocks(false, false, false)).toBe(false); // règle OFF
    expect(mentorBlocks(true, true, false)).toBe(false); // in-carrière : jamais bloqué
  });
});

describe('les Carrières préalables d’une Compétence, et ce qui l’exclut (VDM 19 l.59, VDM 20 l.18-29)', () => {
  const psychometrie = { kind: 'competence', competence: { id: 'psychometrie' } } as const;
  const augure = { kind: 'competence', competence: { id: 'augure' } } as const;
  const humain = (carriere: Partial<Combatant>): Combatant => ({ ...hero(1000), species: 'humains-reiklander', ...carriere });
  const avecPoints = (id: string): Partial<Combatant> => ({ career: 'mystique', skills: [{ id, characteristic: 'intelligence', advances: 5 }] });
  const PREALABLES = ['mystique', 'sorcier-de-village', 'nonne', 'pretre', 'devin', 'pretre-guerrier', 'sorcier-dissident', 'sorcier'];

  it.each([[true], [false]])('sans aucune des huit, l’Augmentation se refuse et ne coûte rien (en carrière : %s)', (enCarriere) => {
    const soldat = humain({ career: 'soldat', skills: [{ id: 'psychometrie', characteristic: 'intelligence', advances: 5 }] });
    expect(coutDeLAugmentation(soldat, psychometrie, enCarriere)).toEqual({ ok: false, raison: { motif: 'carrierePrealable', carrieres: PREALABLES } });
    expect(raisonDe(buySkillAdvance(soldat, psychometrie.competence, enCarriere))).toMatchObject({ motif: 'carrierePrealable' });
    expect([soldat.xp, soldat.skills[0].advances]).toEqual([1000, 5]);
  });

  it.each([
    ['mystique', { career: 'mystique' }], ['sa jumelle de la 5e', { career: 'mystique-5e' }], ['un Sorcier des Vents', { career: 'hierophante' }],
    ['le Prêtre de Myrmidia', { career: 'pretre-de-myrmidia' }], ['le Devin', { career: 'devin' }],
    ['une Carrière quittée', { career: 'soldat', careerHistory: { nonne: 1, soldat: 1 } }],
  ])('%s l’ouvre', (_nom, carriere: Partial<Combatant>) => {
    expect(coutDeLAugmentation(humain(carriere), psychometrie, false)).toEqual({ ok: true, cout: 20 });
  });

  it('l’Augure et la Psychométrie s’excluent dans les deux sens ; une autre Compétence n’y perd rien', () => {
    expect(coutDeLAugmentation(humain(avecPoints('augure')), psychometrie, false)).toEqual({ ok: false, raison: { motif: 'incompatible', avec: { type: 'skill', id: 'augure' } } });
    expect(coutDeLAugmentation(humain(avecPoints('psychometrie')), augure, false)).toEqual({ ok: false, raison: { motif: 'incompatible', avec: { type: 'skill', id: 'psychometrie' } } });
    expect(coutDeLAugmentation(humain(avecPoints('psychometrie')), { kind: 'competence', competence: { id: 'intuition' } }, false).ok).toBe(true);
    expect(coutDeLAugmentation(humain({ career: 'soldat' }), augure, false).ok).toBe(true);
  });
});
