/**
 * LES JAUGES DE CAMPAGNE (MyEdO/game#7486) : l'op `jauge` à `groupe` déplace le score de la compagnie du porteur, son palier donne ses DR
 * aux Tests de ses membres selon l'interlocuteur, la Condition `jaugeDeCampagne` lit le palier, le carnet le dit ; chaque compagnie tient
 * les siennes, que gardent la bascule de compagnie, la sauvegarde et la coop. L'allégeance (EER 007 l.226-240) et le siège de Diesdorf
 * (EERC 109 l.17-64) sont la donnée livrée.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as jaugesSchema } from '../data/schemas/defs/sante/jauges';
import { conditionSchema } from '../data/schemas/grammaire/mecanique/conditions';
import { mecaniqueDe, gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { REGIMES_DU_MONDE } from '../data/schemas/grammaire/mecanique/regimes';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drPassifs } from '../engine/porteeDUnTest';
import { faitsDe } from '../engine/faits';
import { EMPTY_FLOW } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import { porteeDuSujet } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { zonesDuCarnet } from '../hote/ecran/carnet';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { conditionCtxDe } from './bourseFlow';
import { avanceEtapeCascade } from './cascade.testkit';
import { membreParId } from './compagnies';
import { deuxCompagnies } from './compagnies.testkit';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { engage } from './creation/engagement.testkit';
import type { IdDeCompagnie } from './designations';
import { runFlow } from './effets/effets';
import { jetsEnVue } from './jetsEnVue';
import { jaugesDeLaCompagnie } from './jaugesDeCampagne';
import { flowFromEffects, testFlow } from './monde/flow';
import { jouerLaCompagnie } from './compositionDuGroupe';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { emptyScene } from './monde/sceneNeuve';

const ALLEGEANCE = 'allegeance';
const SIEGE = 'siege-de-diesdorf';
const [SM, Sm, Um, UM] = ['sigmarite-militant', 'sigmarite-modere', 'ulricain-modere', 'ulricain-militant'] as const;
const CHARME = { skill: { id: 'charme' } };

/** `b1` est du groupe, `c1` de l'autre compagnie. */
function bancADeuxCompagnies(): { banc: Banc; bande: IdDeCompagnie; candidats: IdDeCompagnie } {
  const banc = ouvrirLeBanc();
  const compagnies = deuxCompagnies(banc.getState);
  banc.getState().recruterLeHeros(engage('b1'));
  banc.getState().recruterLeHeros(engage('c1'), compagnies.candidats);
  return { banc, ...compagnies };
}
const feuille = (jauge: string, quoi: object): Flow =>
  ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'jauge', groupe: true, jauge: { id: jauge }, ...quoi }] } }) as never;
const jouer = (banc: Banc, jauge: string, quoi: object, heroId = 'b1') => runFlow(banc.getState, banc.setState, feuille(jauge, quoi), 'jauge', { heroId });
const drapeau = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
const auPalier = (jauge: string, ...paliers: string[]) =>
  parserSousCatalogue(conditionSchema, { kind: 'jaugeDeCampagne', jauge: { id: jauge }, paliers }, catalogueDuProcessus()).data!;
const lit = (banc: Banc, jauge: string, palier: string, compagnie?: IdDeCompagnie): boolean =>
  evalCondition(auPalier(jauge, palier), conditionCtxDe(banc.getState(), compagnie), banc.getState().catalogue);
const membre = (banc: Banc, id = 'b1'): Combatant => membreParId(banc.getState(), id)!;
/** Les DR que le palier de l'allégeance donne au jet en vue. */
const auJet = (banc: Banc): number[] =>
  jetsEnVue(banc.getState()).flatMap((j) => j.lignes).flatMap((l) => ('modsDR' in l ? l.modsDR ?? [] : [])).filter((l) => l.label === 'Sigmarites militants').map((l) => l.dr);
/** Le DR que ses passifs donnent à `c` pour le Test `sujet`. */
const drDe = (c: Combatant, sujet: Parameters<typeof porteeDuSujet>[0] & object): number =>
  drPassifs(c, { ...sujet, ...porteeDuSujet(sujet, catalogueDuProcessus()) } as never, catalogueDuProcessus()).reduce((n, l) => n + (l.dr ?? 0), 0);

