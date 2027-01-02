/** Un porteur contagieux expose, à la cadence de sa maladie, tous ceux qui partagent son lieu, une fois par tranche entamée :
 *  groupe, bêtes et réserve, au pas ordinaire, à la nuit et en bataille. LDB 20 l.199-200 ; MSR 53 l.19-23 ; EDO 81 l.13 ;
 *  MyEdO/game#5315 ; #6326 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease } from '../engine/disease';
import { cadenceDeContagion } from '../engine/expositionDeMaladie';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { etapesDeContagion } from './contagion';
import { lesDesA } from './battleRng.testkit';
import { draineEtapes } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { openCombatEndCascade } from './combat/finDeCombat';
import { avecLaCompagnie, reserveDuHeros } from './compagnies';
import { calculerLePasDExposition, calculerLesTestsDExposition, exposer, groupeAuMemeLieu } from './expositionAMaladie';
import { arena } from './mapSpec';
import { registerScene } from './monde/registreDesScenes';
import type { Scene } from './monde/scene';
import { openRestNight } from './ouvertureDuRepos';
import { type PendingRest } from './chambresDuRepos';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import type { WorldMap } from './worldMap';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';

const vide = catalogueDeTest({});
const TOUX = idDeFixtureSousCatalogue('maladie', 'toux-de-test', undefined, vide);
const CONTACT = idDeFixtureSousCatalogue('maladie', 'contact-de-test', undefined, vide);
const ECLAIR = idDeFixtureSousCatalogue('maladie', 'toux-eclair-de-test', undefined, vide);
const SOURCE = { book: 'livre-de-base', page: 186 };
type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];
const long = { dice: { n: 0, sides: 0, plus: 30 }, unite: 'days' } as const;
const maladie = (id: string, extra: Partial<Maladie>): Maladie => ({
  id, type: 'maladies', label: id, source: SOURCE, contractDifficulty: 'accessible', incubation: long, duration: long, symptoms: [], ...extra,
});
const base = livreDe(catalogueDuBanc());
const HEBERGEMENT = 'hebergement-de-test';
const CATALOGUE: Catalogue = catalogueDeTest({
  ...base,
  'maladies.json': [...(base['maladies.json'] ?? []), ...MALADIES_DE_TEST,
    maladie(TOUX, { symptoms: [{ symptom: 'touxEternuements' }] }),
    maladie(CONTACT, { contagionParContact: true }),
    maladie(ECLAIR, { incubation: { dice: { n: 0, sides: 0, plus: 1 }, unite: 'hours' }, symptoms: [{ symptom: 'touxEternuements' }] }),
  ],
  'lieux-services.json': [...(base['lieux-services.json'] ?? []), { id: HEBERGEMENT, type: 'lieux-services', label: 'Hébergement de test', hebergement: true }],
});
const H = 60;
const J = MINUTES_PER_DAY;
const REUSSITE = 1;
const ECHEC = 100;

const active = (id: string) => contractDisease(id, { incubation: 'instant' }, CATALOGUE)!;
const heros = (id: string, ...maladies: string[]): Combatant => combattantDeTest({ id, camp: 'groupe', label: id, diseases: maladies.map(active) });
const portees = (h: Combatant): string[] => (h.diseases ?? []).map((d) => d.id);

const LIEU = lieuDeTest('lieu-de-test');
const AUTRE_LIEU = lieuDeTest('autre-lieu');
const RELAIS = { lieu: LIEU, etablissement: etablissementDeTest('relais') };
const AILLEURS = { lieu: AUTRE_LIEU };
const SCENE = 'scene-du-relais';
const sceneDuRelais = (): Scene => registerScene(arena({ id: SCENE, label: SCENE }));
const carte = (): WorldMap => ({
  id: 'carte-de-test', label: 'Carte de test', routes: [], places: [
    { id: LIEU, label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 'scene-du-lieu' }, services: [{
      id: RELAIS.etablissement, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', HEBERGEMENT, undefined, CATALOGUE) }, label: 'Relais', scene: { id: SCENE },
      rest: { qualiteDuRepos: 'normale', couchages: [{ id: 'commune', price: { brass: 0 }, source: SOURCE }, { id: 'repas', price: { brass: 0 }, source: SOURCE }] },
    }] },
    { id: AUTRE_LIEU, label: 'Autre lieu', pos: { x: 9, y: 9 }, scene: { id: 'autre-scene' } },
  ],
});

/** Un banc à 10 h dont le groupe engagé est `party` et la compagnie du groupe tient `reserve`, sans logement. */
function monter(party: Combatant[], reserve: Combatant[] = []): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, cadence: 'manuel' });
  const [c] = banc.getState().compagnies;
  banc.setState({
    party, gameTime: 10 * H, lastUpkeepDay: 0, lastNightDay: 0, derniereAubeDeLaReserve: 0, pendingCascade: null, battle: null, worldMap: carte(),
    compagnies: [{ ...c, position: null, reserve: reserve.map((h) => ({ heros: h, lieu: null })) }],
  });
  return banc;
}
/** Une autre compagnie que celle du groupe, qui tient `membres` en réserve, posée au lieu `lieu`. */
function autreCompagnie(banc: Banc, membres: Combatant[], lieu: typeof LIEU | null): void {
  banc.getState().creerLaCompagnie('Bande');
  const { id } = banc.getState().compagnies[banc.getState().compagnies.length - 1]!;
  banc.setState((s) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, position: lieu && { lieu }, reserve: membres.map((h) => ({ heros: h, lieu: null })) })) }));
}
const loger = (banc: Banc, ids: string[], noeud: { lieu: typeof LIEU }): void => {
  banc.setState((s) => ({ compagnies: s.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => (ids.includes(m.heros.id) ? { ...m, lieu: { noeud, depuis: s.gameTime } } : m)) })) }));
};
const auRelais = (banc: Banc): void => { banc.setState({ scene: sceneDuRelais(), enSceneDepuis: banc.getState().gameTime }); };
const membre = (banc: Banc, id: string): Combatant => reserveDuHeros(banc.getState(), id)!.membre.heros;
/** Les porteurs des Tests de Contagion joués jusqu'à la fin de la fenêtre, à la valeur `de`. */
const exposes = (banc: Banc, de = REUSSITE): string[] => draineEtapes(banc.getState, 200, (e) => (e.kind === 'contagion' ? de : 1))
  .filter((e) => e.kind === 'contagion').flatMap((e) => e.participants!.map((r) => r.id));

