import { talentMaxById } from './acquisitionTalents';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { Combatant } from './types';
import {
  skillSlots,
  talentSlots,
  availableChars,
  inCareerStatus,
  slotCovers,
  designateSlot,
  designationsFor,
  freeSlotFor,
  refusDeLaPrise,
  heldArcaneDomains,
  arcaneDomainCap,
  arcaneDomainGate,
  wildcardSpecs,
  prisParLesAutres,
  talentSlotsUpTo,
  competenceDeGain,
  type EmplacementsDuNiveau,
} from './careerSlots';
import { garanti } from '../lib/garanti';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { levelsForCareer, type NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { specLabel } from '../data/schemas/catalogue/libelles';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { TypeEntite } from '../data/schemas/grammaire/ref';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(livre);
const careerLevels = collectionDuCatalogue('careerLevels', cat);
const idDeFixture = <T extends TypeEntite>(type: T, id: string) => idDeFixtureSousCatalogue(type, id, undefined, cat);

const hero = (over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({
    id: 'h',
    label: 'H',
    camp: 'groupe',
    career: 'C1',
    careerLevel: 1,
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10),
    advantage: elanFixe(0),
    conditions: [],
    weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [],
    talents: [],
    movement: 4,
    ...over,
  });

// Carrière factice C1 : « Sens aiguisé (Au choix) » aux niveaux 1 ET 2 (comme Érudit avec
// Savoir) — le scénario complet de désignation se joue dessus.
const C1: (EmplacementsDuNiveau & Pick<NiveauDeCarriere, 'characteristics'>)[] = [
  {
    niveau: 1,
    skills: [{ id: 'charme' }, { id: 'savoir', choix: true }],
    talents: [{ id: 'sens-aiguise', choix: true }, { id: 'baratiner' }],
    characteristics: ['force', 'endurance', 'sociabilite'],
  },
  {
    niveau: 2,
    skills: [{ id: 'ragot' }, { id: 'savoir', choix: true }],
    talents: [{ id: 'sens-aiguise', choix: true }, { id: 'sociable' }],
    characteristics: ['agilite'],
  },
];

describe('disponibilité par niveaux (LDB 07 l.43/76/103)', () => {
  it('skillSlots : cumul des niveaux ≤ courant ; talentSlots : niveau courant seul', () => {
    expect(skillSlots(C1, 1, cat).map((s) => s.entry)).toEqual(['Charme', 'Savoir (Au choix)']);
    expect(skillSlots(C1, 2, cat).map((s) => s.entry)).toEqual(['Charme', 'Savoir (Au choix)', 'Ragot', 'Savoir (Au choix)']);
    expect(talentSlots(C1, 2, cat).map((s) => s.entry)).toEqual(['Sens aiguisé (Au choix)', 'Sociable']);
    expect(availableChars(C1, 2)).toEqual(['force', 'endurance', 'sociabilite', 'agilite']);
  });
});

describe('scénario complet : Sens aiguisé espèce + emplacements « (Au choix) » par carrière', () => {
  // Les Talents de `C1` sont des références STRUCTURÉES par id (`sens-aiguise`, specs `gout`/`ouie`…) :
  // la couverture d'un joker juge la spec contre le catalogue de l'entrée (`slotCovers`).
  it('1) désignation GRATUITE de la spec déjà possédée → in-carrière, montable (200 PX au ×2)', () => {
    const h = hero({ talents: [{ talentId: 'sens-aiguise', spec: 'gout', times: 1 }] });
    const slots1 = talentSlots(C1, 1, cat);
    // Avant désignation : le slot libre couvre Goût.
    expect(inCareerStatus(slots1, {}, 'sens-aiguise', 'gout', undefined, cat)).toBe('free');
    const slot = freeSlotFor(slots1, {}, 'sens-aiguise', 'gout', undefined, cat)!;
    expect(designateSlot(h, 'C1', slot, 'sens-aiguise', 'gout', slots1, cat).ok).toBe(true);
    expect(inCareerStatus(slots1, designationsFor(h, 'C1', cat), 'sens-aiguise', 'gout', undefined, cat)).toBe('designated');
    // Une AUTRE spec n'est plus couverte par ce slot (désigné).
    expect(inCareerStatus(slots1, designationsFor(h, 'C1', cat), 'sens-aiguise', 'ouie', undefined, cat)).toBe(null);
  });

  it('2) au niveau 2, le NOUVEAU slot peut désigner la spec prise au niveau 1 (LDB 08 l.140)', () => {
    const h = hero({ careerLevel: 2, talents: [{ talentId: 'sens-aiguise', spec: 'gout', times: 1 }, { talentId: 'sens-aiguise', spec: 'ouie', times: 1 }] });
    const slots1 = talentSlots(C1, 1, cat);
    const slots2 = talentSlots(C1, 2, cat);
    const all = [...slots1, ...slots2];
    // Niveau 1 : Ouïe avait été désignée (achat à 100 PX à l'époque).
    designateSlot(h, 'C1', slots1[0], 'sens-aiguise', 'ouie', all, cat);
    const des = designationsFor(h, 'C1', cat);
    // L'exclusion ne porte que sur les emplacements du MÊME niveau : Ouïe reste libre au niveau 2.
    expect(inCareerStatus(slots2, des, 'sens-aiguise', 'ouie', all, cat)).toBe('free');
    expect(inCareerStatus(slots2, des, 'sens-aiguise', 'toucher', all, cat)).toBe('free');
    expect(designateSlot(h, 'C1', slots2[0], 'sens-aiguise', 'ouie', all, cat).ok).toBe(true);
  });

  it('un emplacement déjà désigné ne se redésigne pas sur une autre spécialisation (alreadyDesignated)', () => {
    const h = hero();
    const slots1 = talentSlots(C1, 1, cat);
    expect(designateSlot(h, 'C1', slots1[0], 'sens-aiguise', 'ouie', slots1, cat)).toEqual({ ok: true });
    expect(designateSlot(h, 'C1', slots1[0], 'sens-aiguise', 'gout', slots1, cat)).toEqual({ ok: false, reason: { motif: 'alreadyDesignated' } });
  });

  it('3) changement de carrière : les désignations sont PAR carrière — tout sens redevient désignable', () => {
    const h = hero({ talents: [{ talentId: 'sens-aiguise', spec: 'gout', times: 1 }, { talentId: 'sens-aiguise', spec: 'ouie', times: 1 }] });
    const slots1 = talentSlots(C1, 1, cat);
    designateSlot(h, 'C1', slots1[0], 'sens-aiguise', 'ouie', slots1, cat);
    // Carrière C2 (autre carrière, même type de slot) : aucune désignation → tout est libre.
    const C2: EmplacementsDuNiveau[] = [C1[0]];
    const slots = talentSlots(C2, 1, cat);
    const des = designationsFor(h, 'C2', cat);
    expect(des).toEqual({});
    for (const spec of ['gout', 'ouie', 'toucher']) {
      expect(inCareerStatus(slots, des, 'sens-aiguise', spec, undefined, cat)).toBe('free');
    }
  });

  it('4) un slot ne peut pas désigner le libellé d\'une entrée EXPLICITE de la même carrière', () => {
    const LV: EmplacementsDuNiveau[] = [{
      ...C1[0],
      talents: [{ id: 'sens-aiguise', spec: 'vue' }, { id: 'sens-aiguise', choix: true }],
    }];
    const h = hero();
    const slots = talentSlots(LV, 1, cat);
    expect(designateSlot(h, 'C1', slots[1], 'sens-aiguise', 'vue', slots, cat)).toEqual({ ok: false, reason: { motif: 'takenByOther' } });
    expect(designateSlot(h, 'C1', slots[1], 'sens-aiguise', 'odorat', slots, cat).ok).toBe(true);
  });

  it('5) joker RESTREINT « (Goût ou Toucher) » : limité à la liste', () => {
    const LV: EmplacementsDuNiveau[] = [{ ...C1[0], talents: [{ id: 'sens-aiguise', choix: ['gout', 'toucher'] }] }];
    const slots = talentSlots(LV, 1, cat);
    expect(inCareerStatus(slots, {}, 'sens-aiguise', 'gout', undefined, cat)).toBe('free');
    expect(inCareerStatus(slots, {}, 'sens-aiguise', 'vue', undefined, cat)).toBe(null);
  });
});

describe('Maxi des Talents (LDB 10 « Schéma des Talents »)', () => {
  it('Maxi en Bonus de Caractéristique : lu avec les charMod permanents des Talents (LDB 10 l.17)', () => {
    const porteur = combattantDeTest({ characteristics: { endurance: 38 }, talents: [{ talentId: 'tres-resistant', times: 1 }] });
    expect(talentMaxById(porteur, 'dur-a-cuire', undefined, cat)).toBe(4); // E 38 + 5 = 43
    expect(talentMaxById({ ...porteur, talents: [] }, 'dur-a-cuire', undefined, cat)).toBe(3);
  });
  it('Maxi 1 (Lire/Écrire) : atteint dès la 1re acquisition', () => {
    const h = hero({ talents: [{ talentId: 'lire-ecrire', times: 1 }] });
    expect(talentMaxById(h, 'lire-ecrire', undefined, cat)).toBe(1);
    expect(refusDeLaPrise(h, { id: 'lire-ecrire' }, cat)?.motif).toBe('talentMax');
    expect(refusDeLaPrise(h, { id: 'baratiner' }, cat)?.motif).toBeUndefined();
  });
  it('Maxi « Bonus de Caractéristique » : compte les acquisitions de TOUTES les utilisations (LDB 10 l.17-18)', () => {
    // Sens aiguisé : Maxi = Bonus d'Initiative (I 30 → 3).
    const auMaxi = hero({ talents: [{ talentId: 'sens-aiguise', spec: 'gout', times: 3 }] });
    expect(talentMaxById(auMaxi, 'sens-aiguise', undefined, cat)).toBe(3);
    expect(refusDeLaPrise(auMaxi, { id: 'sens-aiguise', spec: 'ouie' }, cat)?.motif).toBe('talentMax');
    const sous = hero({ talents: [{ talentId: 'sens-aiguise', spec: 'gout', times: 2 }] });
    expect(refusDeLaPrise(sous, { id: 'sens-aiguise', spec: 'ouie' }, cat)?.motif).toBeUndefined();
  });
  it('Magie des Arcanes (`grantsArcaneDomain`) : Maxi 1 PAR Domaine (LDB 46 l.180)', () => {
    const h = hero({ talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] });
    expect(refusDeLaPrise(h, { id: 'magie-des-arcanes', spec: 'feu' }, cat)?.motif).toBe('talentMax');
    expect(refusDeLaPrise(h, { id: 'magie-des-arcanes', spec: 'cieux' }, cat)?.motif).toBeUndefined();
  });
});

