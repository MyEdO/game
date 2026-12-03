/**
 * L'EFFET NOMMÉ POSÉ PAR UNE OP SE DIT EN DONNÉES (#4574) : le modificateur à l'attaque subie et l'aura émettent le fait
 * `effet` de leur nature (`FaitDEffet`), que l'hôte rédige (`redigerLEntree`) et montre en puce à la révélation d'une
 * étape (`fenetre.corps`) ; la puce porte le modificateur signé quand l'effet en a un.
 */
import { describe, it, expect } from 'vitest';
import { applyOps, type GameOp } from '../engine/ops';
import { faitsDe, type FaitApplique } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { revealToStep } from '../noyau/revealStep';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';
import type { Jeu } from '../noyau/index';
import { fixtureText } from '../i18n/fixtureText';
import { redigerLEntree } from './journal';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { zonesDeLEcran } from './ecran';
import { projeter } from './projection';
import { fenetreADessiner } from './gestes';
import { SANS_ROSTER } from './roster';
import { catalogueDeLaPartie } from './contenu';
import type { Puce } from './elements';

const CATALOGUE = catalogueDeLaPartie([]);
const MOD: GameOp = { op: 'incomingAttackMod', mode: 'melee', amount: -10 };
const AURA: GameOp = { op: 'aura', rangeChar: 'force-mentale', passive: [] };

const appliquer = (op: GameOp, label: string) => {
  const cobaye = combattantDeTest({ id: 'h', label: 'Cobaye', kind: 'heros', items: [] });
  return { cobaye, entrees: applyOps(cobaye, [op], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label }) };
};

describe('l’effet nommé d’une op se dit en données', () => {
  it('le modificateur à l’attaque subie : son fait porte le modificateur signé, sa phrase le dit', () => {
    const { cobaye, entrees } = appliquer(MOD, 'Parasite');
    expect(faitsDe(entrees)).toEqual([{ genre: 'effet', cible: cobaye.id, camp: 'groupe', effet: 'modificateurDAttaqueSubie', valeur: 1, modificateur: -10 }]);
    expect(entrees.map(redigerLEntree)).toEqual(['Cobaye : -10 au toucher de qui l’attaque (Parasite).']);
  });

  it('l’aura : son fait la nomme, sa phrase la dit', () => {
    const { cobaye, entrees } = appliquer(AURA, 'Halo');
    expect(faitsDe(entrees)).toEqual([{ genre: 'effet', cible: cobaye.id, camp: 'groupe', effet: 'aura', valeur: 1 }]);
    expect(entrees.map(redigerLEntree)).toEqual(['Cobaye porte une aura (Halo).']);
  });

  it('la révélation d’une étape montre chaque effet en puce, le modificateur signé à sa valeur', () => {
    const faits: FaitApplique[] = [...faitsDe(appliquer(MOD, 'Parasite').entrees), ...faitsDe(appliquer(AURA, 'Halo').entrees)];
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const heros = partie.etat().battle!.combatants.find((c) => c.kind === 'heros')!;
      const etape = revealToStep({ kind: 'incantationImparfaite', title: fixtureText('Imparfaite'), lines: [], subjectId: heros.id }, 0, { faits });
      const etat: Jeu = { ...partie.etat(), pendingCascade: { title: fixtureText('Effet'), icon: 'journal/information', purpose: 'combat', cursor: 0, participants: [etape], seq: 1 } };
      const corps = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, SANS_ROSTER, [])['fenetre.corps'];
      const puces = corps.filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('incantationImparfaite/effet/'));
      expect(puces.map((p) => [p.id, p.libelle, p.valeur])).toEqual([
        ['incantationImparfaite/effet/modificateurDAttaqueSubie/0', 'Modif. au toucher de l’attaquant', '−10'],
        ['incantationImparfaite/effet/aura/1', 'Aura', '+1'],
      ]);
    } finally {
      partie.fermer();
    }
  });
});
