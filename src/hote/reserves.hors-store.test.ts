/**
 * Les réserves de Points à l'écran, par le champ qu'elles écrivent (`reserve/<champ>`) : sur le jet du testeur d'un Test,
 * celles qu'il y dépense (`Jet.reserves`), et sur sa fiche, toutes, le Destin en tête. LDB 17 l.23-24, l.29-32,
 * l.57-68 ; CRB 025 l.30-32 ; CRB 116 l.35
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { runFlow } from '../noyau/effets/effets';
import { testFlow } from '../noyau/monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { zonesDeLEcran } from './ecran/ensemble';
import { t } from '../i18n';
import type { Element } from './elements';
import { idDuTest } from '../noyau/testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Un héros aux cinq champs de réserve posés, de l'édition `progression` ; sous un Test de Dextérité. */
function sousUnTest(progression?: '5e') {
  const h = combattantDeTest({ id: 'h', label: 'h', camp: 'groupe', fate: 3, fortune: 2, resilience: 4, resolve: 1, fortuneDeBase: 3, ...(progression ? { progression } : {}) });
  banc.setState({ battle: null, pendingCascade: null, party: [h] });
  runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
  const etat = banc.getState();
  return zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), { fiche: { porteur: h.id } }, null, []);
}

const lues = (puces: readonly Element[] | undefined) =>
  (puces ?? []).flatMap((p) => (p.type === 'puce' && p.id.startsWith('reserve/') ? [[p.id, p.libelle, p.valeur, p.icone ?? null]] : []));
const jetDuTesteur = (z: ReturnType<typeof sousUnTest>) => z['fenetre.corps'].find((e) => e.type === 'jet' && e.combattant === 'h');

const CHANCE = ['reserve/fortune', t('ecran.fiche.chance'), '2', 'interface/etoile'];
const DESTIN = ['reserve/fate', t('ecran.destin'), '3', 'ressource/destin'];
const RESILIENCE = ['reserve/resilience', t('ecran.fiche.resilience'), '4', 'ressource/resilience'];
const DETERMINATION = ['reserve/resolve', t('ecran.fiche.determination'), '1', 'melee/poing'];

describe('les réserves que le testeur dépense sur son Test, et celles de sa fiche', () => {
  it('en 4e, la Chance, la Résilience et la Détermination sur le Test ; le Destin en tête de la fiche', () => {
    const z = sousUnTest();
    const jet = jetDuTesteur(z);
    expect(jet?.type === 'jet' && lues(jet.reserves)).toEqual([CHANCE, RESILIENCE, DETERMINATION]);
    expect(lues(z['fiche.porteur'][0]?.elements)).toEqual([DESTIN, CHANCE, RESILIENCE, DETERMINATION]);
  });

  it('au survol, l’influence du jet dit la dépense qu’elle joue et ce qu’elle coûte (MyEdO/game#6888)', () => {
    sousUnTest();
    banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
    const etat = banc.getState();
    const z = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
    const couts = z['fenetre.gestes'].flatMap((e) => ('apercu' in e && e.apercu?.lignes ? [e.apercu.lignes.map((l) => l.valeur).join()] : []));
    expect(couts).toContain(t('ecran.jet.cout.point', { reserve: t('ecran.fiche.chance') }));
  });

  it('en 5e, la Chance et le Destin, que le modèle lit pour la Résilience, sur le Test comme sur la fiche', () => {
    const z = sousUnTest('5e');
    const jet = jetDuTesteur(z);
    expect(jet?.type === 'jet' && lues(jet.reserves)).toEqual([CHANCE, DESTIN]);
    expect(lues(z['fiche.porteur'][0]?.elements)).toEqual([DESTIN, CHANCE]);
  });
});
