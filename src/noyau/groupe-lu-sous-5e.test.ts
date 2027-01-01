/**
 * Un Groupe d'armes lu sous un autre au cœur 5e (`luComme`, #6163 Q8) : ses armes sont de l'autre Groupe pour chaque
 * lecteur (Test, maniement, formes conjurées, Codex), et ses spécialisations se désignent sous l'autre Groupe (bestiaire,
 * gabarits) ; le cœur de la partie tranche, pas l'édition du héros. CRB 020 l.169 ; CRB 086 l.73-78
 */
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combatValue } from '../engine/modeDeCombat';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { conjureFormOptions } from '../engine/conjuredWeapons';
import { competencesDeCarriere, poolDuJoker } from '../engine/character';
import { candidatsDuSlot, skillSlots, type EmplacementsDuNiveau } from '../engine/careerSlots';
import { competencesDeCompletionValidees } from '../engine/advancement';
import { choixOuvertsDuGabarit } from '../engine/gabaritsDeCreature';
import { armementDuPorteurVariable } from '../engine/items/armesDuPorteur';
import { gabaritDObjet } from '../engine/items/gabarit';
import { profilDArmeDuGabarit } from '../engine/items/lots';
import type { ItemInstance, SkillInstance } from '../engine/types';
import { maniementRetenu, opposeSansMainSecondaire } from '../engine/weaponGroup';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import type { NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { refLabel as refLabelAuCatalogue } from '../data/schemas/catalogue/libelles';
import { t as tr } from '../i18n';
import { codexLookupById } from './codex/registry';
import { catalogueDuBanc } from './banc.testkit';
import { competencesDesignees } from './monde/designationsDuProfil';
import { sourceDeLaGraine } from './rollSeam';

const BANC = catalogueDuBanc();
const DOCUMENTS = bibliothequeDe(BANC);
const LU = idDeFixtureSousCatalogue('weaponGroup', 'groupe-lu-de-test', undefined, BANC);
const CIBLE = idDeFixtureSousCatalogue('weaponGroup', 'groupe-cible-de-test', undefined, BANC);
const ARME = 'arme-du-groupe-lu-de-test';
const CREATURE = 'creature-de-test';
const NIVEAU = 'niveau-de-carriere-de-test';
const GABARIT = 'gabarit-de-test';
const source = { book: idDeFixtureSousCatalogue('book', 'livre-de-base', undefined, BANC), page: 1 };

const groupes = (DOCUMENTS['weaponGroups.json'] as LivreDeTest['weaponGroups.json'])!;
const trappings = (DOCUMENTS['trappings.json'] as LivreDeTest['trappings.json'])!;
const creatures = (DOCUMENTS['creatures.json'] as LivreDeTest['creatures.json'])!;
const niveaux = (DOCUMENTS['careerLevels.json'] as LivreDeTest['careerLevels.json'])!;
/** L'arme du Groupe lu, sur le gabarit d'une arme que le banc conjure en Base. */
const modele = trappings.find((t) => t.id === conjureFormOptions({ skills: [{ id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 1 }] }, BANC)[0].weapon)!;

const LIVRE: LivreDeTest = {
  ...DOCUMENTS,
  'weaponGroups.json': [
    ...groupes,
    { id: LU, type: 'weaponGroups', label: 'Groupe lu de test', kind: 'weapon', combat: 'melee', manieLesDefensives: true, opposeSansMainSecondaire: true, source, variants: [{ when: { coeur: '5e' }, source, luComme: { id: CIBLE } }] },
    { id: CIBLE, type: 'weaponGroups', label: 'Groupe cible de test', kind: 'weapon', combat: 'melee', source, variants: [{ when: { rule: idDeFixtureSousCatalogue('regleOptionnelle', 'combat-aa-armement', undefined, BANC) }, source, manieAussi: { base: {} } }] },
  ],
  'trappings.json': [...trappings, { ...modele, id: ARME, label: 'Arme du Groupe lu de test', subType: { id: LU }, variants: undefined }],
  'creatures.json': [...creatures, { ...creatures[0]!, id: CREATURE, label: 'Créature de test', variants: undefined, skills: [{ id: 'corps-a-corps', spec: CIBLE, value: 80 }, { id: 'corps-a-corps', spec: LU, value: 75 }] }],
  'careerLevels.json': [...niveaux, { ...niveaux[0]!, id: NIVEAU, skills: [{ id: 'corps-a-corps', spec: LU }] }],
  'creatureTemplates.json': [
    ...((DOCUMENTS['creatureTemplates.json'] as LivreDeTest['creatureTemplates.json']) ?? []),
    { id: GABARIT, type: 'creatureTemplates', label: 'Gabarit de test', source, skills: [{ plus: 10, emplacements: [{ pick: 1, of: [{ id: 'corps-a-corps', spec: LU }, { id: 'corps-a-corps', spec: CIBLE }, { id: 'corps-a-corps', spec: 'base' }] }] }] },
  ] as unknown as LivreDeTest['creatureTemplates.json'],
};

const C4 = catalogueDeTest(LIVRE);
const C5 = composer(bibliothequeDe(C4), { regles: {}, coeur: '5e' });
const C5_AA = composer(bibliothequeDe(C4), { regles: { 'combat-aa-armement': true }, coeur: '5e' });

const cac = (spec: string, advances: number): SkillInstance => ({ id: 'corps-a-corps', spec, characteristic: 'capacite-de-combat', advances });
const arme = (cat: Catalogue) => profilDArmeDuGabarit(gabaritDObjet(ARME, undefined, undefined, cat)!, cat);

describe('les armes du Groupe lu sont du Groupe cible au cœur 5e', () => {
  it('le Test d’arme retient la spécialisation du Groupe cible', () => {
    const porteur = combattantDeTest({ skills: [cac(CIBLE, 20)] });
    expect(combatValue(porteur, 'melee', arme(C5), C5) - combatValue(porteur, 'melee', arme(C4), C4)).toBeGreaterThanOrEqual(20);
  });

  it('aucune exemption de main secondaire du Groupe lu ne joue', () => {
    expect(opposeSansMainSecondaire(groupeDeLArme(arme(C4), C4), C4)).toBe(true);
    expect(opposeSansMainSecondaire(groupeDeLArme(arme(C5), C5), C5)).toBe(false);
  });

  it('sous les maniements d’Aux Armes, l’arme prend le maniement de Base du Groupe cible', () => {
    const porteur = combattantDeTest({ skills: [cac('base', 30), cac(CIBLE, 10)] });
    expect(maniementRetenu(porteur, arme(C5_AA), 1, C5_AA)?.groupe).toBe('base');
    expect(maniementRetenu(porteur, arme(C5), 1, C5)).toBeUndefined();
    const objet = { ...gabaritDObjet(ARME, undefined, undefined, C5_AA)!, uid: 'arme' } as ItemInstance;
    expect(armementDuPorteurVariable(combattantDeTest({ items: [objet] }), C5_AA)).toBe(true);
    expect(armementDuPorteurVariable(combattantDeTest({ items: [objet] }), C4)).toBe(false);
  });

  it('les formes conjurées d’un lanceur du Groupe cible comptent l’arme', () => {
    const lanceur = { skills: [cac(CIBLE, 10)] };
    expect(conjureFormOptions(lanceur, C5).map((f) => f.weapon)).toContain(ARME);
    expect(conjureFormOptions(lanceur, C4).map((f) => f.weapon)).not.toContain(ARME);
  });

  it('au Codex, la fiche du Groupe cible liste l’arme et le Groupe lu n’a pas de fiche', () => {
    const armes = (id: string, cat: Catalogue) => codexLookupById('weaponGroups', id, bibliothequeDe(cat), cat)?.sections?.flatMap((x) => x.rows.flatMap((r) => (r.t === 'ref' ? [r.id] : [])));
    expect([armes(CIBLE, C5)?.includes(ARME), armes(LU, C5)]).toEqual([true, undefined]);
    expect([armes(CIBLE, C4)?.includes(ARME), armes(LU, C4)?.includes(ARME)]).toEqual([false, true]);
  });

  it('la fiche du Codex nomme le Groupe cible', () => {
    expect(codexLookupById('trappings', ARME, bibliothequeDe(C5), C5)?.sub).toContain('Groupe cible de test');
    expect(codexLookupById('trappings', ARME, bibliothequeDe(C4), C4)?.sub).toContain('Groupe lu de test');
  });
});

describe('les spécialisations du Groupe lu se désignent sous le Groupe cible', () => {
  it('un profil du bestiaire n’en garde qu’une instance, à la valeur imprimée la plus haute', () => {
    const imprime = (lu: number, cible: number) => [{ id: 'corps-a-corps', spec: LU, value: lu }, { id: 'corps-a-corps', spec: CIBLE, value: cible }] as never;
    expect(competencesDesignees(imprime(75, 80), 'x', sourceDeLaGraine, C5)).toEqual([{ id: 'corps-a-corps', spec: CIBLE, value: 80 }]);
    expect(competencesDesignees(imprime(90, 70), 'x', sourceDeLaGraine, C5)).toEqual([{ id: 'corps-a-corps', spec: CIBLE, value: 90 }]);
    expect(competencesDesignees(imprime(75, 80), 'x', sourceDeLaGraine, C4)).toEqual([{ id: 'corps-a-corps', spec: LU, value: 75 }, { id: 'corps-a-corps', spec: CIBLE, value: 80 }]);
  });

  it('la fiche du Codex d’un profil en garde une instance, à la valeur imprimée la plus haute ; celle d’un niveau de carrière nomme le Groupe cible', () => {
    const fiche = (categorie: string, id: string, cat: Catalogue) => codexLookupById(categorie, id, bibliothequeDe(cat), cat)!.sections!
      .find((x) => x.title === tr('codex.fiche.competences'))!.rows.flatMap((r) => (r.t === 'ref' ? [r.show] : []));
    const [escrime, parade] = [CIBLE, LU].map((spec) => refLabelAuCatalogue('skills', { id: 'corps-a-corps', spec }, undefined, C4));
    expect(fiche('creatures', CREATURE, C5)).toEqual([`${escrime} 80`]);
    expect(fiche('creatures', CREATURE, C4)).toEqual([`${escrime} 80`, `${parade} 75`]);
    expect(fiche('careerLevels', NIVEAU, C5)).toEqual([escrime]);
    expect(fiche('careerLevels', NIVEAU, C4)).toEqual([parade]);
  });

  it('un gabarit de créature offre le Groupe cible une fois', () => {
    const offres = (cat: Catalogue) => choixOuvertsDuGabarit(GABARIT, cat).flatMap((c) => c.options.map((o) => o.spec));
    expect(offres(C5)).toEqual([CIBLE, 'base']);
    expect(offres(C4)).toEqual([LU, CIBLE, 'base']);
  });

  it('deux niveaux qui nomment la même Compétence, l’un par le Groupe lu, n’en ouvrent qu’un emplacement, compté une fois', () => {
    const niveaux = [1, 2].map((niveau) => ({ niveau, skills: [{ id: 'corps-a-corps', spec: niveau === 1 ? CIBLE : LU }], talents: [] })) as unknown as EmplacementsDuNiveau[];
    const valides = (cat: Catalogue) => competencesDeCompletionValidees({ skills: [cac(CIBLE, 10), cac(LU, 10)] }, 2, { skillSlots: skillSlots(niveaux, 2, cat), designations: {} }, cat);
    expect(skillSlots(niveaux, 2, C5).flatMap((s) => candidatsDuSlot(s, C5))).toEqual([`corps-a-corps|${CIBLE}`]);
    expect(skillSlots(niveaux, 2, C4).flatMap((s) => candidatsDuSlot(s, C4))).toEqual([`corps-a-corps|${CIBLE}`, `corps-a-corps|${LU}`]);
    expect([valides(C5), valides(C4)]).toEqual([1, 2]);
  });

  it('un héros 5e sous un catalogue 4e garde le Groupe lu : le cœur de la partie tranche, pas l’édition du héros', () => {
    const niveau = { niveau: 1, skills: [{ id: 'corps-a-corps', spec: LU }], talents: [] } as unknown as NiveauDeCarriere;
    expect(competencesDeCarriere(niveau, combattantDeTest({ progression: '5e' }), {}, C4)[0]?.designee?.spec).toBe(LU);
    expect(poolDuJoker('skill', { id: 'corps-a-corps', spec: 'any' }, C4)).toContain(LU);
    expect(poolDuJoker('skill', { id: 'corps-a-corps', spec: 'any' }, C5)).not.toContain(LU);
  });
});
