/** Remaniement du contremaître : un objet et ses Atouts à composer, un Test de Ragot, les trois tables de la mission tirées
 *  à la porte, puis la mission, son objet et sa Blessure critique. AA 85 l.5, l.50-60 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { bancDeLInterlude, confirmerLeTestDuFlow, pratiquer, type Composee } from './interlude.testkit';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { faitsDe } from '../engine/faits';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import { toMoney } from '../engine/money';
import { resolveStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { redigerLEntree } from '../hote/journal';
import { testOuvert } from './testDeScene.testkit';

const ACTIVITE = 'remaniement-contremaitre';
const TABLES = ['contremaitre-lieu', 'contremaitre-objectif', 'contremaitre-personnalite'];

let avant: boolean;
beforeEach(() => { avant = desFixes(); setDesFixes(true); });
afterEach(() => { setDesFixes(avant); });

/** Pratique l'Activité sur `c`, Ragot réussi, puis la mission réussie ou ratée ; chaque dé de table est posé à `de`. */
function missionJouee(c: Composee, reussie: boolean, de: number) {
  const { banc, id } = bancDeLInterlude('soldat');
  const { getState: get } = banc;
  const j0 = get().journal.length;
  pratiquer(get, id, ACTIVITE, c);
  confirmerLeTestDuFlow(banc, true, 1);
  const etapes = new Map<string, { table?: string; mod?: number }>();
  for (let i = 0; i < 20 && (testOuvert(get()) || get().pendingCascade); i++) {
    const cascade = get().pendingCascade;
    const etape = cascade?.participants[cascade.cursor];
    if (testOuvert(get())) { confirmerLeTestDuFlow(banc, reussie, reussie ? 1 : -1); continue; }
    if (etape) etapes.set(etape.id, { table: etape.table?.tableId, mod: etape.table?.mod });
    avanceEtapeCascade(get, (e) => (e.table && !e.table.result ? de : undefined));
  }
  const heros = get().party.find((h) => h.id === id)!;
  return { banc, id, heros, entrees: get().journal.slice(j0), etapes: [...etapes.values()] };
}

describe('Remaniement du contremaître — l’objet à composer (AA 85 l.54)', () => {
  it('l’objet se choisit au commerce, sous les seuls Atouts d’objet', () => {
    const { banc, id } = bancDeLInterlude('soldat');
    banc.actions.fenetreChoisir('interlude', 'activite', ACTIVITE, id);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, id)).toEqual({ motif: 'choixAFaire', choix: 'ouvrage' });
    banc.actions.fenetreChoisir('interlude', 'ouvrage', 'dague', id);
    const valeurs = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ajouterLaQualite', id).valeurs!.map((v) => v.valeur);
    expect(valeurs).toContain('solide');
    expect(valeurs, 'un Défaut ne se vise pas').not.toContain('laid');
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, id)).toBeNull();
  });

  it('vingt couronnes au plus, Atouts compris : le plastron à 10 CO passe à un Atout, pas à deux', () => {
    const { banc, id } = bancDeLInterlude('soldat');
    const choisir = (axe: 'activite' | 'ouvrage' | 'ajouterLaQualite', v: string) => banc.actions.fenetreChoisir('interlude', axe, v, id);
    choisir('activite', ACTIVITE); choisir('ouvrage', 'plastron'); choisir('ajouterLaQualite', 'solide');
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, id)).toBeNull();
    choisir('ajouterLaQualite', 'pratique');
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, id)).toEqual({ motif: 'objetAuDelaDuPlafond', cout: toMoney({ gold: 40 }), plafond: toMoney({ gold: 20 }) });
    banc.recomposer(catalogueDuBanc({ 'remaniement-plafond': 40 }));
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, id), 'la limite que le réglage lève').toBeNull();
  });
});

describe('Remaniement du contremaître — la mission (AA 85 l.54-58)', () => {
  it('un Ragot raté n’ouvre rien', () => {
    const { banc, id } = bancDeLInterlude('soldat');
    const { getState: get } = banc;
    pratiquer(get, id, ACTIVITE, { ouvrage: 'dague' });
    expect(testOuvert(get())).toMatchObject({ actorId: id, sujet: { skill: { id: 'ragot' } }, difficulty: 'intermediaire' });
    const objets = get().party[0].items!.length;
    confirmerLeTestDuFlow(banc, false, -1);
    expect([testOuvert(get()), get().pendingCascade, get().party[0].items!.length, get().party[0].criticalWounds ?? 0]).toEqual([null, null, objets, 0]);
  });

  it('Ragot réussi : les trois tables se tirent, puis la mission se teste au Corps à corps Complexe', () => {
    const { banc, id } = bancDeLInterlude('soldat');
    const { getState: get } = banc;
    const j0 = get().journal.length;
    pratiquer(get, id, ACTIVITE, { ouvrage: 'dague' });
    confirmerLeTestDuFlow(banc, true, 1);
    let tirages = 0;
    for (; get().pendingCascade && !testOuvert(get()); tirages++) avanceEtapeCascade(get, () => 40);
    expect(tirages, 'aucun Test tant qu’un dé de la mission reste à tirer').toBe(3);
    const rangees = get().journal.slice(j0).flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'rangeeCommune' && 'id' in e.cible ? [e.cible.id] : []));
    expect(rangees.map((r, i) => findEffectTableById(TABLES[i], catalogueDuProcessus()).entries.some((e) => 'id' in e && e.id === r)), 'une rangée de chaque table').toEqual([true, true, true]);
    expect(testOuvert(get())).toMatchObject({
      actorId: id, difficulty: 'complexe', sujet: { skill: { id: 'corps-a-corps' } },
    });
    const { stake } = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(resolveStake(stake!, catalogueDuProcessus()).text).toContain('Mission réussie : ');
  });

  it.each([
    ['réussie, −20', true, -20],
    ['ratée, plus le prix de l’objet (2 CO)', false, 2],
  ] as const)('mission %s : l’objet, puis une Blessure critique à la Localisation tirée, sans Déviation', (_cas, reussie, severite) => {
    const { heros, id, entrees, etapes } = missionJouee({ ouvrage: 'dague', qualites: ['solide'] }, reussie, 30);
    expect(heros.items!.filter((i) => i.trappingId === 'dague' && i.qualities?.some((q) => q.id === 'solide'))).toHaveLength(1);
    expect(faitsDe(entrees).filter((f) => f.genre === 'possession').map((f) => [f.cible, f.valeur])).toEqual([[id, 1]]);
    expect(heros.criticalWounds).toBe(1);
    expect(etapes.filter((e) => e.table)).toEqual([{ table: 'localisation-humanoide', mod: undefined }, { table: 'criticals-bras', mod: severite }]);
    expect(entrees.map((e) => redigerLEntree(e)).filter((l) => l?.endsWith('..')), 'une phrase ne finit qu’une fois').toEqual([]);
  });

  it('un Atout pris deux fois se paie deux fois et se reçoit deux fois (LDB 60 l.11, l.30-32)', () => {
    const { heros, etapes } = missionJouee({ ouvrage: 'dague', qualites: ['solide', 'solide'] }, false, 30);
    expect(heros.items!.filter((i) => i.trappingId === 'dague' && i.qualities.length).map((i) => i.qualities)).toEqual([[{ id: 'solide', value: 2 }]]);
    expect(etapes.filter((e) => e.table).pop()).toEqual({ table: 'criticals-bras', mod: 3 });
  });
});
