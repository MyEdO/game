import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { acheterAuMarche, deDuMarchandeur, marchander, poserLeDeDuMarchandeur } from './cargaison.testkit';
import { lesDesA } from './battleRng.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { setRule } from '../engine/policy';
import { verserEnBourse } from './bourse.testkit';
import type { PortProfile } from '../engine/seaVoyage';
import { acheterALaHalle } from './marcheTerrestre/achat';
import { testValue, skillBaseValue } from '../engine/skills';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Possession } from '../engine/possession';
import type { Combatant, SkillInstance } from '../engine/types';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * DÉPARTAGE d'un Marchandage OPPOSÉ sous ÉTAT (LDB 12 l.160, verbatim `12 - Tests.md` l.160 : « Si les
 * deux participants obtiennent le même DR, c'est le groupe avec la Compétence ou la Caractéristique la
 * plus élevée qui l'emporte »). La pénalité d'État (−10 d'Empoisonné, LDB 16, `etats.json`) est un
 * MODIFICATEUR : elle abaisse la CIBLE du Test, jamais la Compétence. Un héros Empoisonné dont la
 * Compétence dépasse celle du marchand doit donc l'emporter à DR égal — c'est ce que la base FONDUE
 * (`testValue`) volait au port et au marché terrestre.
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const NUE = 45; // Niveau de Compétence en Marchandage (LDB 09 l.17)
const ETAT = -10; // pénalité d'Empoisonné aux Tests (LDB 16, `etats.json` passive testMod)

function setSkill(c: Combatant, skillId: string, advances: number): void {
  const ex = c.skills.find((s) => s.id === skillId);
  if (ex) ex.advances = advances;
  else c.skills.push({ id: skillId, advances } as SkillInstance);
}

/** Cale le Niveau de Compétence NU de `c` à EXACTEMENT `want`, puis l'Empoisonne. */
function marchandeurEmpoisonne(c: Combatant): Combatant {
  setSkill(c, 'marchandage', 0);
  setSkill(c, 'marchandage', NUE - skillBaseValue(c, { skill: { id: 'marchandage' } }));
  poserLEtat(c, COND.empoisonne, 1, catalogueDuProcessus(), { auteur: null });
  return c;
}

const scene = { id: 'scene-P', label: 'Port', dimensions: { w: 2, h: 2 }, layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }], entities: [], dialogues: [], triggers: [] } as never;
const PORT: PortProfile = { taille: 4, richesse: 4, production: [] } as PortProfile;
const LOT_ENC = 40;

/** Port + navire + offre ; le lot est acheté EN ENTIER (aucun +DR de lot partiel, MDG 81 l.33-35). */
function setupPort(party: Combatant[]): void {
  set({
    party, scene,
    battle: null,
    worldMap: { id: 'm', nom: 'x', places: [{ id: 'P', label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'scene-P' }, port: PORT }], routes: [] },
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [], lastVoyageMilles: 0 },
    port: { placeId: 'P', label: 'Port', port: structuredClone(PORT), offers: [{ cargoId: 'bois-mer', label: 'Bois', enc: LOT_ENC, basePrice: 10, surplus: false }] },
    journal: [],
    pendingCascade: null,
  } as never);
  verserEnBourse(get, set, party[0].id, { gold: 5000, silver: 0, brass: 0 });
}

/** Le Marchandage de cargaison courant, le marchand à une Compétence STRICTEMENT entre la valeur de Test Empoisonnée
 *  (`NUE + ETAT`) et la Compétence NUE — la seule fenêtre où le critère de départage se voit —, joué au dé qui égalise
 *  les DR (le héros RÉUSSIT), puis validé ; rend la ligne qui le dit. */
function departageEtLit(): number | null {
  const etape = marchander(get);
  const marchand = etape.meta!.opposed!.aT.base!;
  expect(marchand).toBeGreaterThan(NUE + ETAT); // la valeur de Test EMPOISONNÉE perdrait (le piège)
  expect(marchand).toBeLessThan(NUE); // …la Compétence NUE, elle, l'emporte (l.160)
  const de = deDuMarchandeur(etape);
  expect(de).toBeLessThanOrEqual(etape.target!);
  poserLeDeDuMarchandeur(get, de);
  get().jetValider('cascade');
  return get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'prix' ? [e.fait.valeur] : []))[0] ?? null;
}

describe('#1153 L2 — PORT : l’État ne se fond plus dans la grandeur du départage (LDB 12 l.160)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('la porte du seam pose la Compétence NUE en `base` et laisse l’État dans la CIBLE', () => {
    const [leader] = tousLesHerosDeScenario(idsDeTest);
    marchandeurEmpoisonne(leader);
    setupPort([leader]);
    seedBattleRng(1);
    acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', LOT_ENC);
    const step = marchander(get);
    expect(testValue(leader, { skill: { id: 'marchandage' } })).toBe(NUE + ETAT); // l'État pèse sur la valeur de Test…
    expect(step.base).toBe(NUE); // …mais PAS sur la Compétence (LDB 09 l.17)
    expect(step.target).toBe(NUE + ETAT); // CIBLE INVARIANTE : elle reste la valeur de Test fondue
  });

  it('ACHAT, DR égal : le marchandeur Empoisonné l’emporte par sa Compétence — remise, jamais surcoût', () => {
    const [leader] = tousLesHerosDeScenario(idsDeTest);
    marchandeurEmpoisonne(leader);
    setupPort([leader]);
    lesDesA(1, 20, () => acheterAuMarche(get, 'port', 'navire-1', 'bois-mer', LOT_ENC));
    expect(departageEtLit()).toBeLessThan(0);
  });
});

// ── Marché TERRESTRE (MSRC 40 l.124-128) : même départage ─────────────────────────────────────

const LAND_CARRIER = 'convoi-test';
const convoiPossession = (ownerId: string): Possession =>
  ({ uid: LAND_CARRIER, ownerId, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] }) as Possession;

function setupLand(): Combatant {
  const [leader] = tousLesHerosDeScenario(idsDeTest);
  marchandeurEmpoisonne(leader);
  set({
    party: [leader], scene, battle: null, vessel: null,
    worldMap: null, possessions: [convoiPossession(leader.id)],
    landMarket: {
      placeId: 'L', label: 'Grünburg', market: { taille: 10, richesse: 4, produits: [] },
      offers: [{ id: 'vin-eau-de-vie', cargoId: 'vin-eau-de-vie', label: 'Vin', enc: LOT_ENC, basePrice: 10, wine: false }],
    },
    journal: [],
    pendingCascade: null,
  } as never);
  verserEnBourse(get, set, leader.id, { gold: 5000, silver: 0, brass: 0 });
  return leader;
}

describe('#1153 L2 — MARCHÉ TERRESTRE : l’État ne se fond plus dans la grandeur du départage', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  it('ACHAT, DR égal : le marchandeur Empoisonné l’emporte par sa Compétence — remise, jamais surcoût', () => {
    const leader = setupLand();
    expect(testValue(leader, { skill: { id: 'marchandage' } })).toBe(NUE + ETAT);
    expect(skillBaseValue(leader, { skill: { id: 'marchandage' } })).toBe(NUE);
    lesDesA(4, 20, () => acheterALaHalle(get, set, LAND_CARRIER, 'vin-eau-de-vie', LOT_ENC));
    expect(departageEtLit()).toBeLessThan(0);
  });
});
