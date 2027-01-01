/**
 * LA FENÊTRE D'ATTAQUE EN DONNÉES (`fenetreDAttaque`), sans store : un hôte qui n'a que la surface du noyau
 * (`./index`) lit ce que la modale du jet d'attaque montre, de la déclaration au jet, par les mêmes intentions que
 * le web. Le duel est celui de `combatDeTest.testkit.ts`, dans la scène de fixture.
 */
import { describe, it, expect, onTestFinished } from 'vitest';
import {
  creerPartie,
  defenseAttendueDe,
  etatInitialDuJeu,
  fenetreDAttaque,
  LOCALISATIONS_DE_COUP,
  type EntreesDeLaPartie,
  type FenetreDAttaque,
  type Partie,
} from './index';
import { auContact, heroDuDuel } from './combatDeTest.testkit';
import { draineCascade } from './cascade.testkit';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, catalogueDuJeu5e } from './banc.testkit';
import { bibliothequeDe, coeurDeLaPartie, collectionDuCatalogue, composer } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant, Weapon } from '../engine/types';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque } from './attaque.testkit';

const CATALOGUE = catalogueDeTest(livreDe(catalogueDuBanc()));
const ENTREES: EntreesDeLaPartie = { graine: 7, catalogue: CATALOGUE, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };

/** Le duel ouvert, le tour au héros, gardé puis repris par une seconde partie. */
function duel() {
  const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
  ouverture.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
  draineCascade(ouverture.etat);
  ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
  const garde = ouverture.etat();
  ouverture.fermer();
  const contact = auContact(garde);
  return { ...contact, partie: creerPartie({ ...garde, ...contact.patch }, ENTREES) };
}

/** La vue lue, après avoir prouvé qu'elle traverse le JSON sans perte : aucune clé `undefined` ne s'y efface. */
const vue = (partie: Partie): FenetreDAttaque => {
  const f = fenetreDAttaque(partie.etat());
  expect(f, 'aucune fenêtre d’attaque lue').not.toBeNull();
  expect(JSON.parse(JSON.stringify(f)), 'la vue perd une clé ou une valeur au passage du JSON').toStrictEqual(f);
  return f!;
};

describe('fenetreDAttaque — la modale d’attaque lue par la seule surface du noyau', () => {
  it('rien à lire sans attaque en attente', () => {
    const { partie } = duel();
    try {
      expect(fenetreDAttaque(partie.etat())).toBeNull();
    } finally {
      partie.fermer();
    }
  });

  it('la défense attendue de la cible se lit avant la fenêtre, telle qu’elle l’annonce ; au tir, à bout portant seulement (MyEdO/game#7183)', () => {
    const { H, E, partie } = duel();
    try {
      const arme = H.weapons[0];
      const attendue = defenseAttendueDe(partie.etat(), H, E, arme);
      const loin = { ...E, pos: { x: E.pos!.x + 6, y: E.pos!.y } };
      const arc = { ...arme, type: 'distance' as const, range: 60, qualities: [] };
      expect([defenseAttendueDe(partie.etat(), H, E, arc)?.label, defenseAttendueDe(partie.etat(), H, loin, arc)], 'LDB 13 l.135').toEqual([expect.any(String), undefined]);
      partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      const { defense } = vue(partie);
      expect(attendue).toBeDefined();
      expect(defense).toMatchObject({ pending: attendue! });
    } finally {
      partie.fermer();
    }
  });

  it('avant le jet : intitulé, Localisation, aperçu à jeter et défense annoncée ; après : le jet, l’opposition et l’issue', () => {
    const { H, E, partie } = duel();
    try {
      partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      const avant = vue(partie);
      expect(avant).toMatchObject({ intitule: 'Attaque', jete: false, bloque: null, issue: null, opposition: null, defenseAttendue: false });
      expect(avant.attaquantId).toBe(H.id);
      expect(avant.cibleId).toBe(E.id);
      expect(avant.sousTitre.startsWith(`${H.label} — Attaque`), avant.sousTitre).toBe(true);
      expect(avant.arme, 'l’arme employée est nommée').toBeTruthy();
      expect(avant.degats, 'avant le jet, les Dégâts de l’arme sont dits').toEqual(expect.any(Number));
      expect(avant.localisation).toMatchObject({ geste: { verbe: 'jetRegler', flux: 'cascade', reglage: 'localisation' }, choisie: null });
      expect(avant.localisation!.options.map((o) => o.valeur)).toEqual(expect.arrayContaining([null, ...LOCALISATIONS_DE_COUP]));
      expect(avant.localisation!.options).toHaveLength(LOCALISATIONS_DE_COUP.length + 1);
      expect(avant.jet && 'pending' in avant.jet ? avant.jet.pending.labelRef.category : null).toBe('skills');
      expect(avant.defense && 'pending' in avant.defense, 'la défense adverse n’est pas annoncée').toBe(true);
      expect(avant.influences).toMatchObject({ relancee: false, sombrePacte: true, inversion: null });

      partie.envoyer({ type: 'jetRegler', args: ['cascade', 'localisation', 'tete', idDeLAttaque(partie.etat())] });
      const visee = vue(partie);
      expect(visee.localisation!.choisie).toBe('tete');
      const cibleDe = (f: FenetreDAttaque) => (f.jet && 'pending' in f.jet ? f.jet.pending.target : null);
      expect(cibleDe(visee), 'viser une Localisation ne change pas la cible annoncée').not.toBe(cibleDe(avant));
      partie.envoyer({ type: 'jetRegler', args: ['cascade', 'localisation', null, idDeLAttaque(partie.etat())] });
      expect(vue(partie).localisation!.choisie).toBeNull();

      partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(partie.etat())] });
      partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 11, idDeLAttaque(partie.etat())] });
      const apres = vue(partie);
      expect(apres.jete).toBe(true);
      expect(apres.jet && 'd' in apres.jet ? apres.jet.d?.roll : null).toBe(11);
      const res = attaqueEnCours(partie.etat())!.result!;
      expect(apres.opposition).toEqual({ gagnante: 0, drNet: res.netSL });
      expect(apres.issue).toMatchObject({ genre: 'degats' });
      expect(apres.issue!.coup.sorte).toBe('coup');
    } finally {
      partie.fermer();
    }
  });
});

