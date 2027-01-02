/**
 * LES OBJECTIFS SECRETS EN COOP (MyEdO/game#5278) : un salon et deux invités sur ports factices ; chacun choisit le sien, l'instantané
 * qu'un siège reçoit ne porte jamais ce qu'un autre a pris, le solde se tait, et la révélation, par l'Effet ou par la fin de la
 * partie, le montre à tous.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { ConditionCondCtx } from '../../data/schemas/grammaire/campagne';
import { EMPTY_FLOW } from '../../engine/flowCore';
import { bourseBrass } from '../../engine/bourse';
import { ouvrirLeBanc, type Banc } from '../../noyau/banc.testkit';
import { carnetEnVue } from '../../noyau/campagne';
import { membreParId } from '../../noyau/compagnies';
import { appliquerLInstantane, buildDeLaCoop } from '../../noyau/coop';
import { engage } from '../../noyau/creation/engagement.testkit';
import { relireLesConditionsDEtat, runFlow } from '../../noyau/effets/effets';
import { initialNet, type EtatDeJeu, type Jeu } from '../../noyau/etat';
import { appliquerLIntentionDUnSiege } from '../../noyau/intentionsDeSiege';
import { emptyNarratif } from '../../noyau/monde/campaignNarratif';
import { vueDuSiege } from '../../noyau/objectifsSecrets';
import { chargerLaSave, lireSave, snapshotSave } from '../../noyau/persistance/save';
import { testScene } from '../../scenes/scene.testkit';
import { redigerLEntree } from '../journal';
import { PROTOCOL_VERSION, serializeMessage } from './protocol';
import { FakeSocket, instantanesAuSiege, portsDuTest, roomOuverte, stockageEnMap } from './relay.testkit';
import { creerLeSalon, type Salon } from './salon';
import { etatInitialDuJeu } from '../../noyau/etatInitial';

const [HOTE, ANNA, BERTHE] = ['hote', 'anna', 'berthe'] as const;
const SCEAU = 'Voler le sceau de fixture';
const CARAVANE = 'Égarer la caravane de fixture';
const quand = (expr: string): ConditionCondCtx => ({ kind: 'flag', expr });
const secret = (id: string, titre: string): Flow => ({ kind: 'effet', effet: {
  type: 'setObjective', id, titre, desc: `${titre}, sans être vu.`, secret: true, when: quand(`${id}-fait`), montantAuSolde: { brass: 12 }, auSolde: { kind: 'effet', effet: { type: 'setFlag', flag: `${id}-paye`, value: true } },
} }) as Flow;
const TIRAGE = { kind: 'choix', invite: 'Votre objectif', chacunParmi: ['vivant'], options: [
  { id: 'sceau', label: 'Le sceau', flow: secret('sceau', SCEAU) },
  { id: 'caravane', label: 'La caravane', flow: secret('caravane', CARAVANE) },
  { id: 'aucun', label: 'Aucun', flow: { kind: 'sequence', etapes: [] } },
] } as unknown as Flow;

let banc: Banc;
let salon: Salon;
let ws: FakeSocket;
const etat = (): Jeu => banc.getState();
const jouer = (flow: Flow, heroId?: string) => {
  runFlow(banc.getState, banc.setState, flow, 'Fixture', heroId === undefined ? undefined : { heroId });
  relireLesConditionsDEtat(banc.getState, banc.setState);
};
const poser = (flag: string) => jouer({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
const reveler = (id?: string) => jouer({ kind: 'effet', effet: { type: 'revelerLesObjectifs', ...(id ? { id } : {}) } });
const intention = (siege: number, action: string, args: unknown[]) =>
  ws.receive(JSON.stringify({ from: siege, data: serializeMessage({ kind: 'intent', action, args, seat: 0 }) }));
/** Tout ce que le siège `siege` a reçu de l'hôte, le dernier instantané en fin. */
async function recus(siege: number): Promise<string[]> {
  await vi.advanceTimersByTimeAsync(1_000);
  return instantanesAuSiege(ws, siege);
}
/** L'état de l'invité au siège `siege`, sur le dernier instantané reçu. */
async function chez(siege: number): Promise<EtatDeJeu> {
  const { data } = JSON.parse((await recus(siege)).pop()!) as { data: Record<string, unknown> };
  return appliquerLInstantane(data, { ...etatInitialDuJeu(), catalogue: banc.getState().catalogue, net: { ...initialNet(), mode: 'invite', mySeat: siege } }).etat;
}
const auCarnet = (s: EtatDeJeu): [string, string | undefined, string][] =>
  carnetEnVue({ ...s, catalogue: banc.getState().catalogue } as never).objectifs.flatMap((o) => (o.nature === 'objectif' ? [[o.objectif.nom, o.porteur?.id, o.etat] as [string, string | undefined, string]] : []));
