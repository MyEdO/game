import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { acheterAuMarche, deDuMarchandeur, marchander, marchanderEtLire, ouvrirLeMarchandageDeVente } from './cargaison.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascadeDifferee } from './cascade.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { setRule } from '../engine/policy';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { sellChance, type PortProfile } from '../engine/seaVoyage';
import type { Combatant, SkillInstance } from '../engine/types';
import { entreeDeRefus } from '../engine/journal';
import { refusPersonneNePeutTenter } from '../engine/skills';
import { MARCHANDAGE } from '../engine/bargain';
import { toMoney } from '../engine/money';
import { withBourseMoney } from '../engine/bourse';
import { faitsDe } from '../engine/faits';
import { moralDeTest } from '../engine/moralDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });

/**
 * VENTE au port (le choix `vendre`, dernier reliquat #275/#274) — la chaîne Ragot → acheteur →
 * Marchandage est une CASCADE (`openRoll` par étape, enchaînée via `chainStep`,
 * `noyau/portFlow.ts`). Chaque test isole une branche via un `PortProfile`/parti CONTRÔLÉ (jamais un
 * `ouvrirLePort` aléatoire) pour un déterminisme lisible.
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** Joue la cascade de vente jusqu'à sa clôture, chaque étape comme le joueur (la conclusion à son défaut, « Conclure »),
 *  l'enchaînement différé rejoué entre deux étapes. */
async function drain(): Promise<void> {
  draineCascadeDifferee(get, () => banc.avancer(0), 30);
}

function setSkill(c: Combatant, skillId: string, advances: number): void {
  const ex = c.skills.find((s) => s.id === skillId);
  if (ex) ex.advances = advances;
  else c.skills.push({ id: skillId, advances } as SkillInstance);
}

const scene = { id: 'scene-P', label: 'Port', dimensions: { w: 2, h: 2 }, layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }], entities: [], dialogues: [], triggers: [] } as never;

function setup(port: PortProfile, party: Combatant[], enc = 40): void {
  seedBattleRng(1);
  set({
    party, scene,
    battle: null,
    worldMap: { id: 'm', nom: 'x', places: [{ id: 'P', label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'scene-P' }, port }], routes: [] },
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc, basePriceGold: 10 }], lastVoyageMilles: 0 },
    port: { placeId: 'P', label: 'Port', port: structuredClone(port), offers: [] },
    journal: [],
    pendingCascade: null,
  } as never);
}