describe('l’allégeance, EER 007 l.226-240', () => {
  /** Chaque ligne du livre : un score, puis le DR face aux Sigmarites militants, modérés, aux neutres, aux Ulricains modérés, militants. */
  it.each([
    [6, [1, 0, -1, -2, -3]], [9, [1, 0, -1, -2, -3]],
    [3, [0, 0, 0, -1, -2]], [5, [0, 0, 0, -1, -2]],
    [-2, [-1, 0, 0, 0, -1]], [2, [-1, 0, 0, 0, -1]],
    [-5, [-2, -1, 0, 0, 0]], [-3, [-2, -1, 0, 0, 0]],
    [-6, [-3, -2, -1, 0, 1]], [-9, [-3, -2, -1, 0, 1]],
  ])('au score %i, les DR selon le camp en face : %j', (score, attendus) => {
    const { banc } = bancADeuxCompagnies();
    jouer(banc, ALLEGEANCE, { score });
    const face = (sujet: object) => [[SM], [Sm], ['noble'], [Um], [UM]].map((vsGroups) => drDe(membre(banc), { ...sujet, vsGroups } as never));
    expect(face(CHARME)).toEqual(attendus);
    expect(face({ skill: { id: 'commandement' } }), 'tout Test de Sociabilité').toEqual(attendus);
    expect(face({ skill: { id: 'athletisme' } }), 'aucun autre').toEqual([0, 0, 0, 0, 0]);
    expect(drDe(membre(banc), CHARME as never), 'personne en face').toBe(0);
  });

  it('sans jauge posée, aucun DR ; posée à sa base, le palier des neutres', () => {
    const { banc } = bancADeuxCompagnies();
    expect(drDe(membre(banc), { ...CHARME, vsGroups: [SM] } as never)).toBe(0);
    jouer(banc, ALLEGEANCE, { delta: 0 });
    expect(banc.getState().jauges).toEqual({ [ALLEGEANCE]: { score: -2 } });
    expect(drDe(membre(banc), { ...CHARME, vsGroups: [SM] } as never)).toBe(-1);
  });

  it('un Test de scène l’applique, au nom du palier', () => {
    const { banc } = bancADeuxCompagnies();
    jouer(banc, ALLEGEANCE, { score: 6 });
    runFlow(banc.getState, banc.setState, testFlow({ ...CHARME, vsGroups: [UM] }, EMPTY_FLOW, EMPTY_FLOW));
    expect(auJet(banc)).toEqual([-3]);
  });

  it('un Test de scène dans un dialogue, et le Marchandage, lisent le camp du PNJ sur sa fiche', () => {
    const face = (groupes: string[], ouvrir: (banc: Banc) => void) => {
      const { banc } = bancADeuxCompagnies();
      jouer(banc, ALLEGEANCE, { score: 6 });
      const scene = emptyScene('scene-du-pnj', 4, 4);
      scene.entities.push({
        id: 'pnj', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, statblock: { type: 'statblock', label: 'Pnj', char: {}, groupes },
        merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' },
      } as never);
      banc.setState({ scene });
      ouvrir(banc);
      return auJet(banc);
    };
    const parler = (banc: Banc) => {
      banc.setState({ dialogue: { nodeId: 'n', session: 1, speakerId: 'pnj', dialogue: { id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [] }] } as never } });
      runFlow(banc.getState, banc.setState, testFlow(CHARME, EMPTY_FLOW, EMPTY_FLOW));
    };
    const marchander = (banc: Banc) => {
      banc.getState().ouvrirLeMarchand('pnj');
      banc.getState().fenetreChoisir('marchand', 'marchander', 'achat');
    };
    for (const ouvrir of [parler, marchander]) expect([[UM], [Um], ['humain'], [SM]].map((g) => face(g, ouvrir)), ouvrir.name).toEqual([[-3], [-2], [-1], [1]]);
  });

  it('chacun pour soi et en secret, le camp du PNJ compte au dé jeté', () => {
    const jetFaceA = (groupes: string[], plus: object) => {
      const { banc } = bancADeuxCompagnies();
      jouer(banc, ALLEGEANCE, { score: 6 });
      const scene = emptyScene('scene-du-pnj', 4, 4);
      scene.entities.push({ id: 'pnj', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, statblock: { type: 'statblock', label: 'Pnj', char: {}, groupes } } as never);
      banc.setState({ scene, dialogue: { nodeId: 'n', session: 1, speakerId: 'pnj', dialogue: { id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [] }] } as never } });
      imposerLesD100(11);
      runFlow(banc.getState, banc.setState, testFlow({ ...CHARME, ...plus } as never, flowFromEffects([{ type: 'setFlag', flag: 'reussi', value: true }]), flowFromEffects([{ type: 'setFlag', flag: 'rate', value: true }])));
      return banc;
    };
    expect([[UM], [SM]].map((g) => auJet(jetFaceA(g, { chacun: 'pourSoi' })))).toEqual([[-3], [1]]);
    const secret = (groupes: string[]) => jetFaceA(groupes, { secret: true, drRequis: 2 }).getState().flags;
    expect([secret([UM]), secret([SM])], '11 contre 50 : +4 DR, puis −3 ou +1').toEqual([{ rate: true }, { reussi: true }]);
  });

  it('en opposé hors combat, le camp de l’adversaire compte au jet de qui l’affronte', () => {
    const humain = garanti(catalogueDuProcessus('bibliotheque')['creatures.json']?.find((c) => c.id === 'humain'), 'humain', 'profil');
    const enOppose = (camp: string) => {
      const { banc } = bancADeuxCompagnies();
      banc.setState({ catalogue: catalogueAvec({ 'creatures.json': [{ ...humain, id: 'adepte-de-fixture', grantGroups: ['humain', camp] }] } as never) });
      jouer(banc, ALLEGEANCE, { score: 6 });
      runFlow(banc.getState, banc.setState, testFlow({ ...CHARME, stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } }, opposed: { attacker: 'force-mentale', adversaire: { id: 'adepte-de-fixture' } } } as never, EMPTY_FLOW, EMPTY_FLOW));
      const auCurseur = () => banc.getState().pendingCascade?.participants[banc.getState().pendingCascade!.cursor]?.kind;
      while (auCurseur() && auCurseur() !== 'testOppose') avanceEtapeCascade(banc.getState);
      return auJet(banc);
    };
    expect([UM, SM].map(enOppose)).toEqual([[-3], [1]]);
  });

  it('face à une fiche, ses Groupes perçus : un Trait dissimulé n’en donne aucun', () => {
    const { banc } = bancADeuxCompagnies();
    jouer(banc, ALLEGEANCE, { score: 6 });
    const pnj = (plus: Partial<Combatant>) => combattantDeTest({ id: 'pnj', label: 'Pnj', camp: 'neutre', ...plus });
    const face = (adversaire: Combatant) => drDe(membre(banc), { ...CHARME, adversaire } as never);
    expect([face(pnj({ groups: [UM] })), face(pnj({ groups: ['noble'] })), face(pnj({}))]).toEqual([-3, -1, -1]);
    const demon = { kind: 'interlocuteur' as const, groupes: ['demon'] };
    const vu = (adversaire: Combatant) => {
      const { vsGroups } = porteeDuSujet({ adversaire } as never, catalogueDuProcessus());
      return evalCondition(demon as never, { interlocuteur: { groups: vsGroups ?? [], statut: undefined } } as never, catalogueDuProcessus());
    };
    expect([vu(pnj({ traits: [{ id: 'demoniaque' }] as never })), vu(pnj({ traits: [{ id: 'demoniaque', hidden: true }] as never }))]).toEqual([true, false]);
  });
});

