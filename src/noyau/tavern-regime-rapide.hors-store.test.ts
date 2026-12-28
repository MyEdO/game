/**
 * LE RÉGIME RAPIDE — règle optionnelle `jeux-de-taverne-rapides` (#1279 Sf).
 *
 * `NADJ 16 l.9-11`, verbatim : « **OPTION : JEUX DE TAVERNE RAPIDES** — Pour certains groupes, les
 * jets de dés peuvent gêner le plaisir du jeu de rôle. Si vous souhaitez que vos parties de taverne
 * soient résolues rapidement, effectuez un Test opposé de **Compétence Intermédiaire (+0)** en
 * utilisant la Compétence indiquée dans la section « Jeu » du jeu en question. Si aucune Compétence
 * n'est indiquée (comme pour *Al-zahr*), faites plutôt un Test opposé de **Pari Intermédiaire (+0)**.
 * Celui qui obtient le nombre le plus élevé de DR remporte la partie. »
 *
 * Les DEUX régimes du chapitre coexistent : ce fichier mesure ce que la règle CHANGE (le jeu perd ses
 * règles propres et se résout en UN Test opposé) et ce qu'elle ne change pas quand elle est éteinte.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { findTavernGameById, fastTavernGame, TAVERN_FAST_RULE, tavernFastRegime } from '../engine/tavernGame';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { toBrass } from '../engine/money';
import { bourseOf } from '../engine/bourse';
import { tavernParams } from './tavernFlow';
import { creditBourse } from './bourseFlow';
import type { Combatant } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const jeu = (id: string) => findTavernGameById(id, get().catalogue)!;
const jeux = () => collectionDuCatalogue('tavernGames', get().catalogue);
const jouerAuRegimeRapide = () => banc.recomposer(catalogueDuBanc({ [TAVERN_FAST_RULE]: true }));

/** Un héros seul à la table, face à un adversaire de la salle. */
function seul(): Combatant {
  const a = tousLesHerosDeScenario(idsDeTest)[0] as Combatant;
  banc.setState({ battle: null, party: [a], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  return get().party[0];
}

/** Joue la partie ouverte jusqu'à son dénouement, en résolvant tout ce qui se présente. */
function drain(): void {
  for (let i = 0; i < 200 && get().pendingCascade; i++) {
    const p = get().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur) {
      if (cur.table && !cur.table.result) get().jetLancer('cascadeTirage', cur.id);
      else if (cur.options && cur.chosen == null) get().jetRegler('cascade', 'choix', cur.defaultChoice ?? cur.options[0].key, cur.id);
      else if (cur.target != null && !cur.result) get().jetLancer('cascade', cur.id);
      else if (cur.participants?.some((r) => r.interactive !== false && !r.result)) {
        for (const r of cur.participants) if (r.interactive !== false && !r.result) get().jetLancer('cascadeEnBande', r.id);
      }
    }
    get().jetValider('cascade');
  }
}

beforeEach(() => {
  seedBattleRng(11);
  banc.setState({ battle: null, party: [], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
});

describe('Régime RAPIDE — la règle optionnelle, DISTINCTE de l’ouverture de la fonctionnalité', () => {
  it('elle est ÉTEINTE par défaut, et n’est pas `jeux-de-taverne`', () => {
    expect(TAVERN_FAST_RULE).toBe('jeux-de-taverne-rapides');
    expect(tavernFastRegime(get().catalogue), 'par défaut : le jeu complet').toBe(false);
    // Ouvrir la fonctionnalité ne bascule PAS le régime — deux règles, deux décisions.
    banc.recomposer(catalogueDuBanc({ 'jeux-de-taverne': true }));
    expect(tavernFastRegime(get().catalogue)).toBe(false);
  });

  /**
   * LA LISTE BLANCHE, TENUE PAR UN ROUGE — sur les TREIZE entrées, jamais sur trois échantillons : un
   * champ de famille qui fuirait (plafond de DR, départage, formule de camp, mi-temps, seuil de but,
   * table de score…) RÉVEILLE la famille correspondante côté socle, sans qu'aucune assertion
   * nominative ne le voie. Ce qui est mesuré est donc l'ENSEMBLE des clés, pas une liste de champs
   * qu'on aurait pensé à citer.
   */
  it('active : aucun champ hors liste blanche dans les jeux du catalogue', () => {
    jouerAuRegimeRapide();
    const BLANCHE = new Set(['id', 'type', 'label', 'desc', 'skill', 'spec', 'characteristic', 'mode', 'source']);
    const fuites: string[] = [];
    for (const entree of jeux()) {
      const projete = jeu(entree.id);
      for (const cle of Object.keys(projete)) if (!BLANCHE.has(cle)) fuites.push(`${entree.id}.${cle}`);
      expect(projete.mode, `${entree.id} : un Test opposé, rien d’autre`).toBe('oppose');
      // Aucune famille ne peut s'armer : les paramètres de séquence sont VIDES pour tout jeu.
      expect(tavernParams(projete, 3), `${entree.id} : aucun paramètre de famille`).toEqual({});
    }
    expect(fuites, 'un champ de règle propre a franchi la projection').toEqual([]);
    expect(jeux().length).toBeGreaterThan(0);
  });

  it('active : chaque jeu se joue en UNE manche, Intermédiaire (+0), sa mise au gagnant (TAV 24 l.7)', () => {
    jouerAuRegimeRapide();
    for (const entree of jeux()) {
      const h = seul();
      creditBourse(get, banc.setState, h.id, { gold: 0, silver: 0, brass: 100 });
      const avant = toBrass(bourseOf(get().party[0]));
      get().jouerALaTaverne(h.id, { gameId: entree.id, opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' }, stakeBrass: 50 });
      const ouverture = get().pendingCascade!;
      expect(ouverture.participants.map((s) => s.kind), `${entree.id} : la manche opposée ordinaire, rien d’autre`).toEqual(['taverneRound']);
      expect(ouverture.participants[0].participants!.map((r) => r.difficulty), `${entree.id} : « Test opposé de Compétence Intermédiaire (+0) »`).toEqual(['intermediaire', 'intermediaire']);
      drain();
      const res = get().tavernGames!.result!;
      expect(res.resultat.rounds, `${entree.id} : « Celui qui obtient le nombre le plus élevé de DR remporte la partie »`).toBe(1);
      expect(res.partie, `${entree.id} : aucun pot au régime rapide`).toEqual({ forme: 'oppose' });
      const verse = { joueur: 50, adversaire: -50, egalite: 0 }[res.resultat.winner];
      expect(toBrass(bourseOf(get().party[0])), `${entree.id} : la mise suit l’issue`).toBe(avant + verse);
      expect(get().sequence, `${entree.id} : la partie est dénouée`).toBeNull();
    }
  });

  it('active : le TEST joué suit la LETTRE — la Compétence indiquée, Pari si aucune (l.11)', () => {
    jouerAuRegimeRapide();
    // « Si aucune Compétence n'est indiquée (comme pour Al-zahr), faites plutôt un Test opposé de Pari ».
    expect(jeu('al-zahr').skill).toEqual({ id: 'pari' });
    // Le Bras de fer n'indique AUCUNE Compétence (l.34 nomme la Force, une Caractéristique) → Pari,
    // et sa Caractéristique ne franchit pas la projection : l'esprit de la règle n'est pas le défaut.
    const brasDeFer = jeu('bras-de-fer');
    expect([brasDeFer.skill, brasDeFer.characteristic]).toEqual([{ id: 'pari' }, undefined]);
    // La Compétence indiquée, elle, est jouée telle quelle — spécialisation comprise.
    expect([jeu('cerevis').skill, jeu('flechettes').skill])
      .toEqual([{ id: 'pari' }, { id: 'projectiles', spec: 'lancer' }]);
    // L'override MAISON vit en DONNÉE (`fastSkill`), éditable : posé, c'est lui qui joue.
    const maison = fastTavernGame({ ...brasDeFer, fastSkill: { characteristic: 'force', maison: 'lecture d’esprit de l.11' } });
    expect([maison.skill, maison.characteristic]).toEqual([undefined, 'force']);
  });

  it('éteinte, le jeu complet reste intact (les deux régimes coexistent)', () => {
    expect(jeu('al-zahr').pot, 'la table de mise est là').toBeTruthy();
    expect(jeu('flechettes').volley!.exact).toBe(501);
    expect(jeu('cerevis').combined!.tours).toBe(6);
    expect(jeu('bras-de-fer').drCible, '« Le premier Personnage qui atteint au moins 10 DR »').toBe(10);
  });

  it('les PARAMÈTRES de séquence tombent avec le jeu : aucune cible de cumul, aucune famille', () => {
    jouerAuRegimeRapide();
    // Sans `target`, le réducteur dénoue à la PREMIÈRE clôture : « Celui qui obtient le nombre le
    // plus élevé de DR remporte la partie » (l.11).
    expect(tavernParams(jeu('bras-de-fer'), 0)).toEqual({});
    expect(tavernParams(jeu('al-zahr'), 3)).toEqual({});
  });

  it('AL-ZAHR au régime rapide : une partie SANS MISE, tranchée en UNE manche par un Test opposé', () => {
    jouerAuRegimeRapide();
    const h = seul();
    get().jouerALaTaverne(h.id, { gameId: 'al-zahr', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' }, stakeBrass: 0 });
    // Le régime complet REFUSERAIT cette partie (« sans mise, aucune table ne s'ouvre ») : ici elle
    // s'ouvre, parce que le jeu rapide n'a pas de pot.
    expect(get().sequence, 'la séquence est ouverte').toBeTruthy();
    drain();
    const res = get().tavernGames!.result!;
    expect(res.resultat.rounds, 'une seule manche : le plus de DR l’emporte').toBe(1);
    expect(res.partie, 'le jeu rapide ne connaît pas de pot').toEqual({ forme: 'oppose' });
    expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'argent'), 'aucun mouvement de bourse : il n’y a pas de mise').toEqual([]);
    expect(['joueur', 'adversaire', 'egalite']).toContain(res.resultat.winner);
    expect(get().sequence, 'la partie est dénouée').toBeNull();
  });

  it('LES FLÉCHETTES au régime rapide : aucun passage de lancers — la partie tient en une manche', () => {
    jouerAuRegimeRapide();
    const h = seul();
    get().jouerALaTaverne(h.id, { gameId: 'flechettes', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' } });
    // Aucune étape de volée : c'est la manche opposée ordinaire qui s'ouvre.
    const kinds = get().pendingCascade!.participants.map((s) => s.kind);
    expect(kinds).toEqual(['taverneRound']);
    drain();
    expect(get().tavernGames!.result!.resultat.rounds).toBe(1);
  });

  it('LE CEREVIS au régime rapide : aucun Test combiné — la fenêtre n’annonce qu’une lecture', () => {
    jouerAuRegimeRapide();
    const h = seul();
    get().jouerALaTaverne(h.id, { gameId: 'cerevis', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' } });
    const cur = get().pendingCascade!.participants[0];
    expect(cur.kind).toBe('taverneRound');
    expect(cur.participants!.map((r) => r.second), 'le jeu rapide ne joue pas le Test combiné').toEqual([undefined, undefined]);
    // Et la Difficulté est celle du jeu rapide (« Intermédiaire (+0) »), pas le « Pari Accessible (+20) »
    // que l'entrée déclare pour sa manche complète.
    expect(cur.participants!.map((r) => r.difficulty)).toEqual(['intermediaire', 'intermediaire']);
  });
});
