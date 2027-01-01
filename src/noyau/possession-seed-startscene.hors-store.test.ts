/**
 * Semis des Possessions de dotation au démarrage d'une partie neuve (#617/#618 SOCLE POSSESSIONS
 * Lot 1) — seam `lancerLaScene` (`noyau/entreeEnScene.ts`), JAMAIS le chargement (la save restaure `data.possessions`).
 */
import { lotOuvert } from './cargaison.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { seedStartingPossessions } from './possessionsFlow';
import { createHero } from '../engine/character';
import type { Possession } from '../engine/possession';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;

describe('Semis de Possessions — lancerLaScene (#617/#618 Lot 1)', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc();
  });

  it('dotation {vehicleId} (contrebandier niv.2 → barque-fluviale, careerLevels.json) → possession navire avec-son-proprietaire, owner = héros', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'contrebandier', label: 'Contreb.', seed: 1 });
    hero.careerLevel = 2; // la dotation barque-fluviale est portée par ce Niveau, pas le 1
    banc.getState().fixerLeGroupe([hero]);
    const sc = emptyScene('scene-test', 6, 6);
    sc.id = 'test-seed-vehicule';
    banc.getState().lancerLaScene(sc);
    const { possessions } = banc.getState();
    expect(possessions).toHaveLength(1);
    expect(possessions[0]).toMatchObject({
      nature: 'navire', vehicleId: 'barque-fluviale', ownerId: hero.id, location: { kind: 'avec-son-proprietaire' }, items: [],
    });
  });

  it('dotation au dé (patrouilleur fluvial niv.4 : 1d10 bateaux de patrouille) : le dé se pose dans la fenêtre du départ, qui sème son nombre', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'patrouilleur-fluvial', label: 'Patr.', seed: 1 });
    hero.careerLevel = 4;
    banc.getState().fixerLeGroupe([hero]);
    banc.getState().lancerLaScene({ ...emptyScene('scene-test', 6, 6), id: 'test-seed-au-de' });
    const { possessions } = banc.getState();
    const lot = lotOuvert(banc.getState());
    expect([lot?.lot.cible, lot?.participants.map((d) => d.spec), possessions]).toEqual(['dotations', [{ n: 1, sides: 10 }], []]);
    banc.getState().jetImposerLeResultat('lotDeDes', 3, lot!.participants[0].id);
    banc.getState().jetValider('cascade');
    expect(banc.getState().possessions.map((p) => p.nature === 'navire' && p.vehicleId)).toEqual(Array(3).fill('bateau-de-patrouille'));
    expect(banc.getState().journal).toContainEqual(expect.objectContaining({ sorte: 'lotDeDes', des: [expect.objectContaining({ roll: 3, total: 3 })] }));
  });

  it("héros sans carrière (party fixture nue) → aucun crash, aucune possession semée", () => {
    const lead = combattantDeTest({ id: 'lead', label: 'L', xp: 0 });
    banc.getState().fixerLeGroupe([lead]);
    const sc = emptyScene('scene-test', 5, 5);
    sc.id = 'test-seed-sans-carriere';
    banc.getState().lancerLaScene(sc);
    expect(banc.getState().possessions).toHaveLength(0);
  });

  it('loadGame NE redéclenche PAS le semis — la save fait foi, jamais de doublon (#617/#618 §3)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'contrebandier', label: 'Contreb.', seed: 1 });
    hero.careerLevel = 2;
    banc.getState().fixerLeGroupe([hero]);
    const sc = emptyScene('scene-test', 6, 6);
    sc.id = 'test-seed-loadgame';
    banc.getState().lancerLaScene(sc);
    expect(banc.getState().possessions).toHaveLength(1); // semé UNE fois par lancerLaScene
    banc.abandonner();
    const save = sauverLeBanc(banc);
    // Simule un rechargement (état vidé, groupe reformé) puis le chargement — la save restaure le
    // registre TEL QUEL, aucun re-semis ne doit s'y ajouter.
    banc.setState({ party: [], possessions: [], scene: null });
    chargerSurLeBanc(banc, save);
    expect(banc.getState().possessions).toHaveLength(1);
  });

  it("anti-double-semis : héros ayant DÉJÀ une possession au registre n'est pas re-semé", () => {
    const hero = combattantDeTest({ id: 'h1', career: 'contrebandier', careerLevel: 2 });
    const existing: Possession = {
      uid: 'pos-1', ownerId: 'h1', nature: 'vehicule', vehicleId: 'chariot-leger', location: { kind: 'avec-son-proprietaire' }, items: [],
    };
    banc.setState({ party: [hero], possessions: [existing], flags: {}, gameTime: 0 });
    seedStartingPossessions(banc.getState, banc.setState, banc.getState().party);
    expect(banc.getState().possessions).toHaveLength(1); // toujours 1 : aucun 2e semis pour ce héros
  });
});
