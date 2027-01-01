/**
 * LE LIEN D'UNE CAMPAGNE À BANDES (MyEdO/game#5325) : Marc héberge le monde, Anna et Carl reçoivent chacun leur partie par
 * le salon, la jouent chez eux et la rendent. Le vrai salon des trois joueurs sur un relay factice qui route comme
 * `server/src/room.ts`, et la campagne de `tourDeCampagne.testkit.ts`.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { FACTIONS_DES_CRANS, GUILDE, JALOUSE, LIGUE, LIVRE_DES_FACTIONS } from '../../engine/factionsDeTest.testkit';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { jeuBranche } from '../../noyau/branchement';
import { humanizeRefus } from '../../noyau/codex/refus';
import { runFlow } from '../../noyau/effets/effets';
import { compagnieParId } from '../../noyau/compagnies';
import { engage } from '../../noyau/creation/engagement.testkit';
import { lancementDuProjet } from '../../noyau/lancementDeScenario';
import { emptyNarratif } from '../../noyau/monde/campaignNarratif';
import { lireSave, snapshotSave } from '../../noyau/persistance/save';
import { type SaveGame } from '../../noyau/persistance/formeDeLaSave';
import { bandesDesJoueurs } from '../../noyau/sieges';
import { B, C, CONQUERANTS, D, E, ENTREES, JEU, LIEUX, carte, jouerLesOps, poserSous, sceneDu } from '../../noyau/tourDeCampagne.testkit';
import { bibliothequeDeLHote, composerLeJeu, remplacerLaBibliotheque } from '../catalogue';
import { ouvrirAuGroupe, ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from '../partie';
import {
  parseMessage,
  serializeMessage,
  type MondeGarde,
  type NetMessage,
  type PartieEnvoyee,
  type PlaceDeLaTable,
  type SorteDePartie,
  type VueEnvoyee,
} from './protocol';
import { compressionFactice, portsDuTest, relaisFactice, roomOuverte, stockageEnMap } from './relay.testkit';
import { GRACE_MS, creerLeSalon, type PortsDuSalon, type RappelsDesBandes, type Salon } from './salon';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], ...FACTIONS_DES_CRANS] });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const JEU_A_BANDES = { ...JEU, profilsDeCompagnie: { teneurs: { ...CONQUERANTS, ordres: { buts: {}, portee: 10 } } } };
const QUAND = '2026-12-24T00:00:00.000Z';

const parties: PartieAuGroupe[] = [];
const salons: (() => void)[] = [];
const tenue = <P extends PartieAuGroupe>(o: P): P => { parties.push(o); return o; };
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  for (const quitter of salons.splice(0)) quitter();
  for (const o of parties.splice(0)) o.partie.fermer();
  vi.useRealTimers();
});
/** Laisse le relay livrer tout ce qui est en vol. */
const livrer = (duree = 0) => vi.advanceTimersByTimeAsync(duree);

/** Lève le drapeau `flag` à la bande au groupe de `o`, que lire son état branche. */
function lever(o: PartieAuGroupe, flag: string): void {
  o.partie.etat();
  const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
  runFlow(get, set, { kind: 'effet', effet: { type: 'setFlag', flag, value: true } }, 'Effet');
  expect(o.partie.etat().flags[flag]).toBe(true);
}

/** Le monde de Marc : sa bande en B, celle d'Anna en C, celle de Carl en D, une compagnie de l'IA en E. */
function monde() {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = tenue(ouvrirLeLancement(ENTREES, JEU_A_BANDES, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {}));
  poserSous(o, 'Gardes', ['g1'], E, GUILDE, 'teneurs');
  o.partie.etat().recruterLeHeros(engage('meneur-de-marc'));
  jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: B } } } as never, { op: 'changerDeFaction', faction: { id: LIGUE } } as never);
  const anna = poserSous(o, 'Bande d’Anna', ['heroine-d-anna'], C, GUILDE, undefined);
  const carl = poserSous(o, 'Bande de Carl', ['heros-de-carl'], D, JALOUSE, undefined);
  o.partie.etat().ouvrirLeLieu();
  return { o, anna, carl };
}

