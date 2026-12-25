/**
 * LA LIGNE DE GRAPPIN DANS LA VUE (MyEdO/game#6523) : une corde est un combattant sans portée ; la vue la dessine à sa case,
 * nommée, ses Blessures lisibles, sans base (`vue.corps.combattants[id]` nul) mais au corps du
 * décor `grappin` (`vue.corps.vehicules[id]`, MyEdO/game#6616) et tenue par son lanceur, vers qui l'hôte tend sa corde
 * (`corde_tendue.gd`), et la vise à sa case au tour du héros posé à son contact. MSRC 14 l.159-161
 */
import { describe, expect, it } from 'vitest';
import { modelesCommites, servirLesModeles, suiteDe, table, vueDe } from './pont.testkit';
import { casesDesCiblesDe, PROJECTION_SANS_BORNE, projeter } from '../../../src/hote/projection';
import { ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { lancerLeScenario } from '../../../src/noyau/lancementDeScenario';
import { distanceDeContact } from '../../../src/noyau/monde/footprint';
import { casesTenues, tientDebout } from '../../../src/noyau/monde/combatGeometry';
import { pointDeCase } from '../../../src/noyau/monde/path';
import { lancementDuScenario } from '../../../src/scenes/test-scenarios/_shared';
import { testScenarios } from '../../../src/scenes/test-scenarios/index';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { isVehicle } from '../../../src/engine/coque';
import type { Jeu } from '../../../src/noyau/index';
import { draineEtapes } from '../../../src/noyau/cascade.testkit';

const COMMITES = await modelesCommites();

describe('la ligne de grappin dans la vue', () => {
  it('la corde en vue se dessine à sa case, nommée, ses Blessures lisibles, au modèle du grappin, tenue par un lanceur dessiné (#6616)', () => {
    const { appel } = table();
    suiteDe(appel('demarrer', { scenario: 'embuscade-fluviale', graine: 7 }));
    servirLesModeles(appel, COMMITES);
    const vue = vueDe(appel('vue'));
    const cordes = vue.projection.combat!.voisins.liste.filter((c) => c.creature === 'grappin');
    expect(cordes.length, 'une corde en vue du groupe').toBeGreaterThan(0);
    for (const c of cordes) {
      expect([c.camp, c.pb, c.pos?.[2]], c.id).toEqual(['pnj', [8, 8], 1]);
      expect(c.nom, c.id).toBeTruthy();
      expect(vue.corps.combattants[c.id], `${c.id} : sans base`).toBeNull();
      expect(vue.corps.vehicules[c.id], c.id).toMatchObject({ element: 'decor--grappin', empreinte: 1, taille: 'reelle' });
      expect(c.lanceur, `${c.id} : son lanceur`).toBeTruthy();
    }
    const enVue = new Set(vue.projection.combat!.voisins.liste.map((c) => c.id));
    expect(cordes.filter((c) => enVue.has(c.lanceur!)).length, 'une corde a son lanceur dessiné').toBeGreaterThan(0);
  });

  it('la corde se vise à sa case au tour du héros à son contact', () => {
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(testScenarios.find((s) => s.id === 'embuscade-fluviale')!, idsDeTest, banc.getState().catalogue));
    draineEtapes(banc.getState);
    const etat = () => banc.getState() as unknown as Jeu;
    banc.getState().fenetreValider('debutDuRound');
    const battle = etat().battle!;
    const ids = battle.amarrages!.flatMap((a) => a.cordes.map((c) => c.corde));
    const cordes = battle.combatants.filter((c) => ids.includes(c.id));
    const heros = battle.combatants.find((h) => h.kind === 'heros' && !isVehicle(h))!;
    const scene = etat().scene!;
    const [corde, contact] = cordes.flatMap((c) => {
      const debout = tientDebout(scene, c.pos!, casesTenues(battle.combatants, undefined, () => true));
      return [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => pointDeCase(c.pos!.x + dx, c.pos!.y + dy, c.pos!.z ?? 0)))
        .filter((p) => debout(p.x, p.y) && distanceDeContact(scene, { ...heros, pos: p }, c) === 1).map((p) => [c, p] as const);
    })[0];
    expect(contact, 'une case libre au contact d’une corde').toBeDefined();
    heros.pos = contact;
    banc.setState({ battle: { ...battle, turn: battle.order.indexOf(heros.id) } });
    const { combat } = projeter(etat(), 0, 0, PROJECTION_SANS_BORNE);
    expect(combat!.cibles.liste).toContain(corde.id);
    expect(casesDesCiblesDe(etat(), combat)[corde.id]).toEqual([corde.pos!.x, corde.pos!.y, corde.pos!.z ?? 0]);
  });
});