describe('la vente de cargaison au port — cascade Ragot → acheteur → Marchandage (#275/#274)', () => {
  // Bandes automatiques du d100 (LDB 12 l.28 : 01-05 auto-succès / 96-00 auto-échec) OFF pour ces tests :
  // les cibles construites (0 ou ≥ 100) doivent trancher SEULES, sans les 10 % de rolls « forcés ».
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('port producteur (Ragot requis), groupe VIDE → refus IMMÉDIAT (aucun candidat au Ragot), aucun jet', () => {
    setup({ taille: 4, richesse: 4, production: ['bois-mer'] }, []);
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    expect(get().pendingCascade).toBeNull();
    expect(get().journal).toEqual([entreeDeRefus(refusPersonneNePeutTenter({ skill: { id: 'ragot' } }))]);
    expect(get().vessel!.cargo).toHaveLength(1); // rien vendu
  });

  it('port producteur, Ragot raté → aucune recherche d’acheteur ne suit : le lot reste à la cale, la rangée seule dit l’échec (MDG 81 l.59-65)', async () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    setSkill(hero, 'ragot', 0);
    setup({ taille: 4, richesse: 4, production: ['bois-mer'] }, [hero]);
    imposerLesD100(99); // le Ragot rate ; une recherche d'acheteur enchaînée tirerait ensuite 1 et vendrait
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    await drain();
    expect(get().pendingCascade).toBeNull();
    expect(get().vessel!.cargo).toEqual([{ uid: 'lot-1', cargoId: 'bois-mer', enc: 40, basePriceGold: 10 }]);
    expect(get().journal).toEqual([]);
  });

  it('port SANS relation au bien (gossip nul), acheteur GARANTI (Taille énorme → cible ≥ 100), groupe INCONSCIENT (aucun marchandeur) → vente conclue au prix d’offre', async () => {
    // relation 'sansProduction' (bois absent de production/surplus) : gossip=null, cible=(taille+demande)×10.
    // Aucun marchandeur : nul ne peut tenter le Test (LDB 09 l.30). MDG 81 l.78
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    poserLEtat(hero, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    setup({ taille: 10, richesse: 4, production: [] }, [hero]);
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    await drain();
    expect(get().pendingCascade).toBeNull();
    expect(get().vessel!.cargo).toHaveLength(0); // lot ENTIER vendu
    expect(faitsDe(get().journal).some((f) => f.genre === 'argent' && f.valeur > 0)).toBe(true); // revenu conclu (> 0)
    expect(get().journal, 'personne ne peut marchander : le refus le dit').toContainEqual(entreeDeRefus(refusPersonneNePeutTenter(MARCHANDAGE)));
  });

  it('port SANS relation au bien, cible d’acheteur NULLE (Taille 0) → aucun marchand intéressé : cargaison intacte, la rangée seule le dit', async () => {
    setup({ taille: 0, richesse: 1, production: [] }, [tousLesHerosDeScenario(idsDeTest)[0]], 40);
    seedBattleRng(2);
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    await drain();
    expect(get().pendingCascade).toBeNull();
    expect(get().vessel!.cargo).toHaveLength(1);
    expect(get().journal).toEqual([]);
  });

  it('1ʳᵉ recherche d’acheteur ratée (d100 > nombre visé), la 2ᵉ sur la moitié du lot au MÊME nombre visé trouve preneur (MDG 81 l.55)', async () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    setup({ taille: 5, richesse: 1, production: [] }, [hero]); // nombre visé 50 (MDG 81 l.55)
    imposerLesD100(51, 50);
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    await drain();
    expect(get().pendingCascade).toBeNull();
    expect(faitsDe(get().journal).flatMap((f) => (f.genre === 'chargement' ? [f.valeur] : []))).toEqual([-20]);
    expect(get().vessel!.cargo).toEqual([{ uid: 'lot-1', cargoId: 'bois-mer', enc: 20, basePriceGold: 10 }]); // moitié vendue
  });

  it('port SANS relation au bien, marchandeur compétent (skill 90) → Marchandage joué, gain crédité et journalisé', async () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    setSkill(hero, 'marchandage', 90);
    setup({ taille: 10, richesse: 4, production: [] }, [hero]);
    const before = partyMoneyTotal(get).gold;
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    await drain();
    expect(get().pendingCascade).toBeNull();
    expect(get().vessel!.cargo).toHaveLength(0);
    expect(partyMoneyTotal(get).gold).toBeGreaterThan(before);
    expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'prix')).toHaveLength(1);
  });

  it('déterminisme seedé conservé : rejouer la MÊME graine + même parti produit le MÊME gain (byte-identique)', async () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    setSkill(hero, 'marchandage', 90);
    setup({ taille: 10, richesse: 4, production: [] }, [hero]);
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    await drain();
    const gainA = partyMoneyTotal(get).gold;

    const hero2 = tousLesHerosDeScenario(idsDeTest)[0];
    setSkill(hero2, 'marchandage', 90);
    setup({ taille: 10, richesse: 4, production: [] }, [hero2]);
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    await drain();
    const gainB = partyMoneyTotal(get).gold;

    expect(gainB).toBe(gainA);
  });
});

/**
 * ACHAT au port (le choix `acheter`, #266) — le Marchandage d'achat est SURFACÉ par la même cascade
 * `openRoll` (jet de héros) que la vente, jamais résolu en silence. Chaque test contrôle l'offre + le parti.
 */
function setupBuy(party: Combatant[], offerEnc = 20, basePrice = 10): void {
  seedBattleRng(1);
  const port = { taille: 4, richesse: 4, production: [] as string[] } as PortProfile;
  set({
    party, scene,
    battle: null,
    worldMap: { id: 'm', nom: 'x', places: [{ id: 'P', label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'scene-P' }, port }], routes: [] },
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [], lastVoyageMilles: 0 },
    port: { placeId: 'P', label: 'Port', port: structuredClone(port), offers: [{ cargoId: 'bois-mer', label: 'Bois', enc: offerEnc, basePrice, surplus: false }] },
    journal: [],
    pendingCascade: null,
  } as never);
  if (party.length) verserEnBourse(get, set, party[0].id, { gold: 5000, silver: 0, brass: 0 }); // bourse du groupe (SOCLE POSSESSIONS #531)
}

