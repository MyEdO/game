/** Ce que la fenêtre dit d'un tirage que nul héros ne tient : la table du monde et son dé, l'arrivage d'un marché et ses
 *  prix. MyEdO/game#7160 */
import { COND } from '../engine/etatsNommes';
import { lotOuvert } from '../noyau/cargaison.testkit';
import { expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { seedBattleRng } from '../noyau/battleRng';
import { offresDuLot } from '../noyau/etalLotFlow';
import { startCascade } from '../noyau/cascade';
import { tableStep } from '../noyau/etapesATable';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { buildScene } from '../noyau/mapSpec';
import { t } from '../i18n';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreDuCombat } from './fenetreDeCombat';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import type { Element, Entite, Ligne } from './elements';

/** Le corps de la fenêtre du banc, tel que l'écran le reçoit et tel que la fenêtre du jet le dispose. */
function corps({ getState }: Banc): { recu: readonly Element[]; dispose: readonly Element[] } {
  const s = getState(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(s)!;
  const zones = zonesDeLEcran(s, p, fenetre, null, null, []);
  return { recu: zones['fenetre.corps'], dispose: fenetreDuCombat(s, p, fenetre, zones)['fenetre.corps'] };
}

it('la table que nul ne tire annonce son propre dé, puis dit qu’il est tiré, sans redire le titre de la fenêtre', () => {
  const banc = ouvrirLeBanc();
  const { getState, setState, actions } = banc;
  const label = t('mbf.facteurEnvironnemental');
  startCascade(getState, setState, { title: label, purpose: 'test', steps: [tableStep({
    id: 'alea', kind: 'bataille-alea', worldOwner: true, label, table: { tableId: 'bataille-alea' }, stake: { key: { dataset: 'combat', kind: 'bataille-alea' } },
  })!] });
  const table = () => corps(banc).dispose.find((e): e is Entite => e.type === 'entite' && e.id === 'table')!;
  const dit = () => (table().elements.find((e) => e.id === 'tirage/dit') as Ligne).texte;
  expect([table().nom, dit()]).toEqual(['', 'à tirer au d10']);
  actions.jetLancer('cascadeTirage');
  expect(dit()).toBe('tirée au d10');
});

it('la table que nul ne tire nomme le héros que chacune de ses conséquences atteint', () => {
  const banc = ouvrirLeBanc();
  const { getState, setState, actions } = banc;
  actions.fixerLeGroupe(tousLesHerosDeScenario(idsDeTest).slice(0, 2));
  const heros = getState().party;
  startCascade(getState, setState, { title: t('mbf.facteurEnvironnemental'), purpose: 'test', steps: [tableStep({
    id: 'alea', kind: 'bataille-alea', worldOwner: true, label: t('mbf.facteurEnvironnemental'), table: { tableId: 'bataille-alea' }, stake: { key: { dataset: 'combat', kind: 'bataille-alea' } },
  })!] });
  actions.jetLancer('cascadeTirage');
  setState({ pendingCascade: { ...getState().pendingCascade!, participants: getState().pendingCascade!.participants.map((x) => ({
    ...x, faits: heros.map((h) => ({ genre: 'etat' as const, cible: h.id, camp: 'groupe' as const, id: COND.extenue, valeur: 1 })),
  })) } });
  const texte = corps(banc).dispose.flatMap((e) => (e.type === 'entite' && e.id === 'table' ? e.elements : [])).find((e) => e.id === 'texte') as Ligne;
  expect(texte.texte.split('\n').slice(-2)).toEqual(heros.map((h) => `${h.label} · Exténué +1`));
});

/** Les prix du premier arrivage de la halle, graine après graine, où une cargaison ne vaut pas un compte rond de couronnes. */
function premierArrivageFractionnaire(): string[] {
  for (let graine = 1; graine <= 60; graine++) {
    const banc = ouvrirLeBanc();
    const { getState, actions } = banc;
    actions.fixerLeGroupe(tousLesHerosDeScenario(idsDeTest).slice(0, 1));
    actions.chargerLeProjet({
      scenes: [buildScene({ id: 'halle', label: 'Halle', desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] })], entryId: 'halle', projet: null,
      worldMap: { id: 'm', label: 'Duché', places: [{ id: lieuDeTest('L'), label: 'Halle', pos: { x: 0, y: 0 }, scene: { id: 'halle' }, taille: 4, richesse: 4, market: { produits: ['commerce-terre'] } }], routes: [] },
    });
    seedBattleRng(graine);
    actions.ouvrirLeMarche();
    if (!lotOuvert(getState()) || !offresDuLot(getState())?.some((o) => !Number.isInteger(o.basePrice))) continue;
    return corps(banc).recu.filter((e): e is Ligne => e.type === 'ligne' && e.id.startsWith('issue/')).map((e) => e.texte);
  }
  throw new Error('aucun arrivage à prix fractionnaire en soixante graines');
}

it('l’arrivage dit ses prix en couronnes, pistoles et sous, jamais en fraction de couronne', () => {
  const arrivages = premierArrivageFractionnaire();
  expect(arrivages.join(), 'une fraction en pistoles').toMatch(/\d\/\S/);
  expect(arrivages.filter((p) => /\d[.,]\d/.test(p))).toEqual([]);
});
