/**
 * LES RÈGLES MAISON d'un hôte (#3041, #5081, MyEdO/game#8053) : celles d'un jeu, lues au `Stockage` élaguées (#1463 LD.1, #2404), le
 * stockage réécrit élagué et le TÉMOIN des retraits écrit dans le même stockage, consommé une fois par `prendreLeTemoinDesReglesMaison` ;
 * hors partie, une règle se règle pour les parties neuves du jeu ; en partie, elle recompose son catalogue sous le verrou du noyau
 * (`reglesMaisonMutables`), refusée en combat et chez un invité. Un stockage absent ou qui lève ne casse aucun geste.
 */
import { afterEach, describe, it, expect } from 'vitest';
import {
  catalogueDUneNeuve,
  prendreLeTemoinDesReglesMaison,
  reglerUneRegleDeLaPartie,
  reglerUneRegleDuJeu,
  reglesDuStockage,
  type JeuQuiSeRegle,
  type PartieReglee,
} from './reglesMaison';
import { composerLeJeu } from './catalogue';
import { GROUPE_A_MODIFIER, poserLeGroupeAModifier, remettreLaBibliotheque, renommerLeGroupe } from './catalogue.testkit';
import { OPTIONAL_RULES, type OptionalRule } from '../engine/policy';
import { initialNet, reglesMaisonMutables, type Jeu, type JeuDuNoyau } from '../noyau/index';
import { ouvrirLeBanc, partieDuBanc } from '../noyau/banc.testkit';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stockageEnMemoire, stockageQuiLeve } from '../lib/stockage.testkit';

/** Un jeu qui laisse chaque règle à son défaut. */
const JEU: JeuQuiSeRegle = { id: 'essai', composition: { regles: {} } };
const CLE = 'wfrp4.house-rules.essai';
const REGLE_INCONNUE = 'regle-hors-registre';
const FLAG = OPTIONAL_RULES.find((r) => r.kind === 'flag')!;
const MODE = OPTIONAL_RULES.find((r): r is Extract<OptionalRule, { kind: 'mode' }> => r.kind === 'mode' && r.options.some((o) => o !== r.default))!;
const PARAM = OPTIONAL_RULES.find((r): r is Extract<OptionalRule, { kind: 'param' }> => r.kind === 'param')!;
const AUTRE_MODE = MODE.options.find((o) => o !== MODE.default)!;

type Verrou = Pick<Jeu, 'battle' | 'net'>;
const EN_COMBAT = { battle: { over: null }, net: initialNet() } as unknown as Verrou;
const COMBAT_FINI = { battle: { over: { groupe: 'victoire' } }, net: initialNet() } as unknown as Verrou;
const HORS_COMBAT: Verrou = { battle: null, net: initialNet() };
const CHEZ_L_HOTE: Verrou = { battle: null, net: { ...initialNet(), mode: 'hote', roomCode: 'ABCDEF' } };
const CHEZ_L_INVITE: Verrou = { battle: null, net: { ...initialNet(), mode: 'invite', mySeat: 1, roomCode: 'ABCDEF' } };

/** Une partie ouverte au verrou `verrou`, son catalogue tenu en valeur et remplacé par `recomposer`. */
function partieAuVerrou(verrou: Verrou): PartieReglee & { catalogue: () => Catalogue } {
  let catalogue = composerLeJeu({ regles: {} });
  return {
    etat: () => ({ ...verrou, catalogue }) as unknown as JeuDuNoyau,
    recomposer: (c) => { catalogue = c; },
    reprojeterLEquipement: () => {},
    catalogue: () => catalogue,
  };
}

/** Les règles d'une partie neuve du jeu `jeu`. */
const neuve = (s: Parameters<typeof catalogueDUneNeuve>[0], jeu: JeuQuiSeRegle) => catalogueDUneNeuve(s, jeu).composition.regles;
const persiste = (s: ReturnType<typeof stockageEnMemoire>): unknown => JSON.parse(s.contenu.get(CLE)!);
const valeurs = (r: Readonly<Record<string, unknown>>) => [FLAG, MODE, PARAM].map((d) => r[d.id] ?? d.default);