const lignes = (s: Pick<Jeu, 'journal'>): string => s.journal.map((e) => redigerLEntree(e)).join('\n');
/** L'étape au curseur, choisie `cle` puis validée par le siège `siege` de son héros. */
async function choisir(siege: number, cle: string): Promise<void> {
  const pc = etat().pendingCascade!;
  const { id } = pc.participants[pc.cursor]!;
  if (siege === 0) { banc.getState().jetRegler('cascade', 'choix', cle, id); banc.getState().jetValider('cascade'); return; }
  intention(siege, 'jetRegler', ['cascade', 'choix', cle, id]);
  intention(siege, 'jetValider', ['cascade']);
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(async () => {
  vi.useFakeTimers();
  FakeSocket.instances = [];
  banc = ouvrirLeBanc();
  banc.getState().lancerLaScene(testScene());
  banc.setState({ campaignNarratif: null });
  for (const id of [HOTE, ANNA, BERTHE]) banc.getState().recruterLeHeros(engage(id));
  salon = creerLeSalon({ ...portsDuTest(), relais: () => 'http://localhost:8787', fetch: roomOuverte, stockage: stockageEnMap().stockage, abonner: (ecouteur) => banc.subscribe(ecouteur) });
  expect(await salon.heberger(banc.getState, (action, args, siege) => { appliquerLIntentionDUnSiege(banc.getState, siege, action, args); }, 'Hôte', () => {})).toBeNull();
  ws = FakeSocket.last!;
  ws.open();
  for (const [siege, name] of [[1, 'Anna'], [2, 'Berthe']] as const) {
    ws.receive(JSON.stringify({ evt: 'join', seat: siege, name }));
    ws.receive(JSON.stringify({ from: siege, data: serializeMessage({ kind: 'hello', protocol: PROTOCOL_VERSION, build: buildDeLaCoop(), label: name }) }));
  }
  banc.setState({ net: { ...banc.getState().net, ownership: { [ANNA]: 1, [BERTHE]: 2 } } });
});
afterEach(() => { salon.quitter(banc.getState); vi.useRealTimers(); });

/** Chaque joueur a choisi : l'hôte rien, Anna le sceau, Berthe la caravane. */
async function distribuer(): Promise<void> {
  jouer(TIRAGE);
  await choisir(0, 'aucun');
  await choisir(1, 'sceau');
  await choisir(2, 'caravane');
  expect(etat().pendingCascade, 'la fenêtre se ferme').toBeNull();
}

describe('à deux sièges, chacun son objectif', () => {
  it('la fenêtre ouverte tait le choix d’Anna à Berthe, et le dit à Anna', async () => {
    jouer(TIRAGE);
    await choisir(0, 'aucun');
    await choisir(1, 'sceau');
    const choixDAnna = (s: Pick<Jeu, 'pendingCascade'>) => s.pendingCascade!.participants.find((e) => e.actorId === ANNA)!.chosen;
    expect([choixDAnna(etat()), choixDAnna(await chez(1)), choixDAnna(await chez(2))]).toEqual(['sceau', 'sceau', undefined]);
    expect((await recus(2)).some((texte) => texte.includes('"chosen":"sceau"'))).toBe(false);
  });

  it('l’instantané d’un siège ne porte rien de ce que l’autre a pris ; chaque carnet, le sien', async () => {
    await distribuer();
    expect(etat().objectives.map((o) => [o.id, o.porteur, o.secret])).toEqual([['sceau', { heros: ANNA }, true], ['caravane', { heros: BERTHE }, true]]);
    const [anna, berthe] = [(await recus(1)).pop()!, (await recus(2)).pop()!];
    expect([anna.includes(SCEAU), anna.includes(CARAVANE), berthe.includes(SCEAU), berthe.includes(CARAVANE)]).toEqual([true, false, false, true]);
    expect([auCarnet(etat()), auCarnet(await chez(1)), auCarnet(await chez(2))]).toEqual([[], [[SCEAU, ANNA, 'en-cours']], [[CARAVANE, BERTHE, 'en-cours']]]);
    expect(lignes(etat())).not.toContain('fixture');
  });

  it('sa Condition le solde, le paie et joue sa suite, sans le nommer à personne', async () => {
    await distribuer();
    const avant = bourseBrass(membreParId(etat(), ANNA)!);
    poser('sceau-fait');
    expect([etat().objectifsSoldes.map((o) => o.id), etat().flags['sceau-paye'], bourseBrass(membreParId(etat(), ANNA)!) - avant]).toEqual([['sceau'], true, 12]);
    expect(lignes(etat())).not.toContain('fixture');
    expect([auCarnet(await chez(1)), (await recus(2)).pop()!.includes(SCEAU)]).toEqual([[[SCEAU, ANNA, 'rempli']], false]);
  });

  it('`clearObjective` ne solde le secret que nommé, porté par son héros', async () => {
    await distribuer();
    jouer({ kind: 'effet', effet: { type: 'clearObjective' } }, ANNA);
    jouer({ kind: 'effet', effet: { type: 'clearObjective', id: 'sceau' } }, BERTHE);
    expect(etat().objectives).toHaveLength(2);
    jouer({ kind: 'effet', effet: { type: 'clearObjective', id: 'sceau' } }, ANNA);
    expect([etat().objectives.map((o) => o.id), etat().objectifsSoldes.map((o) => o.id)]).toEqual([['caravane'], ['sceau']]);
  });

  it('l’Effet le révèle à la table, à la pile comme à l’archive ; un second appel ne redit rien', async () => {
    await distribuer();
    poser('sceau-fait');
    reveler('sceau');
    expect(auCarnet(await chez(2))).toEqual([[CARAVANE, BERTHE, 'en-cours'], [SCEAU, ANNA, 'rempli']]);
    expect(lignes(etat())).toContain(SCEAU);
    expect(lignes(etat())).not.toContain(CARAVANE);
    reveler();
    expect(auCarnet(await chez(1))).toEqual([[CARAVANE, BERTHE, 'en-cours'], [SCEAU, ANNA, 'rempli']]);
    const { journal } = etat();
    reveler();
    expect(etat().journal).toBe(journal);
  });

  it('la fin de la partie les révèle sans qu’un Flow le demande : l’atteint au bilan, l’autre au journal', async () => {
    banc.setState({ campaignNarratif: { ...emptyNarratif(), clotures: [{ id: 'fin', when: quand('fini'), titre: 'Fin' }] } });
    await distribuer();
    poser('sceau-fait');
    poser('fini');
    expect(etat().pendingChapterRecap?.objectifs).toEqual([{ texte: `${SCEAU}, sans être vu.`, porteur: membreParId(etat(), ANNA)!.label }]);
    expect([SCEAU, CARAVANE].map((titre) => lignes(etat()).includes(titre))).toEqual([true, true]);
    expect((await chez(2)).pendingChapterRecap?.objectifs).toHaveLength(1);
    banc.getState().fenetreValider('finDeChapitre');
    expect(etat().objectifsSoldes, 'le bilan lu vide l’archive').toEqual([]);
  });

  it('ce qui posera un secret plus tard, suite d’un Test ouvert avant ou branche d’un Test, ne part chez aucun siège', async () => {
    const parle = (reussite: Flow) => ({ kind: 'test', test: { skill: { id: 'charme' }, difficulty: 'intermediaire' }, reussite, echec: EMPTY_FLOW });
    const enAttente = (s: Pick<Jeu, 'pendingCascade'>) => JSON.stringify(s.pendingCascade!.participants.map((e) => ({ ...e.meta, optionsDuChoix: undefined })));
    const quiSait = async (titre: string) => [etat(), await chez(1), await chez(2)].map((s) => enAttente(s).includes(titre));
    jouer({ ...TIRAGE, options: [{ id: 'parler', label: 'Parler', flow: parle(EMPTY_FLOW) }, { id: 'caravane', label: 'La caravane', flow: secret('caravane', CARAVANE) }] } as never);
    await choisir(0, 'parler');
    await choisir(1, 'parler');
    await choisir(2, 'caravane');
    expect(await quiSait(CARAVANE), 'la suite de Berthe').toEqual([true, false, false]);
    banc.setState({ pendingCascade: null });
    jouer(parle(secret('sceau', SCEAU)) as never, ANNA);
    expect(await quiSait(SCEAU), 'la branche d’Anna').toEqual([true, false, false]);
    expect(vueDuSiege({ ...etat(), pendingCascade: null }, 1).suspendedCascades).toEqual(etat().suspendedCascades);
  });

  it('un groupe anéanti révèle les siens', async () => {
    banc.setState({ campaignNarratif: emptyNarratif() });
    await distribuer();
    banc.setState({ partyWiped: true });
    poser('apres');
    expect(etat().objectives.some((o) => o.secret)).toBe(false);
    expect([SCEAU, CARAVANE].map((titre) => lignes(etat()).includes(titre))).toEqual([true, true]);
  });

  it('sans secret, la vue d’un siège est la partie ; celui d’un Flow sans héros est à la partie', () => {
    jouer(secret('commun', SCEAU));
    expect(etat().objectives).toMatchObject([{ id: 'commun', secret: true }]);
    expect(etat().objectives[0]!.porteur).toBeUndefined();
    expect(carnetEnVue(etat() as never).objectifs.filter((o) => o.nature === 'objectif' && 'secret' in o), 'su de tous, le carnet ne le dit pas secret').toEqual([]);
    expect([1, 2].map((siege) => vueDuSiege(etat(), siege).objectives)).toEqual([etat().objectives, etat().objectives]);
  });

  it('la sauvegarde le garde, et refuse un secret mal formé', async () => {
    await distribuer();
    const save = snapshotSave(banc.getState(), '2026-12-30T00:00:00.000Z');
    const lue = lireSave(JSON.stringify(save), null);
    if (typeof lue === 'string') throw new Error(lue);
    expect(chargerLaSave(lue).etat.objectives.map((o) => o.secret)).toEqual([true, true]);
    const fausse = { ...save, data: { ...save.data, objectives: save.data.objectives.map((o) => ({ ...o, secret: 'oui' })) } };
    expect(lireSave(JSON.stringify(fausse), null)).toEqual(expect.any(String));
  });
});
