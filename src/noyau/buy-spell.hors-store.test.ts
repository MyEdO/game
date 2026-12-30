/**
 * Lot 7 — achat/apprentissage de sorts côté noyau : acheterLeSort (PX, Chaos → +1
 * Corruption), Effet d'éditeur learnSpell (sans PX), lecture au grimoire (NI ×2
 * dans l'étape d'incantation).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { effectiveSpellOf } from './combat/surincantation';
import {
  castingNumberOf,
  niSansFocalisation,
} from '../engine/magic';
import { carriedGrimoire } from '../engine/grimoire';
import { applyEffects } from './effets/effets';
import { herosDeScenario, groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { createHero } from '../engine/character';
import type { Combatant } from '../engine/types';
import { bibliothequeDe, collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { file as fichierDesSorts } from '../data/schemas/defs/magie/spells';
import { catalogueDu } from '../engine/catalogueDu';
import { talentMaxById } from '../engine/careerSlots';
import { nomDe } from '../engine/nom';
import { donneeDe } from '../engine/journal.testkit';
import { entreeDeRefus } from '../engine/journal';
import { faitDAcquis } from '../engine/faits';
import { incantationEnCours } from './etapeDIncantation';
import { poserLInventaire } from '../engine/items/pose';

type Sort = NonNullable<LivreDeTest['spells.json']>[number];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

beforeEach(() => {
  banc.setState({ battle: null, party: [], journal: [], pendingCascade: null });
  banc.getState().ensemencerLeTirage(41);
});

describe('acheterLeSort', () => {
  it('mémorise contre PX (Magie mineure) ; refuse sans PX suffisants', () => {
    const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 707, careerTalent: { id: 'magie-mineure' } }, banc.getState().catalogue);
    // Prémisse CONTRÔLÉE (indépendante du BFM réel du pré-tiré, #421 — les pré-tirés suivent
    // les règles de création, leur quota de sorts mineurs varie avec leur seed) : BFM 2,
    // et 2 sorts mineurs déjà connus (Fléchette, Choc) = ses BFM inclus au Talent. Le suivant est
    // PAYANT : « Jusqu'à BFM ×1 » (bande inclusive) = 50 PX (LDB 10 l.715).
    w.spells = ['flechette', 'choc'];
    w.characteristics['force-mentale'] = 25;
    w.xp = 60;
    banc.setState({ party: [w] as Combatant[] });
    banc.getState().acheterLeSort(w.id, 'drain');
    const after = banc.getState().party[0];
    expect(after.spells).toContain('drain'); // runtime = id de sort
    expect(after.xp).toBe(10);
    banc.getState().acheterLeSort(w.id, 'eblouissant'); // 3 connus → bande ×2 : 100 PX > 10 restants
    expect(banc.getState().party[0].spells).not.toContain('eblouissant');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'pxInsuffisantsDuHeros', qui: nomDe(w), cout: 100 });
  });

  it('Bénédictions du culte : 0 PX (incluses au Talent Béni)', () => {
    const p = herosDeScenario(idsDeTest, 'pretre');
    p.talents.push({ talentId: 'beni', spec: 'sigmar', times: 1 });
    p.xp = 0;
    banc.setState({ party: [p] as Combatant[] });
    banc.getState().acheterLeSort(p.id, 'benediction-de-puissance'); // Sigmar (LDB 41)
    expect(banc.getState().party[0].spells).toContain('benediction-de-puissance'); // id de sort
    expect(banc.getState().party[0].xp).toBe(0);
  });

  it('Béni de la Vieille Foi acheté : aucune Bénédiction d’office, six au choix à 0 PX, une septième avec Invocation (ADE3 53 l.13-15)', () => {
    const p = herosDeScenario(idsDeTest, 'pretre');
    p.careerSlotChoices = {};
    p.talents = [];
    p.spells = [];
    p.xp = 200;
    banc.setState({ party: [p] as Combatant[] });
    const culte = 'vieille-foi';
    const prieres = entreeDe('gods', culte, banc.getState().catalogue)!.blessings;
    const etat = () => { const h = banc.getState().party[0]; return [h.xp, h.spells]; };
    const acheter = (ids: readonly string[]) => ids.forEach((id) => banc.getState().acheterLeSort(p.id, id));
    banc.getState().acheterLeTalent(p.id, { id: 'beni', spec: culte });
    expect(etat()).toEqual([100, []]);
    expect(banc.getState().journal.map(donneeDe)).toContainEqual(faitDAcquis(p, { quoi: 'talent', talent: { id: 'beni', spec: culte }, sortsOfferts: 6 }, false));
    acheter(prieres.slice(0, 7));
    expect(etat()).toEqual([100, prieres.slice(0, 6)]);
    banc.setState({ party: [{ ...banc.getState().party[0], careerLevel: 2 }] });
    banc.getState().acheterLeTalent(p.id, { id: 'invocation', spec: culte });
    acheter(prieres.slice(6, 8));
    expect(etat()).toEqual([0, prieres.slice(0, 7)]);
  });

  it('Magie du Chaos : le Sort de la prise est inclus, le suivant coûte 100 PX et une prise de plus, +1 Corruption chacun (LDB 10 l.701-705)', () => {
    const w = herosDeScenario(idsDeTest, 'sorcier');
    w.talents.push({ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 });
    w.xp = 200;
    w.corruption = 0;
    banc.setState({ party: [w] as Combatant[] });
    const prises = () => banc.getState().party[0].talents.find((x) => x.talentId === 'magie-du-chaos')!.times;
    banc.getState().acheterLeSort(w.id, 'trahison-de-tzeentch');
    expect([banc.getState().party[0].xp, prises(), banc.getState().party[0].corruption]).toEqual([200, 1, 1]);
    banc.getState().acheterLeSort(w.id, 'aura-doree-de-tzeentch');
    const after = banc.getState().party[0];
    expect(after.spells).toEqual(expect.arrayContaining(['trahison-de-tzeentch', 'aura-doree-de-tzeentch']));
    expect([after.xp, prises(), after.corruption]).toEqual([100, 2, 2]);
  });

  it('Magie du Chaos : Maxi = les Sorts du Domaine choisi (LDB 10 l.701)', () => {
    const w = herosDeScenario(idsDeTest, 'sorcier');
    const cat = banc.getState().catalogue;
    expect(talentMaxById(w, 'magie-du-chaos', 'tzeentch', cat)).toBe(entreeDe('gods', 'tzeentch', cat)!.chaosSpells!.length);
    expect(talentMaxById(w, 'magie-du-chaos', undefined, cat), 'Domaine pas encore choisi').toBeNull();
  });
});

describe('Effet learnSpell (trouvaille de campagne)', () => {
  it('apprend SANS PX au héros au Talent éligible', () => {
    const [w, other] = groupeDeScenario(idsDeTest, 'sorcier', 'soldat');
    w.talents.push({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }); // spec = id de Domaine (domains.json:3) ; rend le sort d'Arcane apprenable
    w.xp = 0;
    banc.setState({ party: [other, w] as Combatant[] });
    applyEffects(banc.getState, banc.setState, [{ type: 'learnSpell', spell: { id: 'arme-aethyrique' } }]);
    const after = banc.getState().party.find((h) => h.id === w.id)!;
    expect(after.spells).toContain('arme-aethyrique'); // id de sort (runtime) ; pas le guerrier : le Talent guide la cible
    expect(after.xp).toBe(0);
  });

  // LDB 46 l.14 : « Les Sorts de Domaine sont ceux que vous pouvez apprendre seulement si vous
  // connaissez ce Domaine ; par exemple, pour apprendre les Sorts du Domaine du Feu, vous avez
  // besoin du Talent Magie des Arcanes (Feu). » — #1702 : la garde vaut aussi pour un héros NOMMÉ.
  // `cauteriser` : Sort de Domaine du Feu (spells.json:4347 id / 4451 `domainId: "feu"`).
  const cauteriser = () => entreeDe('spells', 'cauteriser', banc.getState().catalogue)!;
  const refus = (h: Combatant) => entreeDeRefus({ motif: 'sortInapprenable', qui: nomDe(h), sort: { id: 'cauteriser' } });
  /** Un soldat NOMMÉ, grimoire vide, plus le Talent de lanceur qu'on veut lui donner (aucun par défaut). */
  const soldatNomme = (talent?: { talentId: string; spec?: string; times: number }) => {
    const s = herosDeScenario(idsDeTest, 'soldat');
    s.spells = [];
    if (talent) s.talents.push(talent);
    banc.setState({ party: [s] as Combatant[] });
    return s;
  };

  it('héros NOMMÉ sans Talent de lanceur : rien d’appris, refus NOMMÉ au journal', () => {
    const s = soldatNomme();
    applyEffects(banc.getState, banc.setState, [{ type: 'learnSpell', spell: { id: 'cauteriser' }, heroId: s.id }]);
    expect(banc.getState().party[0].spells).toEqual([]);
    expect(banc.getState().journal).toEqual([refus(s)]);
  });

  it('héros NOMMÉ au Talent du Domaine : appris', () => {
    const s = soldatNomme({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }); // spec = id de Domaine (domains.json:3)
    applyEffects(banc.getState, banc.setState, [{ type: 'learnSpell', spell: { id: 'cauteriser' }, heroId: s.id }]);
    expect(banc.getState().party[0].spells).toContain('cauteriser');
    expect(banc.getState().journal.map(donneeDe)).toContainEqual(faitDAcquis(s, { quoi: 'sort', sort: { id: 'cauteriser' } }, false));
  });

  it('joue un apprentissage privé sous le seul catalogue de la partie', () => {
    const id = 'sort-appris-du-catalogue-prive';
    const label = 'Feu du livre privé';
    const base = banc.getState().catalogue;
    const prive = catalogueDeTest({
      ...bibliothequeDe(base),
      [fichierDesSorts]: [...collectionDuCatalogue('spells', base), { ...cauteriser(), id, label }],
    });
    expect(entreeDe('spells', id, catalogueDu({}))).toBeUndefined();

    const jouer = (catalogue: Catalogue, appris: boolean) => {
      const s = soldatNomme({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 });
      banc.setState({ journal: [] });
      const get = () => ({ ...banc.getState(), catalogue });
      applyEffects(get, banc.setState, [{ type: 'learnSpell', spell: { id }, heroId: s.id }]);
      expect(banc.getState().party[0].spells).toEqual(appris ? [id] : []);
      expect(banc.getState().journal.map(donneeDe)).toEqual(appris ? [faitDAcquis(s, { quoi: 'sort', sort: { id } }, false)] : []);
      expect(entreeDe('spells', id, catalogueDu({}))).toBeUndefined();
    };
    jouer(prive, true);
    jouer(base, false);
    jouer(prive, true);
  });

  it('Sort de Domaine + Talent d’un AUTRE Domaine : refus nommé', () => {
    const s = soldatNomme({ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }); // domains.json:815
    applyEffects(banc.getState, banc.setState, [{ type: 'learnSpell', spell: { id: 'cauteriser' }, heroId: s.id }]);
    expect(banc.getState().party[0].spells).toEqual([]);
    expect(banc.getState().journal).toEqual([refus(s)]);
  });

  it('héros NOMMÉ qui connaît DÉJÀ le sort : aucun doublon, le journal dit « déjà connu », jamais « sans Talent » (#2312)', () => {
    const s = soldatNomme({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 });
    s.spells = ['cauteriser'];
    banc.setState({ party: [s] as Combatant[] });
    applyEffects(banc.getState, banc.setState, [{ type: 'learnSpell', spell: { id: 'cauteriser' }, heroId: s.id }]);
    expect(banc.getState().party[0].spells).toEqual(['cauteriser']);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'sortDejaConnu', qui: nomDe(s), sort: { id: 'cauteriser' } })]);
  });

  it('`heroId` authoré absent du groupe : le journal dit l’ID introuvable, pas le refus de GROUPE', () => {
    soldatNomme({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 });
    applyEffects(banc.getState, banc.setState, [{ type: 'learnSpell', spell: { id: 'cauteriser' }, heroId: 'heros-qui-nexiste-pas' }]);
    expect(banc.getState().party[0].spells).toEqual([]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'herosInconnu', id: 'heros-qui-nexiste-pas' })]);
  });

  it('sans héros désigné et personne d’éligible : rien d’appris, refus de GROUPE au journal', () => {
    soldatNomme();
    applyEffects(banc.getState, banc.setState, [{ type: 'learnSpell', spell: { id: 'cauteriser' } }]);
    expect(banc.getState().party[0].spells).toEqual([]);
    expect(banc.getState().journal).toEqual([entreeDeRefus({ motif: 'sansApprenti', sort: { id: 'cauteriser' } })]);
  });
});

