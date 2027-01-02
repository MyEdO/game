/**
 * #7465 — à 4 mètres au plus, le maître lié possède les deux Talents du Trait de compagnon de chacun de ses familiers ;
 * un Talent qu'il a acquis lui vaut +1 DR. En combat comme en scène, à l'entrée, à la sortie et au chargement.
 * ADE3 70 l.25 ; ADE3 71 l.15
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { talentDamageReduction } from '../engine/combatFeatures/dispatch';
import { poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { sourceDeLaGraine } from './rollSeam';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import { applyOps } from '../engine/ops';
import type { Possession } from '../engine/possession';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { PASSE } from './laissezPasser.testkit';
import { drFixe } from '../engine/tests.testkit';
import { finalizeBattle } from './combat/victoire';
import { touchActors } from './combatOrParty';
import { creerPartie } from './index';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { inBattleId, porteurParId } from './monde/combatants';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { type SaveGame } from './persistance/formeDeLaSave';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { transitionDuJeu } from './transitionDuJeu';
import { talentTestSLBonus } from '../engine/drDuPorteur.testkit';
import { COND } from '../engine/etatsNommes';

type Bete = Possession & { nature: 'bete' };
type Etat = ReturnType<Banc['getState']>;

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  g().ensemencerLeTirage(7);
});

const g = () => banc.getState();
const cat = () => g().catalogue;
const heros = (label: string, seed: number, talents: Combatant['talents'] = []): Combatant =>
  ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed }, cat()), talents });
const lien = () => collectionDuCatalogue('traits', cat()).find((t) => t.capabilities?.lienDeVie)!.id;
const familier = (ownerId: string, plus: Partial<Bete> = {}): Bete => {
  const f = collectionDuCatalogue('creatures', cat()).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;
  const bete: Bete = { uid: 'pos-a', nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: f.id }, learnedTraits: [lien(), 'compagnon-resilience'], ...plus };
  return naitreEnPersonnage(bete, choixParDefaut(entreeDe('species', f.especeDeNaissance!.id, cat())!, cat()), sourceDeLaGraine, cat());
};
/** Le maître et ses bêtes, au groupe avec un autre héros. */
const poser = (maitre: Combatant, ...betes: Bete[]) => {
  banc.setState({ party: [maitre, heros('Autre', 2)] });
  banc.setState({ possessions: betes });
};
const engager = () => {
  const { possessions } = g();
  g().lancerLaScene({ ...testScene(), metresPerTile: 1 });
  banc.setState({ possessions });
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
};
/** Pose la bête `uid` à `cases` mètres de son maître, sur la file de combat. */
const ecarter = (uid: string, ownerId: string, cases: number) => {
  const battle = g().battle!;
  const { x, y, h } = inBattleId(battle, ownerId)!.pos!;
  inBattleId(battle, uid)!.pos = { x: x + cases, y, ...(h === undefined ? {} : { h }) };
  banc.setState({ battle: { ...battle } });
};
const lu = (id: string) => porteurParId(g(), id)!;
const octrois = (id: string) => (lu(id).passifsProjetes ?? []).flatMap(({ op, de }) => (op.op === 'grantTalent' ? [`${de}:${op.talent.id}`] : []));
const RESILIENCE = ['robuste', 'perseverant'];
const talents = (id: string) => effectiveTalents(lu(id), cat()).map((t) => t.talentId);
const DE_LA_BETE = RESILIENCE.map((t) => `pos-a:${t}`);

