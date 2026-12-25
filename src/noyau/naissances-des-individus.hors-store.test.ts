/**
 * LES NAISSANCES HORS D'UNE SCÈNE (#7589) : le rival d'un Test opposé, la bête acquise. Dés fixés éteints, rien ne
 * s'ouvre et la fiche est celle de la graine ; allumés, la face posée est celle de la fiche. LDB 77 l.109 ; LDB 12 l.160
 */
import { describe, expect, it } from 'vitest';
import { ACTIVITIES } from '../data';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade } from './cascade.testkit';
import { applyEffects, runFlow } from './combatEffects';
import { horsBataille } from './coupHorsBataille.testkit';
import { laBeteHorsRencontre, ficheDeLaBete, refusDesFigurants, refusDuFigurant } from './monde/spawn';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { livrerLUnite } from './merchantFlow';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { mountProfileById } from '../engine/mountTravel';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { flowFromEffects } from './monde/flow';
import { validateScene } from './validateScene';
import type { WorldMap } from './worldMap';
import { testScene } from '../scenes/test-fixture';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import type { Effect, FlowDeScene as Flow } from '../data/schemas/defs-scenes/effets';
import type { CascadeStep } from './pendings';

type Bete = Possession & { nature: 'bete' };

/** Joue `corps` sur `banc` ouvert, dés fixés allumés. */
const aDesFixes = <T>(banc: Banc, corps: (banc: Banc) => T): T => {
  const avant = desFixes();
  setDesFixes(true);
  try { return corps(banc); } finally { setDesFixes(avant); }
};
const enAttente = (banc: Banc): CascadeStep | undefined => {
  const c = banc.getState().pendingCascade;
  return c?.participants[c.cursor];
};
const autreFace = (x: CascadeStep): number => (x.de!.forcedRoll === 1 ? 2 : x.de!.forcedRoll! - 1);
/** Fait tomber les dés de naissance en attente, chacun à la face que rend `face`, celle de la graine sans elle. */
const naitre = (banc: Banc, face: (x: CascadeStep) => number | undefined = () => undefined): number => {
  let n = 0;
  for (let x = enAttente(banc); x?.kind === 'naissance'; x = enAttente(banc)) { n++; const pose = face(x); avanceEtapeCascade(banc.getState, () => pose); }
  return n;
};
const specs = (c: Combatant, id: string) => c.skills.filter((s) => s.id === id).map((s) => s.spec);
const tirages = (banc: Banc) => banc.getState().journal.flatMap((e) => (e.sorte === 'tirages' ? [e] : []));
const derniers = (banc: Banc) => tirages(banc).slice(-1)[0];

describe('le rival d’un Test opposé', () => {
  const RIEN: Flow = { kind: 'sequence', etapes: [] };
  type Rival = 'homme-du-guet' | 'patrouilleur-rural';
  const opposer = (rival: Rival): Flow => ({
    kind: 'sequence', etapes: [
      { kind: 'test', test: { skill: { id: 'discretion', spec: 'urbain' }, difficulty: 'intermediaire', stake: { authored: 'Ce que le guet met en jeu.' }, opposed: { attacker: 'initiative', adversaire: { id: rival } } }, reussite: RIEN, echec: RIEN },
      { kind: 'effet', effet: { type: 'setFlag', flag: 'apres', value: true } },
    ],
  });
  const table = (): Banc => horsBataille(testScene()).banc;
  const ouvrir = (banc: Banc, rival: Rival) => {
    seedBattleRng(5);
    runFlow(banc.getState, banc.setState, opposer(rival), 'Le guet');
    return banc;
  };
  const etat = (banc: Banc) => [banc.getState().pendingCascade?.purpose, banc.getState().pendingCascade?.participants.map((x) => x.kind), banc.getState().suspendedCascades.length];

  it.each([['homme-du-guet', 1], ['patrouilleur-rural', 2]] as const)('dés fixés éteints, %s : le Test s’ouvre d’emblée, ses dés dits loin du groupe', (rival, des) => {
    const banc = ouvrir(table(), rival);
    expect(etat(banc)).toEqual(['test', ['testOppose'], 0]);
    expect([derniers(banc).ailleurs, derniers(banc).entrees.length]).toEqual([true, des]);
    expect(banc.getState().flags?.apres ?? banc.getState().scene?.flags?.apres, 'la suite attend le Test').toBeFalsy();
    expect(enAttente(banc)?.meta?.apresSuite, 'la suite est au Test').toHaveLength(1);
  });

  it('allumés : son dé tombe d’abord, puis le Test, la suite de l’appelant après lui', () => aDesFixes(table(), (banc) => {
    ouvrir(banc, 'homme-du-guet');
    expect([enAttente(banc)?.kind, enAttente(banc)?.actorId]).toEqual(['naissance', undefined]);
    expect(naitre(banc, autreFace)).toBe(1);
    expect(etat(banc)).toEqual(['test', ['testOppose'], 0]);
    expect(enAttente(banc)?.meta?.apresSuite).toHaveLength(1);
    expect(derniers(banc).deFixe).toBe(true);
  }));

  it('allumés, la partie sauvée au dé et rechargée : le Test s’ouvre', () => aDesFixes(table(), (banc) => {
    ouvrir(banc, 'homme-du-guet');
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(naitre(banc, autreFace)).toBe(1);
    expect(etat(banc)).toEqual(['test', ['testOppose'], 0]);
  }));
});

