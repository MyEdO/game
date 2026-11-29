/**
 * LE PRIX ET LA CORRUPTION PRÉVUS (#4574 lot 3, #4810) : la fenêtre de Corruption, celle du Marchandage et l'étape du
 * négoce de cargaison publient, tant qu'elles attendent leur validation, les faits que leur application rendra — un
 * seul résolveur au jet comme à l'application (`faitDuGainDeCorruption`, `variationDuMarchandage`, la décision du
 * négoce).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { applyEffects } from './combatEffects';
import { jetsEnVue, type ConsequenceEnVue } from './jetsEnVue';
import { createHero } from '../engine/character';
import { texteDuFait, type FaitDeCorruption } from '../engine/faits';
import { bargainBuyFactor } from '../engine/bargain';
import { sellGain } from './merchantFlow';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { emptyScene } from './monde/scene';
import { testValue } from '../engine/skills';
import { setRule } from '../engine/policy';
import { creditBourse, partyMoneyTotal, payFromGroup } from './bourseFlow';
import { acheterAuMarche, etapeCourante, ouvrirLeMarchandageDeVente, poserLeDeDuMarchandeur, prixEnVue } from './cargaison.testkit';
import { lesDesA } from './battleRng.testkit';
import { devisDAchatEnPort } from './portFlow';
import { devisDAchatDeCargaison } from './landMarketFlow';
import { persistCarriersCargo } from './carriers';
import { sellOfferPct } from '../engine/landCargo';
import { fromBrass, toBrass, toMoney } from '../engine/money';
import { offerPricePct, type PortProfile } from '../engine/seaVoyage';
import type { Jeu } from './etat';
import type { Combatant, ItemInstance, SkillInstance } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** Les conséquences que publient les rangées des jets en vue. */
const consequences = (): ConsequenceEnVue[] => jetsEnVue(get()).flatMap((j) => j.lignes.flatMap((l) => l.consequences ?? []));

