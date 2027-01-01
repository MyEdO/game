/**
 * Les objectifs du groupe au carnet (`carnetEnVue`, MyEdO/game#7231) : un contrat que la partie prend (son objectif
 * désigné par son titre, son récit, son poseur, son échéance au jour et, en cours, les jours qui restent avant elle, son
 * montant au solde, en cours puis rempli), un objectif à condition de position (le lieu qu'elle vise, MyEdO/game#7024) et l'Ambition d'un membre de la
 * compagnie du groupe (son porteur, ses étapes, chacune franchie à son solde et le restant après la fin de séance qui la
 * consomme) ; ceux d'une compagnie de l'IA et de ses membres n'y paraissent pas.
 *
 * Carte, établissement, offres, factions et Ambition DÉCLARÉS ; compagnie et membres posés par leurs verbes
 * (`creerLaCompagnie`, `recruterLeHeros`), la faction du groupe par son op (`changerDeFaction`).
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyNarratif } from './monde/campaignNarratif';
import { designeLaCompagnie, ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { withBourseMoney } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { dayIndex } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyEffects, relireLesConditionsDEtat } from './effets/effets';
import { carnetEnVue } from './campagne';
import { GUILDE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { IdDeCompagnie } from './designations';
import type { WorldMap } from './worldMap';
import type { OffreDEtablissement } from '../data/schemas/grammaire/offre';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import { emptyScene } from './monde/sceneNeuve';

const SORTE = 'bureau-de-test';
const CATALOGUE = catalogueAvec({ 'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Bureau de test' }], ...LIVRE_DES_FACTIONS });
const BOURG = lieuDeTest('bourg');
const BUREAU = etablissementDeTest('bureau');
const MONTANT = 30;
const JOURS = 3;

/** Le contrat : l'objectif `livraison`, payé `MONTANT` par la compagnie de la guilde, échu en `JOURS` jours, atteint au
 *  drapeau `livre`. */
const CONTRAT: OffreDEtablissement = {
  id: 'contrat', label: 'Le contrat',
  flow: { kind: 'effet', effet: { type: 'setObjective', id: 'livraison', titre: 'La livraison', desc: 'Livrer le colis au bourg.', afterDays: JOURS, when: { kind: 'flag', expr: 'livre' }, poseur: { faction: { id: GUILDE } }, montantAuSolde: { brass: MONTANT } } },
};
/** L'offre qui remplit le contrat : pose le drapeau `livre`. */
const LIVRER: OffreDEtablissement = { id: 'livrer', label: 'Livrer', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'livre', value: true } } };

/** L'Ambition `vengeance` : l'étape `premier`, une bourse d'au moins 150 sous de cuivre, puis l'étape `second`, au
 *  drapeau `second`. */
const VENGEANCE: Ambition = {
  id: 'vengeance', titre: 'Venger les siens.', desc: 'Le récit.', sorte: { id: 'ambition-longue' },
  etapes: [
    { id: 'premier', desc: 'Réunir la prime.', when: { kind: 'money', atLeast: { brass: 150 } } },
    { id: 'second', desc: 'Abattre le dernier.', when: { kind: 'flag', expr: 'second' } },
  ],
};

const CARTE: WorldMap = {
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' },
    services: [{ id: BUREAU, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'Bureau', offres: [CONTRAT, LIVRER] }],
  }],
};

/** Le banc au Bourg, le paquet portant `VENGEANCE` : le groupe `a1`, de la guilde, 5e, à 100 sous de cuivre ; la
 *  compagnie de l'IA `bande` avec `b1`. */
function ouvrir(): { banc: Banc; bande: IdDeCompagnie } {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const g = banc.getState;
  const scene = emptyScene('scene-bourg', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  g().chargerLeProjet({ scenes: [scene], entryId: 'scene-bourg', worldMap: CARTE, narratif: { ...emptyNarratif(), ambitions: [VENGEANCE] }, projet: null });
  g().recruterLeHeros(engage('a1'));
  g().creerLaCompagnie('Bande');
  const bande = g().compagnies[g().compagnies.length - 1]!.id;
  g().recruterLeHeros(engage('b1'), bande);
  banc.setState((s) => ecrireActeur(s, ['a1', 'b1'], (h) => ({ ...withBourseMoney(h, fromBrass(100), idsDeTest), progression: '5e' as const, xp: 0 })));
  applyEffects(g, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'changerDeFaction', faction: { id: GUILDE } } as GameOp] }]);
  return { banc, bande };
}

