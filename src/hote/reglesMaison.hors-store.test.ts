/**
 * LES RÈGLES MAISON d'un hôte (#3041, #5081) : lues au `Stockage` élaguées (#1463 LD.1, #2404), le stockage réécrit
 * élagué et le TÉMOIN des retraits écrit dans le même stockage, consommé une fois par `prendreLeTemoinDesReglesMaison` ;
 * une règle se règle sur les règles de l'hôte et se persiste sous le verrou de la partie ouverte (`reglesMaisonMutables`),
 * refusée en combat et chez un invité, dont le stockage reste intact ; réglée en partie, elle recompose son catalogue.
 * Un stockage absent ou qui lève ne casse aucun geste : les règles restent pour la session.
 */
import { afterEach, describe, it, expect } from 'vitest';
import { prendreLeTemoinDesReglesMaison, reglerUneRegleMaison, reglesDuStockage, remettreUneRegleMaison, type PartieReglee } from './reglesMaison';
import { composerLeJeu } from './catalogue';
import { GROUPE_A_MODIFIER, poserLeGroupeAModifier, remettreLaBibliotheque, renommerLeGroupe } from './catalogue.testkit';
import { OPTIONAL_RULES, type OptionalRule } from '../engine/policy';
import { initialNet, reglesMaisonMutables, type Jeu, type JeuDuNoyau } from '../noyau/index';
import { ouvrirLeBanc, partieDuBanc } from '../noyau/banc.testkit';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { stockageEnMemoire, stockageQuiLeve } from '../lib/stockage.testkit';

const CLE = 'wfrp4.house-rules';
const REGLE_INCONNUE = 'regle-hors-registre';
const FLAG = OPTIONAL_RULES.find((r) => r.kind === 'flag')!;
const MODE = OPTIONAL_RULES.find((r): r is Extract<OptionalRule, { kind: 'mode' }> => r.kind === 'mode' && r.options.some((o) => o !== r.default))!;
const PARAM = OPTIONAL_RULES.find((r): r is Extract<OptionalRule, { kind: 'param' }> => r.kind === 'param')!;
const AUTRE_MODE = MODE.options.find((o) => o !== MODE.default)!;

type Verrou = Pick<Jeu, 'battle' | 'net'>;
const EN_COMBAT = { battle: { over: null }, net: initialNet() } as unknown as Verrou;
const COMBAT_FINI = { battle: { over: 'victoire' }, net: initialNet() } as unknown as Verrou;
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

const persiste = (s: ReturnType<typeof stockageEnMemoire>): unknown => JSON.parse(s.contenu.get(CLE)!);
const valeurs = (r: Readonly<Record<string, unknown>>) => [FLAG, MODE, PARAM].map((d) => r[d.id] ?? d.default);