describe('désignation d\'un emplacement de Groupe d\'arme par specId (données réelles, Phase 3 weapon-groups)', () => {
  it('Gladiateur N2 « Corps à corps (Fléau ou À deux mains) » : désigne par specId réel, affichage via specLabel', () => {
    const levels = levelsForCareer('gladiateur', cat);
    const sSlots = skillSlots(levels, 2, cat);
    const slot = sSlots.find((s) => s.niveau === 2 && s.options[0]?.optionId === 'corps-a-corps' && s.options[0]?.specOptions)!;
    expect(slot).toBeTruthy();
    expect(slot.options[0].specOptions).toEqual(['fleau', 'deux-mains']); // specs = ids de Groupe d'arme, pas des libellés FR
    const h = hero({ career: 'gladiateur', careerLevel: 2 });
    // Désignation par (optionId, specId) — jamais un libellé reparsé.
    expect(designateSlot(h, 'gladiateur', slot, 'corps-a-corps', 'deux-mains', sSlots, cat).ok).toBe(true);
    expect(inCareerStatus(sSlots, designationsFor(h, 'gladiateur', cat), 'corps-a-corps', 'deux-mains', undefined, cat)).toBe('designated');
    // L'affichage résout l'id de Groupe d'arme en libellé FR (jamais l'id brut à l'écran).
    expect(specLabel('skills', 'corps-a-corps', 'deux-mains', cat)).toBe('Deux-mains');
  });
});

