/**
 * RÉUNIR DES INGRÉDIENTS (MyEdO/game#5491) : l'Activité donne un objet dont le trapping déclare le registre des potions
 * (`specsSource`) ; la composition choisit la potion visée (`ouvrage`), son Test est modifié par la Difficulté des
 * ingrédients de la potion, et sa réussite donne l'objet spécialisé par la potion. Sous la règle maison
 * `ingredients-a-proximite`, seule une potion dont un milieu ou un palier de Saturation se trouve là où se tient le groupe est admise.
 * VDM 75 l.40, l.42, l.255 ; VDM 13 l.36
 *
 * Activité, objets, potions, milieux, carte et herboriste DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { CONIFERES, FORET, LIVRE_DES_MILIEUX, PRAIRIE } from '../engine/milieuxDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemLabel } from '../engine/items/don';
import { avecLaPosition } from './compagnies';
import { carteEcrite } from './worldMap';
import { reglageDuChoixDeFenetre, refusDuChoix } from './choixDeFenetre';
import { confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from './interlude.testkit';
import { flowDeLActivite } from './verdictsDInterlude/cibles';
import { specialisationChoisie } from './verdictsDInterlude/specialisations';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { Combatant } from '../engine/types';
import { testOuvert } from './testDeScene.testkit';

const source = { book: 'vents-de-la-magie', page: 160 };
const ACTIVITE = 'cueillette-de-fixture';
const INGREDIENTS = 'ingredients-de-fixture';
const CORDE = 'corde-de-fixture';
const DES_BOIS = 'potion-des-bois-de-fixture';
const DES_PRES = 'potion-des-pres-de-fixture';
const SATUREE = 'potion-saturee-de-fixture';
const objet = (id: string, label: string, champs: object = {}) => ({
  type: 'trappings', id, label, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, ...champs,
});
const potion = (id: string, label: string, difficulteDesIngredients: number, milieux?: readonly string[]) =>
  objet(id, label, { difficulteDesIngredients, ...(milieux ? { milieux } : {}) });
const REUSSITE: Flow = { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'giveTrapping', objet: { id: INGREDIENTS } }, { op: 'giveTrapping', objet: { id: CORDE } }] } };
const AJOUTS = {
  ...LIVRE_DES_MILIEUX,
  'trappings.json': [
    potion(DES_BOIS, 'Potion des bois', -20, [FORET]),
    potion(DES_PRES, 'Potion des prés', 10, [PRAIRIE]),
    { ...potion(SATUREE, 'Potion saturée', -30), saturations: ['elevee', 'extreme'] },
    objet(INGREDIENTS, 'Ingrédients de fixture', { specsSource: 'potions' }),
    objet(CORDE, 'Corde de fixture'),
  ],
  'activities.json': [{
    type: 'activities', id: ACTIVITE, label: 'Cueillette de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
    flow: {
      kind: 'test', test: { skill: { id: 'savoir', spec: 'herbes' }, difficulty: 'intermediaire' },
      reussite: REUSSITE,
      echec: { kind: 'sequence', etapes: [] },
    },
  }],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)

/** Le catalogue de la suite, la règle `ingredients-a-proximite` posée à `proximite`. */
const catalogue = (proximite: boolean) => {
  const { composition } = catalogueDuProcessus();
  return catalogueAvec(AJOUTS, { ...composition, regles: { ...composition.regles, 'ingredients-a-proximite': proximite } });
};

/** Le groupe se tient au Hameau, dans une région de conifères. */
const CARTE = carteEcrite({
  id: 'carte', label: 'Carte', routes: [],
  regions: [{ id: 'sylve', label: 'La sylve', milieux: [CONIFERES], provenanceDesMilieux: { maison: 'fixture' } }],
  places: [{ id: 'hameau', label: 'Hameau', pos: { x: 0, y: 0 }, scene: { id: 'hameau' }, region: { id: 'sylve' } }],
});

/** Le banc d'un interlude ouvert au Hameau, sous la règle `proximite`, et son herboriste, qui compose la Cueillette. */
function cueillette(proximite: boolean): { banc: Banc; h: Combatant } {
  const h = combattantDeTest({ id: 'herboriste', label: 'Herboriste', camp: 'groupe', skills: [{ id: 'savoir', spec: 'herbes', characteristic: 'intelligence', advances: 10 }] });
  const banc = ouvrirLeBanc({ catalogue: catalogue(proximite), etat: { party: [h], screen: 'interlude' } });
  banc.setState((s) => ({ worldMap: CARTE, ...avecLaPosition(s, { lieu: lieuDeTest('hameau') }) }));
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  banc.actions.fenetreChoisir('interlude', 'activite', ACTIVITE, h.id);
  return { banc, h };
}