const HORS_MONDE: Pick<RappelsDesBandes, 'choisir' | 'attendu' | 'dit' | 'envoyer' | 'vue' | 'rendre' | 'partieTropGrosse'> = {
  choisir: () => { throw new Error('un invité ne tient pas le monde'); },
  attendu: () => { throw new Error('un invité ne tient pas le monde'); },
  dit: () => { throw new Error('un invité ne tient pas le monde'); },
  partieTropGrosse: () => { throw new Error('un invité ne tient pas le monde'); },
  envoyer: () => { throw new Error('un invité ne tient pas le monde'); },
  vue: () => { throw new Error('un invité ne tient pas le monde'); },
  rendre: () => { throw new Error('un invité ne tient pas le monde'); },
};

/** Ouvre le salon de Marc sur son monde, sans personne à la table. */
async function heberger(comprimer = compressionFactice.comprimer) {
  const { o, anna, carl } = monde();
  const relais = relaisFactice();
  const avis: string[] = [];
  let table: PlaceDeLaTable[] = [];
  const attendues = new Map<number, SorteDePartie | 'fini'>();
  const tropGrosses: number[] = [];
  /** Ce que chaque siège voit de la bataille en cours ; ce que l'hôte en reçoit pour lui-même. */
  const vues: Record<number, Record<string, unknown>> = {};
  const chezLHote = { parties: [] as PartieEnvoyee[], vues: [] as VueEnvoyee[], closes: [] as string[] };
  const rendre = vi.fn<RappelsDesBandes['rendre']>((_siege, _sorte, { save }) => {
    const { refus } = o.partie.rendreLaBande(save);
    return refus ? humanizeRefus(refus) : null;
  });
  const commun = (socket: PortsDuSalon['socket'], abonner: PortsDuSalon['abonner'], bandes: RappelsDesBandes): PortsDuSalon => ({
    ...portsDuTest(socket), relais: () => 'http://localhost:8787', fetch: roomOuverte, stockage: stockageEnMap().stockage, abonner, bandes,
  });
  const salon = creerLeSalon({
    ...commun(relais.socketDeLHote, (ecouteur) => o.partie.abonner(ecouteur), {
      choisir: (_siege, faction) => ([GUILDE, LIGUE, JALOUSE] as string[]).includes(faction) ? null : 'faction inconnue',
      vue: (siege) => vues[siege],
      envoyer: (siege, sorte) => {
        if (sorte === 'bataille') return { ...snapshotSave(o.partie.etat(), QUAND), data: vues[siege] as unknown as SaveGame['data'] };
        const { partie, refus } = o.partie.envoyerLaBande(bandesDesJoueurs(o.partie.etat()).find((b) => b.siege === siege)!.compagnie);
        return partie ?? { refus: humanizeRefus(refus!) };
      },
      rendre,
      attendu: (siege) => attendues.get(siege) ?? null,
      dit: () => ({ coeur: '5e', niveau: null, moment: o.partie.etat().tourDeCampagne!.numero }),
      partieTropGrosse: (siege) => { tropGrosses.push(siege); },
      recevoirLaTable: ({ places }) => { table = places; },
      recevoirLaPartie: (partie) => { chezLHote.parties.push(partie); },
      recevoirLaVue: (vue) => { chezLHote.vues.push(vue); },
      cloreLaPartie: (id) => { chezLHote.closes.push(id); },
      garderLeMonde: () => { throw new Error('l’hôte garde le sien'); },
    }),
    compression: { ...compressionFactice, comprimer },
  });
  const intentions = vi.fn();
  expect(await salon.heberger(o.partie.etat, intentions, 'Marc', (texte) => { avis.push(texte); })).toBeNull();
  salons.push(() => salon.quitter(o.partie.etat));
  relais.ouvrirLHote();

  /** `nom` rejoint au siège `siege` : son salon et ce que l'hôte lui a dit. */
  const inviter = async (nom: string, siege: number) => {
    const neutre = tenue(ouvrirAuGroupe(ENTREES, JEU_A_BANDES, () => {}));
    const dit = { parties: [] as PartieEnvoyee[], closes: [] as string[], refus: [] as string[], avis: [] as string[], table: [] as PlaceDeLaTable[], mondes: [] as MondeGarde[], vues: [] as VueEnvoyee[], instantanes: 0 };
    const sien: Salon = creerLeSalon(commun(relais.socketDuSiege(siege), () => () => {}, {
      ...HORS_MONDE,
      recevoirLaTable: ({ places }) => { dit.table = places; },
      recevoirLaPartie: (partie) => { dit.parties.push(partie); },
      recevoirLaVue: (vue) => { dit.vues.push(vue); },
      cloreLaPartie: (id) => { dit.closes.push(id); },
      garderLeMonde: (garde) => { dit.mondes.push(garde); },
    }));
    const jonction = sien.rejoindre(neutre.partie.etat, () => { dit.instantanes++; }, 'ABC234', nom, (texte) => { dit.avis.push(texte); }, (texte) => { dit.refus.push(texte); });
    relais.asseoir(siege, nom);
    expect(await jonction).toBeNull();
    salons.push(() => sien.quitter(neutre.partie.etat));
    await livrer();
    return { salon: sien, neutre, dit };
  };
  return { o, anna, carl, relais, salon, avis, intentions, rendre, inviter, attendues, tropGrosses, vues, chezLHote, table: () => table };
}

