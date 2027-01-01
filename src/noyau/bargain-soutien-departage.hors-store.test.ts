import { idsDeTest } from '../engine/idsDeTest.testkit';
import {
  acheterAuMarche, deDuMarchandeur, etapeCourante, jeterLeMarchandage, marchander, marchanderChezLeMarchand, marchanderEtLire, ouvrirLeMarchandageDeVente, validerLeMarchandage,
} from './cargaison.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { lesDesA } from './battleRng.testkit';
import { ouvrirMarchandage } from './inspectionDeLEtal';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { oppositionDeLEtape } from './jetDeLEtape';
import { estJete } from '../engine/tests';
import { garanti } from '../lib/garanti';
import type { CascadeStep } from './pendings/cascade';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { setRule } from '../engine/policy';
import { verserEnBourse } from './bourse.testkit';
import { sellChance, type PortProfile, drDesCampsALAchat } from '../engine/seaVoyage';
import { acheterALaHalle } from './marcheTerrestre/achat';
import { vendreALaHalle } from './marcheTerrestre/vente';
import { persistCarriersCargo } from './carriers';
import { createHero } from '../engine/character';
import { testValue } from '../engine/skills';
import type { Possession } from '../engine/possession';
import type { Combatant, SkillInstance } from '../engine/types';
import { cleDeBillet } from './worldMap';
import { refDeRegle } from '../engine/reglesChiffrees';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * DÉPARTAGE d'un Marchandage OPPOSÉ soutenu (LDB 12) — le Soutien est un MODIFICATEUR du Test
 * (l.189-190 : « Chaque Personnage qui apporte son soutien octroie un bonus de +10 au Test ») ; ce
 * qui départage à DR ÉGAL est la Compétence NUE (l.160 : « c'est le groupe avec la Compétence ou la
 * Caractéristique la plus élevée qui l'emporte »). La porte du seam POSE cette valeur nue dans
 * `step.base` (`rollSeam.buildMonoStep` → `skillBaseValue`, `LDB 09 l.17`), que l'opposition de cascade
 * oppose au jet figé du marchand (`resoudreOppositionDeCascade`).
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

function setSkill(c: Combatant, skillId: string, advances: number): void {
  const ex = c.skills.find((s) => s.id === skillId);
  if (ex) ex.advances = advances;
  else c.skills.push({ id: skillId, advances } as SkillInstance);
}

/** Cale la Compétence de `c` à EXACTEMENT `want` (les avances absorbent la Caractéristique du pregen). */
function tuneSkill(c: Combatant, skillId: string, want: number): void {
  setSkill(c, skillId, 0);
  setSkill(c, skillId, want - testValue(c, { skill: { id: skillId } }));
}

const scene = { id: 'scene-P', label: 'Port', dimensions: { w: 2, h: 2 }, layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }], entities: [], dialogues: [], triggers: [] } as never;
const PORT: PortProfile = { taille: 4, richesse: 4, production: [] } as PortProfile;
/** Un port qui demande le bois : la vente y porte un DR de relation au camp du groupe (MDG 81 l.82-90). */
const PORT_DEMANDEUR: PortProfile = { taille: 10, richesse: 4, production: [], demande: { 'bois-mer': 1 } } as PortProfile;

/** Port + navire + offre, avec un parti donné (bourse créditée pour l'achat). */
function setupPort(party: Combatant[]): void {
  seedBattleRng(1);
  set({
    party, scene,
    battle: null,
    worldMap: { id: 'm', nom: 'x', places: [{ id: 'P', label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'scene-P' }, port: PORT }], routes: [] },
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 40, basePriceGold: 10 }], lastVoyageMilles: 0 },
    port: { placeId: 'P', label: 'Port', port: structuredClone(PORT), offers: [{ cargoId: 'bois-mer', label: 'Bois', enc: 40, basePrice: 10, surplus: false }] },
    journal: [],
    pendingCascade: null,
  } as never);
  if (party.length) verserEnBourse(get, set, party[0].id, { gold: 5000, silver: 0, brass: 0 });
}

