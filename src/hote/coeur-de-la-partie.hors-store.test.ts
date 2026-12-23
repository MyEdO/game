/**
 * Le cœur de règles d'une partie (#6161) : déclaré par la composition de son jeu, il fait son catalogue, la procédure de
 * création de ses brouillons, les règles optionnelles que ses réglages offrent et l'édition des héros qu'elle engage.
 * Entrée de l'ouverture (#6167), il remplace celui du jeu, suit la partie dans sa sauvegarde et son instantané de coop, et
 * le lancement refuse un membre du groupe d'une édition qu'il refuse.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { composerLeJeu } from './catalogue';
import { ouvrirAuGroupe, ouvrirLeLancement, nouvellesEntrees, rouvrirLaSauvegarde, ErreurDeGeste, type EntreesDeLEntete, type PartieAuGroupe } from './partie';
import { jouerUnReglage, zonesDesReglages } from './reglages';
import { ENTREES_DU_BANC, JEU_DE_TEST, JEU_DE_TEST_5E } from '../noyau/banc.testkit';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import { rosterDeTest } from '../engine/idsDeTest.testkit';
import { newDraft } from '../noyau/creation/brouillon';
import { refusDOuvrirLaCreation } from '../noyau/creation/creationEnCours';
import { brouillonAuxJets } from '../noyau/creation/remplir.testkit';
import { engagement, refusDEngagement, verdictDEngagement, type HerosEngage } from '../noyau/creation/engagement';
import { PRETIRE_DE_TEST, poserLesPretires } from '../noyau/creation/pretireDeTest.testkit';
import { rosterExport, rosterImport } from '../noyau/persistance/roster';
import { lireSave, snapshotSave, unpackHouseRules } from '../noyau/persistance/save';
import { instantaneDeLaCoop } from '../noyau/coop';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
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

/** Le catalogue de la composition de `cat`, recomposé après une pose au registre, comme le pont après une écriture
 *  (`remettre`, `hotes/godot/pont/pont.ts`). MyEdO/game#7212 */
const recomposer = (cat: typeof cat4e) => composerLeJeu({ regles: cat.composition.regles, coeur: coeurDeLaPartie(cat) });

/** Les ids des règles optionnelles que les réglages de `partie` offrent. */
const offertes = (partie: typeof partie4e): string[] =>
  zonesDesReglages(null, {}, partie.etat())['reglages.regles']
    .flatMap((domaine) => domaine.elements)
    .flatMap((e) => (e.type === 'entite' ? e.elements : []))
    .flatMap((e) => (e.type === 'entite' && e.id.includes('/') ? [e.id.slice(e.id.indexOf('/') + 1)] : []));

const REFUS_4E_SOUS_5E = { motif: 'editionHorsCoeur', edition: '4e', coeur: '5e' };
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
    const etat = { ...partie5e.etat(), catalogue: recomposer(cat5e) };
    expect(verdictDEngagement(etat, pretire)).toEqual({ refus: REFUS_4E_SOUS_5E });
    expect(verdictDEngagement(etat, brouillon4e)).toEqual({ refus: REFUS_4E_SOUS_5E });
    expect(verdictDEngagement(etat, brouillon5e)).not.toHaveProperty('refus');
  });

  it('sous le cœur 4e, les deux éditions sont admises à l’engagement ; une carrière du CRB, sous la seule règle `carrieres-crb` (#4898)', () => {
    poserLesPretires();
    const etat = { ...partie4e.etat(), catalogue: recomposer(cat4e) };
    const procedure5eSous4e: HerosEngage = { brouillon: brouillonSous(composerLeJeu({ regles: { 'creation-5e': true } })) };
    expect(procedure5eSous4e.brouillon.procedure).toBe('5e');
    for (const h of [pretire, brouillon4e, procedure5eSous4e]) expect(verdictDEngagement(etat, h)).not.toHaveProperty('refus');
    expect(verdictDEngagement(etat, brouillon5e)).toEqual({ refus: { motif: 'carriereHorsEspece' } });
    expect(verdictDEngagement({ ...etat, catalogue: composerLeJeu({ regles: { 'carrieres-crb': true } }) }, brouillon5e)).not.toHaveProperty('refus');
  });

  it('l’ouverture de la création sur un brouillon, l’engagement au roster et l’import d’un héros jugent la même édition', () => {
    const d = brouillon4e.brouillon;
    expect(refusDEngagement(partie5e.etat(), d, {})).toEqual(REFUS_4E_SOUS_5E);
    expect(refusDEngagement(partie4e.etat(), d, {})).toBeNull();
    expect([partie5e, partie4e].map((p) => refusDOuvrirLaCreation(p.etat(), {}, d))).toEqual([REFUS_4E_SOUS_5E, null]);
    const roster = rosterDeTest('roster');
    const exporte = rosterExport(engagement(d, roster, roster('hero'), cat4e));
    expect(rosterImport(exporte, cat5e).error).toEqual(REFUS_4E_SOUS_5E);
    expect(rosterImport(exporte, cat4e).error).toBeUndefined();
  });
});

