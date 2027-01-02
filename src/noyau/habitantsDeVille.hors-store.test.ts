/** Ce qu'une partie change aux habitants de ses villes : une mort au combat, l'op `changerUnHabitant`, la sauvegarde. MyEdO/game#8169 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { catalogueDu } from '../engine/catalogueDu';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { nombreDHommes } from '../engine/effectifs';
import { constaterDeces } from '../engine/fortune';
import { texteRedige } from '../hote/journal.testkit';
import { testScene } from '../scenes/scene.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { garderLesFichesDesPnj } from './combatPlacement';
import { avecLaPosition } from './compagnies';
import { runFlow } from './effets/effets';
import { changerLHabitant, ecartsDesHabitants } from './habitantsDeVille';
import { villeA, type VillePeuplee } from './monde/ville/changements';
import type { HabitantDeVille } from './monde/ville/gens';
import { refusDOpDuMonde } from './opsDuMonde';
import { lireSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { A, B, carte } from './tourDeCampagne.testkit';

const RENCONTRE = 'enc-mutants', MINUTE = 5000;

/** Le groupe à A, à la minute `MINUTE` ; la scène de fixture est celle de B. */
function monter(ici: typeof A | null = A): Banc {
  const c = carte(), scene = testScene();
  const banc = ouvrirLeBanc({ etat: {
    party: [combattantDeTest({ id: 'h', label: 'H', camp: 'groupe' })], gameTime: MINUTE,
    worldMap: { ...c, places: c.places.map(({ tenant: _tenant, ...p }) => (p.id === B ? { ...p, scene: { id: scene.id }, effectif: { guet: [{ id: 'soldat', count: 3 }] } } : p)) } as never, // ids littéraux du catalogue et de la scène
  } });
  banc.setState((s) => avecLaPosition(s, ici && { lieu: ici }));
  return banc;
}
const ecarts = (banc: Banc) => ecartsDesHabitants(banc.getState());
const op = (plus: object) => ({ op: 'changerUnHabitant', habitant: 'ada', ...plus }) as GameOp;
const jouer = (banc: Banc, ...ops: GameOp[]) => {
  const entrees = capterLesEntrees(banc);
  runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops } }, 'Fixture', { heroId: 'h' });
  return entrees.map((e) => texteRedige(e));
};

describe('un personnage de la scène tué au combat', () => {
  const combattre = () => {
    const banc = monter(), { party, worldMap } = banc.getState(), scene = testScene();
    banc.getState().chargerLeProjet({ scenes: [scene], entryId: scene.id, projet: null, worldMap });
    banc.setState({ party });
    banc.getState().lancerLeCombat(RENCONTRE);
    return { banc, adverses: banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis') };
  };
  const tuer = (banc: Banc, id: string) => {
    constaterDeces(banc.getState().battle!.combatants.find((c) => c.id === id)!, { genre: 'coup' }, 'h', [], catalogueDu(banc.getState()));
    checkBattleOver(banc.getState, banc.setState);
  };

  it('n’est plus de la ville de sa scène, lui seul, à sa minute ; l’effectif du lieu ne bouge pas', () => {
    const { banc, adverses } = combattre(), effectifs = () => banc.getState().worldMap!.places.map((p) => p.effectif), avant = effectifs();
    expect([adverses.length > 1, ecarts(banc)]).toEqual([true, {}]);
    const garde = adverses[0].id, minute = banc.getState().gameTime;
    tuer(banc, garde);
    expect(banc.getState().postesDesLieux).toEqual({ [B]: { habitants: { [garde]: { fin: { depuis: minute, mort: true } } } } });
    expect(effectifs()).toEqual(avant);
    const gens = adverses.map(({ id }) => ({ id, quartier: B, vie: 'guet', logis: { place: 'p' }, menage: id, journees: ['jour'], equipe: 0, habitudes: {} }) satisfies HabitantDeVille);
    const ville: VillePeuplee = { cat: catalogueDuProcessus(), gens, locaux: new Map(), etals: () => [], evenements: [], point: () => ({ x: 0, z: 0 }) };
    expect([minute - 1, minute].map((m) => villeA(ville, ecarts(banc), m).gens.map((h) => h.id))).toEqual([adverses.map((c) => c.id), adverses.slice(1).map((c) => c.id)]);
  });

  it('une créature engagée pour la rencontre, hors de la scène ou invoquée, ne s’écrit pas', () => {
    const { banc, adverses } = combattre(), b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [...b.combatants, { ...structuredClone(adverses[0]), id: 'renfort' }] } });
    banc.getState().battle!.combatants.find((c) => c.id === adverses[1].id)!.summon = { byId: 'h' };
    tuer(banc, 'renfort');
    tuer(banc, adverses[1].id);
    expect(ecarts(banc)).toEqual({});
  });
});