describe('un emplacement « (Au choix) » se désigne par une spécialisation (LDB 10 l.17)', () => {
  const tSlots = talentSlots(levelsForCareer('pretre', cat), 1, cat);
  const beni = tSlots.find((s) => s.options.some((o) => o.optionId === 'beni' && o.wildcard))!;
  it('Béni (Au choix) du Prêtre : couvert par une spécialisation, jamais nu', () => {
    expect(beni, 'Prêtre N1 porte « Béni (Au choix) »').toBeDefined();
    expect(slotCovers(beni, 'beni', undefined, cat)).toBe(false);
    expect(slotCovers(beni, 'beni', 'sigmar', cat)).toBe(true);
  });
  it('une désignation « beni » nue déjà persistée n\'est pas lue : l\'emplacement redevient à désigner', () => {
    const h = hero({ career: 'pretre', careerSlotChoices: { pretre: { [beni.key]: 'beni' } } });
    expect(designationsFor(h, 'pretre', cat)).toEqual({});
    expect(inCareerStatus(tSlots, designationsFor(h, 'pretre', cat), 'beni', undefined, undefined, cat)).toBeNull();
    expect(freeSlotFor(tSlots, designationsFor(h, 'pretre', cat), 'beni', 'sigmar', undefined, cat)).toBe(beni);
    expect(designateSlot(h, 'pretre', beni, 'beni', 'sigmar', tSlots, cat).ok).toBe(true);
    expect(h.careerSlotChoices?.pretre).toEqual({ [beni.key]: 'beni|sigmar' });
  });
  it('Béni du Prêtre (catalogue FERMÉ) : la sentinelle et une spécialisation hors pool ne couvrent pas', () => {
    expect(slotCovers(beni, 'beni', 'Au choix', cat)).toBe(false);
    expect(slotCovers(beni, 'beni', 'zzz-inexistant', cat)).toBe(false);
  });
  it('un joker de Compétence (spécialisations OUVERTES) est couvert par un texte libre, jamais par la sentinelle', () => {
    const savoir = skillSlots(levelsForCareer('enqueteur', cat), 3, cat).find((s) => s.options.some((o) => o.optionId === 'savoir' && o.wildcard))!;
    expect(savoir, 'Enquêteur N3 porte « Savoir (Au choix) »').toBeDefined();
    expect(slotCovers(savoir, 'savoir', 'une-specialisation-creee', cat)).toBe(true);
    expect(slotCovers(savoir, 'savoir', 'Au choix', cat)).toBe(false);
  });
  it('un emplacement à groupe est couvert par ses membres et par un texte libre, jamais par une spécialisation d’un autre genre ; LDB 08 l.140', () => {
    const region = skillSlots(levelsForCareer('intendant', cat), 1, cat).find((s) => s.options.some((o) => o.optionId === 'savoir'))!;
    expect(region.needsChoice).toBe(true);
    expect(['reikland', 'une-region-inventee', 'histoire', 'region'].map((spec) => slotCovers(region, 'savoir', spec, cat))).toEqual([true, true, false, false]);
  });
  it('un joker de Compétence au catalogue FERMÉ (`specsOpen` absent de l’entrée) n’est couvert que par son pool', () => {
    const cac = skillSlots(levelsForCareer('milicien', cat), 1, cat).find((s) => s.options.some((o) => o.optionId === 'corps-a-corps' && o.wildcard))!;
    expect(cac, 'Milicien N1 porte « Corps à corps (Au choix) »').toBeDefined();
    expect(slotCovers(cac, 'corps-a-corps', 'une-specialisation-creee', cat)).toBe(false);
    expect(slotCovers(cac, 'corps-a-corps', 'escrime', cat)).toBe(true);
  });
  it('un joker de Talent à entrée OUVERTE (`specsOpen` de l’entrée) est couvert par un texte libre, jamais par la sentinelle', () => {
    const savant = talentSlots(levelsForCareer('erudit', cat), 3, cat).find((s) => s.options.some((o) => o.optionId === 'savant' && o.wildcard))!;
    expect(savant, 'Érudit N3 porte « Savant (Au choix) »').toBeDefined();
    expect(slotCovers(savant, 'savant', 'une-specialisation-creee', cat)).toBe(true);
    expect(slotCovers(savant, 'savant', 'Au choix', cat)).toBe(false);
  });
  it('freeSlotFor / designateSlot refusent Béni nu', () => {
    expect(freeSlotFor(tSlots, {}, 'beni', undefined, undefined, cat)).toBeUndefined();
    const h = hero({ career: 'pretre' });
    expect(designateSlot(h, 'pretre', beni, 'beni', undefined, tSlots, cat)).toEqual({ ok: false, reason: { motif: 'notCovered' } });
    expect(designationsFor(h, 'pretre', cat)).toEqual({});
  });
});

