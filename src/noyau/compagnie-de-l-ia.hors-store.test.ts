/**
 * UNE COMPAGNIE DE L'IA PROGRESSE PAR LES VERBES DU JOUEUR (MyEdO/game#5214, DoD du design v3) : créée sous un profil
 * (`creerLaCompagnie(label, profil)`), elle joue un tour par période que le temps fait passer (`avancerLeTemps`) ; elle
 * recrute par budget et par plan, chaque membre suit la variante de plan que son profil désigne (`planDe`), achète au lieu
 * par l'étal de l'échoppe où elle se tient, le groupe ailleurs, et dépense ses PX par ce plan.
 *
 * Carte, scènes, échoppe et article DÉCLARÉS par le banc du plan (`delegationDuPlan.testkit.ts`) ; la variante de plan et
 * l'objet hors de prix DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ARTICLE, DECLARES, ETAL, ouvrirLeBancDuPlan } from './delegationDuPlan.testkit';
import { bus, EVT } from './bus';
import { avecLaPosition, effectifDeLaCompagnie } from './compagnies';
import { planDe } from './monde/planDuNiveau';
import { jouerPourLIA } from './piloteDeCascade';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import type { ProfilDeCompagnie, RecrueDuProfil } from './profilsDeCompagnie';
import type { Combatant } from '../engine/types';
import type { Id } from '../data/schemas/grammaire/ref';

const PERIODE = 60;
/** Une variante du plan de soldat : l'objet hors de prix, puis l'article de l'échoppe, au niveau 1. */
const VARIANTE = 'plan-de-compagnie';
const HORS_DE_PRIX = 'objet-hors-de-prix';
const source = { book: 'livre-de-base', page: 291 };
const CATALOGUE = catalogueAvec({
  ...DECLARES,
  'trappings.json': [...DECLARES['trappings.json'], {
    type: 'trappings', id: HORS_DE_PRIX, label: 'Objet hors de prix', accord: 'masculin', categorie: 'trapping', subType: null, qualities: [],
    availability: 'exotique', price: { gold: 100_000, silver: 0, brass: 0 }, source,
  }],
  'plans-de-carriere.json': [...DECLARES['plans-de-carriere.json'], {
    id: VARIANTE, type: 'plans-de-carriere', label: 'Plan de compagnie', maison: 'plan de test', carriere: { id: 'soldat' },
    talents: {}, skills: {}, characteristics: { 1: ['endurance'], 2: ['endurance'] }, equipement: { 1: [{ id: HORS_DE_PRIX }, { id: ARTICLE }] },
  }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

const recrue: RecrueDuProfil = {
  carriere: 'soldat', espece: 'humains-reiklander', plan: VARIANTE as Id<'planDeCarriere'>, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } },
};
const PROFIL: ProfilDeCompagnie = { effectif: 2, recrues: [recrue, recrue], periode: PERIODE, recompense: { bareme: 'seance/bonne' } };

const unites = (h: Combatant) => (h.items ?? []).filter((i) => i.trappingId === ARTICLE).length;
const endurance = (h: Combatant) => h.charAdvances?.endurance ?? 0;

describe('une compagnie de l’IA sur trois périodes (MyEdO/game#5214)', () => {
  it('recrute par budget et par plan, achète l’objet de sa variante à l’étal de son lieu et dépense ses PX par son plan', () => {
    const { banc } = ouvrirLeBancDuPlan(0, false);
    const g = banc.getState;
    banc.recomposer(CATALOGUE);
    banc.setState({ profilsDeCompagnie: { pillards: PROFIL } });
    g().creerLaCompagnie('Bande', 'pillards');
    const id = g().compagnies[g().compagnies.length - 1].id;
    banc.setState((s) => avecLaPosition(s, { lieu: lieuDeTest('hameau') }));
    const membres = () => effectifDeLaCompagnie(g(), id);
    const enStock = () => g().merchantStocks[ETAL]?.stock.find((l) => l.id === ARTICLE)?.qty ?? 0;
    /** À chaque ouverture de l'étal, avant tout achat : la bourse de chaque membre qui n'en a pas encore, et le stock de
     *  l'article que l'étal tire à sa première ouverture. */
    const bourseAvantLAchat = new Map<string, number>();
    let tire: number | undefined;
    const stop = banc.subscribe((s, p) => {
      if (s.merchant?.entityId !== ETAL || p.merchant) return;
      tire ??= s.merchant.stock.find((l) => l.id === ARTICLE)?.qty;
      for (const h of effectifDeLaCompagnie(s, id)) if (!bourseAvantLAchat.has(h.id)) bourseAvantLAchat.set(h.id, toBrass(bourseOf(h)));
    });

    const tirages: unknown[] = [];
    const sansEcoute = bus.on(EVT.LIGNE_AU_JOURNAL, ({ entree: e }) => { if (e.sorte === 'tirages') tirages.push([e.qui, e.entrees.length >= 20, e.ailleurs]); });
    g().avancerLeTemps(PERIODE);
    sansEcoute();
    const [a] = membres();
    expect([membres().map((h) => [h.career, h.planDeCarriere, planDe(h)?.id])], 'A engagé sous la variante, qu’il suit').toEqual([[['soldat', VARIANTE, VARIANTE]]]);
    expect([unites(a), g().merchant], 'l’article acheté à l’étal, refermé ; l’objet hors de prix sauté').toEqual([1, null]);
    expect(tire, 'l’étal tiré au premier tour').toBeGreaterThan(1);
    expect(enStock(), 'le stock de l’étal s’épuise de 1').toBe(tire! - 1);
    expect(toBrass(bourseOf(a)), 'la bourse de A paie').toBeLessThan(bourseAvantLAchat.get(a.id)!);
    const enduranceDeA = endurance(a);
    expect(tirages, 'les levées de A, une seule entrée, loin du groupe (MyEdO/game#7529)').toEqual([[a.label, true, true]]);

    g().avancerLeTemps(2 * PERIODE);
    stop();
    const [a3, b] = membres();
    expect(membres().map((h) => [h.career, planDe(h)?.id, unites(h)])).toEqual([['soldat', VARIANTE, 1], ['soldat', VARIANTE, 1]]);
    expect(enStock(), 'B achète au même étal').toBe(tire! - 2);
    expect(toBrass(bourseOf(b))).toBeLessThan(bourseAvantLAchat.get(b.id)!);
    expect([endurance(a3) > enduranceDeA, endurance(b) > 0], 'chacun dépense ses PX par son plan').toEqual([true, true]);
  });

  it('le geste du pilote ne tient que les verbes du joueur, sans écrivain d’état', () => {
    const { banc } = ouvrirLeBancDuPlan(0, false);
    const refus = jouerPourLIA(banc.getState, 'a1', (actions) => {
      // @ts-expect-error — `ActionsDuNoyau` ne porte aucun `set` : le pilote n'écrit que par les verbes du joueur.
      expect(actions.set).toBeUndefined();
    });
    expect(refus).toBeNull();
  });
});