/** Marc, Anna et Carl à la table, la bande de chacun affectée à son siège. */
async function aTrois(comprimer?: (texte: string) => Promise<string>) {
  const h = await heberger(comprimer);
  const [anna, carl] = [await h.inviter('Anna', 1), await h.inviter('Carl', 2)];
  for (const [bande, siege] of [[h.anna, 1], [h.carl, 2]] as const) h.o.partie.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [bande, siege] } as never);
  await livrer(1_000);
  return { ...h, joueurs: { anna, carl }, bandes: { anna: h.anna, carl: h.carl } };
}

/** Joue chez elle la partie `save` : lève le drapeau `flag`, donne à la bande `bande` l'ordre de tenir, et la sauve. */
function jouer(save: SaveGame, bande: string, flag: string): SaveGame {
  const lue = lireSave(JSON.stringify(save), null, composerLeJeu({ regles: {} }));
  if (typeof lue === 'string') throw new Error(`partie refusée : ${lue}`);
  const chez = tenue(rouvrirLaSauvegarde(lue, JEU_A_BANDES, () => {}));
  lever(chez, flag);
  expect(chez.partie.envoyer({ type: 'ordonner', args: [bande, { verbe: 'tenir' }], siege: 0 } as never).issue).toBe('appliquee');
  return snapshotSave(chez.partie.etat(), QUAND);
}
const etats = (places: PlaceDeLaTable[]) => places.map((p) => [p.nom, p.etat]);

