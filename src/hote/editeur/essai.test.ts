/** L'essai d'une scène éditée (MyEdO/game#5004, MyEdO/game#8123) : la partie se reprend dans la scène telle qu'elle est éditée, sous le jeu de son projet. */
import { describe, expect, it } from 'vitest';
import { contenu } from '../../scenes/fixtures/contenuDuCommun';
import paquet from '../../scenes/fixtures/paquet-de-test.json';
import { editionDuDepot } from './auDepot';
import { partieDeLEssai } from './essai';
import { jouerDansLEdition } from './gestes';

/** La session du projet `projet`, sous le jeu du commun. */
function session(projet: unknown) {
  const ouverte = editionDuDepot(projet, contenu, {}, undefined);
  if (!ouverte.ok) throw new Error(ouverte.refus);
  return ouverte.session;
}

describe('l’essai d’une scène éditée (MyEdO/game#5004)', () => {
  it('se reprend dans la scène renommée, un groupe prêt à y jouer', () => {
    const essai = partieDeLEssai(jouerDansLEdition(session(structuredClone(paquet)), { type: 'nommer', args: ['La cour'] }), contenu, 1);
    if (!essai.ok) throw new Error(essai.refus);
    const o = essai.campagne.recharger(essai.reprise);
    expect([essai.reprise.sceneLabel, o.partie.etat().scene?.label, o.partie.etat().party.length]).toEqual(['La cour', 'La cour', 4]);
  });

  it('une compagnie de départ d’un profil que le jeu ne déclare pas refuse l’essai, et le refus la nomme', () => {
    const projet = structuredClone(paquet) as typeof paquet & { worldMap: { places: { compagnies?: object[] }[] } };
    projet.worldMap.places[0].compagnies = [{ label: 'La garnison', profil: 'nulle-part', franche: 0 }];
    const essai = partieDeLEssai(session(projet), contenu, 1);
    expect(essai).toMatchObject({ ok: false, refus: expect.stringContaining('La garnison') });
  });
});