it('nomme le même jet d’attaque d’après le catalogue de la fenêtre', () => {
  const { partie, E } = duel();
  try {
    partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
    const etat = partie.etat();
    const autre = catalogueDeTest({
      ...livreDe(CATALOGUE),
      'skills.json': collectionDuCatalogue('skills', CATALOGUE).map((skill) =>
        skill.id === 'corps-a-corps' ? { ...skill, label: 'Lame du témoin' } : skill),
    });
    const lire = (catalogue: typeof autre) => fenetreDAttaque({ ...etat, catalogue });
    const privee = lire(autre);
    expect(privee?.sousTitre).toContain('Lame du témoin');
    expect(privee?.jet).toMatchObject({ pending: { labelRef: { id: 'corps-a-corps' } } });
    expect(privee?.jet && 'pending' in privee.jet && privee.jet.pending.label).toContain('Lame du témoin');
    expect(lire(CATALOGUE)?.sousTitre).toContain('Corps à corps');
    expect(lire(autre)?.sousTitre).toBe(privee?.sousTitre);
  } finally {
    partie.fermer();
  }
});

it('la Localisation visée dit ses chances sous le cœur de la partie (LDB 14 l.79 ; CRB 036 l.161)', () => {
  const { partie, E } = duel();
  try {
    partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
    const etat = partie.etat();
    const chances = (catalogue: typeof CATALOGUE) => {
      const options = fenetreDAttaque({ ...etat, catalogue })!.localisation!.options;
      return [null, 'tete'].map((lieu) => Number.parseInt(options.find((o) => o.valeur === lieu)!.detail!, 10));
    };
    const [auHasard, tete] = chances(CATALOGUE);
    expect(auHasard - tete).toBe(20);
    const cinquieme = chances(composer(bibliothequeDe(CATALOGUE), { ...CATALOGUE.composition, coeur: '5e' }));
    expect(cinquieme[1]).toBeLessThan(cinquieme[0]);
  } finally {
    partie.fermer();
  }
});