/** Meneur à `nue` en Marchandage + un soutien éligible (≥ 1 Augmentation, LDB 12 l.195) plus faible. */
function pairAvecSoutien(nue = 45): { leader: Combatant; helper: Combatant } {
  const [leader, helper] = tousLesHerosDeScenario(idsDeTest);
  tuneSkill(leader, 'marchandage', nue);
  tuneSkill(helper, 'marchandage', 20);
  return { leader, helper };
}

/** Le Marchandage de cargaison courant joué au dé `d100` du marchandeur, la vente conclue ; rend la variation du prix. */
const marchandeEtLit = (d100: number): number | null => marchanderEtLire(get, () => banc.reprendreLesEnAttente(), d100);

describe('Marchandage PORTUAIRE soutenu : le Soutien ne départage pas (LDB 12 l.160 / l.189-190)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('CÂBLAGE : la porte du seam pose la Compétence NUE en `step.base`, le Soutien en ligne de mod', () => {
    const { leader, helper } = pairAvecSoutien();
    setupPort([leader, helper]);
    acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 20);
    const step = marchander(get);
    expect(step.kind).toBe('port-achat-marchandage');
    expect(step.base).toBe(45); // Niveau de Compétence NU (LDB 09 l.17) — la grandeur du départage (l.160)
    expect(step.mods?.[0]).toMatchObject({ ref: refDeRegle('soutien'), value: 10 }); // 1 soutien éligible (l.189-190)
    expect(step.target).toBe(55); // …compris dans la CIBLE, là où le RAW le met
  });

  it('ACHAT, DR égal, le DR de vendeur au camp du commerçant : la Compétence NUE du meneur (40) perd contre la sienne — surcoût', () => {
    const { leader, helper } = pairAvecSoutien(40);
    setupPort([leader, helper]);
    lesDesA(1, 1, () => acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 20));
    const etape = marchander(get);
    expect(etape.meta?.opposed?.aT.base).toBeGreaterThan(40);
    expect(marchandeEtLit(deDuMarchandeur(etape, 0, { marchand: drDesCampsALAchat(true, false).drDuVendeur }))).toBeGreaterThan(0);
  });

  it('ACHAT d’une cargaison en Surplus : le DR va au camp de l’acheteur (MDG 81 l.35)', () => {
    const { leader, helper } = pairAvecSoutien(40);
    setupPort([leader, helper]);
    const port = get().port!;
    set({ port: { ...port, offers: port.offers.map((o) => ({ ...o, surplus: true })) } });
    lesDesA(1, 1, () => acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', 20));
    const { drDuVendeur, drDeLAcheteur } = drDesCampsALAchat(true, true);
    expect(marchander(get).meta).toMatchObject({ drDuVendeur, drDeLAcheteur, opposed: { bonusSL: drDeLAcheteur } });
    expect(drDeLAcheteur).toBeGreaterThan(0);
  });

  it('VENTE, DR égal, le DR de relation au camp du groupe : la Compétence NUE du vendeur PJ (45) l’emporte sur celle de l’acheteur — le prix MONTE', () => {
    const { leader, helper } = pairAvecSoutien(45);
    setupPort([leader, helper]);
    const dr = sellChance(PORT_DEMANDEUR, 'bois-mer', 0).drDuVendeur;
    expect(dr).not.toBe(0);
    set({ port: { ...get().port!, port: structuredClone(PORT_DEMANDEUR) }, worldMap: { ...get().worldMap!, places: [{ ...get().worldMap!.places[0], port: PORT_DEMANDEUR }] } });
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    const etape = ouvrirLeMarchandageDeVente(get, () => banc.reprendreLesEnAttente(), 1, 1);
    expect(etape.kind).toBe('port-vente-marchandage');
    expect(etape.meta?.opposed?.aT.base).toBeLessThan(45);
    expect(marchandeEtLit(deDuMarchandeur(etape, 0, { groupe: dr }))).toBeGreaterThan(0);
  });
});