describe('une campagne à bandes en ligne', () => {
  it('envoie sa partie à un siège, qui la joue chez lui et la rend au monde', async () => {
    const { o, salon, joueurs: { anna, carl }, bandes, table } = await aTrois();
    expect(salon.choisirLaFaction(LIGUE)).toBeNull();
    anna.salon.choisirLaFaction(GUILDE);
    await livrer();
    expect(salon.envoyerLaPartie(1, 'semaine')).toBeNull();
    await livrer();
    expect(anna.dit.parties.map((p) => p.sorte)).toEqual(['semaine']);
    expect([etats(table()), carl.dit.table, anna.dit.table]).toEqual([[['Marc', 'pret'], ['Anna', 'joue'], ['Carl', 'choisit']], table(), table()]);

    const [{ id, save }] = anna.dit.parties;
    anna.salon.rendreLaPartie({ id, save: jouer(save, bandes.anna, 'secret-d-anna') });
    await livrer();
    expect([anna.dit.refus, anna.dit.closes]).toEqual([[], [id]]);
    expect([compagnieParId(o.partie.etat(), bandes.anna)!.flags, o.partie.etat().tourDeCampagne!.ordres[bandes.anna]]).toEqual([{ 'secret-d-anna': true }, { verbe: 'tenir' }]);
    expect(etats(table())).toEqual([['Marc', 'pret'], ['Anna', 'pret'], ['Carl', 'choisit']]);
  });

  it('une fondation se dit « fonde » ; une seconde partie attend que la première soit rendue', async () => {
    const { salon, table } = await aTrois();
    expect(salon.envoyerLaPartie(1, 'fondation')).toBeNull();
    expect(etats(table())[1]).toEqual(['Anna', 'fonde']);
    expect(salon.envoyerLaPartie(1, 'semaine')).toBe(t('coop.table.partieEnCours', { nom: 'Anna' }));
  });

  it('chaque siège ne reçoit que sa partie et la table, du hello à la fin, avant même l’affectation des bandes', async () => {
    const h = await heberger();
    lever(h.o, 'secret-de-marc');
    const [anna, carl] = [await h.inviter('Anna', 1), await h.inviter('Carl', 2)];
    lever(h.o, 'autre-secret-de-marc');
    await livrer(1_000);
    expect([1, 2].map((siege) => h.relais.recu[siege].map((m) => parseMessage(m)!.kind).filter((k) => k !== 'hello' && k !== 'table'))).toEqual([[], []]);

    for (const [bande, siege] of [[h.anna, 1], [h.carl, 2]] as const) h.o.partie.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [bande, siege] } as never);
    lever(h.o, 'dernier-secret-de-marc');
    expect(h.salon.envoyerLaPartie(1, 'semaine')).toBeNull();
    await livrer(1_000);
    const [{ id, save }] = anna.dit.parties;
    anna.salon.rendreLaPartie({ id, save: jouer(save, h.anna, 'secret-d-anna') });
    await livrer(1_000);
    expect(anna.dit.closes).toEqual([id]);
    expect(h.salon.envoyerLaPartie(2, 'semaine')).toBeNull();
    await livrer(1_000);

    const [pourAnna, pourCarl] = [1, 2].map((siege) => h.relais.recu[siege].join('\n'));
    expect([pourAnna.includes('heroine-d-anna'), pourCarl.includes('heros-de-carl')], 'chacun a la sienne').toEqual([true, true]);
    for (const mot of ['heros-de-carl', 'meneur-de-marc', 'dernier-secret-de-marc']) expect(pourAnna, mot).not.toContain(mot);
    for (const mot of ['heroine-d-anna', 'meneur-de-marc', 'dernier-secret-de-marc', 'secret-d-anna']) expect(pourCarl, mot).not.toContain(mot);
    expect([anna.dit.instantanes, carl.dit.instantanes]).toEqual([0, 0]);
  });

  it('une intention de siège n’atteint pas le monde, et ne se refuse pas', async () => {
    const { intentions, joueurs: { anna } } = await aTrois();
    anna.neutre.partie.etat().resoudreLeTour();
    await livrer();
    expect([intentions.mock.calls, anna.dit.refus]).toEqual([[], []]);
  });

  it('le siège à qui le monde donne sa fenêtre y joue ses gestes, la revoit après chacun, et la perd close ; elle ne se rend pas', async () => {
    const { intentions, salon, joueurs: { anna, carl }, table } = await aTrois();
    expect(salon.envoyerLaPartie(1, 'jet')).toBeNull();
    await livrer();
    const [{ id, save }] = anna.dit.parties;
    expect([anna.dit.parties[0].sorte, etats(table())[1]]).toEqual(['jet', ['Anna', 'affaire']]);
    carl.salon.jouerAuMonde('resoudreLeTour', []);
    anna.salon.jouerAuMonde('resoudreLeTour', []);
    anna.salon.jouerAuMonde('affecterLaCompagnieAuSiege', ['x', 1]);
    await livrer();
    expect(intentions.mock.calls.map(([action, args, siege]) => [action, args, siege])).toEqual([['resoudreLeTour', [], 1]]);

    expect(salon.envoyerLaPartie(1, 'jet'), 'la fenêtre se redonne telle que le geste la laisse').toBeNull();
    anna.salon.rendreLaPartie({ id, save });
    await livrer();
    expect([anna.dit.parties.length, anna.dit.refus]).toEqual([2, [t('refus.partieNonAttendue')]]);
    expect(salon.envoyerLaPartie(1, 'semaine'), 'une autre partie attend qu’elle soit close').toBe(t('coop.table.partieEnCours', { nom: 'Anna' }));
    salon.cloreLaFenetre(1);
    salon.cloreLaFenetre(2);
    anna.salon.jouerAuMonde('resoudreLeTour', []);
    await livrer();
    expect([anna.dit.closes, carl.dit.closes, intentions.mock.calls.length]).toEqual([[anna.dit.parties[1].id], [], 1]);
  });

  it('une bataille : la partie entière, puis les seules clés dont le JSON a changé, une par rafale ; un geste joué a son accusé ; l’hôte reçoit la sienne ; revenu, un siège la reçoit entière (MyEdO/game#6358)', async () => {
    const { intentions, salon, relais, vues, chezLHote, joueurs: { anna, carl }, table } = await aTrois();
    const scene = { murs: [1, 2] };
    Object.assign(vues, { 0: { scene, battle: { round: 1 } }, 1: { scene, battle: { round: 1 }, party: ['anna'] } });
    expect([salon.envoyerLaPartie(0, 'bataille'), salon.envoyerLaPartie(1, 'bataille')]).toEqual([null, null]);
    await livrer();
    const [{ id, save }] = anna.dit.parties;
    expect([save.data, chezLHote.parties[0].save.data, etats(table())]).toEqual([vues[1], vues[0], [['Marc', 'bataille'], ['Anna', 'bataille'], ['Carl', 'choisit']]]);
    expect(chezLHote.parties[0].save.data, 'rien de partagé avec la bataille').not.toBe(vues[0]);

    for (const round of [2, 3]) {
      vues[1] = { scene: { murs: [1, 2] }, battle: { round }, party: ['anna'] };
      salon.diffuser();
    }
    await livrer(1_000);
    expect([anna.dit.vues, carl.dit.vues, chezLHote.vues], 'le dernier état, à qui il change').toEqual([[{ id, data: { battle: { round: 3 } } }], [], []]);

    anna.salon.jouerAuMonde('terminerLeTour', []);
    carl.salon.jouerAuMonde('terminerLeTour', []);
    await livrer();
    expect(intentions.mock.calls.map(([action, , siege]) => [action, siege])).toEqual([['terminerLeTour', 1]]);
    salon.diffuser(1);
    await livrer(1_000);
    expect(anna.dit.vues.slice(1), 'l’accusé d’un geste qui n’a rien changé').toEqual([{ id, data: {} }]);

    relais.couper(1);
    vues[1] = { ...vues[1], battle: { round: 4 } };
    salon.diffuser();
    await livrer(1_000);
    expect(etats(table())[1], 'sa bataille l’attend').toEqual(['Anna', 'attendu']);
    relais.asseoir(1, 'Anna', 'resume');
    await livrer(1_000);
    expect([anna.dit.parties.length, anna.dit.parties[1].id, anna.dit.parties[1].save.data, anna.dit.vues.length]).toEqual([2, id, vues[1], 2]);

    anna.salon.rendreLaPartie({ id, save });
    salon.cloreLaFenetre(0);
    salon.cloreLaFenetre(1);
    await livrer(1_000);
    expect([anna.dit.refus, anna.dit.closes, chezLHote.closes]).toEqual([[t('refus.partieNonAttendue')], [id], [chezLHote.parties[0].id]]);
  });

  it('l’affaire d’un joueur parti est caduque : le monde ne la reçoit plus de lui', async () => {
    const { salon, rendre, joueurs: { anna } } = await aTrois();
    salon.envoyerLaPartie(1, 'affaire');
    await livrer();
    const [{ id, save }] = anna.dit.parties;
    salon.fermerLeSiege(1);
    anna.salon.rendreLaPartie({ id, save, issue: 'victoire' });
    await livrer();
    expect([rendre.mock.calls, anna.dit.closes]).toEqual([[], []]);
  });

  it('le monde se donne à garder à son joueur, à lui seul', async () => {
    const { salon, o, joueurs: { anna, carl } } = await aTrois();
    const garde: MondeGarde = { save: snapshotSave(o.partie.etat(), QUAND), participant: 1 };
    salon.donnerLeMonde(1, garde);
    await livrer();
    expect([anna.dit.mondes, carl.dit.mondes]).toEqual([[JSON.parse(JSON.stringify(garde))], []]);
  });

  it('refuse un second rendu, et le rendu de la partie d’un autre', async () => {
    const { o, salon, rendre, joueurs: { anna, carl }, bandes } = await aTrois();
    salon.envoyerLaPartie(1, 'semaine');
    await livrer();
    const [{ id, save }] = anna.dit.parties;
    const jouee = jouer(save, bandes.anna, 'premier');
    carl.salon.rendreLaPartie({ id, save: jouee });
    await livrer();
    expect(carl.dit.refus).toEqual([t('refus.partieNonAttendue')]);
    expect(compagnieParId(o.partie.etat(), bandes.anna)!.flags).toEqual({});

    anna.salon.rendreLaPartie({ id, save: jouee });
    anna.salon.rendreLaPartie({ id, save: jouee });
    await livrer();
    expect([anna.dit.closes, anna.dit.refus, rendre.mock.calls.length]).toEqual([[id], [t('refus.partieNonAttendue')], 1]);
  });

  it('un rendu que le monde refuse laisse la partie à son joueur, qui la rend corrigée', async () => {
    const { salon, joueurs: { anna }, bandes, table } = await aTrois();
    salon.envoyerLaPartie(1, 'semaine');
    await livrer();
    const [{ id, save }] = anna.dit.parties;
    anna.salon.rendreLaPartie({ id, save: { ...save, version: 'autre' } });
    await livrer();
    expect([anna.dit.refus, anna.dit.closes, etats(table())[1]]).toEqual([[t('refus.partieIllisible')], [], ['Anna', 'joue']]);
    anna.salon.rendreLaPartie({ id, save: jouer(save, bandes.anna, 'x') });
    await livrer();
    expect(anna.dit.closes).toEqual([id]);
  });

  it('un joueur coupé revient dans le délai à la même partie, au même id, et la rend', async () => {
    const { salon, relais, joueurs: { anna }, bandes, o } = await aTrois();
    salon.envoyerLaPartie(1, 'semaine');
    await livrer();
    relais.couper(1);
    lever(o, 'pendant-l-absence');
    await livrer(1_000);
    relais.asseoir(1, 'Anna', 'resume');
    await livrer();
    expect(anna.dit.parties).toHaveLength(2);
    expect(anna.dit.parties[1]).toEqual(anna.dit.parties[0]);
    const [, { id, save }] = anna.dit.parties;
    anna.salon.rendreLaPartie({ id, save: jouer(save, bandes.anna, 'x') });
    await livrer();
    expect([anna.dit.closes, anna.dit.refus]).toEqual([[id], []]);
  });

  it('le délai passé, le siège est parti et sa partie caduque : revenu, son joueur garde sa faction, et son rendu tardif se refuse', async () => {
    const { salon, relais, joueurs: { anna }, bandes, o, table } = await aTrois();
    anna.salon.choisirLaFaction(GUILDE);
    await livrer();
    salon.envoyerLaPartie(1, 'semaine');
    await livrer();
    const [{ id, save }] = anna.dit.parties;
    const jouee = jouer(save, bandes.anna, 'tardif');
    relais.couper(1);
    await livrer(GRACE_MS);
    expect(table()[1]).toEqual({ siege: 1, nom: 'Anna', faction: GUILDE, etat: 'parti' });
    expect(salon.envoyerLaPartie(1, 'semaine')).toBe(t('coop.table.siegeFerme'));
    relais.asseoir(1, 'Anna', 'resume');
    await livrer();
    expect([table()[1], anna.dit.parties.length]).toEqual([{ siege: 1, nom: 'Anna', faction: GUILDE, etat: 'pret' }, 1]);
    anna.salon.rendreLaPartie({ id, save: jouee });
    await livrer();
    expect([anna.dit.refus, anna.dit.closes, compagnieParId(o.partie.etat(), bandes.anna)!.flags]).toEqual([[t('refus.partieNonAttendue')], [], {}]);

    o.partie.envoyer({ type: 'affecterLeParticipantAuSiege', args: [1, 1] } as never);
    expect(salon.envoyerLaPartie(1, 'semaine')).toBeNull();
    await livrer();
    const neuve = anna.dit.parties[1];
    const rejouee = jouer(neuve.save, bandes.anna, 'a-temps');
    anna.salon.rendreLaPartie({ id, save: rejouee });
    await livrer();
    expect([anna.dit.refus.length, anna.dit.closes], 'l’ancien id ne vaut pas pour la nouvelle partie').toEqual([2, []]);
    anna.salon.rendreLaPartie({ id: neuve.id, save: rejouee });
    await livrer();
    expect(anna.dit.closes).toEqual([neuve.id]);
  });

  it('un nouveau joueur au siège libéré ne perd pas sa place à la fin du délai du précédent', async () => {
    const { relais, inviter, joueurs: { anna }, table } = await aTrois();
    anna.salon.choisirLaFaction(GUILDE);
    await livrer();
    anna.salon.quitter(anna.neutre.partie.etat);
    await livrer();
    relais.couper(1);
    await inviter('Dora', 1);
    await livrer(GRACE_MS);
    expect(table()[1], 'une place vierge').toEqual({ siege: 1, nom: 'Dora', etat: 'choisit' });
  });

  it('une faction tenue par un autre se refuse ; libérée, elle se prend ; une faction hors du jeu se refuse', async () => {
    const { salon, joueurs: { anna, carl }, table } = await aTrois();
    anna.salon.choisirLaFaction(GUILDE);
    await livrer();
    carl.salon.choisirLaFaction(GUILDE);
    await livrer();
    expect([salon.choisirLaFaction(GUILDE), carl.dit.refus]).toEqual([t('coop.table.factionPrise', { nom: 'Anna' }), [t('coop.table.factionPrise', { nom: 'Anna' })]]);
    anna.salon.choisirLaFaction(LIGUE);
    await livrer();
    carl.salon.choisirLaFaction(GUILDE);
    await livrer();
    expect(table().map((p) => p.faction)).toEqual([undefined, LIGUE, GUILDE]);
    carl.salon.choisirLaFaction('inconnue');
    await livrer();
    expect([carl.dit.refus.slice(1), table()[2].faction]).toEqual([['faction inconnue'], GUILDE]);
  });

  it('la place dit ce que le monde attend encore d’elle, celle de l’hôte comprise ; la table ne se redit que changée', async () => {
    const { salon, attendues, table, relais } = await aTrois();
    salon.choisirLaFaction(LIGUE);
    attendues.set(0, 'semaine');
    salon.direLaTable();
    await livrer();
    expect(etats(table())[0]).toEqual(['Marc', 'joue']);
    const dites = relais.recu[1].length;
    salon.direLaTable();
    await livrer();
    expect(relais.recu[1].length).toBe(dites);
    attendues.set(0, 'fini');
    attendues.set(1, 'fini');
    salon.direLaTable();
    await livrer();
    expect(etats(table()).slice(0, 2), 'leur bande a fini, l’une sous sa faction, l’autre sans').toEqual([['Marc', 'fini'], ['Anna', 'fini']]);
    attendues.delete(1);
    attendues.set(0, 'fondation');
    salon.direLaTable();
    expect(etats(table())[0]).toEqual(['Marc', 'fonde']);
  });

  it('un joueur coupé se dit absent aussitôt, sa partie gardée ; l’hôte ferme son siège sans attendre le délai', async () => {
    const { salon, relais, table, avis, o, joueurs: { anna } } = await aTrois();
    anna.salon.choisirLaFaction(GUILDE);
    salon.envoyerLaPartie(1, 'semaine');
    await livrer();
    relais.couper(1);
    expect(etats(table())[1]).toEqual(['Anna', 'absent']);
    salon.fermerLeSiege(1);
    expect([o.partie.etat().net.seatNames[1], avis]).toEqual([undefined, [t('coop.table.siegeQuitte', { nom: 'Anna' })]]);
    await livrer(GRACE_MS);
    expect(avis).toHaveLength(1);
    relais.asseoir(1, 'Anna', 'resume');
    await livrer();
    expect([table()[1], anna.dit.parties.length], 'sa partie caduque, sa faction gardée').toEqual([{ siege: 1, nom: 'Anna', faction: GUILDE, etat: 'pret' }, 1]);
  });

  it('un joueur encore assis dont l’hôte ferme le siège se lit parti', async () => {
    const { salon, joueurs: { carl } } = await aTrois();
    salon.fermerLeSiege(2);
    await livrer();
    expect(etats(carl.dit.table)[2]).toEqual(['Carl', 'parti']);
  });

  it('la faction d’un siège fermé est à qui la prend ; celui qui revient en choisit une autre', async () => {
    const { salon, relais, table, joueurs: { anna, carl } } = await aTrois();
    anna.salon.choisirLaFaction(GUILDE);
    await livrer();
    relais.couper(1);
    carl.salon.choisirLaFaction(GUILDE);
    await livrer();
    expect(carl.dit.refus, 'Anna peut revenir').toEqual([t('coop.table.factionPrise', { nom: 'Anna' })]);
    salon.fermerLeSiege(1);
    carl.salon.choisirLaFaction(GUILDE);
    await livrer();
    relais.asseoir(1, 'Anna', 'resume');
    await livrer();
    expect(table().slice(1)).toEqual([{ siege: 1, nom: 'Anna', etat: 'choisit' }, { siege: 2, nom: 'Carl', faction: GUILDE, etat: 'pret' }]);
  });

  it('un siège qui joue sa semaine 0 se dit à tous, jusqu’à ce qu’il en revienne ou se rassoie', async () => {
    const { salon, relais, table, joueurs: { anna } } = await aTrois();
    anna.salon.direLaSemaineZero(true);
    salon.direLaSemaineZero(true);
    await livrer();
    expect(table().map((p) => p.etat).slice(0, 2)).toEqual(['apprend', 'apprend']);
    salon.direLaSemaineZero(false);
    relais.couper(1);
    relais.asseoir(1, 'Anna', 'resume');
    await livrer();
    expect(table().map((p) => p.etat)).not.toContain('apprend');
  });

  it('une partie trop grosse pour le relay se dit à l’hôte, et la session continue', async () => {
    let trop = true;
    const { salon, avis, tropGrosses, joueurs: { anna, carl } } = await aTrois(async (texte) => (trop && texte.includes('"kind":"partie"') ? 'z'.repeat(1_000_001) : `z:${texte}`));
    expect(salon.envoyerLaPartie(1, 'semaine')).toBeNull();
    await livrer();
    expect([avis, tropGrosses, anna.dit.parties]).toEqual([[], [1], []]);
    trop = false;
    expect(salon.envoyerLaPartie(2, 'semaine')).toBeNull();
    await livrer();
    expect([carl.dit.parties.length, tropGrosses]).toEqual([1, [1]]);
  });
});