describe('les règles maison d’un stockage', () => {
  it('rend le jeu persisté, sans témoin', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [MODE.id]: AUTRE_MODE }));
    expect(reglesDuStockage(s, JEU)).toEqual({ [MODE.id]: AUTRE_MODE });
    expect(prendreLeTemoinDesReglesMaison(s, JEU)).toBeNull();
  });

  it('un id hors du registre : SEUL lui est retiré, le reste est rendu, le stockage est réécrit, témoin qui le nomme, consommé une fois', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [FLAG.id]: !FLAG.default, [REGLE_INCONNUE]: true }));
    expect(reglesDuStockage(s, JEU)).toEqual({ [FLAG.id]: !FLAG.default });
    expect(persiste(s)).toEqual({ [FLAG.id]: !FLAG.default });
    expect(prendreLeTemoinDesReglesMaison(s, JEU)).toEqual({ regles: [REGLE_INCONNUE], etats: [], groupes: [], entrees: {}, profils: [] });
    expect(prendreLeTemoinDesReglesMaison(s, JEU), 'le témoin se consomme une fois').toBeNull();
  });

  it('le témoin survit à la lecture suivante, qui n’élague plus rien, jusqu’à sa prise', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [REGLE_INCONNUE]: true }));
    reglesDuStockage(s, JEU);
    reglesDuStockage(s, JEU);
    expect(prendreLeTemoinDesReglesMaison(s, JEU)).toEqual({ regles: [REGLE_INCONNUE], etats: [], groupes: [], entrees: {}, profils: [] });
  });

  it('deux lectures qui élaguent des règles différentes avant la prise : le témoin les CUMULE', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [REGLE_INCONNUE]: true }));
    reglesDuStockage(s, JEU);
    s.setItem(CLE, JSON.stringify({ [FLAG.id]: 'oui' }));
    reglesDuStockage(s, JEU);
    expect(prendreLeTemoinDesReglesMaison(s, JEU)).toEqual({ regles: [REGLE_INCONNUE, FLAG.id], etats: [], groupes: [], entrees: {}, profils: [] });
  });

  it('un magasin conforme, `param` à sa borne `max` compris : tout est rendu, sans témoin (#2404)', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [FLAG.id]: !FLAG.default, [MODE.id]: AUTRE_MODE, [PARAM.id]: PARAM.max }));
    expect(valeurs(reglesDuStockage(s, JEU))).toEqual([!FLAG.default, AUTRE_MODE, PARAM.max]);
    expect(prendreLeTemoinDesReglesMaison(s, JEU)).toBeNull();
  });

  it('une valeur non conforme à la forme de sa règle : SEULE elle est retirée, ses voisines conformes sont rendues (#2404)', () => {
    const cas = [
      { magasin: { [FLAG.id]: 'oui', [MODE.id]: AUTRE_MODE }, retiree: FLAG.id, attendu: [FLAG.default, AUTRE_MODE, PARAM.default] },
      { magasin: { [MODE.id]: 'inconnu', [FLAG.id]: !FLAG.default }, retiree: MODE.id, attendu: [!FLAG.default, MODE.default, PARAM.default] },
      { magasin: { [PARAM.id]: PARAM.max + 1, [FLAG.id]: !FLAG.default }, retiree: PARAM.id, attendu: [!FLAG.default, MODE.default, PARAM.default] },
    ];
    for (const { magasin, retiree, attendu } of cas) {
      const s = stockageEnMemoire();
      s.setItem(CLE, JSON.stringify(magasin));
      expect(valeurs(reglesDuStockage(s, JEU)), JSON.stringify(magasin)).toEqual(attendu);
      expect(Object.keys(persiste(s) as object), JSON.stringify(magasin)).not.toContain(retiree);
      expect(prendreLeTemoinDesReglesMaison(s, JEU)).toEqual({ regles: [retiree], etats: [], groupes: [], entrees: {}, profils: [] });
    }
  });

  it('un magasin qui n’est pas un dictionnaire est ignoré', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify([FLAG.id]));
    expect(reglesDuStockage(s, JEU)).toEqual({});
    expect(prendreLeTemoinDesReglesMaison(s, JEU)).toBeNull();
  });

  it('un stockage absent ou qui lève : aucune règle, rien ne casse', () => {
    for (const s of [null, stockageQuiLeve]) {
      expect(reglesDuStockage(s, JEU)).toEqual({});
      expect(prendreLeTemoinDesReglesMaison(s, JEU)).toBeNull();
    }
  });
});

