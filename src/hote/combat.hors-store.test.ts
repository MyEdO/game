/**
 * LE COMBAT D'UNE RENCONTRE (#5200) : l'arène des camps décrits par un projet, jouée jusqu'à son issue en cadence
 * `auto`, et le relevé de chaque pas sur le plateau projeté (`plateauEnVue`).
 */
import { describe, expect, it } from 'vitest';
import { areneDuCombat, jouerLeCombat, releveDesPas, RENCONTRE_DE_L_ARENE, type Adversaire, type IssueDuCombat } from './combat';
import { ouvrirLeLancement, type JeuOuvert } from './partie';
import { catalogueDeLaPartie } from './contenu';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { jouerLeJeu, jouerLeResultat, type PartieDeLHote } from './jouerLeJeu';
import { elementsDesZones, zonesDeLEtat } from './ecran.testkit';
import { jouerUnReglage } from './reglages';
import { reglerUnePreference } from './preferences';
import { preferenceDef } from '../noyau/preferences';
import type { Bouton } from './elements';
import { JEU_DE_TEST } from '../noyau/banc.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import type { CustomStatblock } from '../engine/statblock';
import type { Combatant, FlowDeScene, ResultatDeLAppel } from '../noyau/index';

/** Un brigand en statbloc d'auteur. */
const BRIGAND: CustomStatblock = {
  type: 'statblock', label: 'Brigand',
  char: { M: 4, 'capacite-de-combat': 35, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25, B: 10 },
  traits: [{ id: 'arme', value: 7 }],
};

/** Joue le combat du `groupe` contre les `adversaires` sur leur arène sous la `lumiere`, ce que la `victoire` octroie, à
 *  la graine `graine`, partie fermée ensuite. */
function combattre(graine: number, groupe: Combatant[], adversaires: readonly Adversaire[], lumiere = 'jour', victoire?: FlowDeScene): IssueDuCombat {
  const scene = areneDuCombat({ effectif: groupe.length, adversaires, lumiere, victoire });
  const o = ouvrirLeLancement({ graine, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({ party: groupe, scene, projet: null, combatDirect: RENCONTRE_DE_L_ARENE }), () => {});
  try {
    return jouerLeCombat(o, [o.lancement]);
  } finally {
    o.partie.fermer();
  }
}

describe('le combat d’une rencontre, capacité commune (#5200)', () => {
  it('une créature, un statbloc et un PNJ de carrière contre le groupe : joué jusqu’à son issue, chaque pas relevé sur le plateau projeté', () => {
    const issue = combattre(1, [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])], [
      { creature: { id: 'jeune-gobelin' } },
      { statblock: BRIGAND },
      { creature: { id: 'humain' }, carrieres: { soldat: 1 } },
    ]);
    expect(issue.issue, 'le combat ne va pas à son issue').not.toBe('impasse');
    const [premier] = issue.pas;
    expect(premier.plateau.map((c) => c.camp).sort(), 'les deux camps ne sont pas sur le plateau').toEqual(['ennemi', 'ennemi', 'ennemi', 'heros', 'heros']);
    expect(premier.plateau.filter((c) => c.camp === 'ennemi').every((c) => c.pos![1] === 1), 'les adversaires ne sont pas en ligne au nord').toBe(true);
    expect(issue.pas.some((p) => p.coups.length > 0), 'aucun coup relevé').toBe(true);
    expect(issue.pas.flatMap((p) => p.journal).length, 'aucune entrée de journal relevée').toBeGreaterThan(0);
    expect(issue.groupe.map((c) => c.id)).toEqual(['h1', 'h2']);
  });

  it('l’arène porte le parcours du PNJ de carrière (`carrieres`) sur son entité', () => {
    const scene = areneDuCombat({ effectif: 1, adversaires: [{ creature: { id: 'humain' }, carrieres: { soldat: 1 } }] });
    expect(scene.entities.find((e) => e.kind === 'personnage')?.carrieres).toEqual({ soldat: 1 });
  });

  it('chaque pas ne nomme que ce que le groupe voit : de nuit, l’ordre du round est celui du plateau en vue, l’actif est en vue ou nul', () => {
    const issue = combattre(1, [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])], [{ creature: { id: 'jeune-gobelin' } }, { creature: { id: 'jeune-gobelin' } }], 'nuit');
    expect(issue.pas.some((p) => !p.plateau.some((c) => c.camp === 'ennemi')), 'la nuit ne cache aucun adversaire').toBe(true);
    for (const p of issue.pas) {
      const enVue = new Set(p.plateau.map((c) => c.id));
      expect(p.ordre.filter((id) => !enVue.has(id)), `round ${p.round} : l’ordre nomme un combattant hors de vue`).toEqual([]);
      if (p.actif !== null) expect(enVue.has(p.actif), `round ${p.round} : l’actif est hors de vue`).toBe(true);
    }
  });

  it('la victoire octroie au groupe ce que la rencontre porte (`onVictory`) : chaque héros gagne les PX donnés', () => {
    const groupe = [heros('h1', 70, ['epee-batarde'], { xp: 10 }), heros('h2', 70, ['epee-batarde'], { xp: 0 })];
    const issue = combattre(1, groupe, [{ creature: { id: 'jeune-gobelin' } }], 'jour', { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 25 }] } });
    expect(issue.issue).toBe('victoire');
    expect(issue.groupe.map((c) => [c.id, c.xp])).toEqual([['h1', 35], ['h2', 25]]);
  });

  it('sans héros, deux camps de l’IA s’affrontent jusqu’à l’issue de la rencontre', () => {
    const issue = combattre(1, [], [{ creature: { id: 'jeune-gobelin' } }, { creature: { id: 'jeune-gobelin' }, side: 'allie', ai: true }]);
    expect(issue.issue, 'le combat ne va pas à son issue').not.toBe('impasse');
    expect(issue.pas.some((p) => p.coups.length > 0), 'les deux camps n’ont échangé aucun coup').toBe(true);
    expect(issue.groupe).toEqual([]);
  });
});


