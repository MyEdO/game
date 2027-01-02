// @vitest-environment jsdom
/** La bataille entre joueurs sur leurs écrans (MyEdO/game#6358) : Marc rouvre un monde où deux bandes de joueurs se tiennent au
 *  même lieu ; chacun la joue au clic sur sa page (`pagesEnLigne`), ou la quitte et y revient. */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flowFromEffects, type SaveGame } from '../../../src/noyau';
import { neGarderQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import type { Effect } from '../../../src/data/schemas/defs-scenes/effets';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { parseMessage, PROTOCOL_VERSION, serializeMessage, type NetMessage } from '../../../src/hote/coop/protocol';
import { relaisFactice } from '../../../src/hote/coop/relay.testkit';
import { reglerUnePreference } from '../../../src/hote/preferences';
import { t } from '../../../src/i18n';
import { garanti } from '../../../src/lib/garanti';
import * as combatALEcran from '../../../hotes/pions/combatALEcran';
import * as ecranDeCombat from '../../../hotes/pions/ecranDeCombat';
import { lire, livrer, pagesEnLigne } from '../../../hotes/pions/enLigne.testkit';
import { AUX_ORDRES } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { pageDeCampagne } from '../../../hotes/pions/pageDeCampagne';
import { ouvrirLeReflet } from '../../../hotes/pions/reflet';
import { REGLAGES } from '../contenu';
import { campagneDe, JEU } from '../partie';
import { compagnieDe, recharger, sauver, secretDe, TROIS_FACTIONS, troisBandesFondees } from './bandes.testkit';

type EcranDeCombat = typeof ecranDeCombat;
/** Un écran de combat par page, comme au navigateur : les pages des trois joueurs se partagent celle du test. */
let ecrans: EcranDeCombat[];
beforeAll(async () => {
  ecrans = await Promise.all([
    vi.importActual<EcranDeCombat>('../../../hotes/pions/ecranDeCombat.ts?page=0'),
    vi.importActual<EcranDeCombat>('../../../hotes/pions/ecranDeCombat.ts?page=1'),
    vi.importActual<EcranDeCombat>('../../../hotes/pions/ecranDeCombat.ts?page=2'),
    vi.importActual<EcranDeCombat>('../../../hotes/pions/ecranDeCombat.ts?page=3'),
  ]);
});
const unEcranParPage = () => {
  // Au navigateur, le combat d'une page n'en ferme aucune autre.
  vi.spyOn(combatALEcran, 'combatOuvert').mockReturnValue(false);
  const libres = [...ecrans], parPage = new WeakMap<Element, EcranDeCombat>();
  vi.spyOn(ecranDeCombat, 'ouvrirLeCombat').mockImplementation(((ecran: HTMLElement, projet: Parameters<EcranDeCombat['ouvrirLeCombat']>[1]) => {
    const page = ecran.closest('main')!;
    if (!parPage.has(page)) parPage.set(page, libres.shift()!);
    return parPage.get(page)!.ouvrirLeCombat(ecran, projet);
  }) as EcranDeCombat['ouvrirLeCombat']);
};

const QUAND = '2026-01-01T00:00:00.000Z';
const [MARC, ANNA, CARL] = [0, 1, 2];
/** L'Occupation, jouée en deux Rounds. */
const SCENARIO = garanti(REGLAGES.tour.scenarios!.find((x) => x.id === 'occupation'), 'occupation', 'scénario');
const EN_DEUX_ROUNDS = { ...SCENARIO, fin: { ...SCENARIO.fin, auRound: 2 } } as typeof SCENARIO;
/** La campagne du jeu, ses seules batailles de joueurs à ce scénario, celles de l'ordinateur résumées. */
const campagne = campagneDe({ ...JEU, reglageDuTour: { ...REGLAGES.tour, scenarios: [EN_DEUX_ROUNDS], rencontres: 'resumees' } });

const { fermerLesPages, joueur, tenirLesPages } = pagesEnLigne({
  demarrer: pageDeCampagne({ partie: campagne, joueur: JEU, titre: 'Malepierre', decor: [], adresse: import.meta.url, enScene: {} }),
  partie: campagne, deMarc: TROIS_FACTIONS[MARC], dAnna: TROIS_FACTIONS[ANNA], reduire: () => {},
});
type Joueur = ReturnType<typeof joueur>;

let fondees: SaveGame;
beforeAll(() => { fondees = troisBandesFondees(QUAND, neGarderQue, 2); }, 240_000);

/** `fondees`, les bandes des sièges `sieges` au même lieu, qui n'est le repaire d'aucune (`MapPlace.heberge`), la troisième ailleurs ; le nom de chacun des membres de chaque siège. */
function auMemeLieu(sieges: readonly number[]): { save: SaveGame; membres: string[][] } {
  const o = recharger(fondees);
  const s = o.partie.etat();
  const lieux = s.worldMap!.places;
  const lieu = (id: string) => lieux.find((p) => p.id === id)!;
  const route = s.worldMap!.routes.find((r) => [r.a.id, r.b.id].every((l) => lieu(l).rapporte) && !r.when && !lieu(r.a.id).heberge)!;
  const ailleurs = lieux.find((p) => p.id !== route.a.id && p.id !== route.b.id)!.id;
  const ops = [MARC, ANNA, CARL].map((siege) => ({ op: 'deplacerCompagnie', compagnie: { id: compagnieDe(s, siege) }, vers: { lieu: { id: sieges.includes(siege) ? route.a.id : ailleurs } } }));
  if (s.lieuOuvert) o.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] } as never);
  expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: ops as unknown as GameOp[] } as Effect]) }).issue).toBe('appliquee');
  const membres = [MARC, ANNA, CARL].map((siege) => (siege === MARC ? o.partie.etat().party : o.partie.etat().compagnies.find((c) => c.id === compagnieDe(s, siege))!.reserve.map((m) => m.heros)).map((h) => h.label));
  const save = sauver(o, QUAND);
  o.partie.fermer();
  return { save, membres };
}