describe('les messages de la table sur le fil', () => {
  const save = { version: 'v' } as SaveGame;
  it.each<NetMessage>([
    { kind: 'choix', faction: 'f' },
    { kind: 'partie', id: 'R/1', sorte: 'affaire', save },
    { kind: 'rendue', id: 'R/1', save },
    { kind: 'rendue', id: 'R/1', save, issue: 'fuite' },
    { kind: 'partie', id: 'R/1', sorte: 'jet', save },
    { kind: 'partie', id: 'R/1', sorte: 'bataille', save },
    { kind: 'vue', id: 'R/1', data: { battle: null } },
    { kind: 'monde', save, participant: 2 },
    { kind: 'partie-close', id: 'R/1' },
    { kind: 'semaineZero', enCours: true },
    { kind: 'table', coeur: '4e', niveau: 'facile', moment: 'factions', places: [{ siege: 0, nom: 'Marc', etat: 'choisit' }, { siege: 1, nom: 'Anna', faction: 'f', etat: 'absent' }] },
    { kind: 'table', coeur: '5e', niveau: null, moment: 6, places: [] },
  ])('$kind : aller-retour', (m) => expect(parseMessage(serializeMessage(m))).toEqual(m));

  it.each([
    { kind: 'choix' }, { kind: 'choix', faction: 1 },
    { kind: 'partie', id: 'R/1', sorte: 'duel', save }, { kind: 'vue', id: 'R/1' }, { kind: 'vue', data: {} }, { kind: 'partie', id: 1, sorte: 'semaine', save }, { kind: 'partie', id: 'R/1', sorte: 'semaine', save: 'x' },
    { kind: 'rendue', id: 'R/1' }, { kind: 'rendue', save }, { kind: 'rendue', id: 'R/1', save, issue: 'nulle' }, { kind: 'rendue', id: 'R/1', save, issue: 'impasse' },
    { kind: 'monde', save }, { kind: 'monde', participant: 1 }, { kind: 'monde', save, participant: '1' },
    { kind: 'partie-close' }, { kind: 'semaineZero' }, { kind: 'table', coeur: '5e', moment: 1, places: [] },
    { kind: 'table', coeur: '5e', niveau: null, moment: 1 }, { kind: 'table', niveau: null, moment: 1, places: [] }, { kind: 'table', coeur: '6e', niveau: null, moment: 1, places: [] }, { kind: 'table', coeur: '5e', niveau: null, moment: '6', places: [] }, { kind: 'table', coeur: '5e', niveau: null, moment: 1, places: [null] }, { kind: 'table', coeur: '5e', niveau: null, moment: 1, places: [{ siege: 0, nom: 'Marc', etat: 'dort' }] },
    { kind: 'table', coeur: '5e', niveau: null, moment: 1, places: [{ siege: '0', nom: 'Marc', etat: 'pret' }] }, { kind: 'table', coeur: '5e', niveau: null, moment: 1, places: [{ siege: 0, nom: 'Marc', etat: 'pret', faction: 3 }] },
  ])('malformé : %j', (m) => expect(parseMessage(JSON.stringify(m))).toBeNull());
});