describe('la bête acquise', () => {
  const bete = (banc: Banc, uid: string) => banc.getState().possessions.find((p) => p.uid === uid) as Bete;
  const enGraine = (p: Bete) => ficheDeLaBete(p, undefined, sourceDeLaGraine, catalogueDuProcessus()).skills;
  const partie = () => {
    const banc = ouvrirLeBanc();
    banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
    return banc;
  };
  const PORTES: Record<string, (banc: Banc) => string> = {
    'achat au marchand': (banc) => livrerLUnite(banc.getState, banc.setState, { kind: 'bete', id: 'destrier' } as never, banc.getState().party[0].id, 'test').uid,
    'don d’un Effet': (banc) => {
      applyEffects(banc.getState, banc.setState, [{ type: 'givePossession', nature: 'bete', ref: { id: 'destrier', type: 'creature' } } as Effect]);
      return banc.getState().possessions.slice(-1)[0].uid;
    },
  };

  it.each(Object.entries(PORTES))('%s, dés fixés éteints : la bête de la graine, ses faces gardées, rien ne s’ouvre', (_, acquerir) => {
    const banc = partie();
    const p = bete(banc, acquerir(banc));
    expect(banc.getState().pendingCascade).toBeNull();
    expect(Object.keys(p.faces ?? {})).toHaveLength(1);
    expect(laBeteHorsRencontre(p).skills).toEqual(enGraine(p));
  });

  it.each(Object.entries(PORTES))('%s, allumés : la face posée est celle de la bête, sauvegarde comprise', (_, acquerir) => aDesFixes(partie(), (banc) => {
    const uid = acquerir(banc);
    expect(naitre(banc, autreFace)).toBe(1);
    const p = bete(banc, uid);
    expect(specs(laBeteHorsRencontre(p), 'discretion')).not.toEqual(specs({ skills: enGraine(p) } as Combatant, 'discretion'));
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(bete(banc, uid)).toEqual(p);
  }));

  it('une bête écrite sans faces (scénario, sauvegarde) est celle de sa graine', () => {
    const p: Bete = { uid: 'pos-9', nature: 'bete', ref: { id: 'destrier' }, ownerId: 'h', location: { kind: 'avec-son-proprietaire' }, items: [] };
    expect(laBeteHorsRencontre(p).skills).toEqual(enGraine(p));
  });
});

describe('un figurant né sans dé', () => {
  const catalogue = catalogueDuProcessus();
  it('dont la fiche demande un dé est refusé à l’auteur, qui apprend quoi fixer', () => {
    expect(refusDesFigurants([{ effets: [{ op: 'summon', creature: { id: 'homme-du-guet' } }] }], catalogue)).toEqual([expect.stringMatching(/^Invocation → « .+ » laisse un tirage libre \(.*Discrétion.*\) : fixe-le/)]);
    expect(refusDesFigurants({ type: 'startPursuit', foes: [{ id: 'humain' }, { id: 'homme-du-guet' }] }, catalogue)).toHaveLength(1);
    expect(refusDesFigurants({ op: 'navireHostile', equipage: { id: 'homme-du-guet', nombre: 3 } }, catalogue)).toHaveLength(1);
    expect(refusDesFigurants({ op: 'summon', creature: { id: 'loup' } }, catalogue)).toEqual([]);
    expect(refusDesFigurants({ op: 'summon', creature: { id: 'loup' }, addTraits: [{ id: 'peur', plage: { min: 1, max: 2 } }] }, catalogue), 'le Trait ajouté').toHaveLength(1);
  });

  it('la validation d’une campagne le refuse, à la poursuite d’une scène comme au vendeur d’un billet', () => {
    const scene = testScene();
    scene.triggers = [...scene.triggers, { id: 'traque', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'startPursuit', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: 'homme-du-guet' }], encounter: { id: scene.encounters[0].id } }]) }];
    const [a, b] = [lieuDeTest('A'), lieuDeTest('B')];
    const carte: WorldMap = {
      id: 'm', label: 'Carte', places: [{ id: a, label: 'A', pos: { x: 0, y: 0 }, scene: { id: scene.id } }, { id: b, label: 'B', pos: { x: 9, y: 0 }, scene: { id: scene.id } }],
      routes: [{ id: 'r', a: { id: a }, b: { id: b }, km: 100, modes: ['diligence'], billets: { diligence: {
        prix: { exterieur: 48, interieur: 96 }, depuis: { id: a }, maison: 'test', marchandage: { presetId: 'vendeur', paliers: [{ seuil: 0, prix: { exterieur: 36, interieur: 72 } }] },
      } } }],
    };
    const narratif = { ...emptyNarratif(), presetsPnj: [{ id: 'vendeur', base: { id: 'homme-du-guet' }, profil: {} }] } as never;
    const refus = validateScene([scene], carte, narratif).filter(({ level, message }) => level === 'error' && message.includes('laisse un tirage libre'));
    expect(refus.map(({ scope, refId }) => [scope, refId])).toEqual([['worldMap', 'r'], ['trigger', 'traque']]);
  });

  it('n’existe nulle part dans la donnée : invocations, équipages hostiles, passants, adversaires de garde, bêtes d’attelage, profils standard d’espèce', () => {
    const adversaires = ACTIVITIES.flatMap((a) => (a.adversaires ?? []).map(({ id }) => id));
    const standards = profilsStandardDe(collectionDuCatalogue('species', catalogue));
    const attelages = collectionDuCatalogue('vehicles', catalogue).flatMap((v) => (v.travel?.draft ? mountProfileById(v.travel.draft.montureId, catalogue)?.creatureIds.slice(0, 1) ?? [] : []));
    expect([adversaires.length, attelages.length, standards.length].every((n) => n > 0)).toBe(true);
    expect([
      ...refusDesFigurants(Object.values(import.meta.glob('/src/data/*.json', { eager: true, import: 'default' })), catalogue),
      ...[...new Set([...adversaires, ...attelages, ...standards])].flatMap((ref) => refusDuFigurant('Figurant', { ref }, catalogue) ?? []),
    ]).toEqual([]);
  });
});