describe('lecture au grimoire — NI doublé dans le flux', () => {
  const GRIMOIRE = { uid: 'g1', name: 'Grimoire', trappingId: 'grimoire', kind: 'misc', capabilities: { isGrimoire: true }, sortsEcrits: ['arme-aethyrique', 'rituel-reduit-de-test', 'rituel-sans-ni-de-test'], enc: 1, qualities: [] } as never;

  const rituel = (id: string, champs: Pick<Sort, 'cn' | 'ritual'>): Sort => ({
    id, type: 'spells', label: `Rituel ${id}`, famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, isRitual: true,
    range: null, target: { kind: 'self' }, duration: null, desc: 'Rituel de test.', source: { book: 'vents-de-la-magie', page: 1 }, ...champs,
  });
  const RUBRIQUES: NonNullable<Sort['ritual']> = { type: 'Domaine de la Nécromancie', domains: ['necromancie'], xp: 200, components: '', conditions: '', sacrifices: '', consequences: '' };
  const RITUEL_REDUIT = rituel('rituel-reduit-de-test', { cn: 50, ritual: { ...RUBRIQUES, reduced: { cn: 25, xp: 100, domains: ['necromancie'] } } });
  const RITUEL_SANS_NI = rituel('rituel-sans-ni-de-test', { cn: null, ritual: { ...RUBRIQUES, cnFrom: 'Force Mentale du cobaye' } });
  /** Le catalogue du banc et les deux Rituels de fixture. */
  const avecDesRituels = (): Catalogue => {
    const livre = livreDe(banc.getState().catalogue);
    return catalogueDeTest({ ...livre, 'spells.json': [...livre['spells.json']!, RITUEL_REDUIT, RITUEL_SANS_NI] });
  };

  it('effectiveSpellOf double le NI quand le Sort est lu au grimoire', () => {
    const cat = banc.getState().catalogue;
    const base = effectiveSpellOf({ spellId: 'arme-aethyrique' }, undefined, cat);
    const doubled = effectiveSpellOf({ spellId: 'arme-aethyrique', support: { uid: 'g1', grimoire: true } }, undefined, cat);
    expect(doubled!.cn).toBe((base!.cn ?? 0) * 2);
  });

  it('un Rituel au NI réduit quadruple le NI que ce lanceur lit (VDM 12 l.40 ; VDM 76 l.23)', () => {
    const cat = avecDesRituels();
    const rituel = entreeDe('spells', RITUEL_REDUIT.id, cat)!;
    const w = herosDeScenario(idsDeTest, 'sorcier');
    w.talents.push({ talentId: 'magie-des-arcanes', spec: 'necromancie', times: 1 });
    poserLInventaire(w, [...(w.items ?? []), GRIMOIRE]);
    const lu = effectiveSpellOf({ spellId: rituel.id, support: { uid: 'g1', grimoire: true } }, w, cat)!;
    expect(castingNumberOf(lu, {}, [], w, cat)).toBe(100);
    expect(niSansFocalisation(rituel, w, {}, cat)).toBe(100);
  });

  it('incanterLeSort refuse un Sort d’Arcane non mémorisé sans grimoire porté (LDB 46 l.20)', () => {
    const w = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [w] as Combatant[] });
    banc.getState().incanterLeSort(w.id, 'arme-aethyrique', w.id);
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'grimoireRefuse', qui: 'Sorcier', sort: { id: 'arme-aethyrique' } });
  });

  it('un Rituel sans NI imprimé se refuse, lu au grimoire ou connu, en le disant, à l’Incantation comme à la Focalisation', () => {
    banc.recomposer(avecDesRituels());
    const w = herosDeScenario(idsDeTest, 'sorcier');
    w.talents.push({ talentId: 'magie-des-arcanes', spec: 'necromancie', times: 1 });
    w.skills.push({ id: 'focalisation', spec: 'dhar', characteristic: 'force-mentale', advances: 8 } as never);
    poserLInventaire(w, [...(w.items ?? []), GRIMOIRE]);
    const appris = w.spells ?? [];
    for (const spells of [appris, [...appris, RITUEL_SANS_NI.id]]) for (const verbe of ['incanterLeSort', 'focaliserLeSort'] as const) {
      banc.setState({ party: [{ ...w, spells }] as Combatant[], refus: null });
      banc.getState()[verbe](w.id, RITUEL_SANS_NI.id);
      expect([incantationEnCours(banc.getState()), banc.getState().pendingCascade]).toEqual([null, null]);
      expect(banc.getState().refus?.raison, verbe).toEqual({ motif: 'rituelNoFormula', sort: { id: RITUEL_SANS_NI.id } });
    }
  });

  it('un Sort de Domaine et un Sort d’Arcane commun indisponibles se refusent du même motif', () => {
    const w = herosDeScenario(idsDeTest, 'sorcier');
    w.spells = [];
    for (const id of ['arme-aethyrique', 'cauteriser']) {
      banc.setState({ party: [w] as Combatant[], refus: null });
      banc.getState().incanterLeSort(w.id, id);
      expect(banc.getState().refus?.raison).toEqual({ motif: 'grimoireRefuse', qui: nomDe(w), sort: { id } });
    }
  });

  it('avec grimoire porté + Domaine : le grimoire posé en support sans que le geste le dise', () => {
    const w = herosDeScenario(idsDeTest, 'sorcier');
    w.talents.push({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }); // id de Domaine, jamais le libellé
    w.spells = (w.spells ?? []).filter((s) => s !== 'arme-aethyrique'); // id de sort (runtime)
    w.items!.find((i) => i.capabilities?.isGrimoire)!.sortsEcrits = ['arme-aethyrique'];
    banc.setState({ party: [w] as Combatant[] });
    banc.getState().incanterLeSort(w.id, 'arme-aethyrique', w.id);
    expect(incantationEnCours(banc.getState())?.support).toEqual({ uid: carriedGrimoire(w, 'arme-aethyrique')!.uid, grimoire: true });
  });
});
