/**
 * La Peur et la Terreur au cœur 5e, par les passes de Round : un allié connu n'en cause pas, et plusieurs sources se
 * testent en un seul Test contre l'Indice le plus haut, dont l'issue vaut pour toute source d'Indice égal ou inférieur ;
 * le cœur 4e garde une source, un Test. CRB 041 l.23, l.43 ; LDB 21 l.25, l.54 ; LDB 85 l.264 ; lecture A32 de #6165 ; #6027
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { openRoundStartPsych, openRoundEndCascade } from './combatFlow';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { actorIn } from './monde/combatants';
import { composer } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import type { Coeur } from '../engine/modeleDeProgression';
import type { CascadeStep } from './pendings';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ciblePsy } from '../engine/psych/ciblage';
import { sourceCombattant, targetCausedTrigger } from '../engine/psychology';

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string) => actorIn(g(), id)!;
const psy = (id: string, type: string) => (lu(id).psychState ?? []).filter((p) => p.type === type);
const bandes = (): CascadeStep[] => (g().pendingCascade?.participants ?? []).filter((s) => s.kind === 'psychologieDeCombat');
const debut = (n: number) => { banc.setState({ battle: { ...g().battle!, round: n }, pendingCascade: null }); openRoundStartPsych(g, banc.setState); };
const fin = (n: number) => { banc.setState({ battle: { ...g().battle!, round: n + 1 }, pendingCascade: null }); openRoundEndCascade(g, banc.setState); };

/** `heros` héros (surfacés) et `ennemis` ennemis en vue sous le cœur `coeur`, tous de Taille moyenne et sans source. */
function setup(coeur: Coeur, heros: number, ennemis: number) {
  banc = ouvrirLeBanc({ catalogue: composer(BIBLIOTHEQUE, { regles: SANS_DEROUTE, coeur }) });
  g().ensemencerLeTirage(7);
  const party = Array.from({ length: heros }, (_, i) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${i + 1}`, seed: i + 1 }));
  banc.setState({ party });
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const H = b.combatants.filter((c) => c.kind === 'heros');
  const E = b.combatants.filter((c) => c.kind === 'ennemi');
  E.slice(ennemis).forEach((e) => (e.dead = true));
  [...H, ...E.slice(0, ennemis)].forEach((c, i) => { c.pos = { x: 10 + (i % 2), y: 10 + Math.floor(i / 2) }; c.size = 'moyenne'; c.causesPeur = undefined; c.causesTerreur = undefined; c.psychState = []; c.psychTraits = []; });
  banc.setState({ battle: { ...b, round: 1 }, pendingCascade: null });
  return { H: H.map((c) => c.id), E: E.slice(0, ennemis).map((c) => c.id) };
}

/** Les rangées de `id` dans les bandes ouvertes, par type de Psychologie et Indice. */
const rangeesDe = (id: string) => bandes().filter((s) => s.participants!.some((p) => p.id === id)).map((s) => [s.psychologieDeCombat!.kind, s.psychologieDeCombat!.indice]);

describe('Un allié connu ne cause ni Peur ni Terreur au cœur 5e (CRB 041 l.23, l.43 ; A32)', () => {
  beforeEach(() => undefined);
  it('5e : l’allié qui cause la Peur ne la pose pas à son camp ; l’adversaire la reçoit', () => {
    const { H: [h1, h2], E: [e] } = setup('5e', 2, 1);
    lu(h1).causesPeur = 2;
    debut(1);
    expect(psy(h2, 'peur'), 'allié connu').toEqual([]);
    expect(psy(e, 'peur').map((p) => [p.sourceId, p.indice])).toEqual([[h1, 2]]);
  });

  it('4e : la Peur d’une fiche frappe aussi les alliés (LDB 85 l.264)', () => {
    const { H: [h1, h2] } = setup('4e', 2, 1);
    lu(h1).causesPeur = 2;
    debut(1);
    expect(psy(h2, 'peur').map((p) => [p.sourceId, p.indice])).toEqual([[h1, 2]]);
  });
});

describe('Plusieurs sources : un seul Test contre l’Indice le plus haut au cœur 5e (CRB 041 l.23, l.43)', () => {
  it('5e : deux Peurs, une rangée à l’Indice le plus haut, dont l’issue vaut pour la plus faible', () => {
    const { H: [h], E: [e1, e2] } = setup('5e', 1, 2);
    lu(e1).causesPeur = 1;
    lu(e2).causesPeur = 3;
    debut(1);
    fin(1);
    expect(rangeesDe(h)).toEqual([['peur', 3]]);
    void draineCascade(g);
    const [faible, forte] = [e1, e2].map((src) => psy(h, 'peur').find((p) => p.sourceId === src)!);
    expect([faible.calmeDR, faible.surmontee, faible.lastTestRound]).toEqual([forte.calmeDR, forte.surmontee, 1]);
  });

  it('4e : deux Peurs, deux Tests étendus (LDB 21 l.25)', () => {
    const { H: [h], E: [e1, e2] } = setup('4e', 1, 2);
    lu(e1).causesPeur = 1;
    lu(e2).causesPeur = 3;
    debut(1);
    fin(1);
    expect(rangeesDe(h)).toEqual([['peur', 1], ['peur', 3]]);
  });

  it('5e : deux Terreurs, un Test contre la plus haute, puis chaque créature cause sa Peur', () => {
    const { H: [h], E: [e1, e2] } = setup('5e', 1, 2);
    lu(e1).causesTerreur = 1;
    lu(e2).causesTerreur = 3;
    debut(1);
    expect(rangeesDe(h)).toEqual([['terreur', 3]]);
    void draineCascade(g);
    expect(psy(h, 'peur').map((p) => [p.sourceId, p.indice]).sort()).toEqual([[e1, 1], [e2, 3]].sort());
    debut(2);
    expect(rangeesDe(h), 'la Terreur plus faible ne se teste plus').toEqual([]);
  });

  it('4e : deux Terreurs, deux Tests (LDB 21 l.54)', () => {
    const { H: [h], E: [e1, e2] } = setup('4e', 1, 2);
    lu(e1).causesTerreur = 1;
    lu(e2).causesTerreur = 3;
    debut(1);
    expect(rangeesDe(h)).toEqual([['terreur', 1], ['terreur', 3]]);
  });
});

describe('La Terreur surmontée vaut pour toute Terreur de la rencontre au cœur 5e (CRB 041 l.43, l.45 ; A56)', () => {
  /** Chaque rangée de bande jetée au résultat `d100`. */
  const jeter = (d100: number) => draineCascade(g, 200, (_etape, rangee) => (rangee ? d100 : undefined));

  it('5e : réussie, une Terreur apparue ensuite ne se teste pas et cause sa Peur à son Indice', () => {
    const { H: [h], E: [e1, e2] } = setup('5e', 1, 2);
    lu(e1).causesTerreur = 2;
    debut(1);
    expect(rangeesDe(h)).toEqual([['terreur', 2]]);
    jeter(1);
    lu(e2).causesTerreur = 3;
    debut(2);
    expect(rangeesDe(h)).toEqual([]);
    expect(psy(h, 'peur').find((p) => p.sourceId === e2)?.indice).toBe(3);
  });

  it('5e : un Test unique raté n’immunise ni par sa source ni par les autres', () => {
    const { H: [h], E: [e1, e2] } = setup('5e', 1, 2);
    lu(e1).causesTerreur = 1;
    lu(e2).causesTerreur = 3;
    debut(1);
    jeter(100);
    expect(psy(h, 'terreur')).toEqual([]);
  });

  it('4e : réussie, une Terreur apparue ensuite se teste encore (LDB 21 l.54)', () => {
    const { H: [h], E: [e1, e2] } = setup('4e', 1, 2);
    lu(e1).causesTerreur = 2;
    debut(1);
    jeter(1);
    lu(e2).causesTerreur = 3;
    debut(2);
    expect(rangeesDe(h)).toEqual([['terreur', 3]]);
  });
});

describe('Deux Phobies en vue hors combat : le Test au plus haut Indice au cœur 5e (CRB 041 l.23)', () => {
  it('5e : la plus haute ; 4e : la première (LDB 21 l.87)', () => {
    const indice = (coeur: Coeur): number | undefined => {
      const cat = composer(BIBLIOTHEQUE, { regles: SANS_DEROUTE, coeur });
      const [a, b] = ['a', 'b'].map((id) => combattantDeTest({ id, kind: 'ennemi' }));
      const h = combattantDeTest({ id: 'h', psychTraits: [{ type: 'phobie', cible: ciblePsy.individu(a.id), indice: 1 }, { type: 'phobie', cible: ciblePsy.individu(b.id), indice: 3 }] });
      return targetCausedTrigger(h, [sourceCombattant(a), sourceCombattant(b)], cat)?.indice;
    };
    expect([indice('5e'), indice('4e')]).toEqual([3, 1]);
  });
});