describe('wildcardSpecs — pool d’un joker (SOURCE UNIQUE créateur + avancement)', () => {
  const joker = (optionId: string, specOptions?: string[]) => ({ optionId, ...(specOptions ? { specOptions } : {}) });
  it('Béni → cultes du registre (ids ; dont les dieux gnomes NADJ)', () => {
    const s = wildcardSpecs(joker('beni'), 'talent', cat);
    expect(s).toContain('sigmar');
    expect(s).toContain('evawn');
  });
  it('Magie des Arcanes → ids de domaine (specs id-based, data-driven)', () => {
    expect(wildcardSpecs(joker('magie-des-arcanes'), 'talent', cat)).toEqual(expect.arrayContaining(['feu', 'ombres', 'metal']));
  });
  it('Magie du Chaos → les dieux du Chaos, et le Chaos Indivisible (EDOC 102 l.5)', () => {
    expect(wildcardSpecs(joker('magie-du-chaos'), 'talent', cat).sort()).toEqual(['chaos-indivisible', 'nurgle', 'slaanesh', 'tzeentch']);
  });
  it('Invocation → cultes (ids)', () => {
    expect(wildcardSpecs(joker('invocation'), 'talent', cat)).toContain('sigmar');
  });
  it('id absent du catalogue → []', () => {
    expect(wildcardSpecs(joker('inexistant-xyz'), 'skill', cat)).toEqual([]);
  });
  it('liste restreinte « (A ou B) » : prime sur le pool de la def', () => {
    expect(wildcardSpecs(joker('beni', ['sigmar']), 'talent', cat)).toEqual(['sigmar']);
  });
});