/** Un effet programmé à 30 min, dont le Test prend la main au milieu du pas. */
const suspendreAMi = (banc: Banc): void => {
  const suite = { kind: 'effet', effet: { type: 'setFlag', flag: 'fait' } } as const;
  applyEffects(banc.getState, banc.setState, [{ type: 'delayedEffect', afterMinutes: 30, flow: { kind: 'test', test: { characteristic: 'endurance' }, reussite: suite, echec: suite } }]);
};

describe('la cadence de la contagion', () => {
  it.each([
    ['4e', 'poux', 24], ['4e', 'fievre-cerebrale-pourpre', 24], ['4e', 'fievre-bilieuse', 24], ['4e', 'fievre-du-crane-jaune', 24],
    ['4e', 'verole-urticante', 1], ['5e', 'verole-urticante', 24], ['4e', 'toux-du-charancon', 1], ['4e', 'peste-noire', undefined],
  ] as const)('en %s, %s : %s heures par Test (LDB 20 l.117, l.200 ; MSR 53 l.21 ; EDO 81 l.13 ; Lustria 79 l.13, l.134 ; CRB 039 l.85)', (coeur, id, heures) => {
    const cat = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc();
    expect(cadenceDeContagion(contractDisease(id, undefined, cat)!, cat)).toBe(heures && heures * H);
  });

  it('celle du contact suit la règle `maladie-contact-heures`, l’heure de la Toux non', () => {
    const cat = catalogueAvec({ 'maladies.json': MALADIES_DE_TEST }, { regles: { 'maladie-contact-heures': 6 } });
    expect(['vermine-de-test', 'verole-de-test'].map((id) => cadenceDeContagion(contractDisease(id, undefined, cat)!, cat))).toEqual([6 * H, H]);
  });
});