/** Le jeu de deux héros sous lequel s'ouvre un scénario du catalogue commun. */
const JEU_A_DEUX: JeuOuvert = { tailleDuGroupe: 2, formatDuContenu: null, successionDuPatron: null, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, composition: { regles: {} } };
const CATALOGUE = catalogueDeLaPartie([]);

/** La partie de « La salle et le réduit » à la `graine`, en `cadence`, telle que la tient un hôte sans stockage. */
function salleEtReduit(graine: number, cadence: 'auto' | 'manuel'): PartieDeLHote & { lancement: ResultatDeLAppel } {
  const ouverte = ouvrirLaPartie(CATALOGUE, JEU_A_DEUX, nouvelEntete(CATALOGUE, 'salle-et-reduit', { graine, cadence }), () => {});
  return { ...ouverte, lignes: 0, jour: null };
}

/** Le jeu que le joueur presse à l'écran de `o` : le geste mis en avant de la fenêtre ouverte, sinon la fin du tour
 *  de l'actif ; `null` sans l'un ni l'autre. */
function jeuPresse(o: PartieDeLHote): Bouton['jeu'] | null {
  const zones = zonesDeLEtat(o.partie.etat());
  const elements = elementsDesZones(zones);
  const valider = zones['fenetre.gestes'].find((b): b is Bouton => b.type === 'bouton' && b.focus && b.refus === null);
  const fin = elements.find((b): b is Bouton => b.type === 'bouton' && b.id === 'fin-de-tour' && b.refus === null);
  return (valider ?? fin)?.jeu ?? null;
}

describe('le combat tenu en cadence manuel, par les gestes communs (#5209)', () => {
  it('le relevé des pas (`releveDesPas`) nourri des résultats de `jouerLeJeu` relève les pas de chaque geste', () => {
    const o = salleEtReduit(1, 'manuel');
    try {
      const { relever, pas } = releveDesPas(o);
      jouerLeResultat(o, o.lancement, null).resultats.forEach(relever);
      for (let n = 0; n < 40 && !o.partie.etat().battle?.over; n++) {
        const jeu = jeuPresse(o);
        if (!jeu) break;
        jouerLeJeu(o, jeu, null).resultats.forEach(relever);
      }
      expect(pas.length, 'aucun pas relevé').toBeGreaterThan(1);
      expect(pas.flatMap((p) => p.journal).length, 'aucune entrée de journal relevée').toBeGreaterThan(0);
      expect(pas.some((p) => p.coups.length > 0), 'aucun coup relevé').toBe(true);
      expect(new Set(pas.map((p) => p.round)).size, 'les pas ne passent aucun round').toBeGreaterThan(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('basculer de manuel à auto au tour d’un héros (`jouerUnReglage`) : la reprise rendue, remise à l’hôte, mène la rencontre à son issue', () => {
    const o = salleEtReduit(1, 'manuel');
    const cadence = preferenceDef('combat-cadence')!.get();
    try {
      jouerLeResultat(o, o.lancement, null);
      const debut = jeuPresse(o);
      expect(debut && 'type' in debut ? debut.type : null, 'la partie ne s’ouvre pas sur le début du round').toBe('fenetreValider');
      jouerLeJeu(o, debut!, null);
      const tour = o.partie.etat().battle!;
      expect(o.partie.etat().party.some((h) => h.id === tour.order[tour.turn]), 'le tour n’est pas celui d’un héros').toBe(true);
      const { reprise } = jouerUnReglage(null, {}, { type: 'preference', args: ['combat-cadence', 'auto'] }, o.partie);
      expect(reprise, 'la bascule de cadence ne rend pas sa reprise').not.toBeNull();
      jouerLeResultat(o, reprise!, null);
      expect(o.partie.etat().battle?.over, 'la rencontre ne va pas à son issue').toBe('victoire');
    } finally {
      reglerUnePreference(null, 'combat-cadence', cadence);
      o.partie.fermer();
    }
  });
});

describe('le combat de « La salle et le réduit » joué par `jouerLeCombat`, à graine fixe (#5209)', () => {
  /** L'issue, le nombre de pas et la suite des vidages de l'horloge (`surVidage`) du combat à la `graine` en `cadence`. */
  const jouer = (graine: number, cadence: 'auto' | 'manuel') => {
    const o = salleEtReduit(graine, cadence);
    const vidages: number[] = [];
    try {
      const { issue, pas } = jouerLeCombat(o, [o.lancement], { surVidage: (n) => vidages.push(n) });
      return { issue, pas: pas.length, vidages };
    } finally {
      o.partie.fermer();
    }
  };

  it('en cadence auto, chaque graine mène à sa victoire en son nombre de pas', () => {
    expect([1, 3, 7, 11, 19].map((g) => jouer(g, 'auto'))).toEqual([
      { issue: 'victoire', pas: 17, vidages: [1, 76, 1] },
      { issue: 'victoire', pas: 14, vidages: [1, 59, 1] },
      { issue: 'victoire', pas: 25, vidages: [1, 116, 1] },
      { issue: 'victoire', pas: 7, vidages: [1, 25, 1] },
      { issue: 'victoire', pas: 20, vidages: [1, 88, 1] },
    ]);
  });

  it('en cadence manuel, sans geste du joueur, le combat s’arrête en impasse au premier tour tenu', () => {
    expect(jouer(1, 'manuel')).toEqual({ issue: 'impasse', pas: 2, vidages: [0, 0] });
  });
});
