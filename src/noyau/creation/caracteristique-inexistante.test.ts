/**
 * Une Caractéristique qu'une espèce n'a pas (`null` à sa base, forme du profil de créature) : 0 sans jet ni Point sous les
 * trois méthodes, aucune Augmentation de carrière, aucun signe astral ni dépense de PX ; un total négatif ramené à 0 sous
 * sa règle. LDB 77 l.107 ; ADE II 18 l.11 ; CRB 014 l.5, l.15, l.17 ; CRB 102 l.19 (MyEdO/game#5216)
 */
import { describe, it, expect } from 'vitest';
import { composerLeJeu } from '../../hote/catalogue';
import { CARACTERISTIQUES_DU_LIVRE, ESPECE_DU_LIVRE, livreDUneEspece } from '../../hote/catalogue.testkit';
import { CHAR_KEYS, type CharKey } from '../../engine/types';
import { buyCharAdvance, coutDeLAugmentation } from '../../engine/advancement';
import { effectiveChar } from '../../engine/characteristics';
import { heroDeFiche } from '../../engine/heroDeFiche';
import { tableTotale } from '../../lib/tableTotale';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { RegleOptionnelleId } from '../../engine/policy';
import { buildHero, validateStep, withCompteur } from './choixDuBrouillon';
import { careerCharKeys, carrieresOffertes, draftLevel, newDraft, withCareer, withSpecies, type CreatorDraft } from './tiragesDuBrouillon';
import { draftChars, pointsARepartir, withAssignment, withCharMode, withStar } from './brouillon';
import { avecLesFaces, avecLesJets, brouillonAuxJets } from './remplir.testkit';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';

const CT: CharKey = 'capacite-de-tir';
const sansTir = livreDUneEspece({ ...CARACTERISTIQUES_DU_LIVRE, [CT]: null });
const cat = composerLeJeu({ regles: { 'creation-5e': true }, livre: sansTir });

/** Un brouillon 5e de l'espèce sans CT, dans une carrière dont le Niveau 1 marque la CT. */
function brouillon(seed = 1): CreatorDraft {
  const d = withSpecies(newDraft(seed, cat), ESPECE_DU_LIVRE);
  const carriere = carrieresOffertes(d, cat).find((c) => draftLevel(withCareer(d, c.id), 1, cat)?.characteristics.includes(CT));
  if (!carriere) throw new Error('aucune carrière offerte ne marque la CT au Niveau 1');
  return withCareer(d, carriere.id);
}

/** Les dix 2d10, tous différents. */
const JETS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20];

describe('une Caractéristique inexistante sous les trois méthodes (CRB 014 l.5, l.15, l.17)', () => {
  it('tirée : 0 sans jet, les autres à la base plus leur jet', () => {
    const d = avecLesJets(brouillon(), JETS);
    const jets = JETS;
    const chars = draftChars(d, cat);
    expect(CHAR_KEYS.map((k, i) => chars[k] - (k === CT ? 0 : 20 + jets[i]))).toEqual(CHAR_KEYS.map(() => 0));
  });

  it('réassignée : le jet qu’elle tient est écarté, les neuf autres en portent chacune un', () => {
    const tiree = avecLesJets(withCharMode(brouillon(), 'reassigne'), JETS);
    const d = withAssignment(tiree, CT, tiree.assignment.force);
    const jets = JETS;
    const chars = draftChars(d, cat);
    expect(CHAR_KEYS.map((k) => (k === CT ? chars[k] : chars[k] - 20 - jets[d.assignment[k]]))).toEqual(CHAR_KEYS.map(() => 0));
    expect(validateStep(d, 'chars', cat)).toBeNull();
  });

  it('achetée : hors des bornes et des Points, 90 Points sur les neuf autres', () => {
    const d = withCharMode(brouillon(), 'repartition');
    expect(pointsARepartir(d, cat)).toEqual({ cles: CHAR_KEYS.filter((k) => k !== CT), total: 90 });
    expect(withCompteur(d, { genre: 'points', k: CT }, 12, cat)).toBe(d);
    expect(validateStep(d, 'chars', cat)).toBeNull();
    expect(draftChars(d, cat)[CT]).toBe(0);
  });
});

