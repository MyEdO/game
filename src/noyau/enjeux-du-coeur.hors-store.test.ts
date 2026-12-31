/** L'enjeu d'un Test d'entretien ou d'Exposition est l'entrée qu'il nomme, résolue au cœur de la partie par sa variante
 *  `{ coeur: '5e' }` : la nuit, l'entretien et le voyage. CRB 037 l.55-67 ; CRB 038 l.13 ; LDB 18 l.294, l.328-340 ;
 *  #6899 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { texteDeLEnjeu, type StakeCascade, type StakeKey } from '../data/schemas/catalogue/enjeux';
import type { StakeRef } from '../data';
import { sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { LIVRE_D_EXPOSITION } from '../engine/expositionDeTest.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { exposureWaveBand } from './nightBands';
import { deferredUpkeepSteps } from './restFlow';
import type { DeferredUpkeepTest } from './entretien/tests';

/** Un enjeu de fixture : son texte au cœur 4e, et celui de sa variante au cœur 5e. */
const enjeu = (id: string, cascade: StakeCascade) => ({
  id, type: 'stakes' as const, label: id, cascade, template: `${id} au 4e`, form: 'verbatim' as const, source: sourceDuCoeur('4e'),
  variants: [{ when: { coeur: '5e' as const }, template: `${id} au 5e`, form: 'descripteur' as const, source: sourceDuCoeur('5e') }],
});
const { regles: _regles, ...base } = livreDe(catalogueDuBanc());
const livre = {
  ...base,
  'regles.json': [...(base['regles.json'] ?? []), ...LIVRE_D_EXPOSITION['regles.json']],
  'skills.json': LIVRE_D_EXPOSITION['skills.json'],
  'stakes.json': [
    ...(['exposition-nocturne', 'faim', 'soif', 'recuperation'] as const).map((id) => enjeu(id, 'nuit')),
    enjeu('voyage-exposition', 'voyage'),
  ],
} satisfies LivreDeTest;
const sous = (coeur: Coeur) => composer(livre, { coeur, regles: {} });
/** La clé d'un enjeu de catalogue. */
function cleDe(stake: StakeRef | undefined): StakeKey {
  if (!stake || !('key' in stake)) throw new Error('enjeu de catalogue absent');
  return stake.key;
}
const heros = () => blesseDeTest(4, { id: 'h', camp: 'groupe', fate: 0, characteristics: { endurance: 30 } });

/** Le texte de l'enjeu que porte la première ligne de la bande d'Exposition jouée sous `coeur` pour l'enjeu `id`. */
function texteDeLExposition(coeur: Coeur, cascade: 'nuit' | 'voyage', id: string): string | undefined {
  const cat = sous(coeur);
  const [bande] = exposureWaveBand([heros()], {
    route: cascade === 'nuit' ? 'exposition-nocturne' : 'etapeExposition', volet: 'froid', difficulte: 'intermediaire', vagues: 1,
    etape: cascade === 'nuit' ? null : { abri: false }, stake: stakeRef(cascade, id as never, undefined, cat),
  }, cat).bande;
  return texteDeLEnjeu(cleDe(bande.stake), cat)?.texte;
}

describe('l’enjeu d’un Test se résout au cœur de la partie, par la variante de l’entrée qu’il nomme', () => {
  it('Exposition de nuit : le texte du cœur, témoin 4e', () => {
    expect([texteDeLExposition('4e', 'nuit', 'exposition-nocturne'), texteDeLExposition('5e', 'nuit', 'exposition-nocturne')])
      .toEqual(['exposition-nocturne au 4e', 'exposition-nocturne au 5e']);
  });

  it('Exposition en voyage : le 5e garde l’enjeu du voyage, à son texte 5e', () => {
    expect([texteDeLExposition('4e', 'voyage', 'voyage-exposition'), texteDeLExposition('5e', 'voyage', 'voyage-exposition')])
      .toEqual(['voyage-exposition au 4e', 'voyage-exposition au 5e']);
  });

  it.each(['faim', 'soif', 'recuperation'] as const)('entretien différé (%s) : le texte du cœur, témoin 4e', (kind) => {
    const textes = (['4e', '5e'] as const).map((coeur) => {
      const cat = sous(coeur);
      const h = heros();
      const banc = ouvrirLeBanc({ catalogue: cat });
      banc.setState({ party: [h] });
      const differe: DeferredUpkeepTest = { heroId: h.id, kind, label: kind, day: 1, base: 30, target: 30, difficulty: 'intermediaire', test: { skill: { id: 'resistance' } } };
      const [etape] = deferredUpkeepSteps(banc.getState(), [differe], 0, cat);
      return texteDeLEnjeu(cleDe(etape.stake), cat)?.texte;
    });
    expect(textes).toEqual([`${kind} au 4e`, `${kind} au 5e`]);
  });
});
