/**
 * LES LIVRES QU'UN JOUEUR ÉCARTE (#4919, #5372) : hors partie, persistés par jeu et pris par chaque partie neuve ; en partie, recomposés
 * dans son catalogue sous le verrou des règles maison ; dans les options, une famille à part, chaque livre disant ce qu'il apporte.
 */
import { describe, expect, it } from 'vitest';
import { estPropose, entreeDe, livreEcarte } from '../data/schemas/catalogue/catalogue';
import { stockageEnMemoire, stockageQuiLeve } from '../lib/stockage.testkit';
import { ouvrirLeBanc, partieDuBanc } from '../noyau/banc.testkit';
import { snapshotSave } from '../noyau/persistance/save';
import { t } from '../i18n';
import { jouerUnReglage, reglagesEnScene } from './reglages';
import { catalogueDUneNeuve, reglagesDuStockage, type JeuQuiSeRegle } from './reglesMaison';

const JEU: JeuQuiSeRegle = { id: 'essai', composition: { regles: {} } };
const LIVRE = 'guide-des-nains', REGLE = 'carrieres-naines-dpg';
const ecarter = (book: string, propose = false) => ({ type: 'livre', args: [book, propose] });
const famille = (r: ReturnType<typeof reglagesEnScene>) => r.familles.find((f) => f.nom === t('houseRules.livres'))!.regles;
const idsDesRegles = (r: ReturnType<typeof reglagesEnScene>) => r.familles.flatMap((f) => f.regles.map((x) => x.id));

describe('les livres écartés hors partie', () => {
  it('un livre écarté se persiste pour son jeu seul, et une partie neuve ne le propose pas ; proposé de nouveau, il revient', () => {
    const s = stockageEnMemoire();
    jouerUnReglage(s, JEU, ecarter(LIVRE), null);
    expect(reglagesDuStockage(s, JEU)).toEqual({ regles: {}, livresEcartes: [LIVRE] });
    expect(livreEcarte(LIVRE, catalogueDUneNeuve(s, JEU))).toBe(true);
    expect(livreEcarte(LIVRE, catalogueDUneNeuve(s, { ...JEU, id: 'autre' }))).toBe(false);
    jouerUnReglage(s, JEU, ecarter(LIVRE, true), null);
    expect(livreEcarte(LIVRE, catalogueDUneNeuve(s, JEU))).toBe(false);
  });

  it('un livre que le jeu écarte de lui-même se propose si le joueur le veut', () => {
    const s = stockageEnMemoire(), jeu: JeuQuiSeRegle = { id: 'essai', composition: { regles: {}, livresEcartes: [LIVRE] } };
    expect(famille(reglagesEnScene(s, jeu, null)).find((l) => l.id === `livre/${LIVRE}`)).toMatchObject({ changee: false, depart: { lecture: t('valeur.non') } });
    jouerUnReglage(s, jeu, ecarter(LIVRE, true), null);
    expect(livreEcarte(LIVRE, catalogueDUneNeuve(s, jeu))).toBe(false);
  });

  it('un stockage illisible, qui lève ou absent laisse les livres du jeu, et un livre inconnu y est ignoré', () => {
    const s = stockageEnMemoire();
    s.setItem('wfrp4.livres-ecartes.essai', JSON.stringify({ 'livre-disparu': true, [LIVRE]: true, 'aux-armes': 'oui' }));
    expect(reglagesDuStockage(s, JEU).livresEcartes).toEqual([LIVRE]);
    for (const x of [null, stockageQuiLeve]) expect(reglagesDuStockage(x, JEU).livresEcartes).toBeUndefined();
  });
});

describe('la famille des livres aux options', () => {
  it('chaque livre au choix dit ce qu’il apporte et se règle ; la règle d’un livre écarté n’y est plus offerte', () => {
    const s = stockageEnMemoire();
    const avant = reglagesEnScene(s, JEU, null);
    const nains = famille(avant).find((l) => l.id === `livre/${LIVRE}`)!;
    expect(nains).toMatchObject({ maison: null, changee: false, controle: { type: 'choix', valeurs: [{ presse: false }, { presse: true }] } });
    expect(nains.aide).toMatch(/\d+ espèces, \d+ carrières.* et /);
    expect(famille(avant).map((l) => l.id)).not.toContain('livre/livre-de-base');
    expect(idsDesRegles(avant)).toContain(REGLE);
    jouerUnReglage(s, JEU, ecarter(LIVRE), null);
    const apres = reglagesEnScene(s, JEU, null);
    expect(famille(apres).find((l) => l.id === `livre/${LIVRE}`)).toMatchObject({ changee: true, depart: { remettre: { type: 'livre', args: [LIVRE, true] } } });
    expect(idsDesRegles(apres)).not.toContain(REGLE);
    expect(() => jouerUnReglage(s, JEU, { type: 'regle', args: [REGLE, true] }, null)).toThrow();
  });

  it('un livre du cœur, inconnu, ou un geste sans valeur est refusé', () => {
    for (const args of [['livre-de-base', false], ['livre-disparu', false], [LIVRE], [LIVRE, 'non']]) expect(() => jouerUnReglage(null, JEU, { type: 'livre', args }, null)).toThrow();
  });
});

describe('un livre écarté dans la partie ouverte', () => {
  it('le catalogue se recompose, la sauvegarde le garde, et l’entrée déjà tenue se résout', () => {
    const banc = ouvrirLeBanc(), partie = { ...partieDuBanc(banc), reprendreLaCadence: () => null };
    jouerUnReglage(null, null, ecarter(LIVRE), partie);
    const cat = banc.getState().catalogue;
    expect(cat.composition.livresEcartes).toEqual([LIVRE]);
    expect(estPropose(entreeDe('careers', 'martelier', cat)!, cat)).toBe(false);
    expect(snapshotSave(banc.getState(), 'essai').livresEcartes).toEqual([LIVRE]);
    jouerUnReglage(null, null, ecarter(LIVRE), partie);
    expect(banc.getState().catalogue, 'déjà écarté, rien ne change').toBe(cat);
    jouerUnReglage(null, null, ecarter(LIVRE, true), partie);
    expect(banc.getState().catalogue.composition.livresEcartes).toEqual([]);
  });

  it('en combat, le verrou des règles maison le refuse', () => {
    const partie = partieDuBanc(ouvrirLeBanc()), avant = partie.etat().catalogue;
    const enCombat = { ...partie, etat: () => ({ ...partie.etat(), battle: { over: null } }) as never, reprendreLaCadence: () => null };
    expect(() => jouerUnReglage(null, null, ecarter(LIVRE), enCombat)).toThrow();
    expect(partie.etat().catalogue).toBe(avant);
  });
});