// ── Marché TERRESTRE (MSRC 40 l.124-128 / l.130-156) : même départage ───────────────────────────

const LAND_CARRIER = 'convoi-test';
const convoiPossession = (ownerId: string): Possession =>
  ({ uid: LAND_CARRIER, ownerId, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] }) as Possession;

/** Marché terrestre ouvert, un convoi porteur, un meneur à `nue` en Marchandage + 2 soutiens éligibles. */
function setupLand(nue: number): Combatant {
  const mk = (id: string, fel: number): Combatant => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'marchand', label: id, seed: 11, id });
    h.characteristics = { ...h.characteristics, Fel: fel } as Combatant['characteristics'];
    return h;
  };
  const leader = mk('meneur', 30);
  tuneSkill(leader, 'marchandage', nue);
  const helpers = [mk('soutien-1', 20), mk('soutien-2', 20)];
  for (const h of helpers) setSkill(h, 'marchandage', 1); // LDB 12 l.195
  set({
    party: [leader, ...helpers], scene, battle: null, vessel: null,
    worldMap: null, possessions: [convoiPossession(leader.id)],
    landMarket: {
      placeId: 'L', label: 'Grünburg', market: { taille: 10, richesse: 4, produits: [] },
      offers: [{ id: 'vin-eau-de-vie', cargoId: 'vin-eau-de-vie', label: 'Vin', enc: 40, basePrice: 10, wine: false }],
    },
    journal: [],
    pendingCascade: null,
  } as never);
  verserEnBourse(get, set, leader.id, { gold: 5000, silver: 0, brass: 0 });
  return leader;
}

/** La Compétence NUE du meneur, sous celle du marchand (dés à 7 : 44) quand sa valeur SOUTENUE la dépasse : la seule
 *  configuration où le critère de départage se voit. */
const NUE_TERRESTRE = 40;

describe('Marchandage TERRESTRE soutenu : la Compétence nue départage (MSRC 40 l.124 ; LDB 12 l.160)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('ACHAT, DR égal : Compétence NUE sous celle du marchand → surcoût, alors que la valeur SOUTENUE la dépasse', () => {
    const leader = setupLand(NUE_TERRESTRE);
    lesDesA(7, 20, () => acheterALaHalle(get, set, LAND_CARRIER, 'vin-eau-de-vie', 40));
    const etape = marchander(get);
    expect(etape.kind).toBe('halle-achat-marchandage');
    const marchand = etape.meta!.opposed!.aT.base!;
    expect(NUE_TERRESTRE).toBeLessThan(marchand);
    expect(testValue(leader, { skill: { id: 'marchandage' } })).toBe(NUE_TERRESTRE);
    expect(etape.target).toBeGreaterThan(marchand);
    expect(marchandeEtLit(deDuMarchandeur(etape))).toBeGreaterThan(0);
  });

  it('VENTE, DR égal : Compétence NUE sous celle de l’acheteur → le prix BAISSE', () => {
    setupLand(NUE_TERRESTRE);
    set(persistCarriersCargo(get(), [{ carrierId: LAND_CARRIER, cargo: [{ uid: 'lot-2', cargoId: 'vin-eau-de-vie', enc: 40, basePriceGold: 10 }] }]));
    vendreALaHalle(get, set, 'lot-2');
    const etape = ouvrirLeMarchandageDeVente(get, () => banc.reprendreLesEnAttente(), 7, 20);
    expect(etape.kind).toBe('halle-vente-marchandage');
    expect(NUE_TERRESTRE).toBeLessThan(etape.meta!.opposed!.aT.base!);
    expect(marchandeEtLit(deDuMarchandeur(etape))).toBeLessThan(0);
  });
});