describe('l’achat de cargaison au port — Marchandage d’achat SURFACÉ par cascade openRoll (#266)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('groupe VIDE / sans bourse → refusé AVANT tout jet : la bourse ne couvre pas le prix plancher (MDG 81 l.29)', () => {
    // Sans marchandeur, le plancher est le prix plein : 10 Enc × 10 CO. Aucune bourse → refus du devis.
    setupBuy([]);
    acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 10);
    expect(get().pendingCascade).toBeNull(); // aucun Test de Marchandage ouvert
    expect(get().vessel!.cargo).toHaveLength(0);
    expect(get().refus?.raison).toEqual({ motif: 'bourseInsuffisante', cout: toMoney({ gold: 100 }) });
  });

  it('avec un marchandeur, le refus dit que son prix est celui du meilleur Marchandage, sous l’estimation (MDG 81 l.29)', () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    setSkill(hero, 'marchandage', 90);
    setupBuy([hero]);
    set({ party: get().party.map((h) => withBourseMoney(h, toMoney({}), idsDeTest)) });
    acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 10);
    const raison = get().refus?.raison;
    expect(raison?.motif).toBe('bourseSousPlancher');
    expect(raison && 'plancher' in raison && raison.plancher.gold).toBeLessThan(100);
  });

  it('marchandeur présent → le Marchandage OUVRE une cascade (jet SURFACÉ, jamais silencieux)', () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    setSkill(hero, 'marchandage', 90);
    setupBuy([hero]);
    acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 10);
    // Le Marchandage doit se résoudre dans la modale AVANT tout embarquement : cale intacte, cascade ouverte.
    expect(get().pendingCascade).not.toBeNull();
    expect(get().vessel!.cargo).toHaveLength(0);
  });

  it('marchandeur compétent (skill 90) → Marchandage joué, cargaison embarquée, remise journalisée', async () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    setSkill(hero, 'marchandage', 90);
    setupBuy([hero]);
    const before = partyMoneyTotal(get).gold;
    acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 10);
    await drain();
    expect(get().pendingCascade).toBeNull();
    expect(get().vessel!.cargo).toHaveLength(1);
    expect(partyMoneyTotal(get).gold).toBeLessThan(before);
    expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'prix')).toHaveLength(1);
  });

  it('déterminisme seedé : rejouer la MÊME graine + même parti produit le MÊME coût', async () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    setSkill(hero, 'marchandage', 90);
    setupBuy([hero]);
    acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 10);
    await drain();
    const spentA = 5000 - partyMoneyTotal(get).gold;

    const hero2 = tousLesHerosDeScenario(idsDeTest)[0];
    setSkill(hero2, 'marchandage', 90);
    setupBuy([hero2]);
    acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 10);
    await drain();
    const spentB = 5000 - partyMoneyTotal(get).gold;

    expect(spentB).toBe(spentA);
  });
});

/** Le Marchandage de cargaison courant joué au dé `d100` du marchandeur, la vente conclue ; rend la variation du prix. */
const marchandeEtLit = (d100: number): number | null => marchanderEtLire(get, () => banc.reprendreLesEnAttente(), d100);

describe('Marchandage portuaire et Négociateur (MDG 81 l.29/78 → LDB 59 l.43, LDB 10 l.814 ; arbitrage #2547)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('achat : PJ Négociateur gagnant de 6 DR ou plus → remise de 30 %', () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    hero.talents = [...hero.talents, { talentId: 'negociateur', times: 1 }];
    setSkill(hero, 'marchandage', 90);
    setupBuy([hero]);
    lesDesA(1, 95, () => acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 20));
    expect(marchandeEtLit(deDuMarchandeur(marchander(get), 6))).toBe(-30);
  });

  it('vente : l’acheteur Négociateur l’emporte de moins de 6 DR → le prix d’offre baisse de 20 %', () => {
    const hero = tousLesHerosDeScenario(idsDeTest)[0];
    const port = { taille: 10, richesse: 4, production: [] } as PortProfile;
    setup(port, [hero]);
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    const etape = ouvrirLeMarchandageDeVente(get, () => banc.reprendreLesEnAttente(), 10, 40);
    expect(etape.meta?.merchantNegotiator).toBe(true);
    expect(marchandeEtLit(deDuMarchandeur(etape, -1, { groupe: sellChance(port, 'bois-mer', 0).drDuVendeur }))).toBe(-20);
  });
});