describe('la fenêtre du contact', () => {
  const nombres = (id: string, pas: readonly (readonly [minutes: number, ensemble: boolean])[]) => {
    const banc = monter([]);
    const [source, temoin] = exposer(banc.getState(), [heros('source', id), heros('temoin')]);
    return pas.map(([minutes, ensemble]) => {
      const dus = calculerLesTestsDExposition(banc.getState, banc.setState, minutes, ensemble ? [[source!, temoin!]] : [[source!], [temoin!]]);
      banc.getState().avancerLHorloge(minutes);
      return dus.reduce((n, t) => n + t.nombre, 0);
    });
  };

  it.each([[[2 * J + 1]], [[30, 2 * J - 29]], [[J, J, 1]], [Array.from({ length: 49 }, (_, i) => (i ? H : 1))]])(
    'deux jours et une minute de vie commune valent trois contacts, par pas %j (MSR 53 l.21)', (pas) => {
      expect(nombres(CONTACT, pas.map((m) => [m, true] as const)).reduce((a, b) => a + b, 0)).toBe(3);
    });

  it('une séparation avant le prochain Test n’en ouvre pas un autre ; après lui, la reprise en ouvre un', () => {
    expect(nombres(CONTACT, [[H, true], [5 * H, false], [H, true], [20 * H, false], [H, true]])).toEqual([1, 0, 0, 0, 1]);
  });

  it('la reprise d’une Toux ouvre une nouvelle heure (LDB 20 l.200)', () => {
    expect(nombres(TOUX, [[20, true], [5, false], [20, true]])).toEqual([1, 0, 1]);
  });

  it('la fenêtre échue s’efface', () => {
    const banc = monter([]);
    const [source, temoin] = exposer(banc.getState(), [heros('source', CONTACT), heros('temoin')]);
    const pas = (minutes: number, groupes: Parameters<typeof calculerLesTestsDExposition>[3]) => {
      calculerLesTestsDExposition(banc.getState, banc.setState, minutes, groupes);
      banc.getState().avancerLHorloge(minutes);
      return banc.getState().etatDeContagion.fenetres.length;
    };
    expect([pas(H, [[source!, temoin!]]), pas(H, []), pas(J, [])]).toEqual([1, 1, 0]);
  });
});

