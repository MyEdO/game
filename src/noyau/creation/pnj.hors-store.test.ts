/**
 * Le brouillon d'un PNJ (`CreatorDraft.pnj`) : les gains et les réserves que sa procédure lui laisse (`procedureDe`), sa
 * levée jusqu'à la présentation, le geste de son importance, le héros engagé. LDB 17 l.9 ; CRB 021 l.388-390 ;
 * CRB 025 l.19
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, catalogueDuBanc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { fortuneMax } from '../../engine/talentEffects';
import { makeRNG } from '../../engine/dice';
import { garanti } from '../../lib/garanti';
import type { Combatant } from '../../engine/types';
import {
  avecLeJetDEspece, avecLeJetDeCarriere, buildHero, draftSpecies, gainDeCarriere, gainDEspece, gainDeLaMethode, gainDuProchainJet, newDraft,
  ohFickleFate, recrueDeLaCarriere, refusDuBrouillon, repartition, reservesDeDepart, starXp, stepIds, validateStep, withCareerTalent, withCompteur, xpTotal,
  type CreatorDraft,
} from './brouillon';
import { PROCEDURES_DE_CREATION, procedureDe } from './procedure';
import { herosDeLEngagement } from './engagement';
import { apresLeGeste, etatCivilDuBrouillon, gestesOfferts, rubriquesDeLaPage } from './vueDeLaCreation';
import { avecLesFaces, brouillonAuxJets } from './remplir.testkit';

const livre = livreDe(catalogueDuBanc());
const CAT_4E = catalogueDeTest({ ...livre, regles: { 'creation-signes-astraux': true } });
const CAT_5E = catalogueDeTest({ ...livre, regles: { 'creation-5e': true } });
const EDITIONS = [['4e', CAT_4E], ['5e', CAT_5E]] as const;
const PNJ: NonNullable<CreatorDraft['pnj']> = {};
const IMPORTANT: NonNullable<CreatorDraft['pnj']> = { important: true };

/** Le brouillon de graine 7 de `pnj` (absent : un Personnage Joueur), rempli jusqu'à la présentation. */
const rempli = (cat: Catalogue, pnj?: CreatorDraft['pnj']): CreatorDraft => brouillonAuxJets({ ...newDraft(7, cat), ...(pnj ? { pnj } : {}) }, 'presentation', cat);
const engage = (d: CreatorDraft, cat: Catalogue): Combatant => herosDeLEngagement({ brouillon: d }, idsDeTest, makeRNG(1), cat);
const importance = (d: CreatorDraft, cat: Catalogue) => gestesOfferts(d, cat).map((g) => g.geste).find((g) => g.geste === 'important');

describe('un Personnage Joueur garde la procédure de son édition', () => {
  it.each(EDITIONS)('%s : ses gains, ses réserves, ses étapes, aucun geste d’importance', (edition, cat) => {
    const d = rempli(cat);
    const espece = garanti(draftSpecies(d, cat), d.speciesId, 'espèce');
    expect(procedureDe(d)).toBe(PROCEDURES_DE_CREATION[edition]);
    expect(xpTotal(d, cat)).toBe(edition === '4e' ? 20 + 50 + 50 + 25 : 0); // LDB 04 l.91 ; LDB 05 l.210, l.337 ; ADE II 03 l.36
    expect(etatCivilDuBrouillon(d, cat).px).toBe(xpTotal(d, cat));
    expect(repartition(d, 'destin', cat)).toEqual({ total: espece.fate.extra, quota: espece.fate.extra });
    const crb = edition === '5e' ? garanti(entreeDe('especesCrb', d.speciesId, cat), d.speciesId, 'espèce du CRB') : null;
    expect(reservesDeDepart(d, cat)).toEqual(crb
      ? { fate: crb.fate + 1, fortuneDeBase: crb.fortune + 1 } // CRB 006 l.7 ; CRB 016 l.69
      : { fate: espece.fate.fate + espece.fate.extra, resilience: espece.fate.resilience });
    expect(stepIds(d, cat).includes('star')).toBe(edition === '4e');
    expect(importance(d, cat)).toBeUndefined();
  });
});

