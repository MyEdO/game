import { describe, it, beforeEach, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { testValue } from '../engine/skills';
import { fixtureText } from '../i18n/fixtureText';
import { lesDesA } from './battleRng.testkit';
import { ouvrirMarchandage } from './inspectionDeLEtal';
import { etapeCourante } from './cargaison.testkit';
import type { SkillInstance } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();

/**
 * FOYER UNIQUE du plancher de DR d'un dé forcé en Test OPPOSÉ (`plancherOpposeForce`, #1000) : la garantie « S'il
 * s'agit d'un Test opposé, vous l'emportez avec au moins DR +1 » (LDB 17 l.68) vaut DR de l'opposant + 1, JAMAIS moins
 * de 1 — un opposant au DR NÉGATIF ne peut pas rabaisser la réussite ACHETÉE en dessous de ce que le Point a payé.
 * Sonde sur l'étape de Marchandage d'un billet (LDB 59 l.43), dont l'opposant figé (Marchandage 50) peut afficher un DR
 * négatif ; le marchand est figé, aucun verbe ne lui ouvre de forçage.
 */
function marchandageForce(deDuVendeur: number): number {
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.resilience = 5;
  h.skills = [...h.skills.filter((s) => s.id !== 'marchandage'), { id: 'marchandage', advances: 0 } as SkillInstance];
  h.skills[h.skills.length - 1].advances = 45 - testValue(h, { skill: { id: 'marchandage' } });
  banc.setState({ party: [h], battle: null, journal: [], pendingCascade: null } as never);
  lesDesA(1, deDuVendeur, () => ouvrirMarchandage(get, banc.setState, { kind: 'billet', compagnie: get().compagnieDuGroupe, routeId: 'r', vehicule: 'diligence', depuis: 'A', titre: fixtureText('Billet') }, { label: fixtureText('Vendeur'), valeur: 50 }, get().party));
  const id = etapeCourante(get).id;
  get().jetForcerLaReussite('cascade', id);
  get().jetImposerLeResultat('cascade', 41, id); // dé CHOISI 41 sur cible 45 → DR NATUREL 0 : seul le plancher parle
  return etapeCourante(get).result!.sl;
}

describe('#1000 — plancher de la garantie (LDB 17 l.68) : jamais en dessous de DR 1', () => {
  it('vendeur au DR NÉGATIF : la réussite achetée garde DR 1 (le −3 ne la tire pas à 0)', () => {
    expect(marchandageForce(80), 'DR −3 → plancher 1, pas −2 ni le DR naturel 0').toBe(1);
  });

  it('vendeur au DR 0 : DR 1 (l’emporter d’au moins +1)', () => {
    expect(marchandageForce(50)).toBe(1);
  });

  it('vendeur au DR 3 : DR 4 (l’emporter d’au moins +1)', () => {
    expect(marchandageForce(20)).toBe(4);
  });
});