/** Ce que garde le navigateur de Marc, à qui l'hôte d'un autre soir a donné le monde `save`. */
async function navigateurDeMarc(save: SaveGame): Promise<Joueur['solo']> {
  const relais = relaisFactice(lire), hote = relais.socketDeLHote('');
  const marc = joueur(relais, 'Marc', 1);
  await marc.rejoindre();
  const dits: NetMessage[] = [{ kind: 'hello', protocol: PROTOCOL_VERSION, build: '', label: '' }, { kind: 'monde', save, participant: MARC }];
  for (const dit of dits) hote.send(JSON.stringify({ to: marc.siege, data: serializeMessage(dit) }));
  await livrer();
  fermerLesPages();
  return marc.solo;
}

/** Ferme les fenêtres de chacun de `joueurs` jusqu'à ce que `fini`. */
async function mener(joueurs: readonly Joueur[], fini: () => boolean): Promise<void> {
  for (let n = 0; n < 200 && !fini(); n++) {
    for (const j of joueurs) if (j.suite()) await j.pas();
    await livrer(200);
  }
  expect(fini(), joueurs.map((j) => `${j.nom} : ${j.dit().slice(0, 900)}`).join('\n')).toBe(true);
}

/** Marc, Anna et Carl donnent leurs ordres dans le monde où les bandes de `sieges` se rencontrent. */
async function enBataille(sieges: readonly number[]) {
  const { save, membres } = auMemeLieu(sieges);
  const solo = await navigateurDeMarc(save);
  const relais = relaisFactice(lire);
  const marc = joueur(relais, 'Marc', MARC, solo), anna = joueur(relais, 'Anna', ANNA), carl = joueur(relais, 'Carl', CARL);
  await marc.repondre('reprendre');
  await marc.heberger();
  for (const j of [anna, carl]) {
    await j.rejoindre();
    await j.choisir(TROIS_FACTIONS[j.siege]);
  }
  await marc.presser(t('ecran.table.jouerMaSemaine'));
  // Marc d'abord : son lieu se joue par une bande à la fois.
  for (const j of [marc, anna, carl]) await j.ordonner();
  await mener([marc, anna, carl], () => [marc, anna, carl].some((j) => j.seBat()));
  await livrer(1_000);
  return { relais, marc, anna, carl, membres };
}