describe('aucune Augmentation ne la monte', () => {
  it('ni à la création, ni par les PX : le héros garde sa CT à 0', () => {
    const d = brouillon();
    expect(careerCharKeys(d, cat).includes(CT)).toBe(false);
    expect(withCompteur(avecLesFaces(d), { genre: 'augmentation', k: CT }, 1, cat).charAdvancesAlloc[CT]).toBeUndefined();
    const hero = buildHero(brouillonAuxJets(d, 'presentation', cat), idsDeTest, undefined, cat);
    hero.xp = 10_000;
    expect([hero.characteristics[CT], hero.charAdvances?.[CT]]).toEqual([0, undefined]);
    expect(coutDeLAugmentation(hero, { kind: 'caracteristique', char: CT }, true, 0, cat)).toEqual({ ok: false, raison: { motif: 'caracteristiqueInexistante' } });
    expect(buyCharAdvance(hero, CT, false, cat)).toEqual({ ok: false, cost: 0, reason: { motif: 'caracteristiqueInexistante' } });
    expect([hero.characteristics[CT], hero.xp]).toEqual([0, 10_000]);
  });
});

describe('ni Talent, ni fiche importée ne la font exister (MyEdO/game#5912)', () => {
  it('un Talent à `charMod` sur elle la laisse à 0', () => {
    const tireur = collectionDuCatalogue('talents', cat).find((x) => x.passive?.some((o) => o.op === 'charMod' && o.characteristic === CT));
    if (!tireur) throw new Error('aucun Talent n’augmente la CT');
    const hero = buildHero(brouillonAuxJets(brouillon(), 'presentation', cat), idsDeTest, undefined, cat);
    hero.talents = [...hero.talents, { talentId: tireur.id, times: 1 }];
    expect(effectiveChar(hero, CT, cat)).toBe(0);
  });

  it('une fiche qui lui donne une valeur ou des Augmentations est refusée', () => {
    const fiche = (initiale: number, avances: number) => ({
      speciesId: ESPECE_DU_LIVRE, parcours: { carrieres: { [brouillon().careerId!]: 1 } }, id: 'fiche', label: 'Fiche', initiales: { ...tableTotale(CHAR_KEYS, () => 30), [CT]: initiale },
      charAdvances: avances ? { [CT]: avances } : {}, skills: [], talents: [], trappings: [], spells: [], fate: 2, resilience: 2, xp: 0,
    });
    const importer = (f: object) => () => heroDeFiche(f as never, idsDeTest, cat);
    expect(importer(fiche(30, 0))).toThrow();
    expect(importer(fiche(0, 5))).toThrow();
    expect(importer(fiche(0, 0))().characteristics[CT]).toBe(0);
  });
});

describe('aucun signe astral ne la modifie (ADE II 18 l.11)', () => {
  it('sous la création 4e, le `charMod` d’un signe sur elle la laisse à 0 au héros comme à l’aperçu', () => {
    const regles = { 'creation-signes-astraux': true } as const;
    const signe = collectionDuCatalogue('stars', composerLeJeu({ regles })).find((s) => s.ops?.some((op) => op.op === 'charMod'));
    const op = signe?.ops?.find((o) => o.op === 'charMod');
    if (!signe || op?.op !== 'charMod') throw new Error('aucun signe du catalogue ne porte de `charMod`');
    const cle = op.characteristic;
    const c = composerLeJeu({ regles, livre: livreDUneEspece({ ...CARACTERISTIQUES_DU_LIVRE, [cle]: null }) });
    const d = withSpecies(newDraft(1, c), ESPECE_DU_LIVRE);
    const f = brouillonAuxJets(withStar(withCareer(d, carrieresOffertes(d, c)[0].id), signe.id), 'presentation', c);
    expect([draftChars(f, c)[cle], buildHero(f, idsDeTest, undefined, c).characteristics[cle]]).toEqual([0, 0]);
  });
});

describe('un total négatif (CRB 102 l.19, errata maison)', () => {
  const SOC: CharKey = 'sociabilite';
  const PLANCHER: RegleOptionnelleId = 'creation-plancher-des-caracteristiques';
  const negative = livreDUneEspece({ ...CARACTERISTIQUES_DU_LIVRE, [SOC]: -5 });
  const totalDeSoc = (regles: Partial<Record<RegleOptionnelleId, boolean>>): number => {
    const c = composerLeJeu({ regles, livre: negative });
    const d = withCharMode(withSpecies(newDraft(1, c), ESPECE_DU_LIVRE), 'repartition');
    return draftChars(withCompteur(d, { genre: 'points', k: SOC }, 4, c), c)[SOC];
  };

  it('ramené à 0 sous sa règle, laissé sous la règle désactivée', () => {
    expect([totalDeSoc({ 'creation-5e': true }), totalDeSoc({ 'creation-5e': true, [PLANCHER]: false })]).toEqual([0, -1]);
  });
});