describe('Domaines magiques multiples (Talent Magie des Arcanes — VDM 10 l.190-192 / LDB 46 l.180)', () => {
  const domainTalent = (spec: string, times = 1) => ({ talentId: 'magie-des-arcanes', spec, times });
  // 8 sorts RÉELS du Domaine du Feu (spells.json), pour satisfaire « appris 8 Sorts du Domaine précédent ».
  const FEU_SPELLS = ['cauteriser', 'coeurs-ardents', 'couronne-de-flammes', 'grands-feux-d-u-zhul', 'l-egide-d-aqshy', 'l-epee-ardente-de-rhuin', 'mur-de-feu', 'purification'];

  it('heldArcaneDomains : sépare Domaine(s) sombre(s) (Nécromancie/Démonologie) des autres', () => {
    const h = hero({ talents: [domainTalent('feu'), domainTalent('necromancie')] });
    expect(heldArcaneDomains(h, cat)).toEqual({ normal: ['feu'], dark: ['necromancie'] });
  });

  it('arcaneDomainCap : 1 hors elfe, Bonus de Force Mentale pour un lanceur elfe (SpeciesData.arcaneDomainsBonusOf)', () => {
    const human = hero();
    expect(arcaneDomainCap(human, cat)).toBe(1);
    const elf = hero({ species: 'hauts-elfes', characteristics: { ...human.characteristics, 'force-mentale': 42 } });
    expect(arcaneDomainCap(elf, cat)).toBe(4); // Bonus FM 42 → 4
  });

  it('1er Domaine non sombre : toujours autorisé (aucun plafond franchi)', () => {
    expect(arcaneDomainGate(hero(), 'feu', cat).ok).toBe(true);
  });

  it('REFUSÉ : un lanceur non-elfe ne peut pas apprendre un 2e Domaine non sombre (plafond 1)', () => {
    const h = hero({ talents: [domainTalent('feu')] });
    expect(arcaneDomainGate(h, 'metal', cat)).toEqual({ ok: false, reason: { motif: 'domainCap', cap: 1 } });
  });

  it('REFUSÉ : un lanceur elfe sous le plafond mais Domaine précédent pas assez maîtrisé', () => {
    const h = hero({
      species: 'hauts-elfes',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 42, sociabilite: 30 },
      talents: [domainTalent('feu')],
      skills: [{ id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 5 }],
    });
    expect(arcaneDomainGate(h, 'metal', cat)).toEqual({ ok: false, reason: { motif: 'prevDomain', domain: { id: 'feu' }, advances: 5, known: 0, sorts: 8, augmentations: 20 } });
  });

  it('AUTORISÉ : le même lanceur elfe, Domaine précédent MAÎTRISÉ (20 Améliorations Focalisation + 8 Sorts)', () => {
    const h = hero({
      species: 'hauts-elfes',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 42, sociabilite: 30 },
      talents: [domainTalent('feu')],
      skills: [{ id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 20 }],
      spells: FEU_SPELLS,
    });
    expect(arcaneDomainGate(h, 'metal', cat).ok).toBe(true);
  });

  it('Domaine sombre : autorisé EN PLUS d\'un Domaine non sombre, d’un maître ou d’un grimoire (VDM 10 l.192, LDB 46 l.180)', () => {
    const h = hero({ talents: [domainTalent('feu')] });
    const necromancien = hero({ talents: [domainTalent('necromancie')] });
    const livre = (sort: string) => hero({ items: [{ uid: 'g', label: 'Grimoire', kind: 'misc', capabilities: { isGrimoire: true }, sortsEcrits: [sort], qualities: [], enc: 0, equipped: false }] });
    const noir = garanti(cat['spells.json'].find((s) => s.domain?.id === 'necromancie' && s.cn != null), 'necromancie', 'Sort').id;
    const vu = (...groupe: Combatant[]) => arcaneDomainGate(h, 'necromancie', cat, [h, ...groupe]);
    const sansMaitre = { ok: false, reason: { motif: 'darkNeedsTeacher' } };
    expect([vu(), vu(hero({ talents: [domainTalent('demonologie')] })), vu(livre(FEU_SPELLS[0]))]).toEqual([sansMaitre, sansMaitre, sansMaitre]);
    expect([vu(necromancien), vu(livre(noir))]).toEqual([{ ok: true }, { ok: true }]);
  });

  it('REFUSÉ : un Domaine sombre ne peut pas être le PREMIER Domaine appris (LDB 46 l.180 : « en plus d\'un autre Domaine »)', () => {
    expect(arcaneDomainGate(hero(), 'necromancie', cat)).toEqual({ ok: false, reason: { motif: 'darkNeedsNormal' } });
  });

  it('REFUSÉ : un 2e Domaine sombre (un seul autorisé)', () => {
    const h = hero({ talents: [domainTalent('necromancie')] });
    expect(arcaneDomainGate(h, 'demonologie', cat)).toEqual({ ok: false, reason: { motif: 'darkOnlyOne' } });
  });

  it('Domaine déjà possédé : toujours autorisé (relève de refusDeLaPrise, pas de ce gate)', () => {
    const h = hero({ talents: [domainTalent('feu')] });
    expect(arcaneDomainGate(h, 'feu', cat).ok).toBe(true);
  });
});