const relire = (banc: Banc) => relireLesConditionsDEtat(banc.getState, banc.setState);
const poser = (banc: Banc, heroId: string) => applyEffects(banc.getState, banc.setState, [{ type: 'poserAmbition', ambitionId: 'vengeance', heroId }]);
const objectifs = (banc: Banc) => carnetEnVue(banc.getState()).objectifs;
/** L'Ambition `vengeance` de `a1` au carnet, ses étapes `premier` et `second` franchies ou non. */
const vengeance = (premier: boolean, second: boolean) => ({
  nature: 'ambition', ambition: { id: 'vengeance', nom: 'Venger les siens.' }, porteur: { id: 'a1', nom: expect.any(String) },
  comme: null, accomplie: premier && second, recompenses: { progres: [{ px: 50 }], accomplissement: [{ px: 250 }] },
  etapes: [{ etape: { id: 'premier', nom: 'Réunir la prime.' }, franchie: premier, declarer: null }, { etape: { id: 'second', nom: 'Abattre le dernier.' }, franchie: second, declarer: null }],
});

describe('le carnet rend les objectifs que porte le groupe', () => {
  it('le contrat pris par la partie : son titre, son récit, son poseur, son échéance au jour et les jours qui restent, son montant ; rempli à son solde ; celui de la bande absent', () => {
    const { banc, bande } = ouvrir();
    const jour = dayIndex(banc.getState().gameTime) + JOURS;
    banc.getState().prendreLOffre(BUREAU, 'contrat', bande);
    banc.getState().prendreLOffre(BUREAU, 'contrat');
    expect(banc.getState().objectives.length, 'la bande et la partie tiennent chacune le contrat').toBe(2);
    const contrat = (etat: string) => ({
      nature: 'objectif', objectif: { id: 'livraison', nom: 'La livraison' }, texte: 'Livrer le colis au bourg.', poseur: designeLaCompagnie(banc.getState(), ID_DE_LA_COMPAGNIE_DU_GROUPE),
      echeance: jour, ...(etat === 'en-cours' ? { restant: JOURS } : {}), montantAuSolde: MONTANT, etat,
    });
    expect(objectifs(banc)).toEqual([contrat('en-cours')]);
    banc.getState().prendreLOffre(BUREAU, 'livrer');
    relire(banc);
    expect(objectifs(banc)).toEqual([contrat('rempli')]);
  });

  it('celui qu’on suit : le dernier posé, jamais un objectif en retrait ; épinglé, il garde la tête, même posé à nouveau, jusqu’à ce qu’on le lâche (MyEdO/game#7898)', () => {
    const { banc } = ouvrir();
    const but = (id: string, enRetrait = false) => applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id, titre: id, desc: id, ...(enRetrait ? { enRetrait: true } : {}) }]);
    const suivi = () => objectifs(banc).flatMap((o) => ('suivi' in o && o.suivi ? [o.objectif.id] : []));
    but('a');
    expect(suivi(), 'seul, rien à choisir').toEqual([]);
    but('b');
    but('c', true);
    expect(suivi()).toEqual(['b']);
    const suivre = (id: string) => banc.getState().epinglerLObjectif(id as never, true);
    suivre('a');
    but('d');
    but('a');
    expect(suivi()).toEqual(['a']);
    suivre('c');
    expect([suivi(), banc.getState().objectives.filter((o) => o.epingle).map((o) => o.id)]).toEqual([['c'], ['c']]);
    banc.getState().epinglerLObjectif('c' as never, false);
    expect(suivi()).toEqual(['a']);
    banc.getState().epinglerLObjectif('absent' as never, true);
    expect(suivi(), 'un objectif qui n’est pas en cours ne se suit pas').toEqual(['a']);
  });

  it('un objectif soldé à une position : le lieu que vise sa condition, nommé par la carte', () => {
    const { banc } = ouvrir();
    applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id: 'garde', titre: 'La garde', desc: 'Garder le bourg.', when: { kind: 'position', lieu: { lieu: { id: BOURG } } } }]);
    expect(objectifs(banc)).toEqual([expect.objectContaining({ objectif: { id: 'garde', nom: 'La garde' }, lieu: { id: BOURG, nom: 'Bourg' } })]);
  });

  it('l’Ambition d’un membre du groupe : chaque étape franchie à son solde, et après la fin de séance ; celle de `b1`, de la bande, absente', () => {
    const { banc } = ouvrir();
    poser(banc, 'a1');
    poser(banc, 'b1');
    expect(banc.getState().objectives.length, 'les étapes de `a1` et de `b1` à la pile').toBe(4);
    expect(objectifs(banc)).toEqual([vengeance(false, false)]);
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => withBourseMoney(h, fromBrass(200), idsDeTest)));
    relire(banc);
    expect(objectifs(banc)).toEqual([vengeance(true, false)]);
    applyEffects(banc.getState, banc.setState, [{ type: 'sessionEnd' }]);
    expect(banc.getState().objectifsSoldes, 'la fin de séance consomme l’étape soldée').toEqual([]);
    expect(objectifs(banc)).toEqual([vengeance(true, false)]);
    applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'second' }]);
    relire(banc);
    expect(objectifs(banc), 'accomplie, elle reste au carnet').toEqual([vengeance(true, true)]);
  });
});
