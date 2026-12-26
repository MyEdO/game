/**
 * LE SOIN PAR LE PONT (#3328) : un combat dont le soldat entre blessé, joué comme Godot le joue. Les tours passent
 * jusqu'au Tueur, son voisin, qui soigne : son offre, puis son patient au clic. La fenêtre du soin nomme le patient
 * et règle l'acte et le Test en choix nommés (`fenetreDuSoin`), chaque option fermée avec sa raison.
 */
import { describe, it, expect } from 'vitest';
import { drainer, table, type Reponse, enFocus, fenetresVidees } from './pont.testkit';
import type { Bouton, Choix } from '../../../src/hote/elements';
import { type Suite } from './pont';
import { clicDuCombattant } from '../../../src/hote/projection';
import { buildScene } from '../../../src/noyau/mapSpec';
import { contenu } from '../../../src/scenes/fixtures/contenuDuCommun';
import { groupeDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import type { TestScenario } from '../../../src/scenes/test-scenarios/_shared';

/** Le Tueur au contact d'un soldat blessé, un adversaire hors de portée. */
const SOIN: TestScenario = {
  id: 'soin',
  order: 0,
  category: 'rendu',
  icon: 'scenario/galerie',
  title: 'Soin',
  tests: 'Le soin d’un allié blessé, au contact.',
  partyNote: 'Le Tueur soigne le soldat.',
  autoCombat: 'enc-soin',
  construire: (idNeuf, cat) => {
    const party = groupeDeScenario(idNeuf, 'soldat', 'tueur');
    party[0].wounds.current = 5;
    party.forEach((h, i) => { h.pos = { x: 2, y: 5 + i }; });
    return {
      party,
      scene: buildScene({
        id: 'soin', label: 'Pré', size: [30, 12], terrain: 'herbe', ambientLight: 'jour', heroStart: [2, 5],
        encounters: [{ id: 'enc-soin', enemies: [{ creature: { id: 'humain' }, pos: { x: 28, y: 5 } }] }],
      }, cat),
    };
  },
};
const { appel } = table(undefined, null, { ...contenu, scenarios: [SOIN] });

const jouer = (r: Reponse): Suite => fenetresVidees(appel, drainer(appel, r).suite);
const offre = (suite: Suite, id: string): Bouton => suite.vue.zones['combat.offres'].flatMap((c) => c.valeurs).find((b) => b.id === id)!;

describe('le soin par le pont', () => {
  it('soigner un allié : le patient, l’acte et le Test en choix, chacun fermé avec sa raison', () => {
    let suite = jouer(appel('demarrer', { scenario: 'soin', graine: 7 }));
    for (let tours = 0; suite.vue.zones['combat.actif'][0]?.nom !== 'Tueur'; tours++) {
      expect(tours, 'Le Tueur prend la main').toBeLessThan(5);
      suite = jouer(appel('jouer', offre(suite, 'fin-de-tour').jeu));
      if (suite.vue.projection.combat!.finDeTourArmee) suite = jouer(appel('jouer', offre(suite, 'fin-de-tour').jeu));
    }
    expect(offre(suite, 'soins'), 'Le Tueur soigne').toMatchObject({ libelle: 'Soigner', refus: null });

    ({ suite } = drainer(appel, appel('jouer', offre(suite, 'soins').jeu)));
    const [patient] = suite.vue.projection.combat!.cibles.liste;
    const nomDuPatient = suite.vue.projection.combat!.voisins.liste.find((c) => c.id === patient)?.nom;
    expect(nomDuPatient, 'témoin : le patient cliqué est en vue, nommé').toBeTruthy();
    ({ suite } = drainer(appel, appel('jouer', clicDuCombattant(suite.vue, patient)!)));
    const corps = () => Object.fromEntries(suite.vue.zones['fenetre.corps'].map((e) => [e.id, e]));
    expect(corps().soin, 'le patient ; le soigneur tient la fenêtre et jette').toMatchObject({ texte: `Patient : ${nomDuPatient}` });

    const reglages = () => Object.fromEntries(suite.vue.zones['fenetre.reglages'].map((r) => [r.libelle, r as Choix]));
    const acte = reglages().Soin;
    expect(acte.valeurs.filter((b) => b.presse).map((b) => b.libelle), 'l’acte déclaré est pressé').toEqual(['Soigner les Blessures']);
    expect(acte.valeurs.find((b) => b.libelle === 'Arrêter l’Hémorragie')!.refus, 'un acte sans objet est fermé avec sa raison').toBe('Aucun État Hémorragique');
    expect(acte.valeurs.find((b) => b.libelle === 'Opérer')!.refus, 'un acte d’infirmerie est fermé en combat').toBeTruthy();
    expect(reglages().Test.valeurs.map((b) => [b.libelle, b.presse, b.refus]), 'le Test, Guérison déclarée').toEqual([
      ['Guérison', true, null], ['Soin aux animaux', false, 'Soin aux animaux ne soigne que les animaux'], ['Dextérité', false, 'La Dextérité ne soigne qu’un État qui se panse'],
    ]);

    ({ suite } = drainer(appel, appel('jouer', enFocus(suite.vue)!.jeu)));
    expect(corps()['jets/0/0'], 'le jet de Guérison tombe').toMatchObject({ qui: 'Tueur', libelle: 'Guérison' });
    expect((corps()['jets/0/0'] as { resultat: string | null }).resultat, 'son dé').not.toBeNull();
    expect(Object.values(reglages()).flatMap((c) => c.valeurs).every((b) => b.presse || b.refus), 'le jet tombé, l’acte et le Test ne se règlent plus').toBe(true);
  });
});