describe('le groupe au pas ordinaire', () => {
  it('90 min avec un tousseur : deux Tests ; trois pas de 20 min : un seul (LDB 20 l.200)', () => {
    const joues = (pas: readonly number[]) => {
      const banc = monter([heros('tousseur', TOUX), heros('sain')]);
      return pas.map((minutes) => { banc.getState().avancerLeTemps(minutes); return exposes(banc); });
    };
    expect(joues([90])).toEqual([['sain', 'sain']]);
    expect(joues([20, 20, 20])).toEqual([['sain'], [], []]);
  });

  it('les Poux d’un héros passent à la bête du groupe, et ceux de la bête au héros (MSR 53 l.19-23)', () => {
    const chien = (diseases: string[]) => ({
      uid: 'chien', nature: 'bete' as const, ownerId: 'h', label: 'chien', location: { kind: 'avec-son-proprietaire' as const }, items: [],
      ref: { id: 'mule' }, ...(diseases.length ? { corps: { diseases: diseases.map(active) } } : {}),
    });
    const contractees = (h: string[], b: string[]) => {
      const banc = monter([heros('h', ...h)]);
      banc.setState({ possessions: [chien(b)] });
      banc.getState().avancerLeTemps(H);
      const testes = exposes(banc, ECHEC);
      const [p] = banc.getState().possessions;
      return [testes, portees(banc.getState().party[0]!), (p?.nature === 'bete' && p.corps?.diseases || []).map((d) => d.id)];
    };
    expect(contractees(['vermine-de-test'], [])).toEqual([['chien'], ['vermine-de-test'], ['vermine-de-test']]);
    expect(contractees([], ['vermine-de-test'])).toEqual([['h'], ['vermine-de-test'], ['vermine-de-test']]);
  });

  it('en incubation, la maladie de contact se transmet déjà, voyage compris ; la Toux attend d’être déclarée (MSR 53 l.21 ; EDO 81 l.13 ; LDB 20 l.12, l.200)', () => {
    const joues = (id: string, minutesLeft: number, inclure?: () => boolean) => {
      const banc = monter([heros('source'), heros('sain')]);
      const [source, temoin] = banc.getState().party;
      source!.diseases = [{ ...contractDisease(id, undefined, CATALOGUE)!, minutesLeft }];
      return calculerLesTestsDExposition(banc.getState, banc.setState, H, [exposer(banc.getState(), [source!, temoin!])], inclure).map((d) => d.porteurId);
    };
    expect([joues(CONTACT, 5 * J), joues(CONTACT, 5 * J, () => false), joues(TOUX, 5 * J)]).toEqual([['sain'], ['sain'], []]);
  });

  it('une maladie de contact dont l’incubation attend encore son dé se transmet (MSR 53 l.21)', () => {
    const banc = monter([heros('source'), heros('sain')]);
    banc.getState().party[0]!.diseases = [{ ...contractDisease(CONTACT, undefined, CATALOGUE)!, minutesLeft: 0, tempsDus: [{ sur: 'incubation', temps: structuredClone(long) }] }];
    expect(calculerLesTestsDExposition(banc.getState, banc.setState, H, [exposer(banc.getState(), banc.getState().party)]).map((d) => d.porteurId)).toEqual(['sain']);
  });

  it('une source guérie à 20 min, une autre éclose à 40 : deux Tests dans le même pas (LDB 20 l.12-13, l.200)', () => {
    const banc = monter([heros('guerit'), heros('sain'), heros('eclot')]);
    const [guerit, , eclot] = banc.getState().party;
    guerit!.diseases = [{ ...active(TOUX), minutesLeft: 20 }];
    eclot!.diseases = [{ ...contractDisease(TOUX, undefined, CATALOGUE)!, minutesLeft: 40 }];
    banc.getState().avancerLeTemps(H);
    expect(exposes(banc).filter((id) => id === 'sain')).toEqual(['sain', 'sain']);
  });

  it('la règle `maladie-mode` éteinte n’expose personne', () => {
    const banc = monter([heros('tousseur', TOUX), heros('sain')]);
    banc.recomposer(catalogueDeTest({ ...livreDe(CATALOGUE), regles: { 'maladie-mode': 'off' } }));
    banc.getState().avancerLeTemps(90);
    expect(exposes(banc)).toEqual([]);
  });

  it('suspendu par un effet programmé, le pas garde ses Tests jusqu’à sa clôture', () => {
    const banc = monter([heros('tousseur', TOUX), heros('sain')]);
    suspendreAMi(banc);
    banc.getState().avancerLeTemps(90);
    expect(banc.getState().pendingCascade?.participants.map((e) => e.kind), 'prémisse : l’effet tient la main').not.toContain('contagion');
    expect(exposes(banc)).toEqual(['sain', 'sain']);
  });

  it('suspendu par l’entretien des Rounds écoulés, le pas garde ses Tests jusqu’à sa clôture', () => {
    const banc = monter([heros('tousseur', TOUX), { ...heros('sain'), conditions: [{ id: 'empoisonne', value: 1 }] }]);
    banc.getState().avancerLeTemps(90);
    expect(banc.getState().pendingCascade?.participants.map((e) => e.kind), 'prémisse : les Rounds tiennent la main').not.toContain('contagion');
    expect(exposes(banc)).toEqual(['sain', 'sain']);
  });

  it('en bataille, la copie vivante expose et contracte, à la fin de la rencontre', () => {
    const banc = monter([heros('h'), heros('sain')]);
    const copies = banc.getState().party.map((h) => structuredClone(h));
    copies[0]!.diseases = [active(TOUX)];
    banc.setState({ battle: { combatants: copies, order: copies.map((c) => c.id), turn: 0, round: 1, log: [], over: null } as never });
    banc.getState().avancerLeTemps(5);
    expect(banc.getState().deferredUpkeepQueue.flatMap((e) => e.participants?.map((r) => [e.kind, r.id]) ?? [])).toEqual([['contagion', 'sain']]);
    openCombatEndCascade(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    const { battle } = banc.getState();
    exposes(banc, ECHEC);
    expect(battle!.combatants.map(portees)).toEqual([[TOUX], [TOUX]]);
  });

  it('le d100 d’un risque dit son issue par son verdict, sans l’enjeu du Test qui le suit (LDB 66 l.5)', () => {
    const banc = monter([heros('h')]);
    const [etape] = etapesDeContagion(banc.getState, banc.setState, [{ porteurId: 'h', diseaseName: TOUX, difficulty: 'accessible', nombre: 1, jour: 0, pourcent: 10 }]);
    expect([etape!.verdict, etape!.stake]).toEqual([{ reussite: 'exposition', echec: 'pas d’exposition' }, undefined]);
  });

  it('l’enjeu de la bande renvoie à la maladie exposée, pas au symptôme de la Toux', () => {
    const banc = monter([heros('pouilleux', CONTACT), heros('sain')]);
    banc.getState().avancerLeTemps(H);
    const bande = banc.getState().pendingCascade!.participants.find((e) => e.kind === 'contagion')!;
    if (!bande.stake || !('key' in bande.stake)) throw new Error('enjeu absent');
    expect(bande.stake.key).toMatchObject({ kind: 'contagion', entryId: CONTACT });
    expect(texteDeLEnjeu(bande.stake.key, CATALOGUE)?.foyer).toBeUndefined();
  });
});

describe('l’équipage collectif', () => {
  const enMer = (party: Combatant[]) => {
    const banc = monter(party);
    banc.setState({
      vessel: { uid: 'navire-de-test', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] } as never,
      travelPlan: { sea: {} } as never,
    });
    return banc;
  };
  const deLEquipage = (banc: Banc) => (banc.getState().vessel!.porteurDeLEquipage?.diseases ?? []).map((d) => d.id);

  it('quatre-vingt-dix jours en mer avec un pouilleux : l’autre héros se teste, l’équipage non ; la Toux l’expose (MDG 75 l.7)', () => {
    const jours = (id: string, n: number) => {
      const banc = enMer([heros('porteur', id), heros('sain')]);
      const testes = Array.from({ length: n }, () => { banc.getState().avancerLeTemps(J); return exposes(banc); }).flat();
      return [banc, testes] as const;
    };
    const [banc, testes] = jours('vermine-de-test', 90);
    expect([new Set(testes), testes.length, deLEquipage(banc)]).toEqual([new Set(['sain']), 90, []]);
    expect(new Set(jours(TOUX, 1)[1])).toEqual(new Set(['sain', WORLD_STEP_OWNER]));
  });

  it('un équipage porteur d’une maladie de contact n’expose personne (MDG 75 l.7)', () => {
    const banc = enMer([heros('a'), heros('b')]);
    banc.setState((s) => ({ vessel: { ...s.vessel!, porteurDeLEquipage: { diseases: [active(CONTACT)] } } as never }));
    banc.getState().avancerLeTemps(J);
    expect(exposes(banc)).toEqual([]);
  });
});