describe('les règles maison d’un stockage', () => {
  it('rend le jeu persisté, sans témoin', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [MODE.id]: AUTRE_MODE }));
    expect(reglesDuStockage(s)).toEqual({ [MODE.id]: AUTRE_MODE });
    expect(prendreLeTemoinDesReglesMaison(s)).toBeNull();
  });

  it('un id hors du registre : SEUL lui est retiré, le reste est rendu, le stockage est réécrit, témoin qui le nomme, consommé une fois', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [FLAG.id]: !FLAG.default, [REGLE_INCONNUE]: true }));
    expect(reglesDuStockage(s)).toEqual({ [FLAG.id]: !FLAG.default });
    expect(persiste(s)).toEqual({ [FLAG.id]: !FLAG.default });
    expect(prendreLeTemoinDesReglesMaison(s)).toEqual({ regles: [REGLE_INCONNUE], etats: [], groupes: [], entrees: {}, profils: [] });
    expect(prendreLeTemoinDesReglesMaison(s), 'le témoin se consomme une fois').toBeNull();
  });

  it('le témoin survit à la lecture suivante, qui n’élague plus rien, jusqu’à sa prise', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [REGLE_INCONNUE]: true }));
    reglesDuStockage(s);
    reglesDuStockage(s);
    expect(prendreLeTemoinDesReglesMaison(s)).toEqual({ regles: [REGLE_INCONNUE], etats: [], groupes: [], entrees: {}, profils: [] });
  });

  it('deux lectures qui élaguent des règles différentes avant la prise : le témoin les CUMULE', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [REGLE_INCONNUE]: true }));
    reglesDuStockage(s);
    s.setItem(CLE, JSON.stringify({ [FLAG.id]: 'oui' }));
    reglesDuStockage(s);
    expect(prendreLeTemoinDesReglesMaison(s)).toEqual({ regles: [REGLE_INCONNUE, FLAG.id], etats: [], groupes: [], entrees: {}, profils: [] });
  });

  it('un magasin conforme, `param` à sa borne `max` compris : tout est rendu, sans témoin (#2404)', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify({ [FLAG.id]: !FLAG.default, [MODE.id]: AUTRE_MODE, [PARAM.id]: PARAM.max }));
    expect(valeurs(reglesDuStockage(s))).toEqual([!FLAG.default, AUTRE_MODE, PARAM.max]);
    expect(prendreLeTemoinDesReglesMaison(s)).toBeNull();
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
      expect(valeurs(reglesDuStockage(s)), JSON.stringify(magasin)).toEqual(attendu);
      expect(Object.keys(persiste(s) as object), JSON.stringify(magasin)).not.toContain(retiree);
      expect(prendreLeTemoinDesReglesMaison(s)).toEqual({ regles: [retiree], etats: [], groupes: [], entrees: {}, profils: [] });
    }
  });

  it('un magasin qui n’est pas un dictionnaire est ignoré', () => {
    const s = stockageEnMemoire();
    s.setItem(CLE, JSON.stringify([FLAG.id]));
    expect(reglesDuStockage(s)).toEqual({});
    expect(prendreLeTemoinDesReglesMaison(s)).toBeNull();
  });

  it('un stockage absent ou qui lève : aucune règle, rien ne casse', () => {
    for (const s of [null, stockageQuiLeve]) {
      expect(reglesDuStockage(s)).toEqual({});
      expect(prendreLeTemoinDesReglesMaison(s)).toBeNull();
    }
  });
});