describe('prisParLesAutres — pool libre d\'un joker (LDB 06 l.219)', () => {
  const levels = levelsForCareer('gladiateur', cat);
  const slots = skillSlots(levels, 1, cat);
  const joker = slots.find((s) => s.needsChoice)!;
  const libres = (designations: Record<string, string>) => {
    const pris = prisParLesAutres(joker, slots, designations);
    return wildcardSpecs(joker.options[0], 'skill', cat).filter((spec) => !pris.has(`${joker.options[0].optionId}|${spec}`));
  };
  it('le pool libre ne contient pas la référence d\'un autre emplacement, et CONTIENT sa propre désignation', () => {
    const pool = libres({ [joker.key]: 'corps-a-corps|escrime' });
    expect(pool).not.toContain('bagarre');
    expect(pool).toContain('escrime');
  });
});

describe('portée de l\'exclusion : les emplacements du MÊME niveau (LDB 06 l.219 ; LDB 08 l.140)', () => {
  it('au Niveau 2, un joker désigne une spécialisation tenue au Niveau 1 ; au même niveau, il ne peut pas', () => {
    const soldat = skillSlots(levelsForCareer('soldat', cat), 2, cat);
    const joker2 = soldat.find((s) => s.niveau === 2 && s.needsChoice && s.options[0].optionId === 'corps-a-corps')!;
    expect(soldat.some((s) => s.niveau === 1 && !s.needsChoice && s.options[0].optionId === 'corps-a-corps' && s.options[0].spec === 'base')).toBe(true);
    expect(designateSlot(hero({ career: 'soldat', careerSlotChoices: {} }), 'soldat', joker2, 'corps-a-corps', 'base', soldat, cat)).toEqual({ ok: true });

    const glad = skillSlots(levelsForCareer('gladiateur', cat), 1, cat);
    const joker1 = glad.find((s) => s.needsChoice)!;
    expect(designateSlot(hero({ career: 'gladiateur', careerSlotChoices: {} }), 'gladiateur', joker1, 'corps-a-corps', 'bagarre', glad, cat)).toEqual({ ok: false, reason: { motif: 'takenByOther' } });
  });
});