// ── Marchand AMBULANT et billet (LDB 59 l.43 ; EDO 09 l.67) : l'étape de Marchandage de la cascade ─────────────

/** L'armurier ambulant (Marchandage 45) ouvert sur un groupe donné. */
function setupAmbulant(party: Combatant[]): void {
  const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
  sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } } as never);
  set({ party, scene: sc, merchant: null, merchantStocks: {}, journal: [], pendingCascade: null } as never);
  get().ouvrirLeMarchand('pnj');
}

describe('Marchandage AMBULANT soutenu : le Soutien ne départage pas (LDB 12 l.160 / l.189-190)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('CÂBLAGE : l’étape pose la Compétence NUE du jeteur en `step.base`, le Soutien en ligne de mod, le marchand à sa valeur nue', () => {
    const { leader, helper } = pairAvecSoutien(40);
    setupAmbulant([leader, helper]);
    const etape = marchanderChezLeMarchand(get, 'achat', 20);
    expect(etape.kind).toBe('marchand-marchandage');
    expect(etape.actorId).toBe(leader.id);
    expect(etape.base).toBe(40);
    expect(etape.mods?.[0]).toMatchObject({ ref: refDeRegle('soutien'), value: 10 });
    expect(etape.target).toBe(50);
    expect(etape.meta?.opposed?.aT.base).toBe(45); // armurier.bargainSkill
  });

  it('DR égal : la Compétence NUE (40) perd contre le marchand (45), la valeur SOUTENUE (50) ne vole pas la victoire — la visite ne porte aucune remise', () => {
    const { leader, helper } = pairAvecSoutien(40);
    setupAmbulant([leader, helper]);
    const etape = marchanderChezLeMarchand(get, 'achat', 20);
    expect(validerLeMarchandage(get, () => banc.reprendreLesEnAttente(), deDuMarchandeur(etape))).not.toContainEqual(expect.objectContaining({ sorte: 'fait' }));
    expect(get().merchant!.bargainBuy).toMatchObject({ won: false });
  });
});

/** Ne pas marchander, ou refuser le marché après le dé : une seule tentative par vendeur. CRB 028 l.182 ; LDB 59 l.43 */
describe('Marchandage AMBULANT : « Annuler » avant le dé, « Refuser le marché » après (CRB 028 l.182)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('« Annuler » avant le dé n’écrit rien : la visite reste sans issue ni verrou, et se marchande encore', () => {
    const { leader, helper } = pairAvecSoutien(40);
    setupAmbulant([leader, helper]);
    marchanderChezLeMarchand(get, 'achat', 20);
    get().jetAnnuler('cascade');
    banc.reprendreLesEnAttente();
    expect(get().pendingCascade).toBeNull();
    const m = get().merchant!;
    expect([m.bargainBuy ?? null, m.bargainSell ?? null, m.bargainLocked]).toEqual([null, null, false]);
    expect(marchanderChezLeMarchand(get, 'achat', 20).kind).toBe('marchand-marchandage');
  });

  it('« Refuser le marché » après le dé consomme la tentative : le côté effacé, la visite verrouillée', () => {
    const { leader, helper } = pairAvecSoutien(40);
    setupAmbulant([leader, helper]);
    marchanderChezLeMarchand(get, 'achat', 20);
    const etape = jeterLeMarchandage(get, 5);
    get().jetRegler('cascade', 'issue', 'refuser', etape.id);
    banc.reprendreLesEnAttente();
    expect(get().pendingCascade).toBeNull();
    expect(get().merchant).toMatchObject({ bargainBuy: null, bargainLocked: true });
  });
});

/** Au `5e`, à DR égaux et même issue, l'égalité va à qui a lancé le jet : le groupe qui marchande, jamais le jet figé du
 *  marchand (`OpposedFreeze.defenderMustWin`). CRB 024 l.83 ; LDB 59 l.43 */
