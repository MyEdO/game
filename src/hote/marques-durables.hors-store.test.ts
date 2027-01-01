/**
 * #5876 — les marques durables se lisent sur la projection du combattant (`marquesEnVue`), nommées par leur entité
 * (`texteDeLaMarque`), sur les cas canoniques joués au banc : un porteur de Stupide qui rate son Test au début du Round
 * porte « Tour perdu (Stupide) » jusqu'à son tour, puis rien ; un tireur qui fait feu par Tir rapide perd son prochain
 * tour au nom du talent qui le lui confère ; un Orc en Frénésie porte sa marque tant qu'elle dure ; un sorcier qui
 * focalise porte sa Focalisation à la teinte du Domaine de son sort. Le trait, le talent et le Domaine sont des fixtures
 * posées au catalogue de la partie ; la Frénésie, l'action `focalisation` et le sort focalisé, dont le code tient l'id,
 * y sont remplacés par leur fixture.
 */
import { tirerEnPremier } from '../noyau/tirRapide.testkit';
import { projeterLesEtats } from '../engine/conditions';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../noyau/banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { heroDuDuel, ouvrirLeCombat } from '../noyau/combatDeTest.testkit';
import { deDeCombat, franchirLeRound, lancerLeRoundDu, ouvrirLeTourSuivant } from '../noyau/ouvertureDuTour.testkit';
import { etapeDeFrenesie } from '../noyau/combat/etapes';
import { ouvrirLEtape } from '../noyau/rollSeam';
import { seedBattleRng } from '../noyau/battleRng';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { marquesEnVue } from './projection';
import { texteDeLaMarque } from './journal';
import { avanceEtapeCascade, draineEtapes } from '../noyau/cascade.testkit';
import { lancerLAttaque } from '../noyau/attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

const STUPIDE = 'stupide-de-la-fixture-5876';
const ENGOURDI = 'engourdi-de-la-fixture-5876';
const TIR_RAPIDE = 'tir-rapide-de-la-fixture-5876';
const DOMAINE = 'domaine-de-la-fixture-5876';
/** L'id du sort focalisé : le verbe le résout au catalogue du processus (`findSpellById`, #5078), sa fixture le remplace
 *  au catalogue de la partie. */
const SORT = 'arme-aethyrique';
const TEINTE_DE_LA_FRENESIE = '#7a1f2e';
const TEINTE_DU_DOMAINE = '#1f6fb4';
const SOURCE = { book: 'livre-de-base', page: 1 };

function catalogueDesMarques() {
  const base = livreDe(catalogueDuBanc(SANS_DEROUTE));
  return catalogueDeTest({
    ...base,
    'traits.json': [...(base['traits.json'] ?? []), {
      id: STUPIDE, type: 'traits', label: 'Stupide', desc: 'Texte.', source: SOURCE, rendu: null,
      effects: [{ trigger: 'onRoundStart', on: 'soi', flow: {
        kind: 'test', test: { characteristic: 'intelligence', difficulty: 'facile', label: 'Stupide' },
        reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'loseTurn' }] } },
      } }],
    }] as never,
    'etats.json': [...(base['etats.json'] ?? []), { id: ENGOURDI, type: 'etats', label: 'Engourdi', marqueCouleur: '#5a7a9a', source: SOURCE }] as never,
    'talents.json': [...(base['talents.json'] ?? []), {
      id: TIR_RAPIDE, type: 'talents', label: 'Tir de la fixture', desc: 'Texte.', source: SOURCE, combat: { strikeFirstRanged: true },
    }] as never,
    'psychology.json': [...(base['psychology.json'] ?? []).filter((p) => p.id !== 'frenesie'), {
      id: 'frenesie', type: 'psychology', label: 'Frénésie de la fixture', desc: 'Texte.', source: SOURCE, rendu: null, marqueCouleur: TEINTE_DE_LA_FRENESIE,
    }] as never,
    'actions.json': [...(base['actions.json'] ?? []).filter((a) => a.id !== 'focalisation'), {
      id: 'focalisation', type: 'actions', label: 'Focaliser (fixture)', icon: 'drapeau/focalisation', surface: 'geste-secondaire',
      gate: ['action-libre-hors-frenesie', 'sort-focalisable', 'mains-pour-le-grimoire'], run: 'focaliserLeSort', candidates: 'sorts-du-heros', coutAction: 'action', rendu: null,
    }] as never,
    'domains.json': [...(base['domains.json'] ?? []), { id: DOMAINE, type: 'domains', label: 'Domaine de la fixture', couleur: TEINTE_DU_DOMAINE, rendu: null }] as never,
    'spells.json': [...(base['spells.json'] ?? []).filter((sort) => sort.id !== SORT), {
      id: SORT, type: 'spells', label: 'Sort de la fixture', ecole: 'Magie des Arcanes', subType: null, commun: true, cn: 2,
      range: { kind: 'self' }, target: { kind: 'self' }, duration: null, desc: 'Texte.', effects: { kind: 'sequence', etapes: [] },
      source: SOURCE, famille: 'arcane', domain: { id: DOMAINE },
    }] as never,
  });
}

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDesMarques() }); });
const g = () => banc.getState();

/** Les textes des marques de `id`, telles que la projection les donne et qu'un hôte les nomme. */
const textes = (id: string) => (marquesEnVue(g(), [{ id }])[id] ?? []).map(texteDeLaMarque);
/** Les entités des marques de `id`, chacune avec sa perte. */
const entites = (id: string) => (marquesEnVue(g(), [{ id }])[id] ?? []).map((m) => [m.id, m.perte]);