describe('l’op, la Condition et le journal', () => {
  it('l’op varie, pose, compte un facteur, et le journal dit le palier franchi', () => {
    const { banc } = bancADeuxCompagnies();
    banc.setState({ journal: [] });
    jouer(banc, ALLEGEANCE, { delta: 5 });
    expect(banc.getState().jauges).toEqual({ [ALLEGEANCE]: { score: 3 } });
    expect(faitsDe(banc.getState().journal)).toEqual([expect.objectContaining({ genre: 'jauge', valeur: 5, total: 3, bande: { id: 'sigmarites-moderes', nom: 'Sigmarites modérés' } })]);
    jouer(banc, SIEGE, { facteur: { id: 'etelka' } });
    expect(banc.getState().jauges[SIEGE].score, 'EERC 109 l.18').toBe(53);
    for (let n = 0; n < 2; n++) jouer(banc, SIEGE, { facteur: { id: 'combattants-tues' } });
    expect(banc.getState().jauges[SIEGE].score, '« Pour chaque tranche », EERC 109 l.22').toBe(55);
  });

  it('la Condition ouvre une branche au palier tenu, la base sans état', () => {
    const { banc } = bancADeuxCompagnies();
    const si = (flag: string): Flow => ({ kind: 'si', condition: auPalier(ALLEGEANCE, 'ulricains-moderes', 'ulricains-militants'), alors: drapeau(flag), sinon: drapeau(`pas-${flag}`) });
    runFlow(banc.getState, banc.setState, si('a'), 'si', { heroId: 'b1' });
    jouer(banc, ALLEGEANCE, { delta: -1 });
    runFlow(banc.getState, banc.setState, si('b'), 'si', { heroId: 'b1' });
    expect(banc.getState().flags).toEqual(expect.objectContaining({ 'pas-a': true, b: true }));
    expect(lit(banc, ALLEGEANCE, 'neutres')).toBe(false);
  });

  it('une jauge de campagne refuse une cadence, un facteur à dés, un palier et un facteur inconnus', () => {
    const cat = catalogueDuProcessus();
    const recue = (schema: Parameters<typeof parserSousCatalogue>[0], v: object) => parserSousCatalogue(schema, v, cat).success;
    const condition = (jauge: string, palier: string) => recue(conditionSchema, { kind: 'jaugeDeCampagne', jauge: { id: jauge }, paliers: [palier] });
    expect([condition(ALLEGEANCE, 'neutres'), condition(ALLEGEANCE, 'inconnu'), condition('humeur-de-manann', 'neutres')]).toEqual([true, false, false]);
    const op = (quoi: object, jauge = SIEGE, schema: z.ZodType = mecaniqueDe(REGIMES_DU_MONDE).gameOp) => recue(schema, { op: 'jauge', groupe: true, jauge: { id: jauge }, ...quoi });
    expect([op({ delta: 1 }), op({ facteur: { id: 'etelka' } }), op({ facteur: { id: 'inconnu' } }), op({}), op({ delta: 1, score: 2 }), op({ delta: 1 }, 'humeur-de-manann')])
      .toEqual([true, true, false, false, false, false]);
    expect([op({ delta: 1, groupe: undefined }), op({ delta: 1 }, SIEGE, gameOpSchema)], 'sans `groupe`, ou hors d’un conteneur du monde').toEqual([false, false]);
  });
});