describe('Marchandage AMBULANT au cœur 5e : l’égalité d’issues revient au groupe (CRB 024 l.83)', () => {
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() }); setRule('test-bandes-auto', 'off'); });

  /** Le Marchandage d'achat ouvert chez l'armurier (Marchandage 45, jet figé au 20 : DR +2, réussi), meneur à 40 aidé. */
  function marchandageAu5e(): void {
    const { leader, helper } = pairAvecSoutien(40);
    setupAmbulant([leader, helper]);
    marchanderChezLeMarchand(get, 'achat', 20);
  }
  const opposition = (etape: CascadeStep) => oppositionDeLEtape(etape, garanti(estJete(etape.result) ? etape.result : undefined, etape.id, 'jet du Marchandage'));

  it('DR égaux, deux réussites : le groupe l’emporte par l’initiative, la visite porte la remise', () => {
    marchandageAu5e();
    const opp = garanti(opposition(jeterLeMarchandage(get, 25)), 'marchandage', 'opposition');
    expect([opp.attacker.sl, opp.attacker.success]).toEqual([opp.defender.sl, opp.defender.success]);
    expect(opp).toMatchObject({ winner: 'defenseur', decidedBy: 'initiateur' });
    validerLeMarchandage(get, () => banc.reprendreLesEnAttente());
    expect(get().merchant!.bargainBuy).toMatchObject({ won: true });
  });
});

describe('C1 — les joueurs retiennent les marchandeurs du billet : le plus fort jette, les autres soutiennent (LDB 12 l.189, l.195)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  /** Aldric (Marchandage 45) et Greta (Marchandage 30, une Augmentation) devant le vendeur d'un billet ; rend l'étape. */
  function aldricEtGreta() {
    const [aldric, greta] = tousLesHerosDeScenario(idsDeTest);
    tuneSkill(aldric, 'marchandage', 45);
    tuneSkill(greta, 'marchandage', 30);
    expect(greta.skills.find((x) => x.id === 'marchandage')!.advances).toBeGreaterThan(0);
    set({ party: [aldric, greta], scene, battle: null, journal: [], pendingCascade: null } as never);
    ouvrirMarchandage(get, set, { kind: 'billet', compagnie: get().compagnieDuGroupe, routeId: 'r', vehicule: 'diligence', depuis: 'A', titre: fixtureText('Billet') }, { label: fixtureText('Vendeur'), valeur: 40 }, get().party);
    return { aldric, greta, etape: () => etapeCourante(get) };
  }

  it('les deux retenus : Aldric jette, à +10 de Soutien', () => {
    const { aldric, greta, etape } = aldricEtGreta();
    get().jetRegler('cascade', 'participants', [aldric.id, greta.id], etape().id);
    expect(etape()).toMatchObject({ actorId: aldric.id, base: 45, target: 55, support: { ids: [greta.id], bonus: 10 } });
  });

  it('« Refuser le marché » consomme la tentative : le billet garde son prix plein, sans rabais (EDO 09 l.67 ; CRB 028 l.182)', () => {
    const { etape } = aldricEtGreta();
    jeterLeMarchandage(get, 5);
    get().jetRegler('cascade', 'issue', 'refuser', etape().id);
    banc.reprendreLesEnAttente();
    expect(get().pendingCascade).toBeNull();
    expect(get().compagnies.find((c) => c.id === get().compagnieDuGroupe)?.marchandagesDeBillet?.[cleDeBillet('r', 'diligence', 'A')]).toEqual({ won: false, drNet: 0, negotiator: false });
  });

  it('Greta retenue seule : elle jette, sans Soutien', () => {
    const { greta, etape } = aldricEtGreta();
    get().jetRegler('cascade', 'participants', [greta.id], etape().id);
    expect(etape()).toMatchObject({ actorId: greta.id, base: 30, target: 30 });
    expect(etape().support?.ids ?? []).toEqual([]);
  });
});