describe('le réglage d’une règle maison sous le verrou de la partie ouverte', () => {
  it('hors partie : la règle se règle sur celles de l’hôte et se persiste ; sa remise au défaut aussi', () => {
    const s = stockageEnMemoire();
    const reglees = reglerUneRegleMaison(s, {}, null, FLAG.id, !FLAG.default);
    expect(reglees).toEqual({ [FLAG.id]: !FLAG.default });
    expect(persiste(s)).toEqual({ [FLAG.id]: !FLAG.default });
    expect(remettreUneRegleMaison(s, reglees!, null, FLAG.id)).toEqual({});
    expect(persiste(s)).toEqual({});
  });

  it('en partie : la règle recompose son catalogue, se persiste, et l’hôte la garde ; remise au défaut, elle quitte les deux', () => {
    const s = stockageEnMemoire();
    const banc = ouvrirLeBanc();
    const partie = partieDuBanc(banc);
    const ouvert = banc.getState().catalogue;
    const reglees = reglerUneRegleMaison(s, {}, partie, FLAG.id, !FLAG.default);
    expect(banc.getState().catalogue, 'le catalogue de la partie est recomposé').not.toBe(ouvert);
    expect(regle(FLAG.id, banc.getState().catalogue)).toBe(!FLAG.default);
    expect([reglees, persiste(s)]).toEqual([{ [FLAG.id]: !FLAG.default }, { [FLAG.id]: !FLAG.default }]);
    expect(remettreUneRegleMaison(s, reglees!, partie, FLAG.id)).toEqual({});
    expect(regle(FLAG.id, banc.getState().catalogue)).toBe(FLAG.default);
    expect(persiste(s)).toEqual({});
  });

  describe('sous une composition à modifications', () => {
    afterEach(remettreLaBibliotheque);

    it('la règle réglée en partie recompose son catalogue, les modifications de la partie gardées', () => {
      poserLeGroupeAModifier();
      const banc = ouvrirLeBanc();
      banc.recomposer(composerLeJeu({ regles: {}, modifications: renommerLeGroupe('Groupe renommé') }));
      const ouvert = banc.getState().catalogue;
      reglerUneRegleMaison(stockageEnMemoire(), {}, partieDuBanc(banc), FLAG.id, !FLAG.default);
      const recompose = banc.getState().catalogue;
      expect(recompose, 'le catalogue de la partie est recomposé').not.toBe(ouvert);
      expect([regle(FLAG.id, recompose), entreeDe('weaponGroups', GROUPE_A_MODIFIER, recompose)?.label]).toEqual([!FLAG.default, 'Groupe renommé']);
    });
  });

  it('en combat : le réglage et la remise au défaut sont REFUSÉS, ni le catalogue ni le stockage ne changent', () => {
    const s = stockageEnMemoire();
    const reglees = reglerUneRegleMaison(s, {}, null, FLAG.id, !FLAG.default)!;
    const partie = partieAuVerrou(EN_COMBAT);
    const avant = partie.catalogue();
    expect(reglerUneRegleMaison(s, reglees, partie, MODE.id, AUTRE_MODE)).toBeNull();
    expect(remettreUneRegleMaison(s, reglees, partie, FLAG.id)).toBeNull();
    expect(partie.catalogue()).toBe(avant);
    expect(persiste(s)).toEqual({ [FLAG.id]: !FLAG.default });
  });

  it('combat fini : la porte se rouvre', () => {
    const partie = partieAuVerrou(COMBAT_FINI);
    expect(reglerUneRegleMaison(null, {}, partie, FLAG.id, !FLAG.default)).toEqual({ [FLAG.id]: !FLAG.default });
    expect(regle(FLAG.id, partie.catalogue())).toBe(!FLAG.default);
  });

  it('chez un invité : le verrou rend sa raison ; le réglage et la remise au défaut sont REFUSÉS, son stockage intact', () => {
    expect(reglesMaisonMutables(CHEZ_L_INVITE)).toEqual({ mutable: false, reason: t('houseRules.lockedForGuest') });
    const s = stockageEnMemoire();
    const reglees = reglerUneRegleMaison(s, {}, null, FLAG.id, !FLAG.default)!;
    const partie = partieAuVerrou(CHEZ_L_INVITE);
    expect(reglerUneRegleMaison(s, reglees, partie, MODE.id, AUTRE_MODE)).toBeNull();
    expect(remettreUneRegleMaison(s, reglees, partie, FLAG.id)).toBeNull();
    expect(persiste(s)).toEqual({ [FLAG.id]: !FLAG.default });
  });

  it('hors d’un invité, les verdicts du verrou sont ceux du combat : partie locale, hôte d’une session, combat en cours', () => {
    expect(reglesMaisonMutables(HORS_COMBAT)).toEqual({ mutable: true, reason: '' });
    expect(reglesMaisonMutables(CHEZ_L_HOTE)).toEqual({ mutable: true, reason: '' });
    expect(reglesMaisonMutables(COMBAT_FINI)).toEqual({ mutable: true, reason: '' });
    expect(reglesMaisonMutables(EN_COMBAT)).toEqual({ mutable: false, reason: t('houseRules.lockedInBattle') });
    expect(reglesMaisonMutables({ ...CHEZ_L_HOTE, battle: EN_COMBAT.battle })).toEqual({ mutable: false, reason: t('houseRules.lockedInBattle') });
  });

  it('sans stockage, ou un stockage qui lève : la règle reste celle de l’hôte pour la session', () => {
    for (const s of [null, stockageQuiLeve]) expect(reglerUneRegleMaison(s, {}, null, FLAG.id, !FLAG.default)).toEqual({ [FLAG.id]: !FLAG.default });
  });
});