it('un personnage mort hors combat n’est plus de la ville de sa scène', () => {
  const banc = monter(), scene = testScene();
  garderLesFichesDesPnj(banc.getState, banc.setState, [{ ...combattantDeTest({ id: 'ada', label: 'Ada' }), dead: true }], scene.id);
  expect(banc.getState().postesDesLieux).toEqual({ [B]: { habitants: { ada: { fin: { depuis: MINUTE, mort: true } } } } });
});

describe('l’op `changerUnHabitant`', () => {
  const OUVRAGE = { vie: 'sergent', niveau: 2, emploi: { ou: [{ adresse: 'porte' }], armes: { lieu: 'q', poste: 'guet' } } };

  it('promeut, déménage et fait partir, chacun à sa minute, au lieu du groupe ; le journal le dit', () => {
    const banc = monter();
    expect(jouer(banc, op({ ouvrage: OUVRAGE }))).toEqual([expect.stringMatching(/^Un habitant de .+ a changé d’ouvrage\.$/)]);
    banc.setState({ gameTime: MINUTE + 60 });
    jouer(banc, op({ logis: { local: 'vide' } }));
    banc.setState({ gameTime: MINUTE + 90 });
    jouer(banc, op({ fin: 'depart' }), op({ habitant: 'odo', fin: 'mort' }));
    expect(banc.getState().postesDesLieux).toEqual({ [A]: { habitants: {
      ada: { ouvrage: { ...OUVRAGE, depuis: MINUTE }, logis: { depuis: MINUTE + 60, ou: { local: 'vide' } }, fin: { depuis: MINUTE + 90 } },
      odo: { fin: { depuis: MINUTE + 90, mort: true } },
    } } });
  });

  it('au lieu nommé, sans que le groupe s’y tienne ; hors des lieux ou à un lieu inconnu, elle se refuse', () => {
    const banc = monter(null);
    expect([jouer(banc, op({ fin: 'depart' })), ecarts(banc)]).toEqual([[], {}]);
    jouer(banc, op({ lieu: { id: B }, fin: 'depart' }));
    expect(Object.keys(banc.getState().postesDesLieux)).toEqual([B]);
    expect([{}, { lieu: { id: B } }, { lieu: { id: 'nulle-part' } }].map((l) => refusDOpDuMonde(banc.getState(), op({ ...l, fin: 'mort' })) === null)).toEqual([false, true, false]);
  });
});

describe('qui était en armes', () => {
  it('quitte une seule fois l’effectif de son poste ; mort, il est à remplacer', () => {
    const banc = monter(), partir = (habitant: string, fin: 'mort' | 'depart') => jouer(banc, op({ lieu: { id: B }, habitant, fin, poste: 'guet' }));
    const compte = () => [nombreDHommes(banc.getState().worldMap!.places.find((p) => p.id === B)!.effectif, 'guet'), nombreDHommes(banc.getState().postesDesLieux[B].manquants, 'guet')];
    partir('ada', 'depart');
    expect(compte()).toEqual([2, 0]);
    partir('odo', 'mort');
    partir('odo', 'mort');
    partir('ada', 'mort');
    expect(compte()).toEqual([1, 1]);
  });
});

