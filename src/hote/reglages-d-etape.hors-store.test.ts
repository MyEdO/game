/**
 * UN RÉGLAGE D'ÉTAPE DE LA CASCADE N'EST OFFERT QUE SUR L'ÉTAPE QU'IL RÈGLE (#5265) : la quantité sur une étape
 * « quantité », le choix sur une étape « choix » (`VERBES_D_INTERACTION`). Sur une étape-jet, la fenêtre ne les dessine
 * pas, et le verbe les refuse.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { createHero } from '../engine/character';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { startCascade } from '../noyau/cascade';
import { stepInteraction } from '../noyau/interactionDEtape';
import { choiceStep, monoStep, quantityStep } from '../noyau/rollSeam';
import { cleDeFixture } from '../noyau/noyau.testkit';
import type { CascadeStep } from '../noyau/pendings/cascade';
import { fenetreADessiner } from './gestes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();

/** Les réglages d'étape de la cascade que la fenêtre dessine ouverts. */
const reglagesOuverts = (): string[] =>
  (fenetreADessiner(get())?.gestes ?? []).filter((g) => g.ouvert && (g.cle === 'jetRegler@cascade#choix' || g.cle === 'jetRegler@cascade#quantite')).map((g) => g.cle);

/** Une cascade d'une étape-jet, d'une étape « quantité » et d'une étape « choix », portées par un héros. */
function cascadeDeTroisEtapes(): void {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Brawn', seed: 1 });
  banc.setState({ party: [h], battle: null, pendingCascade: null, suspendedCascades: [], journal: [] });
  const kind = cleDeFixture('etape-reglee');
  const jet = monoStep({
    id: 'jet', kind, label: fixtureText('Un Test'), actor: get().party[0], difficulty: 'intermediaire', ligne: { test: { skill: { id: 'pari' } } },
    stake: combatStakeRef('taverne-partie', { values: { jeu: 'x', adversaire: 'y', mise: 'aucune' } }, catalogueDuProcessus()),
  })!;
  const quantite = quantityStep({ id: 'quantite', kind, label: fixtureText('Combien ?'), actorId: h.id, min: 1, max: 9, value: 1 })!;
  const choix = choiceStep({ id: 'choix', kind, label: fixtureText('Lequel ?'), actorId: h.id, options: [{ key: 'a', label: fixtureText('A') }, { key: 'b', label: fixtureText('B') }] })!;
  startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [jet, quantite, choix] });
}

const courante = (): CascadeStep => get().pendingCascade!.participants[get().pendingCascade!.cursor];

describe('les réglages d’étape de la cascade, sur la seule étape qu’ils règlent', () => {
  it('étape-jet : ni quantité ni choix ; étape « quantité » : la quantité ; étape « choix » : le choix', () => {
    cascadeDeTroisEtapes();
    expect(stepInteraction(courante())).toBe('jet');
    expect(reglagesOuverts(), 'l’étape-jet ne se règle ni en quantité ni en choix').toEqual([]);
    get().jetRegler('cascade', 'quantite', 5, 'jet');
    get().jetRegler('cascade', 'choix', 'a', 'jet');
    expect(courante(), 'le verbe refuse le réglage sur l’étape-jet').toMatchObject({ id: 'jet' });
    expect([courante().amount, courante().chosen]).toEqual([undefined, undefined]);

    get().jetLancer('cascade', 'jet');
    get().jetValider('cascade');
    expect(stepInteraction(courante())).toBe('quantite');
    expect(reglagesOuverts()).toEqual(['jetRegler@cascade#quantite']);
    get().jetRegler('cascade', 'quantite', 5, 'quantite');
    expect(courante().amount).toBe(5);

    get().jetValider('cascade');
    expect(stepInteraction(courante())).toBe('choix');
    expect(reglagesOuverts()).toEqual(['jetRegler@cascade#choix']);
    get().jetRegler('cascade', 'choix', 'b', 'choix');
    expect(courante().chosen).toBe('b');
  });
});
