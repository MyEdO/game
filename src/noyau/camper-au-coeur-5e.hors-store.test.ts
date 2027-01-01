/** La nuit au camp et la cueillette au cœur 5e, à côté de celles de la 4e. CRB 030 l.23-31 ; LDB 09 l.552 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { fixtureText } from '../i18n/fixtureText';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { sansMaterielDeCamp } from '../engine/exposure';
import { rationCount } from '../engine/provisions';
import type { Combatant, ItemInstance } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, rationsRecues, type Banc } from './banc.testkit';
import { effectifDeLaCompagnie } from './compagnies';
import { draineEtapes, jeteursDe } from './cascade.testkit';
import { COND } from '../engine/etatsNommes';
import { stacks } from '../engine/pionsDEtat';
import { emptyScene } from './monde/sceneNeuve';

const campeur = (id: string, items: ItemInstance[] = []): Combatant =>
  combattantDeTest({ camp: 'groupe', id, label: id, progression: '5e', characteristics: { intelligence: 50, endurance: 40 }, items });
const objet = (id: Parameters<typeof itemFromTrappingById>[0]) => itemFromTrappingById(id, idsDeTest)!;

let banc: Banc;
/** Une nuit dehors du groupe `party` sous le temps `temps`, sans pitance, les Survies en extérieur au d100 `de` : les étapes du camp, chacune avec
 *  son jeteur et sa Difficulté. */
function nuit(party: Combatant[], temps: 'beau' | 'pluie' | 'pluie-diluvienne', de: (kind: string, qui: string) => number): (string | undefined)[][] {
  banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), cadence: 'manuel', desFixes: true });
  banc.setState({ scene: { ...emptyScene('scene-test', 10, 10), meteo: { temps: { id: temps } } }, party, battle: null, journal: [] });
  banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
  for (const c of party) banc.getState().fenetreChoisir('repos', 'pitance', 'rien', c.id);
  banc.getState().fenetreValider('repos');
  const DU_CAMP = ['campement', 'cueillette'];
  return draineEtapes(banc.getState, 60, (e) => (DU_CAMP.includes(e.kind) ? de(e.kind, e.actorId!) : 1))
    .filter((e) => [...DU_CAMP, 'campement-resistance', 'exposition-nocturne'].includes(e.kind))
    .map((e) => [e.kind, jeteursDe(e).join('+'), (e.participants?.[0] ?? e).difficulty]);
}
const extenues = () => banc.getState().party.filter((h) => stacks(h, COND.extenue) > 0).map((h) => h.id);

describe('Camper au cœur 5e (CRB 030 l.31)', () => {
  it('un seul Test cherche le camp de tous, à +0 DR par beau temps ; raté, chaque campeur sans matériel est Exténué, sans Test de Résistance', () => {
    expect(nuit([campeur('a'), campeur('b')], 'beau', () => 100).filter(([kind]) => kind !== 'cueillette')).toEqual([['campement', 'a', 'intermediaire']]);
    expect(extenues()).toEqual(['a', 'b']);
  });

  it('chaque DR après le premier compense à un campeur le matériel qui lui manque', () => {
    const trois = () => [campeur('a'), campeur('b'), campeur('c')];
    nuit(trois(), 'beau', (kind) => (kind === 'campement' ? 45 : 100));
    expect(extenues(), 'dé 45 : DR 1').toEqual(['a', 'b', 'c']);
    nuit(trois(), 'beau', (kind) => (kind === 'campement' ? 35 : 100));
    expect(extenues(), 'dé 35 : DR 2').toEqual(['b', 'c']);
  });

  it('un sac de couchage tient lieu de matériel à son porteur ; une tente et des couchages rendent le Test sans objet', () => {
    nuit([campeur('a', [objet('sac-de-couchage')]), campeur('b')], 'beau', () => 100);
    expect(extenues()).toEqual(['b']);
    expect(nuit([campeur('a', [objet('sac-de-couchage')]), campeur('b', [objet('sac-de-couchage')])], 'beau', () => 100).map(([kind]) => kind)).toEqual(['cueillette', 'cueillette']);
    expect(extenues()).toEqual([]);
  });

  it('trouvé, le lieu abrite tout le monde de l’Exposition ; manqué, personne', () => {
    const exposes = (de: number) => nuit([campeur('a'), campeur('b')], 'pluie', () => de).filter(([kind]) => kind === 'exposition-nocturne').map(([, qui]) => qui);
    expect(exposes(1)).toEqual([]);
    expect(new Set(exposes(100))).toEqual(new Set(['a+b']));
  });

  it('la rudesse du temps durcit le camp comme la cueillette', () => {
    const difficultes = (temps: 'pluie' | 'pluie-diluvienne') => nuit([campeur('a')], temps, () => 100).filter(([kind]) => kind === 'campement' || kind === 'cueillette').map(([kind, , d]) => [kind, d]);
    expect(difficultes('pluie')).toEqual([['campement', 'difficile'], ['cueillette', 'difficile']]);
    expect(difficultes('pluie-diluvienne')).toEqual([['campement', 'tresDifficile'], ['cueillette', 'tresDifficile']]);
  });
});

describe('Chercher à manger au camp, au cœur 5e (CRB 030 l.25)', () => {
  it('le Test du camp ne nourrit pas : qui n’a pas de vivres cueille ensuite, une fois chacun, pour lui et un autre par DR après le premier', () => {
    const etapes = nuit([campeur('a'), campeur('b'), campeur('c')], 'beau', (kind, qui) => (kind === 'campement' ? 1 : qui === 'b' ? 35 : 100));
    expect(etapes.map(([kind, qui]) => [kind, qui])).toEqual([['campement', 'a'], ['cueillette', 'a'], ['cueillette', 'b'], ['cueillette', 'c']]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['b', 1], ['a', 1]]);
    expect(banc.getState().party.map((h) => rationCount(h))).toEqual([1, 1, 0]);
  });

  it('des rations au sac dispensent de cueillir', () => {
    const etapes = nuit([campeur('a', [objet('ration')])], 'beau', () => 1);
    expect(etapes.map(([kind]) => kind)).toEqual(['campement']);
  });
});

describe('Le couchage des recrues d’une compagnie de l’IA (MyEdO/game#6362)', () => {
  /** L'homme que la compagnie de l'IA engage de son profil, sous le catalogue `catalogue`. */
  const engage = (catalogue: Catalogue): Combatant => {
    const { getState } = ouvrirLeBanc({ catalogue, etat: { profilsDeCompagnie: { bande: { effectif: 1, recrues: [{ fiche: { ref: 'sous-officier' } }], periode: 60, recompense: { bareme: 'seance/bonne' } } } } });
    getState().creerLaCompagnie('Bande', 'bande');
    getState().avancerLeTemps(60);
    return effectifDeLaCompagnie(getState(), getState().compagnies[getState().compagnies.length - 1].id)[0];
  };

  it('au cœur 5e la recrue apporte le sien ; au cœur 4e, où le Test du camp abrite, elle n’en a pas', () => {
    expect(sansMaterielDeCamp([engage(catalogueDuJeu5e())])).toEqual([]);
    expect(sansMaterielDeCamp([engage(catalogueDuBanc())])).toHaveLength(1);
  });
});