describe('le siège de Diesdorf, EERC 109 l.17-64', () => {
  /** Les issues au score : les Points de la Couronne moins ceux de Diesdorf, sur une base de 50. */
  it.each([
    [29, 'repoussee'], [30, 'mur-repris'], [39, 'mur-repris'], [40, 'porte-franchie'], [49, 'porte-franchie'],
    [50, 'tombee-dans-la-nuit'], [59, 'tombee-dans-la-nuit'], [60, 'submergee'],
  ])('à %i : %s, que le journal et le carnet taisent', (score, palier) => {
    const { banc } = bancADeuxCompagnies();
    jouer(banc, SIEGE, { score: 1 });
    banc.setState({ journal: [] });
    jouer(banc, SIEGE, { score });
    expect(lit(banc, SIEGE, palier)).toBe(true);
    expect(JSON.stringify(banc.getState().journal)).not.toContain(palier);
    expect(JSON.stringify(zonesDuCarnet(banc.getState()))).not.toContain(SIEGE);
  });

  it.each([[true, 'repoussee'], [false, 'rasee']])('de 40 à 49 points, les portes départagent les deux dénouements : assez de portes scellées %s, « %s »', (scellees, denouement) => {
    const { banc } = bancADeuxCompagnies();
    jouer(banc, SIEGE, { delta: -2 });
    if (scellees) runFlow(banc.getState, banc.setState, drapeau('portes-scellees'), 'portes', { heroId: 'b1' });
    const flow: Flow = { kind: 'si', condition: { kind: 'all', of: [auPalier(SIEGE, 'porte-franchie'), { kind: 'flag', expr: '!portes-scellees' }] }, alors: drapeau('rasee'), sinon: drapeau('repoussee') };
    runFlow(banc.getState, banc.setState, flow, 'siège', { heroId: 'b1' });
    expect(['rasee', 'repoussee'].filter((f) => banc.getState().flags[f])).toEqual([denouement]);
  });
});