/** Mène la table, où Carl est assis, à la semaine suivante ; le monde qu'il y garde a reçu l'issue de la bataille des sièges `sieges`. */
async function semaineSuivante(relais: ReturnType<typeof relaisFactice>, joueurs: readonly Joueur[], sieges: readonly number[]): Promise<void> {
  await mener(joueurs, () => joueurs[0].tous(AUX_ORDRES).length > 0);
  const { data } = relais.recu[CARL].map((texte) => parseMessage(texte)!).filter((x) => x.kind === 'monde').pop()!.save;
  const bandes = sieges.map((siege) => compagnieDe(data as unknown as Parameters<typeof compagnieDe>[0], siege)).sort();
  const rencontre = garanti(data.faitsDuTour.find(({ fait }) => fait.genre === 'rencontre' && fait.camps.flat().map((c) => c.id).sort().join() === bandes.join()), bandes.join(), 'rencontre des deux bandes');
  expect([data.tourDeCampagne!.numero, data.faitsDuTour.filter(({ fait }) => fait.genre === 'issue' && fait.origine === rencontre.rang)]).toEqual([2, [expect.anything()]]);
}

/** Les messages que le siège `siege` a reçus de sa bataille. */
const deLaBataille = (relais: ReturnType<typeof relaisFactice>, siege: number) => relais.recu[siege].map((texte) => parseMessage(texte)!)
  .filter((m): m is Extract<NetMessage, { kind: 'partie' | 'vue' }> => m.kind === 'vue' || (m.kind === 'partie' && m.sorte === 'bataille'));

/** Fait jouer chacun de `joueurs` sur son écran tant que `encore` (`Joueur.jouer`). */
async function faireJouer(joueurs: readonly Joueur[], encore: () => boolean, vite = false): Promise<void> {
  for (let n = 0; n < 200 && encore(); n++) {
    for (const j of joueurs) j.jouer(vite);
    await livrer(3_000);
  }
  expect(encore(), `la bataille avance : ${joueurs.map((j) => `${j.nom} ${j.toursFinis()} ${j.avis()} ${j.combat()?.textContent!.replace(/\s+/g, ' ')}`)}`).toBe(false);
}