it.each<[string, Catalogue, boolean, { genre: string; unite?: string; n?: number }]>([
  ['au cœur 4e, la Parade gagnée donne l’Avantage', catalogueDuBanc(), true, { genre: 'rateEtAvantage', unite: 'avantage', n: 1 }],
  ['au cœur 5e, la Parade gagnée donne le Momentum', catalogueDuJeu5e(), true, { genre: 'rateEtAvantage', unite: 'momentum', n: 1 }],
  ['au cœur 5e, l’Esquive gagnée ne donne rien', catalogueDuJeu5e(), false, { genre: 'manque' }],
])('l’issue du coup manqué dit le gain de la cible d’après ses faits, %s (LDB 13 l.123 ; CRB 037 l.11)', (_nom, catalogue, parade, attendue) => {
  const entrees: EntreesDeLaPartie = { ...ENTREES, catalogue };
  const ouverture = creerPartie(etatInitialDuJeu(), entrees);
  const heros = coeurDeLaPartie(catalogue) === '5e' ? { ...heroDuDuel(), progression: '5e' as const } : heroDuDuel();
  ouverture.lancer({ party: [heros], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
  draineCascade(ouverture.etat);
  ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
  const garde = ouverture.etat();
  ouverture.fermer();
  const { E, patch } = auContact(garde);
  const etat = { ...garde, ...patch };
  // Sans arme et formé à l'Esquive, l'adversaire esquive.
  const esquiveur = (c: Combatant): Combatant => ({ ...c, weapons: [], skills: [...(c.skills ?? []), { id: 'esquive', advances: 30, characteristic: 'agilite' as const }] });
  const battle = parade ? etat.battle! : { ...etat.battle!, combatants: etat.battle!.combatants.map((c) => (c.id === E.id ? esquiveur(c) : c)) };
  const partie = creerPartie({ ...etat, battle }, entrees);
  try {
    partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
    partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(partie.etat())] });
    partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 95, idDeLAttaque(partie.etat())] });
    const f = vue(partie);
    expect(attaqueEnCours(partie.etat())!.result!.defenderDetail?.mode, 'fixture : la défense de la cible').toBe(parade ? 'parade' : 'esquive');
    expect(f.issue!.coup.issue).toEqual({ ...attendue, attaquant: expect.any(String), cible: expect.any(String) });
  } finally {
    partie.fermer();
  }
});

describe('l’arme au contact : le choix entre le corps à corps et le tir (LDB 14 l.41)', () => {
  const ARBALETE: Weapon = { uid: 'arb', label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], range: 60 };
  /** Le héros à la seule arbalète, l'attaque de `E` ouverte ; `poser` retouche les deux avant le clic. */
  function arbaletrier(poser: (H: Combatant, E: Combatant) => void = () => {}) {
    const ouvert = duel();
    const { partie } = ouvert;
    onTestFinished(() => partie.fermer());
    const [H, E] = [ouvert.H, ouvert.E].map((c) => partie.etat().battle!.combatants.find((x) => x.id === c.id)!);
    H.weapons = [ARBALETE, unarmedWeapon(undefined, CATALOGUE)];
    poser(H, E);
    partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
    return partie;
  }
  const valeurs = (f: FenetreDAttaque) => f.choixDArme?.options.map((o) => [o.valeur, o.refus ?? null]);

  it('adjacent sans être Engagé : les Mains nues d’office, l’arbalète au choix, et le tir part', () => {
    const partie = arbaletrier();
    const avant = vue(partie);
    expect([avant.choixDArme?.choisie, valeurs(avant)]).toEqual(['mains-nues', [['arb', null], ['mains-nues', null]]]);
    partie.envoyer({ type: 'jetRegler', args: ['cascade', 'arme', 'arb', idDeLAttaque(partie.etat())] });
    const tir = vue(partie);
    expect([tir.arme, tir.choixDArme?.choisie, tir.bloque]).toEqual(['Arbalète', 'arb', null]);
    partie.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(partie.etat())] });
    expect([vue(partie).jete, vue(partie).arme]).toEqual([true, 'Arbalète']);
  });

  it('Engagé, l’arbalète se refuse avec sa raison ; un Pistolet reste ouvert (LDB 62 l.282)', () => {
    const engager = (H: Combatant, E: Combatant) => { H.engagedWith = [E.id]; E.engagedWith = [H.id]; };
    expect(valeurs(vue(arbaletrier(engager)))).toEqual([['arb', expect.objectContaining({ motif: 'engageSansPistolet' })], ['mains-nues', null]]);
    const pistolet = arbaletrier((H, E) => { engager(H, E); H.weapons = [{ ...ARBALETE, qualities: [{ id: 'pistolet' }] }, H.weapons[1]]; });
    expect(valeurs(vue(pistolet))).toEqual([['arb', null], ['mains-nues', null]]);
  });

  it('hors d’Allonge, rien à choisir : l’arbalète seule', () => {
    const partie = arbaletrier((_H, E) => { E.pos = { x: 15, y: 10 }; });
    expect([vue(partie).arme, vue(partie).choixDArme]).toEqual(['Arbalète', null]);
  });
});