describe('à qui est le score', () => {
  it('chaque compagnie tient le sien : l’op, la Condition et les DR ; la bascule de compagnie les laisse à chacune', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies();
    jouer(banc, ALLEGEANCE, { score: 6 });
    jouer(banc, ALLEGEANCE, { score: -6 }, 'c1');
    const scores = () => [bande, candidats].map((c) => jaugesDeLaCompagnie(banc.getState(), c)[ALLEGEANCE]?.score);
    expect(scores()).toEqual([6, -6]);
    expect([lit(banc, ALLEGEANCE, 'ulricains-militants', candidats), lit(banc, ALLEGEANCE, 'ulricains-militants', bande)]).toEqual([true, false]);
    jouerLaCompagnie(banc.getState, banc.setState, candidats);
    expect(scores()).toEqual([6, -6]);
    expect(banc.getState().jauges).toEqual({ [ALLEGEANCE]: { score: -6 } });
    expect(drDe(membre(banc, 'c1'), { ...CHARME, vsGroups: [UM] } as never)).toBe(1);
    jouerLaCompagnie(banc.getState, banc.setState, bande);
    expect(scores()).toEqual([6, -6]);
  });

  it('la save rend le score des deux compagnies, et refuse un état mal formé ou une jauge d’un autre porteur', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies();
    jouer(banc, ALLEGEANCE, { score: 4 });
    jouer(banc, ALLEGEANCE, { score: -4 }, 'c1');
    const save = snapshotSave(banc.getState(), '2026-12-30T00:00:00.000Z');
    const lue = lireSave(JSON.stringify(save), null);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat } = chargerLaSave(lue);
    expect([bande, candidats].map((c) => jaugesDeLaCompagnie(etat, c)[ALLEGEANCE])).toEqual([{ score: 4 }, { score: -4 }]);
    const avec = (jauges: object) => lireSave(JSON.stringify({ ...save, data: { ...save.data, jauges } }), null);
    expect([avec({ [ALLEGEANCE]: { score: 'haut' } }), avec({ 'humeur-de-manann': { score: 1 } })].map((r) => typeof r)).toEqual(['string', 'string']);
  });

  it('un invité reçoit le score, et lit au carnet le palier et ses effets', () => {
    const { banc } = bancADeuxCompagnies();
    jouer(banc, ALLEGEANCE, { score: -6 });
    const invite = appliquerLInstantane(JSON.parse(JSON.stringify(instantaneDeLaCoop(banc.getState()))), banc.getState()).etat;
    expect(invite.jauges).toEqual({ [ALLEGEANCE]: { score: -6 } });
    const page = zonesDuCarnet({ ...banc.getState(), ...invite })['carnet.affaires'].find((e) => e.id === `jauge/${ALLEGEANCE}`)!;
    expect(page.nom).toBe('Allégeance');
    expect(page.elements.map((e) => ('texte' in e ? e.texte : 'libelle' in e ? e.libelle : e.id))).toMatchInlineSnapshot(`
      [
        "Ulricains militants",
        "gagne +1 DR aux Tests de Sociabilité contre Ulricain militant",
        "subit −1 DR aux Tests de Sociabilité, quand l'interlocuteur est du groupe Vivant et l'interlocuteur n'est d'aucun de ces groupes : Sigmarite militant/Sigmarite modéré/Ulricain modéré/Ulricain militant",
        "subit −2 DR aux Tests de Sociabilité contre Sigmarite modéré",
        "subit −3 DR aux Tests de Sociabilité contre Sigmarite militant",
      ]
    `);
  });
});

it('le schéma refuse au porteur `campagne` une cadence et un facteur à dés', () => {
  const jauge = { id: 'score', type: 'jauges', label: 'Score', porteur: 'campagne', base: 0, facteurs: [], source: { book: 'empire-en-ruine', page: 14 } };
  const recue = (plus: object) => parserSousCatalogue(jaugesSchema, [{ ...jauge, ...plus }], catalogueDuProcessus()).success;
  const facteur = { id: 'de', label: 'Un dé', effet: { sign: 1, dice: { n: 1, sides: 10 } }, source: { book: 'empire-en-ruine-compagnon', page: 100 } };
  expect([recue({}), recue({ cadence: { mois: 1 } }), recue({ facteurs: [facteur] })]).toEqual([true, false, false]);
});