describe('en scène', () => {
  it('le maître lié possède les deux Talents, sans les acquérir ; son voisin et la bête, aucun', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    expect(octrois(maitre.id)).toEqual(DE_LA_BETE);
    expect(talents(maitre.id)).toEqual(RESILIENCE);
    expect(lu(maitre.id).talents).toEqual([]);
    expect(g().party[1].passifsProjetes).toBeUndefined();
    expect(lu(maitre.id), 'un flux qui tient le héros le garde').toBe(maitre);
  });

  it.each([
    ['remisée à un lieu', { location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } }],
    ['sans lien', { learnedTraits: ['compagnon-resilience'] }],
    ['détruite', { destroyed: true }],
  ] as [string, Partial<Bete>][])('bête %s : rien', (_cas, plus) => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    expect(octrois(maitre.id)).toEqual(DE_LA_BETE);
    banc.setState({ possessions: [{ ...familier(maitre.id), ...plus } as Bete] });
    expect(lu(maitre.id).passifsProjetes).toBeUndefined();
  });

  it('bête Inconsciente : rien, puis l’aura revient', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    poserLEtat(lu('pos-a'), COND.inconscient, 1, cat(), { auteur: null });
    banc.setState(touchActors(g()));
    expect(octrois(maitre.id)).toEqual([]);
    retirerLEtat(lu('pos-a'), COND.inconscient, 1, cat());
    banc.setState(touchActors(g()));
    expect(octrois(maitre.id)).toEqual(DE_LA_BETE);
  });

  it('la bête placée reçoit ce que le lieu tient, et le rend', () => {
    const maitre = heros('Maître', 1);
    const effet = { label: 'sort', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'tantQue', when: { kind: 'eclairage', who: 'target', est: ['noir'] }, passive: [{ op: 'grantTrait', trait: { id: 'peur', value: 2 } }] }] };
    banc.setState({ scene: testScene(), lightLevel: 0 });
    poser(maitre, familier(maitre.id, { corps: { activeEffects: [effet] } } as never));
    const peur = () => lu('pos-a').traits?.some((t) => t.id === 'peur' && t.value === 2) ?? false;
    expect(peur()).toBe(true);
    banc.setState({ lightLevel: 1 });
    expect(peur()).toBe(false);
  });

  it('le maître en réserve la reçoit aussi', () => {
    const maitre = heros('Maître', 1);
    banc.setState({
      party: [heros('Autre', 2)], possessions: [familier(maitre.id)],
      compagnies: g().compagnies.map((c) => (c.id === ID_DE_LA_COMPAGNIE_DU_GROUPE ? { ...c, reserve: [{ heros: maitre }] } : c)),
    } as Partial<Etat>);
    expect(g().compagnies.flatMap((c) => c.reserve).map((m) => m.heros.passifsProjetes?.length)).toEqual([2]);
  });

  it('une écriture du groupe ne relit pas les héros en réserve ; une écriture des possessions les relit tous (MyEdO/game#7689)', () => {
    const [maitre, autre] = [heros('Maître', 1), heros('Autre', 2)];
    let lectures = 0;
    const suivi = new Proxy(autre, { get: (h, champ) => { if (champ === 'talents') lectures++; return Reflect.get(h, champ); } });
    const avant: Etat = {
      ...g(), party: [maitre], possessions: [familier(maitre.id), familier(autre.id, { uid: 'pos-b' })],
      compagnies: g().compagnies.map((c) => (c.id === ID_DE_LA_COMPAGNIE_DU_GROUPE ? { ...c, reserve: [{ heros: suivi, lieu: null }] } : c)),
    };
    expect(transitionDuJeu(avant, { ...avant, party: [{ ...maitre }] })?.party?.[0].passifsProjetes?.length, 'le maître réécrit reçoit l’aura').toBe(2);
    expect(lectures).toBe(0);
    expect(transitionDuJeu(avant, { ...avant, possessions: [...avant.possessions] })?.compagnies?.flatMap((c) => c.reserve).map((m) => m.heros.passifsProjetes?.length)).toEqual([2]);
    expect(lectures).toBeGreaterThan(0);
  });

  it('rejouée sans changement, l’observation ne rend rien', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    const s = g();
    expect(transitionDuJeu(s, { ...s, party: [...s.party], possessions: [...s.possessions] })).toBeNull();
    expect(transitionDuJeu(s, { ...s, gameTime: s.gameTime + 1 })).toBeNull();
  });
});

describe('en combat', () => {
  it.each([[4, DE_LA_BETE], [5, []]] as const)('à %i mètres', (metres, attendu) => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    engager();
    ecarter('pos-a', maitre.id, metres);
    expect(octrois(maitre.id)).toEqual(attendu);
    expect(g().battle!.combatants.filter((c) => c.passifsProjetes).map((c) => c.id)).toEqual(attendu.length ? [maitre.id] : []);
  });

  it('Lien spirituel supérieur : les Talents viennent à distance, l’Assistance reste à 4 mètres (HEPG 47 l.127)', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    engager();
    applyOps(lu('pos-a'), [{ op: 'aura', rangeM: 4, affects: 'maitre', passive: [{ op: 'assistance', tests: [{ skill: { id: 'focalisation' } }] }] }], { auteurId: null, idNeuf: idsDeTest });
    const recus = (cases: number) => { ecarter('pos-a', maitre.id, cases); return [octrois(maitre.id), (lu(maitre.id).passifsProjetes ?? []).filter(({ op }) => op.op === 'assistance').length]; };
    expect([recus(4), recus(9)]).toEqual([[DE_LA_BETE, 1], [[], 0]]);
    const sort = entreeDe('spells', 'lien-spirituel-superieur', cat())!;
    applyCast(banc.getState, banc.setState, PASSE, lu(maitre.id), [lu(maitre.id)], { ...sort, spec: undefined } as never, { cast: true, roll: 11, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 }, false);
    expect([recus(4), recus(9)]).toEqual([[DE_LA_BETE, 1], [DE_LA_BETE, 0]]);
  });

  it('bête Inconsciente ou sans lien : rien', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id), familier(maitre.id, { uid: 'pos-b', learnedTraits: ['compagnon-duperie'] }));
    engager();
    expect(octrois(maitre.id)).toEqual(DE_LA_BETE);
    poserLEtat(lu('pos-a'), COND.inconscient, 1, cat(), { auteur: null });
    banc.setState(touchActors(g()));
    expect(octrois(maitre.id)).toEqual([]);
  });

  it('l’entrée et la sortie reprojettent l’aura', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    engager();
    expect(octrois(maitre.id)).toEqual(DE_LA_BETE);
    ecarter('pos-a', maitre.id, 5);
    expect(octrois(maitre.id)).toEqual([]);
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: { ...g().battle!, over: { groupe: 'victoire' } } });
    expect(octrois(maitre.id), 'après le report').toEqual(DE_LA_BETE);
    banc.setState({ battle: null });
    expect(octrois(maitre.id)).toEqual(DE_LA_BETE);
  });

  it('une bête morte au combat n’en projette plus à la sortie', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    engager();
    lu('pos-a').dead = true;
    banc.setState(touchActors(g()));
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: { ...g().battle!, over: { groupe: 'victoire' } } });
    expect(octrois(maitre.id), 'après le report').toEqual([]);
    banc.setState({ battle: null });
    expect(octrois(maitre.id)).toEqual([]);
  });
});

