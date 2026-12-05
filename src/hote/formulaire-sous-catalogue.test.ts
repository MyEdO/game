import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDe } from '../data/schemas/grammaire/ref';
import { avecLaValeur, champsDuFormulaire, type FormeDuFormulaire } from '../noyau/edition/formulaire';
import { elementsDuFormulaireTire } from './formulaire';

const CREATURE = 'creature-privee';
const creature: NonNullable<LivreDeTest['creatures.json']>[number] = {
  id: CREATURE, type: 'creatures', label: CREATURE, source: { book: 'LDB', page: 1 }, title: null, folder: null,
  char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
};
const AVEC = catalogueDeTest({ 'creatures.json': [creature] });

describe('les ajouts du formulaire sous catalogue privé', () => {
  it('le formulaire propose puis écrit un élément neuf avec le premier id du catalogue', () => {
    const autre = 'autre-creature';
    const second = catalogueDeTest({ 'creatures.json': [{ ...creature, id: autre }] });
    const noeud = z.strictObject({ liste: z.array(z.strictObject({ creature: idDe('creature') })) });
    const donnee = { liste: [] };
    const forme: FormeDuFormulaire = { noeud, champs: [['liste']], retraits: [] };
    const choix = () => undefined;
    const source = { manifeste: null, chapitres: {} };
    for (const [cat, id] of [[AVEC, CREATURE], [second, autre], [AVEC, CREATURE]] as const) {
      const champs = champsDuFormulaire(forme, donnee, choix, source, cat);
      const elements = elementsDuFormulaireTire({
        porteur: 'fixture',
        emballe: (geste) => ({ type: geste.geste, args: [geste.porteur, geste.chemin, 'valeur' in geste ? geste.valeur : undefined] }),
      }, champs, donnee, () => false, []);
      const ajout = elements.find((element) => element.type === 'bouton' && element.id === 'valeur/liste/ajouter');
      expect(ajout).toMatchObject({ jeu: { type: 'valeur', args: ['fixture', ['liste', 0], { creature: id }] } });
      expect(avecLaValeur(noeud, donnee, ['liste', 0], { creature: id }, choix, cat))
        .toEqual({ ok: true, valeur: { liste: [{ creature: id }] } });
    }
    expect(avecLaValeur(noeud, donnee, ['liste', 0], { creature: CREATURE }, choix, second)).toMatchObject({ ok: false });
  });
});