describe('la bataille entre joueurs, chacun à son écran (MyEdO/game#6358)', () => {
  tenirLesPages('manuel');
  beforeEach(unEcranParPage);

  it('Anna contre Carl, Marc à la table : Anna coupée, la bataille l’attend ; revenue d’une page neuve, elle la retrouve où elle en est ; confiée, l’ordinateur joue la sienne ; chacun ferme sa fin, et la semaine reprend ; un hôte qui se bat confie Anna de son écran de combat', async () => {
    const sieges = [ANNA, CARL];
    const { relais, marc, anna, carl, membres } = await enBataille(sieges);
    const tous = [marc, anna, carl];
    const battus = [anna, carl];
    expect(tous.map((j) => j.seBat())).toEqual([false, true, true]);
    expect(marc.sieges().map((s) => s[2]), 'la table dit qui se bat').toEqual([t('ecran.table.ordres'), t('ecran.table.seBat'), t('ecran.table.seBat')]);
    expect(marc.table()).toContain(t('ecran.table.seBattent', { noms: 'Anna et Carl' }));

    await faireJouer(battus, () => sieges.some((siege) => deLaBataille(relais, siege).length < 6));
    for (const siege of sieges) {
      const recus = deLaBataille(relais, siege);
      const [ouverture, ...vues] = recus;
      expect([ouverture.kind, vues.length > 0, vues.every((m) => m.kind === 'vue' && !['scene', 'campaignDoc', 'worldMap'].some((cle) => cle in m.data))]).toEqual(['partie', true, true]);
      const brut = JSON.stringify(recus);
      for (const autre of [MARC, ANNA, CARL].filter((x) => x !== siege)) expect(brut, `le secret du siège ${autre}`).not.toContain(secretDe(autre));
      expect(ouverture.kind === 'partie' && ouverture.save.tirage, 'les dés de l’hôte').toBe(0);
    }
    for (const nom of membres[MARC]) expect(battus.some((j) => j.dit().includes(nom)), nom).toBe(false);

    const ou = (j: Joueur) => [j.combat()!.querySelector('#round')?.textContent, j.combat()!.querySelector('.pion.actif')?.getAttribute('data-id')];
    const revenir = async () => {
      anna.ouvrir();
      await anna.repondre('salon');
      await anna.rejoindre('resume');
      await livrer(5_000);
    };
    relais.couper(ANNA);
    await livrer(1_000);
    expect(carl.avis()).toBe(t('ecran.table.batailleAttend', { noms: 'Anna' }));
    expect([marc.sieges()[1][2], marc.table()]).toEqual([t('ecran.table.attendu'), expect.stringContaining(t('ecran.table.batailleAttend', { noms: 'Anna' }))]);
    for (let n = 0; n < 10; n++) { carl.jouer(true); await livrer(3_000); }
    const fige = ou(carl);
    await livrer(5_000);
    expect(ou(carl), 'l’ordinateur ne joue pas Anna').toEqual(fige);

    await revenir();
    const roundDe = ([round]: ReturnType<typeof ou>) => round?.match(/^Round \d+/)?.[0];
    expect([anna.seBat(), roundDe(ou(anna)), carl.avis()]).toEqual([true, roundDe(fige), '']);
    relais.recu[MARC].length = 0;
    await faireJouer(battus, () => battus.every((j) => j.toursFinis() < 1) || !relais.recu[MARC].some((texte) => parseMessage(texte)!.kind === 'intent'));

    relais.couper(ANNA);
    await livrer();
    await marc.presser(t('ecran.table.confier', { nom: 'Anna' }));
    const joues = deLaBataille(relais, CARL).length;
    await faireJouer([carl], () => deLaBataille(relais, CARL).length < joues + 6);
    expect(carl.avis()).toBe('');
    await revenir();

    // Marc, l'hôte, à la table, met les batailles en Auto.
    reglerUnePreference(null, 'combat-cadence', 'auto');
    await faireJouer(battus, () => battus.some((j) => j.seBat()), true);
    await livrer(1_000);
    expect(tous.map((j) => j.seBat())).toEqual([false, false, false]);
    await semaineSuivante(relais, tous, sieges);
    // Les deux bandes sont encore au même lieu : la semaine du second s'ouvre d'elle-même quand le premier a donné ses ordres.
    const saSemaine = (j: Joueur): boolean => j.tous(AUX_ORDRES).length > 0;
    await mener(tous, () => saSemaine(marc) && battus.some(saSemaine));
    const [premier, second] = saSemaine(anna) ? [anna, carl] : [carl, anna];
    expect([saSemaine(second), !!second.geste(t('ecran.table.jouerMaSemaine')), second.sieges()[second.siege][2]]).toEqual([false, false, t('ecran.table.ensuite')]);
    expect(second.table()).toContain(t('ecran.table.ensuite.vous'));
    // Chacun lit ce que sa fouille a donné, puis le premier donne ses ordres.
    for (let n = 0; n < 30 && !saSemaine(second); n++) {
      if (saSemaine(premier)) await premier.ordonner();
      else for (const j of battus) if (j.suite()) await j.pas();
      await livrer(500);
    }
    expect(saSemaine(second), second.table()).toBe(true);

    // À l'écran de combat d'un hôte qui se bat, ce que la bataille attend, et qui s'y confie ; son geste est celui de la table.
    const [envoyee] = deLaBataille(relais, CARL);
    const section = document.createElement('section');
    carl.$('.gs-table')!.closest('main')!.append(section);
    const vie = new AbortController(), aLaTable = vi.fn();
    const reflet = ouvrirLeReflet({
      campagne, jeu: JEU, envoyee: envoyee as Extract<NetMessage, { kind: 'partie' }>, siege: CARL, section, vie: vie.signal, stockage: null, enScene: {}, envoyer: () => {}, reprendreLaCadence: () => {}, aLaTable,
    })!;
    const avis = () => section.querySelector<HTMLElement>('.avis-de-la-table:not([hidden])');
    reflet.attendre({ texte: t('ecran.table.batailleAttend', { noms: 'Anna' }), aConfier: [{ siege: ANNA, nom: 'Anna' }] });
    expect(avis()!.textContent).toContain(t('ecran.table.batailleAttend', { noms: 'Anna' }));
    [...avis()!.querySelectorAll('button')].find((b) => b.textContent === t('ecran.table.confier', { nom: 'Anna' }))!.click();
    expect(aLaTable.mock.calls).toEqual([[{ table: 'confier', siege: ANNA }]]);
    reflet.attendre(null);
    expect(avis()).toBeNull();
    reflet.fermer();
  }, 600_000);
});
