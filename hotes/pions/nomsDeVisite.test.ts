// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../../src/hote/catalogue';
import { carnetDeLaVille } from '../../src/hote/carnetDeVisite';
import { transporterLaVisite, visiteTransportable } from '../../src/hote/partieDuCommun';
import { documentDeVille } from '../../src/scenes/fixtures/villeDEssai.testkit';
import * as rendu from '../immersion/immersion';
import * as guide from './guideDeVille';
import { ouvrirLaScene, type Visite } from './immersion';
import { poserLaPageDeLImmersion } from './immersion.testkit';

const page = poserLaPageDeLImmersion();

it.each(['en fond', 'sans Worker', 'catalogue modifié', 'catalogue modifié en vol'])('les noms du guide suivent la préparation retenue — %s', async (cas) => {
  const vie = new AbortController(), bibliotheque = bibliothequeDeLHote(), ville = documentDeVille([]);
  const portes = { ouverte: true }, carnet = { ...carnetDeLaVille({ contenuDuProjet: null }, ville.scene.id), portes };
  const changer = () => remplacerLaBibliotheque({ ...bibliotheque });
  const nomsLocaux = vi.fn(() => new Map([['lieu', 'Sur place']]));
  const filDeVisite = vi.fn<NonNullable<Visite['filDeVisite']>>(async (_, memorisees) => {
    const preparation = transporterLaVisite(ville, memorisees);
    if (cas === 'catalogue modifié en vol') changer();
    return { ...preparation, noms: new Map([['lieu', 'En fond']]) };
  });
  const visite: Visite = Object.freeze({
    scenario: 'essai', ville: 'ville', vue: '', nomsLocaux, filDeVisite,
    groupe: {
      carnet: () => carnet, lieu: () => undefined, dedans: () => undefined, noter() {}, passer() {},
      conversation: () => null, aborder() {}, sOffre: () => false, repondre() {}, suivre() {},
    },
  });
  page.servir({
    'ville/ville.json': JSON.stringify(ville), 'vues/essai.json': '[{"nom":"","case":{"x":1,"y":1}}]',
    'ville/panoramas.json': '[]', 'ville/adresses.json': '[]',
    'ville/releve/climat.json': '{"minute":720,"cycleSecondes":360,"temps":"sec"}',
  });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('Worker', cas === 'sans Worker' ? undefined : class {});
  const monter = vi.spyOn(guide, 'monterLeGuide').mockReturnValue({ ouvrir() {} });
  const monterLaScene = vi.spyOn(rendu, 'monterLImmersion').mockResolvedValue({ adresses: [], poser() {}, converser() {}, demonter() {} } as unknown as rendu.ImmersionMontee);
  try {
    if (cas === 'catalogue modifié') changer();
    await ouvrirLaScene(document.createElement('main'), visite, 'aucune', false, vie.signal, false);
    const { nommer } = monter.mock.calls[0][0];
    expect(nommer?.('lieu')).toBe(cas === 'en fond' ? 'En fond' : 'Sur place');
    expect(nommer?.('ailleurs')).toBeUndefined();
    expect(nomsLocaux).toHaveBeenCalledTimes(cas === 'en fond' ? 0 : 1);
    expect(filDeVisite).toHaveBeenCalledTimes(cas === 'en fond' || cas === 'catalogue modifié en vol' ? 1 : 0);
    expect(monterLaScene.mock.calls[0][1].scene?.flags).toMatchObject(portes);
  } finally {
    vie.abort();
    remplacerLaBibliotheque(bibliotheque);
    monter.mockRestore();
    monterLaScene.mockRestore();
  }
  expect(visiteTransportable()).toBe(true);
}, 60_000);
