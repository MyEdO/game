import { type Pas } from '../../../../src/hote/combat';
import { describe, expect, it } from 'vitest';
import { combattreEnAuto, JEU_DU_ROGUELITE } from './index';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { groupeDeTrois as groupe, recrueDu as recrue } from '../jeu/groupe.testkit';
import { chebyshev } from '../../../../src/engine/grid';
import { poserLeDataset } from '../../../../src/data/datasetDeTest.testkit';
import { blessuresDeBase, combattantDeTest, profilDeTest } from '../../../../src/engine/combattantDeTest.testkit';
import type { Combatant } from '../../../../src/engine/types';
import { groupeAuSeuilDeCorruption, poserLHorreurDeTest, HORREUR_DE_TEST } from '../../../../src/noyau/herosDeRencontre.testkit';
import { doctrineDeTest } from '../../../../src/noyau/monde/doctrinesDeTest.testkit';


/** La case du combattant `id` sur le plateau du pas `p`. */
const caseDe = (p: Pas, id: string): readonly [number, number] => { const [x, y] = p.plateau.find((c) => c.id === id)!.pos!; return [x, y]; };

/** Le jeu sous le cœur 4e, celui des combattants de test que ses suites déclarent. */
const SOUS_LA_4E = composerLeJeu({ ...JEU_DU_ROGUELITE.composition, coeur: '4e' });

describe('l’issue d’un combat joué par la couture de la rencontre (#4847)', () => {
  // Fixtures déclarées au seam des datasets : une brute qui, quand elle touche, tue sa victime (op `kill`, que le Destin
  // conjure) et tombe d'elle-même ; un héros qui ne peut ni l'esquiver ni la blesser.
  poserLeDataset('traits', (livre) => [...livre, {
    id: 'coup-fatal-de-test', type: 'traits', label: 'Coup fatal de test', desc: 'Fixture.', rendu: null, source: { book: 'livre-de-base', page: 1 },
    effects: [
      { trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'kill' }] } } },
      { trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 99, ignoreTB: true, ignoreAP: true }] } } },
    ],
  } as never]);
  poserLeDataset('creatures', (livre) => [...livre, {
    id: 'brute-de-test', type: 'creatures', label: 'Brute de test', titre: null, folder: 'Test', source: { book: 'livre-de-base', page: 1 },
    char: { M: 12, 'capacite-de-combat': 95, 'capacite-de-tir': 10, force: 60, endurance: 10, initiative: 99, agilite: 1, dexterite: 10, intelligence: 10, 'force-mentale': 10, sociabilite: 10, B: 1 },
    traits: [{ id: 'arme', value: 5 }, { id: 'coup-fatal-de-test' }], optionals: [], skills: [], talents: [], trappings: [], spells: [], desc: '',
  } as never]);
  const heros = (): Combatant => combattantDeTest({
    id: 'victime', label: 'Victime', camp: 'groupe', fate: 5, characteristics: profilDeTest({ 'capacite-de-combat': 5, agilite: 5, initiative: 1 }),
    weapons: [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }], wounds: blessuresDeBase(40),
  });

  it('un héros que le Destin sauve n’est pas compté mort : la rencontre rend son Destin dépensé, lu après la fenêtre du Destin', () => {
    const groupe = [heros()];
    const issue = combattreEnAuto(groupe, ['brute-de-test'], 1, SOUS_LA_4E);
    const sauves = Object.entries(issue.destinDepense).filter(([, n]) => n > 0).map(([id]) => id);
    expect(sauves).toEqual(['victime']);
    for (const id of sauves) {
      expect(issue.morts).not.toContain(id);
      expect(issue.groupe.find((c) => c.id === id)!.fate).toBe(groupe.find((c) => c.id === id)!.fate! - issue.destinDepense[id]);
    }
  });
});

describe('le placement du groupe et la consigne de chaque héros (#4959)', () => {
  it('le noyau pose le groupe en file dans son ordre, tournée vers la ligne des ennemis : le premier en tête', () => {
    const g = groupe();
    const issue = combattreEnAuto(g, ['gobelin', 'gobelin'], 4, composerLeJeu(JEU_DU_ROGUELITE.composition));
    const [premier] = issue.pas;
    const [x, y] = [(id: string) => caseDe(premier, id)[0], (id: string) => caseDe(premier, id)[1]];
    const ennemis = premier.plateau.filter((c) => c.camp === 'ennemis');
    expect(g.map((h) => x(h.id))).toEqual(g.map(() => x(g[0].id)));
    expect(g.map((h) => y(h.id))).toEqual(g.map((_, i) => y(g[0].id) + i));
    expect(ennemis.every((c) => c.pos![1] < y(g[0].id))).toBe(true);
  });

  const REPLI = doctrineDeTest('repli', {}, 1 / 3);
  poserLeDataset('doctrines', (livre) => [...livre, REPLI]);

  it('la cadence automatique pilote un héros par la doctrine posée sur son combattant (`aiDoctrine`), comme un ennemi : très entamé, une doctrine à seuil de repli le replie au lieu de charger', () => {
    const premierPas = (aiDoctrine?: typeof REPLI.id) => {
      const h = recrue(31, 'soldat', 'Hans');
      const c = { ...h, wounds: { ...h.wounds, current: 2 }, ...(aiDoctrine ? { aiDoctrine } : {}) };
      const issue = combattreEnAuto([c], ['gobelin'], 4, composerLeJeu(JEU_DU_ROGUELITE.composition));
      const depart = caseDe(issue.pas[0], h.id);
      const ennemi = issue.pas[0].plateau.find((c) => c.camp === 'ennemis')!.pos!;
      const apres = issue.pas.map((p) => caseDe(p, h.id)).find((q) => q[0] !== depart[0] || q[1] !== depart[1])!;
      const distance = ([x, y]: readonly number[]) => chebyshev({ x, y }, { x: ennemi[0], y: ennemi[1] });
      return distance(apres) - distance(depart);
    };
    expect(premierPas()).toBeLessThan(0);
    expect(premierPas(REPLI.id)).toBeGreaterThan(0);
  });
});

describe('« Je te renie ! » à la fin d’un combat (#4904)', () => {
  poserLHorreurDeTest();

  it('le roguelite répond au choix sans défaut (`choisirSansJoueur`) : le combat va à son issue et la mutation vient', () => {
    const issue = combattreEnAuto(groupeAuSeuilDeCorruption(), [HORREUR_DE_TEST], 2, SOUS_LA_4E);
    expect(issue.issue).toBe('victoire');
    expect(issue.groupe.find((c) => c.id === 'h1')!.mutations ?? [], 'la mutation n’est pas venue').not.toHaveLength(0);
  });
});
