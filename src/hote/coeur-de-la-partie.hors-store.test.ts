/**
 * Le cœur de règles d'une partie (#6161) : déclaré par la composition de son jeu, il fait son catalogue, la procédure de
 * création de ses brouillons, les règles optionnelles que ses réglages offrent et l'édition des héros qu'elle engage.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { composerLeJeu } from './catalogue';
import { ouvrirAuGroupe, nouvellesEntrees, ErreurDeGeste, type PartieAuGroupe } from './partie';
import { jouerUnReglage, zonesDesReglages } from './reglages';
import { ENTREES_DU_BANC, JEU_DE_TEST, JEU_DE_TEST_5E } from '../noyau/banc.testkit';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import { rosterDeTest } from '../engine/idsDeTest.testkit';
import { newDraft } from '../noyau/creation/brouillon';
import { brouillonAuxJets } from '../noyau/creation/remplir.testkit';
import { engagement, refusDEngagement, verdictDEngagement, type HerosEngage } from '../noyau/creation/engagement';
import { PRETIRE_DE_TEST, poserLesPretires } from '../noyau/creation/pretireDeTest.testkit';
import { rosterExport, rosterImport } from '../noyau/persistance/roster';
import { t } from '../i18n';

const ouvrir = (jeu: typeof JEU_DE_TEST | typeof JEU_DE_TEST_5E): PartieAuGroupe['partie'] =>
  ouvrirAuGroupe(nouvellesEntrees({ graine: 1 }), jeu, ENTREES_DU_BANC.persisterLeHeros).partie;
const partie4e = ouvrir(JEU_DE_TEST);
const partie5e = ouvrir(JEU_DE_TEST_5E);
afterAll(() => {
  partie4e.fermer();
  partie5e.fermer();
});
const cat4e = partie4e.etat().catalogue;
const cat5e = partie5e.etat().catalogue;

/** Les ids des règles optionnelles que les réglages de `partie` offrent. */
const offertes = (partie: typeof partie4e): string[] =>
  zonesDesReglages(null, {}, partie.etat())['reglages.regles']
    .flatMap((domaine) => domaine.elements)
    .flatMap((e) => (e.type === 'entite' ? e.elements : []))
    .flatMap((e) => (e.type === 'entite' && e.id.includes('/') ? [e.id.slice(e.id.indexOf('/') + 1)] : []));

const REFUS_4E_SOUS_5E = t('party.editionHorsCoeur', { edition: '4e', coeur: '5e' });
const pretire: HerosEngage = { pretire: PRETIRE_DE_TEST.id };
/** Un brouillon complet ouvert sous `cat`. */
const brouillonSous = (cat: typeof cat4e) => brouillonAuxJets(newDraft(4242, cat), 'presentation', cat);
const brouillon4e = { brouillon: brouillonSous(cat4e) } satisfies HerosEngage;
const brouillon5e: HerosEngage = { brouillon: brouillonSous(cat5e) };

describe('le cœur de règles de la partie', () => {
  it('se lit de la composition du jeu, `4e` sans cœur déclaré', () => {
    expect([coeurDeLaPartie(cat4e), coeurDeLaPartie(cat5e)]).toEqual(['4e', '5e']);
  });

  it('deux cœurs composent deux catalogues', () => {
    expect(composerLeJeu({ regles: {}, coeur: '5e' })).toBe(cat5e);
    expect(composerLeJeu({ regles: {}, coeur: '5e' })).not.toBe(composerLeJeu({ regles: {} }));
  });

  it('pose la procédure de création 5e sous le cœur 5e, sans la règle `creation-5e`', () => {
    expect(cat5e.composition.regles['creation-5e']).toBeUndefined();
    expect([newDraft(1, cat4e).procedure, newDraft(1, cat5e).procedure]).toEqual(['4e', '5e']);
  });

  it('les réglages n’offrent `creation-5e` que sous le cœur 4e', () => {
    expect(offertes(partie4e)).toContain('creation-5e');
    expect(offertes(partie5e)).not.toContain('creation-5e');
    expect(offertes(partie5e)).toContain('creation-signes-astraux');
  });

  it('régler ou rétablir `creation-5e` sous le cœur 5e est refusé', () => {
    const refus = t('houseRules.refus.horsCoeur', { id: 'creation-5e', coeur: '5e' });
    expect(() => jouerUnReglage(null, {}, { type: 'regle', args: ['creation-5e', true] }, partie5e)).toThrow(ErreurDeGeste);
    expect(() => jouerUnReglage(null, {}, { type: 'regle', args: ['creation-5e', true] }, partie5e)).toThrow(refus);
    expect(() => jouerUnReglage(null, {}, { type: 'retablir', args: ['creation-5e'] }, partie5e)).toThrow(refus);
  });

  it('sous le cœur 5e, un pré-tiré et un brouillon 4e sont refusés à l’engagement, un brouillon 5e admis', () => {
    poserLesPretires();
    const etat = partie5e.etat();
    expect(verdictDEngagement(etat, pretire)).toEqual({ refus: REFUS_4E_SOUS_5E });
    expect(verdictDEngagement(etat, brouillon4e)).toEqual({ refus: REFUS_4E_SOUS_5E });
    expect(verdictDEngagement(etat, brouillon5e)).not.toHaveProperty('refus');
  });

  it('sous le cœur 4e, les deux éditions sont admises à l’engagement', () => {
    poserLesPretires();
    const etat = partie4e.etat();
    for (const h of [pretire, brouillon4e, brouillon5e]) expect(verdictDEngagement(etat, h)).not.toHaveProperty('refus');
  });

  it('l’engagement au roster et l’import d’un héros jugent la même édition', () => {
    const d = brouillon4e.brouillon;
    expect(refusDEngagement(partie5e.etat(), d, {})).toBe(REFUS_4E_SOUS_5E);
    expect(refusDEngagement(partie4e.etat(), d, {})).toBeNull();
    const roster = rosterDeTest('roster');
    const exporte = rosterExport(engagement(d, roster, roster('hero'), cat4e));
    expect(rosterImport(exporte, cat5e).error).toBe(REFUS_4E_SOUS_5E);
    expect(rosterImport(exporte, cat4e).error).toBeUndefined();
  });
});
