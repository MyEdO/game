/**
 * CE QU'UNE OFFRE ENGAGE (MyEdO/game#7024) : à l'écran du lieu (`lieuEnVue`), le geste d'une offre dont le Flow pose un
 * objectif dit son récit, la faction de son poseur, son délai en jours et son montant au solde, et la quitte une fois
 * tenue (MyEdO/game#7025) ; celui d'une offre qui pose une
 * Ambition la dit, désignée par sa description ; une offre qui ne pose ni l'un ni l'autre n'engage rien.
 *
 * Carte, établissement, offres, factions et Ambition DÉCLARÉS ; le héros posé par son verbe (`recruterLeHeros`), l'écran
 * du lieu ouvert par le sien (`ouvrirLeLieu`).
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import { emptyNarratif } from './monde/campaignNarratif';
import { lieuEnVue } from './lieuEnVue';
import { GUILDE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import type { WorldMap } from './worldMap';
import type { OffreDEtablissement } from '../data/schemas/grammaire/offre';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';

const SORTE = 'bureau-de-test';
const CATALOGUE = catalogueAvec({ 'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Bureau de test' }], ...LIVRE_DES_FACTIONS });
const BOURG = lieuDeTest('bourg');
const BUREAU = etablissementDeTest('bureau');

/** L'Ambition de groupe `huatl`, à l'étape `carte`. */
const HUATL: Ambition = {
  id: 'huatl', desc: 'Trouver une carte de Huatl.', groupe: 'ambitionCourte',
  etapes: [{ id: 'carte', desc: 'Tenir la carte.', quand: { kind: 'flag', expr: 'carte' } }],
};

/** Le contrat : un drapeau, puis l'objectif `livraison`, posé par la guilde, à 12 jours, payé 30 sous au solde. */
const CONTRAT: OffreDEtablissement = {
  id: 'contrat', label: 'Le contrat',
  flow: { kind: 'sequence', etapes: [
    { kind: 'effet', effet: { type: 'setFlag', flag: 'pris', value: true } },
    { kind: 'effet', effet: { type: 'setObjective', id: 'livraison', titre: 'Livrer', desc: 'Livrer', afterDays: 12, quand: { kind: 'flag', expr: 'livre' }, poseur: { faction: { id: GUILDE } }, montantAuSolde: { brass: 30 } } },
  ] },
};
/** L'offre qui pose l'Ambition `huatl`. */
const QUETE: OffreDEtablissement = { id: 'quete', label: 'La quête', flow: { kind: 'effet', effet: { type: 'poserAmbition', ambitionId: HUATL.id } } };
/** La veille : l'objectif `veille`, sans poseur. */
const VEILLE: OffreDEtablissement = { id: 'veille', label: 'La veille', flow: { kind: 'effet', effet: { type: 'setObjective', id: 'veille', titre: 'Veiller', desc: 'Veiller la nuit' } } };
/** L'offre qui ne pose qu'un drapeau. */
const LIVRER: OffreDEtablissement = { id: 'livrer', label: 'Livrer', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'livre', value: true } } };

const CARTE: WorldMap = {
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' },
    services: [{ id: BUREAU, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'Bureau', offres: [CONTRAT, QUETE, LIVRER, VEILLE] }],
  }],
};

/** Le banc au bourg, les héros `heros` recrutés, l'écran du lieu ouvert. */
function auBureau(heros: readonly string[]) {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const g = banc.getState;
  const scene = emptyScene('scene-bourg', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  g().chargerLeProjet({ scenes: [scene], entryId: 'scene-bourg', worldMap: CARTE, narratif: { ...emptyNarratif(), ambitions: [HUATL] }, projet: null });
  for (const id of heros) g().recruterLeHeros(engage(id));
  g().ouvrirLeLieu();
  return g;
}

describe('ce qu’une offre engage, à l’écran du lieu', () => {
  it('le contrat dit le poseur, le délai et le montant ; la quête son Ambition ; l’offre qui ne pose rien n’engage rien', () => {
    const g = auBureau(['a1']);
    const bureau = lieuEnVue(g())?.services.find((s) => s.id === BUREAU);
    expect(bureau?.gestes.map((x) => [x.id, x.engage])).toEqual([
      ['contrat', { nature: 'objectif', recit: 'Livrer', poseur: { id: GUILDE, nom: entreeDe('factions', GUILDE, CATALOGUE)!.label }, delaiJours: 12, montantAuSolde: 30 }],
      ['quete', { nature: 'ambition', ambition: { id: HUATL.id, nom: HUATL.desc } }],
      ['livrer', undefined],
      ['veille', { nature: 'objectif', recit: 'Veiller la nuit' }],
    ]);
  });

  it('sans héros au groupe, personne ne lit le montant : le contrat le tait', () => {
    const g = auBureau([]);
    const contrat = lieuEnVue(g())?.services.find((s) => s.id === BUREAU)?.gestes.find((x) => x.id === CONTRAT.id);
    expect(contrat?.engage).toEqual({ nature: 'objectif', recit: 'Livrer', poseur: { id: GUILDE, nom: entreeDe('factions', GUILDE, CATALOGUE)!.label }, delaiJours: 12 });
  });

  it('la veille prise, le groupe la tient : elle quitte l’écran du lieu, les autres offres restent (MyEdO/game#7025)', () => {
    const g = auBureau(['a1']);
    g().prendreLOffre(BUREAU, VEILLE.id);
    expect(g().objectives.map((o) => o.id)).toEqual(['veille']);
    expect(lieuEnVue(g())?.services.find((s) => s.id === BUREAU)?.gestes.map((x) => x.id)).toEqual([CONTRAT.id, QUETE.id, LIVRER.id]);
  });
});