describe('la réserve', () => {
  it('au même lieu, le tousseur expose l’autre membre, une fois par heure ; pas celui d’un autre lieu (LDB 20 l.199-200)', () => {
    const banc = monter([heros('temoin')], [heros('tousseur', TOUX), heros('voisin'), heros('lointain')]);
    loger(banc, ['tousseur', 'voisin'], RELAIS);
    loger(banc, ['lointain'], AILLEURS);
    banc.getState().avancerLeTemps(J);
    expect(exposes(banc)).toEqual(Array(24).fill('voisin'));
  });

  it('le groupe qui tient la scène du lieu est exposé, et l’expose ; hors d’elle, non', () => {
    const joues = (enScene: boolean, groupe: Combatant, loge: Combatant) => {
      const banc = monter([groupe], [loge]);
      if (enScene) auRelais(banc);
      loger(banc, [loge.id], RELAIS);
      banc.getState().avancerLeTemps(H);
      return exposes(banc);
    };
    expect(joues(true, heros('groupe'), heros('loge', TOUX))).toEqual(['groupe']);
    expect(joues(true, heros('groupe', TOUX), heros('loge'))).toEqual(['loge']);
    expect(joues(false, heros('groupe'), heros('loge', TOUX))).toEqual([]);
  });

  it('les membres non logés d’une compagnie au monde s’exposent, leurs Tests joués d’office ; hors du monde, non', () => {
    const joues = (lieu: typeof LIEU | null) => {
      const banc = monter([heros('temoin')]);
      autreCompagnie(banc, [heros('tousseur', TOUX), heros('fragile')], lieu);
      lesDesA(10, ECHEC, () => banc.getState().avancerLeTemps(H));
      return [banc.getState().pendingCascade, portees(membre(banc, 'fragile'))];
    };
    expect(joues(AUTRE_LIEU)).toEqual([null, [TOUX]]);
    expect(joues(null)).toEqual([null, []]);
  });

  it('un Test d’office se joue après le pas, comme celui du groupe : même exposition, même maladie (MyEdO/game#5803)', () => {
    const paire = () => [heros('tousseur', ECLAIR), heros('fragile')];
    const maladies = (banc: Banc, h: () => Combatant) => {
      lesDesA(10, ECHEC, () => banc.getState().avancerLeTemps(5 * H));
      exposes(banc, ECHEC);
      return h().diseases;
    };
    const auGroupe = monter(paire());
    const ailleurs = monter([heros('temoin')]);
    autreCompagnie(ailleurs, paire(), AUTRE_LIEU);
    const duGroupe = maladies(auGroupe, () => auGroupe.getState().party[1]!);
    expect(duGroupe).toMatchObject([{ id: ECLAIR, phase: 'incubation' }]);
    expect(maladies(ailleurs, () => membre(ailleurs, 'fragile'))).toEqual(duGroupe);
  });

  it('le Test d’un membre d’une autre compagnie ne va pas à la table du groupe (MyEdO/game#5803)', () => {
    const banc = monter([heros('temoin')]);
    autreCompagnie(banc, [heros('fragile')], AUTRE_LIEU);
    const due = (porteurId: string) => ({ porteurId, diseaseName: TOUX, difficulty: 'accessible' as const, nombre: 1, jour: 0 });
    let rendus: (string | undefined)[] = [];
    lesDesA(10, ECHEC, () => {
      rendus = etapesDeContagion(banc.getState, banc.setState, [due('temoin'), due('fragile')]).flatMap((e) => e.participants!.map((r) => r.id));
    });
    expect([rendus, portees(membre(banc, 'fragile'))]).toEqual([['temoin'], [TOUX]]);
  });

  it('suspendu puis repris d’une sauvegarde, le pas joue une seule fois le Test d’office d’une autre compagnie', () => {
    const banc = monter([heros('temoin')]);
    autreCompagnie(banc, [heros('tousseur', TOUX), heros('fragile')], AUTRE_LIEU);
    suspendreAMi(banc);
    banc.getState().avancerLeTemps(90);
    expect(portees(membre(banc, 'fragile')), 'prémisse : rien ne s’est joué avant la clôture').toEqual([]);
    const { catalogue: _catalogue, ...etat } = banc.getState();
    const repris = ouvrirLeBanc({ catalogue: CATALOGUE, cadence: 'manuel', etat: JSON.parse(JSON.stringify(etat)) });
    lesDesA(10, ECHEC, () => { exposes(repris); });
    const des = repris.getState().journal.filter((l) => l.sorte === 'fait' && l.fait.genre === 'maladie');
    expect([portees(membre(repris, 'fragile')), des.length]).toEqual([[TOUX], 1]);
    lesDesA(10, ECHEC, () => { exposes(repris); });
    expect(repris.getState().journal.filter((l) => l.sorte === 'fait' && l.fait.genre === 'maladie').length).toBe(1);
  });

  it('les membres non logés de la compagnie du groupe s’exposent où elle se tient, pas hors du monde', () => {
    const joues = (position: { lieu: typeof LIEU } | null) => {
      const banc = monter([heros('temoin')], [heros('tousseur', TOUX), heros('voisin')]);
      banc.setState((s) => ({ compagnies: s.compagnies.map((c) => ({ ...c, position })) }));
      banc.getState().avancerLeTemps(H);
      return exposes(banc);
    };
    expect(joues(AILLEURS)).toEqual(['voisin']);
    expect(joues(null)).toEqual([]);
  });

  it('ne coupe pas le pas en mer, que le contact du groupe borne', () => {
    const pas = (party: Combatant[]) => {
      const banc = monter(party, [heros('tousseur', TOUX), heros('voisin')]);
      loger(banc, ['tousseur', 'voisin'], RELAIS);
      return calculerLePasDExposition(banc.getState, banc.setState, 5 * H, [groupeAuMemeLieu(banc.getState, banc.setState)]);
    };
    const jour = dayIndex(10 * H);
    const test = (porteurId: string, nombre: number) => ({ porteurId, diseaseName: TOUX, difficulty: 'accessible', nombre, jour });
    expect(pas([heros('a'), heros('b')])).toEqual({ minutes: 5 * H, tests: [test('voisin', 5)] });
    expect(pas([heros('a', TOUX), heros('b')])).toEqual({ minutes: H, tests: [test('b', 1), test('voisin', 1)] });
  });
});