describe('le réglage hors partie, celui du jeu', () => {
  it('la règle réglée se persiste et toute partie neuve du jeu la prend ; revenue à sa valeur, elle quitte le stockage', () => {
    const s = stockageEnMemoire();
    reglerUneRegleDuJeu(s, JEU, FLAG.id, !FLAG.default);
    expect([persiste(s), neuve(s, JEU)]).toEqual([{ [FLAG.id]: !FLAG.default }, { [FLAG.id]: !FLAG.default }]);
    reglerUneRegleDuJeu(s, JEU, FLAG.id);
    expect([persiste(s), neuve(s, JEU)]).toEqual([{}, {}]);
  });

  it('elle ne vaut que pour ce jeu (#8053)', () => {
    const s = stockageEnMemoire();
    reglerUneRegleDuJeu(s, JEU, FLAG.id, !FLAG.default);
    expect(neuve(s, { id: 'autre', composition: { regles: { [MODE.id]: AUTRE_MODE } } })).toEqual({ [MODE.id]: AUTRE_MODE });
  });

  it('une règle que le jeu règle : son défaut choisi se garde, la valeur du jeu quitte le stockage', () => {
    const s = stockageEnMemoire(), regleur: JeuQuiSeRegle = { id: 'essai', composition: { regles: { [FLAG.id]: !FLAG.default } } };
    reglerUneRegleDuJeu(s, regleur, FLAG.id);
    expect([persiste(s), neuve(s, regleur)]).toEqual([{ [FLAG.id]: FLAG.default }, { [FLAG.id]: FLAG.default }]);
    reglerUneRegleDuJeu(s, regleur, FLAG.id, !FLAG.default);
    expect([persiste(s), neuve(s, regleur)]).toEqual([{}, { [FLAG.id]: !FLAG.default }]);
  });

  it('sans stockage, ou un stockage qui lève : rien ne casse, la partie neuve prend les règles du jeu', () => {
    for (const s of [null, stockageQuiLeve]) {
      reglerUneRegleDuJeu(s, JEU, FLAG.id, !FLAG.default);
      expect(neuve(s, JEU)).toEqual({});
    }
  });
});

describe('le réglage de la partie ouverte, sous son verrou', () => {
  it('la règle recompose son catalogue ; remise au défaut, elle le quitte', () => {
    const banc = ouvrirLeBanc();
    const partie = partieDuBanc(banc);
    const ouvert = banc.getState().catalogue;
    expect(reglerUneRegleDeLaPartie(partie, FLAG.id, !FLAG.default)).toBeNull();
    expect(banc.getState().catalogue, 'le catalogue de la partie est recomposé').not.toBe(ouvert);
    expect(regle(FLAG.id, banc.getState().catalogue)).toBe(!FLAG.default);
    expect(reglerUneRegleDeLaPartie(partie, FLAG.id)).toBeNull();
    expect(regle(FLAG.id, banc.getState().catalogue)).toBe(FLAG.default);
  });

  describe('sous une composition à modifications', () => {
    afterEach(remettreLaBibliotheque);

    it('la règle réglée en partie recompose son catalogue, les modifications de la partie gardées', () => {
      poserLeGroupeAModifier();
      const banc = ouvrirLeBanc();
      banc.recomposer(composerLeJeu({ regles: {}, modifications: renommerLeGroupe('Groupe renommé') }));
      const ouvert = banc.getState().catalogue;
      reglerUneRegleDeLaPartie(partieDuBanc(banc), FLAG.id, !FLAG.default);
      const recompose = banc.getState().catalogue;
      expect(recompose, 'le catalogue de la partie est recomposé').not.toBe(ouvert);
      expect([regle(FLAG.id, recompose), entreeDe('weaponGroups', GROUPE_A_MODIFIER, recompose)?.label]).toEqual([!FLAG.default, 'Groupe renommé']);
    });
  });

  it.each([
    ['en combat', EN_COMBAT, 'reglesVerrouilleesEnCombat'],
    ['chez un invité', CHEZ_L_INVITE, 'reglesALHote'],
  ])('%s : le réglage et la remise au défaut rendent la raison du verrou, le catalogue ne change pas', (_, verrou, motif) => {
    const partie = partieAuVerrou(verrou);
    const avant = partie.catalogue();
    expect(reglerUneRegleDeLaPartie(partie, MODE.id, AUTRE_MODE)).toEqual({ motif });
    expect(reglerUneRegleDeLaPartie(partie, FLAG.id)).toEqual({ motif });
    expect(partie.catalogue()).toBe(avant);
  });

  it('combat fini : la porte se rouvre', () => {
    const partie = partieAuVerrou(COMBAT_FINI);
    expect(reglerUneRegleDeLaPartie(partie, FLAG.id, !FLAG.default)).toBeNull();
    expect(regle(FLAG.id, partie.catalogue())).toBe(!FLAG.default);
  });

  it('hors d’un invité, les verdicts du verrou sont ceux du combat : partie locale, hôte d’une session, combat en cours', () => {
    expect(reglesMaisonMutables(HORS_COMBAT)).toEqual({ mutable: true });
    expect(reglesMaisonMutables(CHEZ_L_HOTE)).toEqual({ mutable: true });
    expect(reglesMaisonMutables(COMBAT_FINI)).toEqual({ mutable: true });
    expect(reglesMaisonMutables(EN_COMBAT)).toEqual({ mutable: false, reason: { motif: 'reglesVerrouilleesEnCombat' } });
    expect(reglesMaisonMutables({ ...CHEZ_L_HOTE, battle: EN_COMBAT.battle })).toEqual({ mutable: false, reason: { motif: 'reglesVerrouilleesEnCombat' } });
  });
});