describe('le cœur de règles, entrée de l’ouverture de la partie (#6167)', () => {
  /** La partie du jeu `jeu` ouverte sous l'entrée de cœur `coeur`. */
  const ouvrirSous = (jeu: typeof JEU_DE_TEST | typeof JEU_DE_TEST_5E, coeur?: EntreesDeLEntete['coeur']): PartieAuGroupe['partie'] =>
    ouvrirAuGroupe(nouvellesEntrees({ graine: 1, coeur }), jeu, ENTREES_DU_BANC.persisterLeHeros).partie;

  it('ouvre la partie sous le cœur de l’entrée, ses brouillons à sa procédure ; sans entrée, sous celui du jeu, que l’entrée remplace', () => {
    const parties = [ouvrirSous(JEU_DE_TEST, '5e'), ouvrirSous(JEU_DE_TEST), ouvrirSous(JEU_DE_TEST_5E), ouvrirSous(JEU_DE_TEST_5E, '4e')];
    try {
      expect(parties.map((p) => coeurDeLaPartie(p.etat().catalogue))).toEqual(['5e', '4e', '5e', '4e']);
      expect(parties[0].tirerUnBrouillon().procedure).toBe('5e');
    } finally {
      for (const p of parties) p.fermer();
    }
  });

  it('une entrée de cœur que `coeurSchema` refuse est une erreur de validation', () => {
    expect(() => nouvellesEntrees({ coeur: '6e' })).toThrow(ErreurDeGeste);
  });

  it('la sauvegarde d’une partie 5e porte son cœur et se rouvre en 5e ; une sauvegarde d’un cœur inconnu est refusée', () => {
    const partie = ouvrirSous(JEU_DE_TEST, '5e');
    let rouverte: PartieAuGroupe | null = null;
    try {
      const save = snapshotSave(partie.etat(), '2026-12-14T00:00:00.000Z');
      const lue = lireSave(JSON.stringify(save), null);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, JEU_DE_TEST, ENTREES_DU_BANC.persisterLeHeros);
      expect(coeurDeLaPartie(rouverte.partie.etat().catalogue)).toBe('5e');
      expect(rouverte.partie.tirerUnBrouillon().procedure).toBe('5e');
      expect(typeof lireSave(JSON.stringify({ ...save, coeur: '6e' }), null), 'un cœur inconnu').toBe('string');
    } finally {
      partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('l’instantané de coop d’une partie 5e porte son cœur', () => {
    const partie = ouvrirSous(JEU_DE_TEST, '5e');
    try {
      expect(unpackHouseRules(JSON.parse(JSON.stringify(instantaneDeLaCoop(partie.etat())))).coeur).toBe('5e');
    } finally {
      partie.fermer();
    }
  });

  it('le lancement sous le cœur 5e refuse un membre du groupe d’édition 4e, avec la raison de l’engagement, et lance un membre 5e', () => {
    /** Le lancement d'un membre d'édition `progression` (absente : la 4e, `cleDeProgression`). */
    const lancer = (progression?: '5e') => ouvrirLeLancement(nouvellesEntrees({ graine: 1, coeur: '5e' }), JEU_DE_TEST,
      () => ({ party: [combattantDeTest({ id: 'membre', ...(progression ? { progression } : {}) })], scene: testScene(), projet: null }), ENTREES_DU_BANC.persisterLeHeros);
    expect(() => lancer()).toThrow(t('refus.editionHorsCoeur', { edition: '4e', coeur: '5e' }));
    const lancee = lancer('5e');
    try {
      expect(lancee.partie.etat().party.map((h) => h.id), 'témoin : le membre 5e est lancé').toEqual(['membre']);
    } finally {
      lancee.partie.fermer();
    }
  });
});
