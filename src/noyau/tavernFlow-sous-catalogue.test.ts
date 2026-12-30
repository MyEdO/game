import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { EffetDePot } from '../engine/sequenceVocab';
import { ouvrirLeBanc } from './banc.testkit';
import { activeSequence } from './sequenceCore';
import { refusDOuvrirLaTaverne, TABLES } from './tavernFlow';
import { catalogueDeTaverne, TORCHON_DE_FIXTURE } from './torchonDeFixture.testkit';

const id = 'jeu-de-pot-prive';
const source = { book: 'nuits-agitees-et-dures-journees', page: 91 } as const;

function catalogueDeLaTable(label: string, rangee: string, effet: EffetDePot, ouverte: boolean): Catalogue {
  return catalogueDeTest({
    'tavernGames.json': [{
      id, type: 'tavernGames', label, source, roundShape: 'pot',
      pot: { die: { n: 1, sides: 6 }, rows: [{ min: 1, max: 6, potEffectId: effet, label: rangee }] },
    }],
    'reglesOptionnelles.json': [{
      id: 'jeux-de-taverne', type: 'reglesOptionnelles', label: 'Jeux de taverne', source,
      citation: 'NADJ 54 l.9', group: 'Activités', kind: 'flag', default: false,
    }],
    regles: { 'jeux-de-taverne': ouverte },
  });
}

describe('flux de taverne sous le catalogue de la partie', () => {
  it('garde la table de mise et le verdict d’ouverture propres à chaque catalogue', () => {
    const a = catalogueDeLaTable('Pot A', 'La mise est reprise', 'reprend-mise', true);
    const b = catalogueDeLaTable('Pot B', 'Le tour est quitté', 'quitte-la-manche', false);
    const [familleDuPot] = TABLES.famillesTirables;

    const lire = (cat: Catalogue) => {
      const table = familleDuPot(cat).get(`tavern-pot:${id}`)!;
      return { label: table.label, rows: table.rows, lignes: table.lines(4), refus: refusDOuvrirLaTaverne(cat) };
    };
    const lectureA = {
      label: 'Pot A', rows: [{ id: 'reprend-mise', label: 'La mise est reprise', min: 1, max: 6 }],
      lignes: ['La mise est reprise'], refus: null,
    };

    expect(lire(a)).toEqual(lectureA);
    expect(lire(b)).toEqual({
      label: 'Pot B', rows: [{ id: 'quitte-la-manche', label: 'Le tour est quitté', min: 1, max: 6 }],
      lignes: ['Le tour est quitté'], refus: { motif: 'regleEteinte', regle: { id: 'jeux-de-taverne' } },
    });
    expect(lire(a)).toEqual(lectureA);
  });

  // LDB 77 l.7
  it('joue les profils standard du vis-à-vis et du coéquipier du héros sous le catalogue de la partie', () => {
    const commun = catalogueDeTaverne();
    const modele = entreeDe('creatures', 'humain', commun)!;
    const visAVis = idDeFixture('creature', 'vis-a-vis-prive');
    const allie = idDeFixture('creature', 'coequipier-prive');
    const especes = collectionDuCatalogue('species', commun).map((espece) => {
      if (espece.profilStandard?.id === 'humain') return { ...espece, profilStandard: { id: visAVis } };
      if (espece.profilStandard?.id === 'nain') return { ...espece, profilStandard: { id: allie } };
      return espece;
    });
    const catalogueDesProfils = (tirAdverse: number, tirAllie: number) => catalogueDeTest({
      ...livreDe(commun),
      'species.json': especes,
      'creatures.json': [
        ...collectionDuCatalogue('creatures', commun),
        { ...modele, id: visAVis, char: { ...modele.char, 'capacite-de-tir': tirAdverse } },
        { ...modele, id: allie, char: { ...modele.char, 'capacite-de-tir': tirAllie } },
      ],
    });
    const a = catalogueDesProfils(37, 46);
    const b = catalogueDesProfils(52, 31);
    const joueur = combattantDeTest({ camp: 'groupe' });
    const banc = ouvrirLeBanc({ catalogue: a });
    ouvrirLeBanc({ catalogue: commun });
    const jouer = (cat: Catalogue) => {
      banc.recomposer(cat);
      banc.setState({ party: [joueur], sequence: null, pendingCascade: null });
      expect(banc.getState().catalogue).toBe(cat);
      expect(catalogueDuProcessus()).toBe(commun);
      banc.getState().jouerALaTaverne(joueur.id, { gameId: TORCHON_DE_FIXTURE.id, opponent: { nature: 'profil', id: visAVis }, allyProfil: allie });
      const partie = activeSequence<{ opponentValue: number; allyValue: number }>(banc.getState)?.chargeUtile;
      return [partie?.opponentValue, partie?.allyValue];
    };

    expect(jouer(a)).toEqual([37, 46]);
    expect(jouer(b)).toEqual([52, 31]);
    expect(jouer(a)).toEqual([37, 46]);
  });
});