describe('la fenêtre de Corruption prévoit le gain que sa validation applique (LDB 19 l.35)', () => {
  /** Sigmund, sans Talent tiré, ouvert sur une Exposition Mineure ratée (+1 Point). */
  function expositionRatee(sigmund: Partial<Combatant> = {}, battle?: Partial<NonNullable<Jeu['battle']>>): Combatant {
    const h = Object.assign(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Sigmund', id: 'h-sigmund', seed: 101, talentsRolled: false }), sigmund);
    set({ party: [h], journal: [], pendingCorruption: null, corruptionQueue: [], battle: battle ? { combatants: [h], ...battle } as Jeu['battle'] : null });
    applyEffects(get, set, [{ type: 'corruptionExposure', level: 'mineure', nature: 'physique', heroId: h.id }]);
    const pc = get().pendingCorruption;
    if (pc) set({ pendingCorruption: { ...pc, roll: 99, target: 30, sl: -7, success: false } });
    return h;
  }

  /** La conséquence prévue est celle du fait que la validation applique : sa ligne au journal, son total sur la fiche. */
  function valideEtCompare(h: Combatant, prevu: FaitDeCorruption): void {
    const avant = h.corruption ?? 0;
    get().jetValider('corruption');
    expect(get().journal.map((e) => e.texte), 'la ligne du fait prévu est celle que l’application journalise').toContain(texteDuFait(prevu, 'Sigmund'));
    expect(h.corruption ?? 0).toBe('total' in prevu ? prevu.total : avant);
  }

  it('un gain : la valeur et le total que `gainCorruption` applique', () => {
    const h = expositionRatee();
    const prevu: FaitDeCorruption = { genre: 'corruption', cible: h.id, camp: 'groupe', valeur: 1, total: 1 };
    expect(consequences()).toEqual([{ genre: 'corruption', valeur: 1, qui: h.id, ton: 'echec', detail: { total: 1 } }]);
    valideEtCompare(h, prevu);
  });

  it('sous la Protection de Phâ (LDB 48 l.393) : le gain écarté, prévu comme appliqué', () => {
    const h = expositionRatee({ pos: { x: 5, y: 5 } }, { zones: [{ label: 'Protection de Phâ', tiles: [{ x: 5, y: 5 }], rounds: 3, noCorruption: true }] as never });
    expect(consequences()).toEqual([{ genre: 'corruption', valeur: 0, qui: h.id, ton: 'reussite', detail: { contre: 'protection' } }]);
    valideEtCompare(h, { genre: 'corruption', cible: h.id, camp: 'groupe', valeur: 0, contre: 'protection' });
  });

  it('une Exposition repoussée ne prévoit rien, et la validation n’applique rien', () => {
    const h = expositionRatee();
    set({ pendingCorruption: { ...get().pendingCorruption!, roll: 5, target: 30, sl: 2, success: true } });
    expect(consequences()).toEqual([]);
    get().jetValider('corruption');
    expect(h.corruption ?? 0).toBe(0);
  });

  it('qui ne reçoit pas la Corruption (LDB 19 l.29, l.70) : rien de prévu, rien d’appliqué', () => {
    const h = expositionRatee();
    const sansRegles = { ...h, kind: 'ennemi', followsCharacterRules: false } as Combatant;
    set({ party: [sansRegles] });
    expect(consequences()).toEqual([]);
    get().jetValider('corruption');
    expect(sansRegles.corruption ?? 0).toBe(0);
    expect(get().journal.filter((l) => l.texte.includes('Corruption'))).toEqual([]);
  });
});

/** Meneur Négociateur à exactement 80 en Marchandage. */
function negociateur(): Combatant {
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.talents = [...h.talents.filter((t) => t.talentId !== 'negociateur'), { talentId: 'negociateur', times: 1 }];
  h.skills = h.skills.filter((s) => s.id !== 'marchandage');
  h.skills.push({ id: 'marchandage', advances: 0 } as SkillInstance);
  h.skills[h.skills.length - 1].advances = 80 - testValue(h, { skill: { id: 'marchandage' } });
  return h;
}

describe('la fenêtre du Marchandage prévoit le prix que sa validation fige (LDB 59 l.43, l.54 ; LDB 10 l.818)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  /** Ouvre l'armurier ambulant (Marchandage 45) et marchande `mode`, d100 imposés (joueur, marchand). */
  function marchander(mode: 'achat' | 'vente', joueur: number, marchand: number): Combatant {
    const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
    sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville' } } as never);
    const h = negociateur();
    set({ party: [h], scene: sc, merchant: null, merchantStocks: {}, journal: [], pendingCascade: null, pendingBargain: null } as never);
    get().ouvrirLeMarchand('pnj');
    get().fenetreChoisir('marchand', 'marchander', mode);
    imposerLesD100(joueur, marchand);
    get().jetLancer('marchandage');
    return h;
  }

  it('achat gagné : la remise prévue est le facteur que les prix du marchand lisent', () => {
    const h = marchander('achat', 70, 40);
    expect(consequences()).toEqual([{ genre: 'prix', valeur: -20, qui: h.id, ton: 'reussite', detail: { sens: 'achat' } }]);
    get().jetValider('marchandage');
    expect(bargainBuyFactor(get().merchant!.bargainBuy!)).toBe((100 - 20) / 100);
  });

  /** Le gain de vente que le marchand affiche (`sellGain`) pour un objet pré-valué à 1 CO, avant le Marchandage de vente
   *  `joueur` contre `marchand` puis après sa validation, et le prix que sa fenêtre prévoit entre les deux. */
  function venteMarchandee(joueur: number, marchand: number): { avant: number; apres: number; prevu: ConsequenceEnVue[] } {
    const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
    sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville' } } as never);
    const h = negociateur();
    const objet = { uid: 'piece-pre-valuee', label: 'Pièce pré-valuée', price: { gold: 1, silver: 0, brass: 0 } } as ItemInstance;
    h.items = [...(h.items ?? []), objet];
    set({ party: [h], scene: sc, merchant: null, merchantStocks: {}, journal: [], pendingCascade: null, pendingBargain: null } as never);
    get().ouvrirLeMarchand('pnj');
    const gain = () => toBrass(sellGain(objet, get().merchant!, objetDuNarratif(get().campaignNarratif)));
    const avant = gain();
    get().fenetreChoisir('marchand', 'marchander', 'vente');
    imposerLesD100(joueur, marchand);
    get().jetLancer('marchandage');
    const prevu = consequences();
    get().jetValider('marchandage');
    return { avant, apres: gain(), prevu };
  }

  it('vente gagnée de 6 DR par un Négociateur : le gain affiché varie du pourcent prévu', () => {
    const { avant, apres, prevu } = venteMarchandee(5, 95);
    expect(prevu).toEqual([{ genre: 'prix', valeur: 140, qui: get().party[0].id, ton: 'reussite', detail: { sens: 'vente' } }]);
    expect(apres / avant - 1).toBe(Number(prevu[0].valeur) / 100);
  });

  it('vente perdue : le gain affiché ne bouge pas, et rien n’est prévu', () => {
    const { avant, apres, prevu } = venteMarchandee(99, 5);
    expect(apres).toBe(avant);
    expect(prevu).toEqual([]);
  });

  it('achat perdu : aucune variation, aucune conséquence, le prix plein', () => {
    marchander('achat', 99, 5);
    expect(consequences()).toEqual([]);
    get().jetValider('marchandage');
    expect(bargainBuyFactor(get().merchant!.bargainBuy!)).toBe(1);
  });
});