describe('emplacements de carrière — la clé résume l’emplacement en ids (#1924)', () => {
  it('Soldat, Niveau 1, 7e Compétence : « Musicien » se résume en ids, jamais en libellés', () => {
    const levels = levelsForCareer('soldat', cat);
    const cle = [...skillSlots(levels, 4, cat), ...talentSlotsUpTo(levels, 4, cat)].find((s) => s.key.startsWith('1:skill:6:'))!.key;
    expect(cle).toBe('1:skill:6:musicien*');
  });
});

describe('un emplacement « (Toutes) » couvre chaque spécialisation de son pool sans désignation (CRB 018 l.107)', () => {
  const NIVEAU: EmplacementsDuNiveau[] = [{ niveau: 1, skills: [{ id: 'savoir', choix: 'toutes' }], talents: [{ id: 'sens-aiguise', choix: 'toutes' }] }];
  const [savoir] = skillSlots(NIVEAU, 1, cat);
  const [sens] = talentSlots(NIVEAU, 1, cat);
  it('ni la Compétence ni le Talent n’attendent de désignation', () => {
    expect(savoir.needsChoice).toBe(false);
    expect(sens.needsChoice).toBe(false);
    expect(savoir.entry).toBe('Savoir (Toutes)');
  });
  it('deux spécialisations distinctes sont l’une et l’autre de carrière', () => {
    expect(inCareerStatus([savoir], {}, 'savoir', 'reikland', undefined, cat)).toBe('explicit');
    expect(inCareerStatus([savoir], {}, 'savoir', 'remedes', undefined, cat)).toBe('explicit');
    const [une, autre] = wildcardSpecs(sens.options[0], 'talent', cat).slice(0, 2);
    expect(inCareerStatus([sens], {}, 'sens-aiguise', une, undefined, cat)).toBe('explicit');
    expect(inCareerStatus([sens], {}, 'sens-aiguise', autre, undefined, cat)).toBe('explicit');
  });
  it('l’entrée nue, sans spécialisation, ne le couvre pas', () => {
    expect(inCareerStatus([savoir], {}, 'savoir', undefined, undefined, cat)).toBeNull();
  });
});

