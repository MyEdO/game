/** L'essai d'une scène éditée (MyEdO/game#5004) : la partie se reprend dans la scène telle qu'elle est éditée. */
import { describe, expect, it } from 'vitest';
import paquet from '../../scenes/fixtures/paquet-de-test.json';
import { editionDuDepot } from './auDepot';
import { partieDeLEssai } from './essai';
import { jouerDansLEdition } from './gestes';

describe('l’essai d’une scène éditée (MyEdO/game#5004)', () => {
  it('se reprend dans la scène renommée, un groupe prêt à y jouer', () => {
    const ouverte = editionDuDepot(structuredClone(paquet), {}, undefined);
    if (!ouverte.ok) throw new Error(ouverte.refus);
    const essai = partieDeLEssai(jouerDansLEdition(ouverte.session, { type: 'nommer', args: ['La cour'] }), 1);
    if (!essai.ok) throw new Error(essai.refus);
    const o = essai.campagne.recharger(essai.reprise);
    expect([essai.reprise.sceneLabel, o.partie.etat().scene?.label, o.partie.etat().party.length]).toEqual(['La cour', 'La cour', 4]);
  }, 60_000);
});