/** Les potions de la suite que l'axe `ouvrage` offre au héros `h`, chacune admise ou non. */
const potionsOffertes = (banc: Banc, h: Combatant) => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ouvrage', h.id).valeurs ?? [])
  .filter((v) => [DES_BOIS, DES_PRES, SATUREE].includes(String(v.valeur)))
  .map((v) => ({ potion: v.valeur, libelle: v.libelle, admise: v.refus === null }));

/** Les objets de la suite que porte le héros `h`. */
const recus = (banc: Banc, h: Combatant) => (banc.getState().party.find((x) => x.id === h.id)?.items ?? [])
  .filter((it) => it.trappingId === INGREDIENTS || it.trappingId === CORDE)
  .map((it) => ({ objet: it.trappingId, spec: it.spec, nom: itemLabel(it, banc.getState().catalogue) }));

describe('Réunir des ingrédients (VDM 75 l.255)', () => {
  it('règle active : seule la potion dont un milieu se trouve là où se tient le groupe est admise (VDM 13 l.36)', () => {
    const { banc, h } = cueillette(true);
    expect(potionsOffertes(banc, h)).toEqual([
      { potion: DES_BOIS, libelle: 'Potion des bois', admise: true },
      { potion: DES_PRES, libelle: 'Potion des prés', admise: false },
      { potion: SATUREE, libelle: 'Potion saturée', admise: false },
    ]);
  });

  it('une potion des lieux saturés est admise là où la région a l’un de ses paliers (VDM 75 l.441)', () => {
    const { banc, h } = cueillette(true);
    const admise = (saturationLevelId: 'normale' | 'elevee') => {
      banc.setState({ gameTime: 0, worldMap: { ...CARTE, regions: CARTE.regions!.map((r) => ({ ...r, magie: { saturationLevelId } })) } });
      return potionsOffertes(banc, h).find((p) => p.potion === SATUREE)?.admise;
    };
    expect([admise('normale'), admise('elevee')]).toEqual([false, true]);
  });

  it('règle inactive : toute potion est admise', () => {
    const { banc, h } = cueillette(false);
    expect(potionsOffertes(banc, h).map((p) => p.admise)).toEqual([true, true, true]);
  });

  it('sans potion choisie, la pratique est refusée', () => {
    const { banc, h } = cueillette(true);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, h.id)).toEqual({ motif: 'specialisationDOuvrageAChoisir', source: 'Potion' });
  });

  it('le Test porte la Difficulté des ingrédients ; sa réussite donne les ingrédients de la potion, et l’autre objet tel quel (VDM 75 l.42)', () => {
    const { banc, h } = cueillette(true);
    pratiquer(banc.getState, h.id, ACTIVITE, { ouvrage: DES_BOIS });
    expect(testOuvert(banc.getState())?.mods).toContainEqual(expect.objectContaining({ label: 'Potion des bois', value: -20 }));
    confirmerLeTestDuFlow(banc, true, 1);
    expect(recus(banc, h)).toEqual([
      { objet: INGREDIENTS, spec: DES_BOIS, nom: 'Ingrédients de fixture (Potion des bois)' },
      { objet: CORDE, spec: undefined, nom: 'Corde de fixture' },
    ]);
  });

  it('un échec ne donne rien', () => {
    const { banc, h } = cueillette(true);
    pratiquer(banc.getState, h.id, ACTIVITE, { ouvrage: DES_BOIS });
    confirmerLeTestDuFlow(banc, false, -2);
    expect(recus(banc, h)).toEqual([]);
  });

  it('seul l’objet spécialisé reçoit l’ouvrage ; l’objet voisin du Flow reste sans spécialisation', () => {
    const flow = flowDeLActivite({ id: ACTIVITE, flow: REUSSITE }, undefined, specialisationChoisie({ flow: REUSSITE }, DES_BOIS, catalogue(true)), {}, catalogue(true));
    expect(flow.kind === 'effet' && flow.effet.type === 'ops' ? flow.effet.ops : []).toEqual([
      { op: 'giveTrapping', objet: { id: INGREDIENTS, spec: DES_BOIS } },
      { op: 'giveTrapping', objet: { id: CORDE } },
    ]);
  });
});