describe('un PNJ sans importance (LDB 17 l.9)', () => {
  it.each(EDITIONS)('%s : levé dans la partie, valide jusqu’à sa présentation, sans PX ni réserve ; ses étapes sont celles du Personnage Joueur', (edition, cat) => {
    const banc = ouvrirLeBanc({ graine: 3, catalogue: cat });
    const d = banc.getState().leverLeBrouillon({ ...newDraft(7, cat), pnj: PNJ }, 'presentation');
    if ('refus' in d) throw new Error(JSON.stringify(d.refus));
    expect([d.procedure, d.pnj, refusDuBrouillon(d, cat)]).toEqual([edition, PNJ, null]);
    const { pnj: _pnj, ...joueur } = d;
    expect(stepIds(d, cat)).toEqual(stepIds(joueur, cat));
    expect(xpTotal(d, cat)).toBe(0);
    expect(repartition(d, 'destin', cat)).toEqual({ total: 0, quota: 0 });
    expect(Object.values(reservesDeDepart(d, cat)).every((n) => n === 0)).toBe(true);
    const h = engage(d, cat);
    expect([h.xp, h.fate, h.resilience ?? 0, h.fortuneDeBase ?? 0, h.important]).toEqual([0, 0, 0, 0, undefined]);
  });

  it('4e : chaque tirage gardé, signe compris, vaut un gain vide, qu’aucune puce ni aucun total ne montre', () => {
    const d = rempli(CAT_4E, PNJ);
    expect([gainDEspece(d), gainDeCarriere(d, CAT_4E), gainDuProchainJet(d), gainDeLaMethode(d, 'tire', CAT_4E), starXp(d)]).toEqual([{}, {}, {}, {}, 0]);
    expect(d.starRoll).toBe(d.star);
    const valeurs = (['species', 'career', 'chars', 'star', 'presentation'] as const).flatMap((p) => rubriquesDeLaPage(d, p, undefined, CAT_4E).flatMap((r) => (r.genre === 'valeur' ? [r.donnee.genre] : [])));
    expect(valeurs.filter((g) => g === 'gain' || g === 'pxTotal')).toEqual([]);
    expect(etatCivilDuBrouillon(d, CAT_4E).px).toBeNull();
    const enVue = rubriquesDeLaPage(d, 'species', undefined, CAT_4E).flatMap((r) => (r.genre === 'valeur' && r.donnee.genre === 'espece' ? [r.donnee.espece.reserves] : []));
    expect(enVue).toEqual([null]);
  });

  it('5e : l’espèce tirée ne donne plus sa Fortune ; dotations et bonus de carrière restent (CRB 013 l.11 ; CRB 014 l.11)', () => {
    const d = avecLesFaces(avecLeJetDeCarriere(avecLeJetDEspece({ ...newDraft(7, CAT_5E), pnj: PNJ }, 1, CAT_5E), 28, CAT_5E));
    expect([gainDEspece(d), gainDeCarriere(d, CAT_5E), gainDeLaMethode(d, 'tire', CAT_5E), ohFickleFate(d, CAT_5E)]).toEqual([{}, { dotations: 2 }, { bonusDeCarriere: 6 }, 0]);
  });

  it('5e : le Talent qui donne de la Fortune lui en donne (CRB 021 l.388-390 ; CRB 038 l.98)', () => {
    const talent = { id: 'chanceux' as const };
    const niveau = garanti(collectionDuCatalogue('careerLevels', CAT_5E).find((l) => l.level === 1 && l.talents.some((x) => 'id' in x && x.id === talent.id)), talent.id, 'Niveau 1 qui l’offre');
    const doue = withCareerTalent({ ...recrueDeLaCarriere(newDraft(7, CAT_5E), niveau.career.id), pnj: PNJ }, talent);
    const h = engage(brouillonAuxJets(doue, 'presentation', CAT_5E), CAT_5E);
    expect([h.fate, h.fortuneDeBase, h.fortune, fortuneMax(h, CAT_5E)]).toEqual([0, 0, 1, 1]);
  });
});

describe('un PNJ important (LDB 17 l.9)', () => {
  it.each(EDITIONS)('%s : ses réserves sont celles du Personnage Joueur, sans PX', (_edition, cat) => {
    const joueur = rempli(cat);
    const d = rempli(cat, IMPORTANT);
    expect(reservesDeDepart(d, cat)).toEqual(reservesDeDepart(joueur, cat));
    expect(xpTotal(d, cat)).toBe(0);
    const [h, pj] = [engage(d, cat), buildHero(joueur, idsDeTest, undefined, cat)];
    expect([h.important, h.fate, h.resilience, h.fortune]).toEqual([true, pj.fate, pj.resilience, pj.fortune]);
    expect(h.fate).toBeGreaterThan(0);
  });

  it('le geste de la page des Caractéristiques : l’allumer ouvre la répartition, l’éteindre la retire', () => {
    const d = rempli(CAT_4E, PNJ);
    const allume = apresLeGeste(d, garanti(importance(d, CAT_4E), 'important', 'geste offert'), CAT_4E);
    const { quota } = repartition(allume, 'destin', CAT_4E);
    expect([allume.pnj, quota > 0, validateStep(allume, 'chars', CAT_4E) !== null]).toEqual([IMPORTANT, true, true]);
    const reparti = withCompteur(allume, { genre: 'destin', k: 'resilience' }, quota, CAT_4E);
    expect(validateStep(reparti, 'chars', CAT_4E)).toBeNull();
    const eteint = apresLeGeste(reparti, garanti(importance(reparti, CAT_4E), 'important', 'geste offert'), CAT_4E);
    expect([eteint.pnj, eteint.fateSplit, refusDuBrouillon(eteint, CAT_4E)]).toEqual([PNJ, { fate: 0, resilience: 0 }, null]);
  });
});