describe('`slotCovers` et `wildcardSpecs` lisent le catalogue passé (#5256)', () => {
  const source = { book: idDeFixture('book', 'livre-de-la-fixture-5256'), page: 1 };
  const competence = { type: 'skills' as const, characteristic: 'dexterite' as const, acces: 'base' as const, source };
  const CAT = catalogueDeTest({
    'skills.json': [
      { ...competence, id: 'cs-fermee', label: 'Fermée', specs: [{ id: 'cs-neuve', label: 'Neuve' }, { id: 'cs-hors-pool', label: 'Hors pool', pool: false }] },
      { ...competence, id: 'cs-ouverte', label: 'Ouverte', specsOpen: true, specs: [{ id: 'cs-libellee', label: 'Libellée' }] },
      { ...competence, id: 'cs-source', label: 'À source', specsSource: 'weaponGroupsMelee' },
    ],
    'talents.json': [{ id: 'cs-talent', type: 'talents', label: 'Talent', source, max: 1, specs: [{ id: 'cs-talent-neuve', label: 'Neuve' }] }],
    'weaponGroups.json': [
      { id: 'cs-groupe-neuf', type: 'weaponGroups', label: 'Mêlée neuve', kind: 'weapon', combat: 'melee', rendu: { id: idDeFixture('rendu', 'arme-blanche') }, source },
      { id: 'cs-groupe-tir', type: 'weaponGroups', label: 'Tir', kind: 'weapon', combat: 'distance', rendu: { id: idDeFixture('rendu', 'arme-blanche') }, source },
    ],
  });
  const joker = (kind: 'skill' | 'talent', optionId: string, specOptions?: string[]) =>
    ({ key: 'k', niveau: 1, kind, entry: optionId, needsChoice: true, options: [{ label: optionId, optionId, wildcard: true, ...(specOptions ? { specOptions } : {}) }] });

  it.each([
    ['joker fermé, spécialisation du pool', joker('skill', 'cs-fermee'), 'cs-fermee', 'cs-neuve', true],
    ['joker fermé, spécialisation hors pool (`pool: false`)', joker('skill', 'cs-fermee'), 'cs-fermee', 'cs-hors-pool', false],
    ['joker fermé, spécialisation inconnue', joker('skill', 'cs-fermee'), 'cs-fermee', 'cs-inconnue', false],
    ['joker fermé, sans spécialisation', joker('skill', 'cs-fermee'), 'cs-fermee', undefined, false],
    ['joker restreint, spécialisation des options', joker('skill', 'cs-fermee', ['cs-neuve']), 'cs-fermee', 'cs-neuve', true],
    ['joker restreint, spécialisation du catalogue hors des options', joker('skill', 'cs-fermee', ['cs-autre']), 'cs-fermee', 'cs-neuve', false],
    ['entrée ouverte, texte libre', joker('skill', 'cs-ouverte'), 'cs-ouverte', 'Texte libre', true],
    ['entrée ouverte, libellé d’une spécialisation du catalogue', joker('skill', 'cs-ouverte'), 'cs-ouverte', 'Libellée', false],
    ['joker à `specsSource`, id de l’univers du catalogue', joker('skill', 'cs-source'), 'cs-source', 'cs-groupe-neuf', true],
    ['joker à `specsSource`, id hors du filtre de l’univers', joker('skill', 'cs-source'), 'cs-source', 'cs-groupe-tir', false],
    ['Talent joker fermé', joker('talent', 'cs-talent'), 'cs-talent', 'cs-talent-neuve', true],
  ] as const)('%s', (_, slot, optionId, spec, couvert) => {
    expect(slotCovers(slot, optionId, spec, CAT)).toBe(couvert);
  });

  it('une spécialisation présente seulement au catalogue passé n’est pas couverte sous le catalogue du livre initial', () => {
    expect(slotCovers(joker('skill', 'cs-source'), 'cs-source', 'cs-groupe-neuf', cat)).toBe(false);
  });

  it('`wildcardSpecs` lit le pool d’une `specsSource` sous le catalogue passé', () => {
    expect(wildcardSpecs({ optionId: 'cs-source' }, 'skill', CAT)).toEqual(['cs-groupe-neuf']);
    expect(wildcardSpecs({ optionId: 'cs-fermee' }, 'skill', CAT)).toEqual(['cs-neuve']);
  });
});

describe('`competenceDeGain` : l’emplacement que désigne le `gain` du Niveau 1 de la carrière (LDB 07 l.82 ; CRB 018 l.65)', () => {
  const career = { id: idDeFixture('career', 'cs-carriere-de-gain') };
  const competence = (id: string) => ({ id: idDeFixture('skill', id) });
  const niveau = (level: number, skills: NiveauDeCarriere['skills'], gain?: NiveauDeCarriere['gain']): NiveauDeCarriere => ({ ...careerLevels[0], characteristics: [], carriere: career, niveau: level, skills, gain });
  const sousLesNiveaux = (niveaux: NiveauDeCarriere[]) =>
    catalogueDeTest({
      ...livre,
      'skills.json': [...(livre['skills.json'] ?? []), ...['cs-a', 'cs-b', 'cs-c', 'cs-d'].map((id) => ({ id, type: 'skills' as const, label: `Compétence ${id}`, characteristic: 'force' as const, acces: 'base' as const, specs: [], source: { book: 'livre-de-base', page: 1 } }))],
      'careerLevels.json': [...careerLevels, ...niveaux],
    });

  it('rend l’emplacement désigné du Niveau 1, joker compris, à sa clé de désignation', () => {
    const joker = { ...competence('cs-b'), choix: true as const };
    const n1 = niveau(1, [competence('cs-a'), competence('cs-b'), joker, competence('cs-c')], joker);
    const n2 = niveau(2, [competence('cs-d')]);
    const cat = sousLesNiveaux([n2, n1]);
    expect(competenceDeGain({ career: career.id }, cat)).toEqual(skillSlots([n1], 1, cat)[2]);
  });
  it('rien sans `gain` au Niveau 1, ni sans carrière', () => {
    const cat = sousLesNiveaux([niveau(1, [competence('cs-a')])]);
    expect(competenceDeGain({ career: career.id }, cat)).toBeUndefined();
    expect(competenceDeGain({}, cat)).toBeUndefined();
  });
});
