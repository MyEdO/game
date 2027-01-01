/**
 * Tarifs de SERVICE (LDB 66 l.12-14) ≠ objets possédables : hors de `INSTANCIABLE_PAR_ID`
 * (`data/schemas/grammaire/sousListes.ts`), donc hors du stock marchand (`trappingsInstanciables`) et
 * refusés au `curated` d'un archétype (`defs/commerce/merchants.ts`), tout en restant au catalogue.
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { trappings, trappingsInstanciables, findTrappingById, MERCHANT_ARCHETYPES } from '../data';
import { dansLaSousListe } from '../data/schemas/grammaire/lectures-d-ids';
import { INSTANCIABLE_PAR_ID } from '../data/schemas/grammaire/sousListes';
import { schema as merchantsSchema } from '../data/schemas/defs/commerce/merchants';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const horsDeLaVue = () => trappings.filter((t) => !dansLaSousListe(INSTANCIABLE_PAR_ID, t)).map((t) => t.id);

const hero = (): Combatant =>
  combattantDeTest({ id: 'h', label: 'H', items: [], characteristics: { sociabilite: 35 }, skills: [], wounds: blessuresDeBase(10), conditions: [], weapons: [] });

const sceneWithTaverniere = () => {
  const sc = emptyScene('scene-test', 4, 4);
  sc.id = 'm';
  sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'taverniere' }, settlement: 'village' } });
  return sc;
};

describe('trappings service (LDB 66 l.12-14) — au catalogue, hors de la vue', () => {
  it('le catalogue porte des tarifs de service, tous hors de `trappingsInstanciables`', () => {
    expect(horsDeLaVue().length).toBeGreaterThan(0);
    const vue = new Set(trappingsInstanciables().map((t) => t.id));
    expect(horsDeLaVue().filter((id) => vue.has(id))).toEqual([]);
  });

  it('repas-auberge reste un objet ordinaire (Enc 0, RAW le classe avec les boissons, pas « – »)', () => {
    expect(dansLaSousListe(INSTANCIABLE_PAR_ID, findTrappingById('repas-auberge')!)).toBe(true);
  });
});

describe('stock marchand — lit la vue', () => {
  beforeEach(() => { banc.setState({ party: [hero()], scene: null, merchant: null, merchantStocks: {} }); });

  it('la Tavernière ne met JAMAIS en stock une entrée hors de la vue', () => {
    banc.setState({ scene: sceneWithTaverniere() });
    banc.getState().ouvrirLeMarchand('pnj');
    const stock = banc.getState().merchant!.stock;
    expect(stock.length).toBeGreaterThan(0);
    for (const id of horsDeLaVue()) expect(stock.some((l) => l.id === id), id).toBe(false);
  });

  it('repas-auberge (objet) reste au curated de la Tavernière', () => {
    expect(entreeDe('merchants', 'taverniere', catalogueDuProcessus())?.curated).toContain('repas-auberge');
  });
});

describe('curated — `refs(\'trapping\', { sousListe: INSTANCIABLE_PAR_ID })`, refusé au parse (`defs/commerce/merchants.ts`)', () => {
  it('un archétype dont curated nomme un tarif de service est refusé par le schéma de merchants.json', () => {
    const [service] = horsDeLaVue();
    const doc = structuredClone(MERCHANT_ARCHETYPES).map((m) =>
      m.id === 'taverniere' ? { ...m, curated: [...(m.curated ?? []), service] } : m,
    );
    const r = parserSousCatalogue(merchantsSchema, doc, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.message)).toContain(
      `« ${service} » porte le marqueur « service » : cette référence l'exclut du catalogue des objets (trappings.json).`,
    );
    expect(parserSousCatalogue(merchantsSchema, MERCHANT_ARCHETYPES, catalogueDuProcessus()).success, 'le registre réel passe').toBe(true);
  });
});