describe('l’écart d’une personne', () => {
  it('reste un seul, au lieu qui le tient ; un mort ne change plus, et qui part puis meurt l’est depuis son départ', () => {
    const banc = monter(), changer = (lieu: typeof A, c: Parameters<typeof changerLHabitant>[4]) => changerLHabitant(banc.getState, banc.setState, lieu, 'ada', c);
    changer(A, { fin: 'depart' });
    banc.setState({ gameTime: MINUTE + 10 });
    changer(B, { fin: 'mort' });
    changer(B, { logis: { local: 'vide' } });
    expect(banc.getState().postesDesLieux).toEqual({ [A]: { habitants: { ada: { fin: { depuis: MINUTE, mort: true } } } } });
  });

  it('se lit de tous les lieux, à la même référence tant que rien n’y change, et laisse les postes du lieu', () => {
    const banc = monter(), manquants = { guet: [{ id: 'soldat', count: 1 }] } as never; // id littéral du catalogue
    banc.setState({ postesDesLieux: { [A]: { manquants } } });
    changerLHabitant(banc.getState, banc.setState, A, 'ada', { fin: 'mort' });
    changerLHabitant(banc.getState, banc.setState, B, 'odo', { fin: 'depart' });
    const lus = ecarts(banc);
    banc.setState({ gameTime: MINUTE + 1 });
    expect([Object.keys(lus), ecarts(banc) === lus, banc.getState().postesDesLieux[A].manquants]).toEqual([['ada', 'odo'], true, manquants]);
  });
});

describe('la sauvegarde', () => {
  const avecLesPostes = (banc: Banc, ecrire: (postes: Record<string, { habitants?: object }>) => object) => {
    const save = JSON.parse(sauverLeBanc(banc)) as { data: { postesDesLieux: Record<string, { habitants?: object }> } };
    return JSON.stringify({ ...save, data: { ...save.data, postesDesLieux: ecrire(save.data.postesDesLieux) } });
  };
  const habitee = () => {
    const banc = monter();
    jouer(banc, op({ ouvrage: { vie: 'sergent', emploi: { tournee: [{ place: 'puits' }] } }, logis: { adresse: 'auberge' } }), op({ habitant: 'odo', fin: 'mort' }));
    return banc;
  };

  it('l’aller-retour rend les mêmes écarts ; une sauvegarde au format courant sans la clé se rouvre', () => {
    const banc = habitee(), avant = ecarts(banc), texte = sauverLeBanc(banc), ancienne = avecLesPostes(banc, () => ({ [A]: {} })), neuf = ouvrirLeBanc();
    chargerSurLeBanc(neuf, texte);
    expect([Object.keys(avant), ecarts(neuf)]).toEqual([['ada', 'odo'], avant]);
    chargerSurLeBanc(neuf, ancienne);
    expect(ecarts(neuf)).toEqual({});
  });

  it('un habitant, une vie ou un lieu de ville inconnus s’ouvrent ; une forme inconnue se refuse', () => {
    const banc = habitee(), lire = (habitants: object) => typeof lireSave(avecLesPostes(banc, () => ({ [A]: { habitants } })), null, catalogueDu(banc.getState())) === 'object';
    expect([
      { disparu: { ouvrage: { depuis: 1, vie: 'metier-disparu', emploi: { ou: [{ local: 'maison-rasee' }] } } } },
      { ada: { fin: { depuis: 1.5 } } }, { ada: { logis: { depuis: 1, ou: { x: 1, z: 2 } } } }, { ada: { ouvrage: { depuis: 1 } } }, { ada: { horaires: [] } },
    ].map(lire)).toEqual([true, false, false, false, false]);
  });
});