describe('la nuit réglée au lieu de la réserve', () => {
  const nuit = (couchages: Record<string, 'commune' | 'chambre-1' | 'chambre-2'>): PendingRest => ({
    places: { auberge: true }, lieu: { nom: fixtureText('Relais') }, quality: 'normale', jours: 1, phase: 'setup',
    couchages: [{ id: 'commune' }, { id: 'chambre' }],
    perHero: Object.fromEntries(Object.entries(couchages).map(([id, lodging]) => [id, { lodging, food: 'rien' as const }])),
  });

  it('la salle commune réunit le logé et qui y couche, la chambre les sépare (LDB 66 l.28)', () => {
    const banc = monter([heros('a'), heros('b')], [heros('loge', TOUX)]);
    auRelais(banc);
    loger(banc, ['loge'], RELAIS);
    openRestNight(banc.getState, banc.setState, nuit({ a: 'commune', b: 'chambre-1' }), 1);
    expect(new Set(exposes(banc))).toEqual(new Set(['a']));
  });

  it('le contact du jour couvre la nuit en chambres séparées : un seul Test par 24 heures (MSR 53 l.21)', () => {
    const banc = monter([heros('a', CONTACT), heros('b')]);
    banc.getState().avancerLeTemps(10 * H);
    expect(exposes(banc)).toEqual(['b']);
    openRestNight(banc.getState, banc.setState, nuit({ a: 'chambre-1', b: 'chambre-2' }), 1);
    expect(exposes(banc)).toEqual([]);
    banc.getState().avancerLeTemps(10 * H + J - banc.getState().gameTime);
    expect(exposes(banc)).toEqual([]);
    banc.getState().avancerLeTemps(1);
    expect(exposes(banc)).toEqual(['b']);
  });
});