describe('le négoce de cargaison prévoit le prix que sa validation applique (MSRC 13 l.127-131, l.158 ; MDG 15 l.335, l.385 ; LDB 59 l.43)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));
  const PORT: PortProfile = { taille: 10, richesse: 4, production: [] } as PortProfile;
  const scene = { id: 'scene-P', label: 'Port', dimensions: { w: 2, h: 2 }, layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }], entities: [], dialogues: [], triggers: [] };
  const CONVOI = 'convoi-test';

  function auPort(meneur: Combatant): void {
    seedBattleRng(1);
    set({
      party: [meneur], battle: null, journal: [], pendingCascade: null, scene,
      worldMap: { id: 'm', nom: 'x', places: [{ id: 'P', label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'scene-P' }, port: PORT }], routes: [] },
      vessel: { vehicleId: 'cogue', morale: { score: 75, lastMoraleWeek: 0, factors: [] }, cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 20, basePriceGold: 10 }], lastVoyageMilles: 0 },
      port: { placeId: 'P', label: 'Port', port: structuredClone(PORT), offers: [{ cargoId: 'bois-mer', label: 'Bois', enc: 40, basePrice: 10, surplus: false }] },
    } as never);
    creditBourse(get, set, meneur.id, { gold: 5000, silver: 0, brass: 0 });
  }

  function aLaHalle(meneur: Combatant): void {
    seedBattleRng(1);
    set({
      party: [meneur], battle: null, vessel: null, worldMap: null, journal: [], pendingCascade: null, scene, tradeRumours: [],
      possessions: [{ uid: CONVOI, ownerId: meneur.id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-le-groupe' }, items: [] }],
      landMarket: { placeId: 'L', label: 'Halle', market: { taille: 10, richesse: 4, produits: [] }, offers: [{ cargoId: 'vin-eau-de-vie', label: 'Vin', enc: 20, basePrice: 10, wine: false }] },
    } as never);
    set(persistCarriersCargo(get(), [{ carrierId: CONVOI, cargo: [{ uid: 'lot-2', cargoId: 'vin-eau-de-vie', enc: 20, basePriceGold: 10 }] }]));
    creditBourse(get, set, meneur.id, { gold: 5000, silver: 0, brass: 0 });
  }

  /** Valide l'étape du négoce par le geste du joueur, le jet du marchandeur posé à `d100` : le prix que la fenêtre
   *  publie avant la validation, les dés que la validation tire (aucun : l'opposition est figée à l'ouverture, le jet
   *  du marchandeur est posé) et ce que la bourse a varié. */
  function validerLeNegoce(genre: string, d100: number) {
    expect(etapeCourante(get).kind).toBe(genre);
    poserLeDeDuMarchandeur(get, d100);
    const prevus = prixEnVue(get);
    const avant = toBrass(partyMoneyTotal(get));
    const espion = vi.spyOn(battleRng(), 'int');
    get().jetValider('cascade');
    const desALaValidation = espion.mock.calls.length;
    espion.mockRestore();
    banc.reprendreLesEnAttente();
    return { prevus, desALaValidation, varie: toBrass(partyMoneyTotal(get)) - avant };
  }

  /** Le marchandeur l'emporte (dé 1 contre un marchand aux dés hauts) : un fait de prix du meneur, publié avant la
   *  validation, dans le sens du groupe ; la validation ne tire aucun dé. Rend la variation prévue. */
  function marchandeGagne(genre: string, meneur: Combatant, sens: 'achat' | 'vente') {
    const r = validerLeNegoce(genre, 1);
    expect(r.desALaValidation, 'la validation ne tire aucun dé').toBe(0);
    expect(r.prevus).toHaveLength(1);
    expect(r.prevus[0]).toMatchObject({ genre: 'prix', qui: meneur.id, detail: { sens } });
    const { valeur } = r.prevus[0];
    if (typeof valeur !== 'number') throw new Error('un prix prévu est un pourcentage signé');
    expect(Math.sign(valeur), 'le groupe l’emporte : le prix va dans son sens').toBe(sens === 'achat' ? -1 : 1);
    return { valeur, varie: r.varie };
  }

  it('port, achat d’un lot partiel : le prix payé est le prix affiché que le fait varie', () => {
    const meneur = negociateur();
    auPort(meneur);
    const affiche = devisDAchatEnPort(get(), 'vessel', 'bois-mer', 20).estimationGold;
    lesDesA(10, 100, () => expect(acheterAuMarche(get, 'port', 'vessel', 'bois-mer', 20)).toBeNull());
    const { valeur, varie } = marchandeGagne('port-achat-marchandage', meneur, 'achat');
    expect(-varie).toBe(toBrass(toMoney({ gold: Math.round(affiche * (1 + valeur / 100)) })));
  });

  it('port, vente : la recette est le prix d’offre que le fait varie', () => {
    const meneur = negociateur();
    auPort(meneur);
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    ouvrirLeMarchandageDeVente(get, () => banc.reprendreLesEnAttente(), 10, 100);
    const { valeur, varie } = marchandeGagne('port-vente-marchandage', meneur, 'vente');
    expect(varie).toBe(toBrass(toMoney({ gold: Math.round(20 * 10 * (offerPricePct(PORT, 'bois-mer') / 100) * (1 + valeur / 100)) })));
  });

  it('halle, achat d’un lot partiel : le prix payé est le prix affiché, majoré du lot partiel, que le fait varie', () => {
    const meneur = negociateur();
    aLaHalle(meneur);
    const devis = devisDAchatDeCargaison(get(), CONVOI, 'vin-eau-de-vie', 10);
    expect(devis.partiel).toBe(true);
    lesDesA(10, 100, () => expect(acheterAuMarche(get, 'marcheDeTerre', CONVOI, 'vin-eau-de-vie', 10)).toBeNull());
    const { valeur, varie } = marchandeGagne('halle-achat-marchandage', meneur, 'achat');
    expect(-varie).toBe(toBrass(toMoney({ gold: devis.estimationGold * (1 + valeur / 100) })));
  });

  it('halle, vente : la recette est la mise à prix que le fait varie', () => {
    const meneur = negociateur();
    aLaHalle(meneur);
    get().fenetreChoisir('marcheDeTerre', 'vendre', 'lot-2');
    ouvrirLeMarchandageDeVente(get, () => banc.reprendreLesEnAttente(), 10, 100);
    const { valeur, varie } = marchandeGagne('halle-vente-marchandage', meneur, 'vente');
    const miseAPrix = 20 * 10 * sellOfferPct(get().landMarket!.market) / 100;
    expect(varie).toBe(toBrass(toMoney({ gold: miseAPrix * (1 + valeur / 100) })));
  });

  /** La bourse ramenée entre le plancher et le prix affiché du devis `devis`, le marchand l'emporte (dés bas contre un
   *  dé 100) : la fenêtre ne prévoit rien, la validation ne tire aucun dé et n'applique rien. */
  function refusApresLeJet(devis: { plancherGold: number; estimationGold: number }, acheter: () => void, genre: string): void {
    payFromGroup(get, set, fromBrass(toBrass(partyMoneyTotal(get)) - toBrass(toMoney({ gold: (devis.plancherGold + devis.estimationGold) / 2 }))), { purpose: 'test' });
    lesDesA(1, 1, acheter);
    const r = validerLeNegoce(genre, 100);
    expect(r.prevus).toEqual([]);
    expect(r.desALaValidation).toBe(0);
    expect(r.varie).toBe(0);
  }

  it('port, bourse entre le plancher et le prix, Marchandage perdu : rien de prévu, rien d’appliqué', () => {
    auPort(negociateur());
    refusApresLeJet(devisDAchatEnPort(get(), 'vessel', 'bois-mer', 20), () => acheterAuMarche(get, 'port', 'vessel', 'bois-mer', 20), 'port-achat-marchandage');
    expect(get().port!.offers[0].enc).toBe(40);
  });

  it('halle, bourse entre le plancher et le prix, Marchandage perdu : rien de prévu, rien d’appliqué', () => {
    aLaHalle(negociateur());
    refusApresLeJet(devisDAchatDeCargaison(get(), CONVOI, 'vin-eau-de-vie', 20), () => acheterAuMarche(get, 'marcheDeTerre', CONVOI, 'vin-eau-de-vie', 20), 'halle-achat-marchandage');
    expect(get().landMarket!.offers[0].enc).toBe(20);
  });
});
