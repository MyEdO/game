/**
 * #5876 — les marques durables se lisent sur la projection du combattant (`marquesEnVue`), nommées par leur entité
 * (`texteDeLaMarque`), sur les cas canoniques joués au banc : un porteur de Stupide qui rate son Test au début du Round
 * porte « Tour perdu (Stupide) » jusqu'à son tour, puis rien ; un Orc en Frénésie porte sa marque tant qu'elle dure ; un
 * sorcier qui focalise porte sa Focalisation à la teinte du Domaine de son sort. Le trait, le Domaine et le sort teint
 * sont des fixtures posées au catalogue de la partie.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../noyau/banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { heroDuDuel, ouvrirLeCombat } from '../noyau/combatDeTest.testkit';
import { deDeCombat, franchirLeRound, lancerLeRoundDu, ouvrirLeTourSuivant } from '../noyau/ouvertureDuTour.testkit';
import { seedBattleRng } from '../noyau/battleRng';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import type { Combatant } from '../engine/types';
import { marquesEnVue } from './projection';
import { texteDeLaMarque } from './journal';

const STUPIDE = 'stupide-de-la-fixture-5876';
const DOMAINE = 'domaine-de-la-fixture-5876';
const TEINTE_DU_DOMAINE = '#1f6fb4';
const SORT = 'arme-aethyrique';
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
    'domains.json': [...(base['domains.json'] ?? []), { id: DOMAINE, type: 'domains', label: 'Domaine de la fixture', couleur: TEINTE_DU_DOMAINE, rendu: null }] as never,
    'spells.json': (base['spells.json'] ?? []).map((s) => (s.id === SORT ? { ...s, domainId: { id: DOMAINE } } : s)) as never,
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
  const H = b.combatants.find((c) => c.kind === 'heros')!;
  const [E, ...autres] = b.combatants.filter((c) => c.kind === 'ennemi');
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

  it('l’Orc qui entre en Frénésie en porte la marque tant qu’elle dure', () => {
    const { H, E } = duel();
    banc.setState({ battle: { ...g().battle!, turn: g().battle!.order.indexOf(E.id) }, pendingFrenzy: { combatantId: E.id, result: { success: true, roll: 5, target: 50, sl: 4 } } as never });
    g().jetValider('frenesie');
    banc.abandonner();
    expect(entites(E.id)).toEqual([[{ kind: 'psychologie', id: 'frenesie' }, null]]);
    deDeCombat(50);
    franchirLeRound(banc, [H.id, E.id]);
    expect(entites(E.id), 'la Frénésie dure au Round suivant').toEqual([[{ kind: 'psychologie', id: 'frenesie' }, null]]);
  });

  it('le sorcier qui focalise porte sa Focalisation à la teinte du Domaine de son sort', () => {
    const mage = combattantDeTest({
      id: 'mage', kind: 'heros', label: 'Mage', wounds: blessuresDeBase(12), spells: [SORT], characteristics: { 'force-mentale': 80 },
      skills: [{ id: 'focalisation', advances: 20, characteristic: 'force-mentale' }] as never,
    });
    banc.setState({ party: [mage] });
    g().lancerLaScene(testScene());
    g().lancerLeCombat('enc-mutants');
    g().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = g().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf('mage'), action: null, selectedSpellId: SORT, acted: false } });
    g().focaliserLeSort('mage', SORT);
    g().jetLancer('focalisation');
    g().jetValider('focalisation');
    const marques = marquesEnVue(g(), [{ id: 'mage' }])['mage'];
    expect(marques.map((m) => [m.id, m.couleur])).toEqual([[{ kind: 'action', id: 'focalisation' }, TEINTE_DU_DOMAINE]]);
  });
});