/** Le duel de fixture ouvert au banc, le héros et l'ennemi loin l'un de l'autre. */
function duel(): { H: Combatant; E: Combatant } {
  ouvrirLeCombat(banc, testScene(), [heroDuDuel()], 'enc-mutants');
  const b = g().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const [E, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
  for (const m of autres) m.dead = true;
  H.pos = { x: 1, y: 1 };
  E.pos = { x: 9, y: 9 };
  H.engagedWith = [];
  E.engagedWith = [];
  banc.setState({ battle: { ...b } });
  return { H, E };
}

describe('#5876 — les marques durables d’un combattant, sur ses cas canoniques', () => {
  it('le porteur de Stupide qui rate son Test au début du Round porte « Tour perdu (Stupide) » jusqu’à son tour, puis rien', () => {
    seedBattleRng(11);
    const { H, E } = duel();
    E.traits = [{ id: STUPIDE }];
    deDeCombat(100);
    franchirLeRound(banc, [H.id, E.id]);
    lancerLeRoundDu(banc);
    expect(entites(E.id)).toEqual([[{ kind: 'trait', id: STUPIDE }, 'tour']]);
    expect(textes(E.id)).toEqual(['Tour perdu (Stupide)']);
    ouvrirLeTourSuivant(banc, H.id, E.id);
    expect(entites(E.id)).toEqual([]);
  });

  it('un État cumulé se nomme suivi de sa valeur ; porté une fois, par son seul nom', () => {
    const { E } = duel();
    projeterLesEtats(E, [{ id: ENGOURDI, value: 2 }]);
    expect(textes(E.id)).toEqual(['Engourdi 2']);
    projeterLesEtats(E, [{ id: ENGOURDI, value: 1 }]);
    expect(textes(E.id)).toEqual(['Engourdi']);
  });

  it('le tireur qui fait feu par Tir rapide à l’ouverture du Round perd son prochain tour au nom du talent qui le lui confère', () => {
    seedBattleRng(1);
    const { H, E } = duel();
    E.talents = [{ talentId: TIR_RAPIDE, times: 1 }];
    E.weapons = [{ uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 1 }, range: 30, qualities: [], loaded: true } as unknown as Weapon];
    E.pos = { x: 3, y: 1 };
    franchirLeRound(banc, [H.id, E.id]);
    lancerLeRoundDu(banc);
    expect(entites(E.id)).toContainEqual([{ kind: 'talent', id: TIR_RAPIDE }, 'tour']);
    expect(textes(E.id)).toContain('Tour perdu (Tir de la fixture)');
  });

  it('le héros qui fait feu par Tir rapide perd son prochain tour au nom du talent qui le lui confère', () => {
    const { H, E } = duel();
    H.talents = [{ talentId: TIR_RAPIDE, times: 1 }];
    H.weapons = [{ uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 1 }, range: 30, qualities: [], loaded: true } as unknown as Weapon];
    E.pos = { x: 3, y: 1 };
    franchirLeRound(banc, [E.id, H.id]);
    seedBattleRng(1);
    tirerEnPremier(g, H.id, E.id);
    lancerLAttaque(g());
    g().jetValider('cascade');
    expect(entites(H.id)).toContainEqual([{ kind: 'talent', id: TIR_RAPIDE }, 'tour']);
  });

  it('l’Orc qui entre en Frénésie en porte la marque, à sa teinte, tant qu’elle dure', () => {
    const { H, E } = duel();
    banc.setState({ battle: { ...g().battle!, turn: g().battle!.order.indexOf(E.id) } });
    deDeCombat(5);
    ouvrirLEtape(g, banc.setState, etapeDeFrenesie(g, E)!, fixtureText('Frénésie'));
    banc.abandonner();
    const marques = () => (marquesEnVue(g(), [{ id: E.id }])[E.id] ?? []).map((m) => [m.id, m.couleur]);
    expect(marques()).toEqual([[{ kind: 'psychologie', id: 'frenesie' }, TEINTE_DE_LA_FRENESIE]]);
    deDeCombat(50);
    franchirLeRound(banc, [H.id, E.id]);
    expect(marques(), 'la Frénésie dure au Round suivant').toEqual([[{ kind: 'psychologie', id: 'frenesie' }, TEINTE_DE_LA_FRENESIE]]);
  });

  it('le sorcier qui focalise porte sa Focalisation à la teinte du Domaine de son sort', () => {
    const mage = combattantDeTest({
      id: 'mage', camp: 'groupe', label: 'Mage', wounds: blessuresDeBase(12), spells: [SORT], characteristics: { 'force-mentale': 80 },
      skills: [{ id: 'focalisation', advances: 20, characteristic: 'force-mentale' }] as never,
    });
    banc.setState({ party: [mage] });
    g().lancerLaScene(testScene());
    g().lancerLeCombat('enc-mutants');
    draineEtapes(g);
    g().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = g().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf('mage'), action: null, selectedSpellId: SORT, acted: false } });
    g().focaliserLeSort('mage', SORT);
    expect(avanceEtapeCascade(g)).toBe('focalisation');
    const marques = marquesEnVue(g(), [{ id: 'mage' }])['mage'];
    expect(marques.map((m) => [m.id, m.couleur])).toEqual([[{ kind: 'action', id: 'focalisation' }, TEINTE_DU_DOMAINE]]);
  });
});
