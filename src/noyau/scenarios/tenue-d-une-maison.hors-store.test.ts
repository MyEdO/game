/**
 * Scénario « Tenue d'une maison » (MyEdO/game#5212) : le scénario lancé par le lanceur unique (`lancerLeScenario`), la
 * voisine abordée, ses réponses offertes selon le tenant de la demeure du bourg (Condition `tenant`, lue sur la carte de
 * l'état), une fois close la séquence qu'ouvre l'arrivée en scène. Prendre la maison, une réponse jouée par le verbe (le choix `dialogue.reponse`), pose la compagnie du groupe
 * en tenant (`changerDeTenant`) : la voisine, abordée de nouveau, offre les seules réponses de ce tenant. Le premier héros
 * tient la maison que le bourg réserve au bien d'un héros (MyEdO/game#5484).
 */
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { ouvrirDialogue, reponsesDuNoeud } from '../dialogue';
import { lancerLeScenario } from '../lancementDeScenario';
import { draineCascade } from '../cascade.testkit';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/tenue-d-une-maison';
import { tenantDe } from '../../engine/factions';
import { lieuDeTest, etablissementDeTest } from '../../engine/lieuDeTest.testkit';

let banc: Banc;
const get = () => banc.getState();

/** La voisine abordée, sur le dialogue de la scène lancée. */
function parlerALaVoisine(): void {
  const dialogue = get().scene!.dialogues.find((d) => d.id === 'dlg-voisine')!;
  banc.setState({ dialogue: ouvrirDialogue(get(), dialogue, 'voisine') });
}

/** Les ids des réponses offertes, dans l'ordre. */
const offertes = () => reponsesDuNoeud(get()).map((r) => r.id);

beforeEach(() => {
  banc = ouvrirLeBanc();
  lancerLeScenario(get, banc.setState, lancementDuScenario(scenario, idsDeTest, get().catalogue));
  draineCascade(get);
  parlerALaVoisine();
});

describe('tenue-d-une-maison — la maison réservée au bien d’un héros (#5484)', () => {
  it('le premier héros, dont une mention désigne une demeure, la tient dès le lancement', () => {
    expect(tenantDe(get(), { lieu: lieuDeTest('p-bourg-tenu'), etablissement: etablissementDeTest('maison-du-heros') }))
      .toEqual({ heros: { id: get().party[0].id } });
  });
});

describe('tenue-d-une-maison — la Condition `tenant` lit le tenant de la demeure', () => {
  it('tenue par sa faction d’auteur, la demeure offre les réponses de ce tenant seul', () => {
    expect(offertes()).toEqual(['tenue-par-la-main-pourpre', 'prendre-la-maison', 'passer-son-chemin']);
  });

  it('prise par le groupe, elle offre les seules réponses du groupe', () => {
    get().fenetreChoisir('dialogue', 'reponse', 'prendre-la-maison');
    expect(get().dialogue).toBeNull();
    expect(tenantDe(get(), { lieu: lieuDeTest('p-bourg-tenu'), etablissement: etablissementDeTest('demeure-du-marchand') }))
      .toEqual({ compagnie: { id: get().compagnieDuGroupe } });
    parlerALaVoisine();
    expect(offertes()).toEqual(['tenue-par-le-groupe', 'passer-son-chemin']);
  });
});