describe('Talent déjà acquis, plusieurs familiers', () => {
  const ESCALADE = { skill: { id: 'escalade' } } as const;
  /** Donne aux bêtes en combat l'aura au maître de `talent`, par l'op `aura`. */
  const auraDe = (talent: string, ...uids: string[]) => {
    for (const uid of uids) {
      applyOps(lu(uid), [{ op: 'aura', rangeM: 4, affects: 'maitre', passive: [{ op: 'grantTalent', talent: { id: talent } }] }], { auteurId: null, idNeuf: idsDeTest, label: 'Aura' });
    }
    banc.setState(touchActors(g()));
  };

  it.each([[[], 1], [[{ talentId: 'grimpeur', times: 1 }], 2], [[{ talentId: 'grimpeur', times: 2 }], 3]] as [Combatant['talents'], number][])(
    'Grimpeur acquis %j : %i DR, deux familiers comptant une fois', (acquis, dr) => {
      const maitre = heros('Maître', 1, acquis);
      poser(maitre, familier(maitre.id), familier(maitre.id, { uid: 'pos-b' }));
      engager();
      expect(talentTestSLBonus(lu(maitre.id), ESCALADE, undefined, cat())).toBe(acquis[0]?.times ?? 0);
      auraDe('grimpeur', 'pos-a', 'pos-b');
      expect(octrois(maitre.id).filter((o) => o.endsWith(':grimpeur'))).toHaveLength(2);
      expect(talentTestSLBonus(lu(maitre.id), ESCALADE, undefined, cat())).toBe(dr);
      expect(effectiveTalents(lu(maitre.id), cat()).filter((t) => t.talentId === 'grimpeur')).toEqual([{ talentId: 'grimpeur', times: acquis[0]?.times ?? 1 }]);
    });

  it.each([[[], 1], [[{ talentId: 'robuste', times: 2 }], 2]] as [Combatant['talents'], number][])('Robuste acquis %j : les Dégâts réduits de %i', (acquis, attendu) => {
    const maitre = heros('Maître', 1, acquis);
    poser(maitre);
    expect(talentDamageReduction(lu(maitre.id), cat())).toBe(acquis[0]?.times ?? 0);
    banc.setState({ possessions: [familier(maitre.id)] });
    expect(talentDamageReduction(lu(maitre.id), cat())).toBe(attendu);
  });

  it('deux familiers de Traits différents : les quatre Talents', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id), familier(maitre.id, { uid: 'pos-b', learnedTraits: [lien(), 'compagnon-duperie'] }));
    expect(talents(maitre.id)).toEqual([...RESILIENCE, 'baratiner', 'intrigant']);
  });
});

describe('sauvegarde', () => {
  it('l’aura ne se persiste pas ; la partie rouverte la reprojette, sans écriture', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    const texte = sauverLeBanc(banc);
    expect(texte).not.toContain('passifsProjetes');
    const { etat } = chargerLaSave(lireSave(texte, null, cat()) as SaveGame, cat());
    expect(etat.party[0].passifsProjetes).toBeUndefined();
    const partie = creerPartie(etat, { graine: 1, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {}, catalogue: cat() });
    try {
      expect(partie.etat().party[0].passifsProjetes?.map((m) => m.de)).toEqual(['pos-a', 'pos-a']);
    } finally {
      partie.fermer();
    }
  });

  it('chargée sur une partie ouverte, et en rencontre : reprojetée', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    engager();
    expect(JSON.stringify(snapshotSave(g(), 'x'))).not.toContain('passifsProjetes');
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(octrois(maitre.id)).toEqual(DE_LA_BETE);
  });
});
