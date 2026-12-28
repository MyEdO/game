/**
 * LE PONT REJOINT UN SALON (#3009, lot E3sb) : la jonction (`salon { type: 'rejoindre' }`), la partie miroir nourrie
 * par les instantanés de l'hôte, et la clôture unique de toute fin d'un miroir, dite une fois par `nouvelles`
 * (`quittee`). Un pont hôte joue d'abord une campagne lancée et garde ses trames, puis se quitte : une partie par
 * contexte. Le pair joué par `FakeSocket`, les minuteurs factices.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drainer, erreurDe, fenetresVidees, gestesDessines, suiteDe, table, type Reponse } from './pont.testkit';
import type { ReseauDuPont } from './salonDuReseau';
import type { ContenuDUnJeu } from '../../../src/hote/contenu';
import { COULEUR_A_MODIFIER, poserLaCouleurAModifier, remettreLaBibliotheque, renommerLaCouleur } from '../../../src/hote/catalogue.testkit';
import { FakeSocket, compressionFactice, minuterieDuTest, roomOuverte, stockageEnMap, instantanesAuSiege1 } from '../../../src/hote/coop/relay.testkit';
import { PROTOCOL_VERSION, serializeMessage } from '../../../src/hote/coop/protocol';
import {
  buildDeLaCoop,
  type cataloguesDeComposition,
  etatInitialDuJeu,
  horlogeVirtuelle,
  OPTIONAL_RULES,
  pointDeRepriseAGarder,
  type LigneDuJournal,
} from '../../../src/noyau/index';
import { appliquerLInstantane, instantaneDeLaCoop } from '../../../src/noyau/coop';
import { surUnBancHorsTest } from '../../../src/noyau/banc.testkit';
import { appliquerLIntentionDUnSiege } from '../../../src/noyau/intentionsDeSiege';
import { nomDuSiege } from '../../../src/noyau/sieges';
import { armerLeCarreau, lancerLeCarreau, repondantDuContreSort } from '../../../src/noyau/contre-sort.testkit';
import { AUTO_SLOT, cleDEmplacement } from '../../../src/hote/sauvegardes';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import type { ZonesDuSalon } from '../../../src/hote/salon';
import { ligne, type Bouton, type Choix, type Curseur, type Element, type Entite, type Ligne } from '../../../src/hote/elements';
import type { ZonesDesReglages } from '../../../src/hote/reglages';
import { t } from '../../../src/i18n';
import { testScene } from '../../../src/scenes/test-fixture';
import { campagneDeTest, contenu as contenuDeTest } from '../../../src/scenes/fixtures/contenuDuCommun';
import { herosDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { resetCadence } from '../../../src/engine/cadence';
import { incantationEnCours } from '../../../src/noyau/etapeDIncantation';

type Appel = ReturnType<typeof table>['appel'];

const reseau = (sur: Partial<ReseauDuPont> = {}): ReseauDuPont => ({
  relais: () => 'http://localhost:8787',
  fetch: roomOuverte,
  socket: (url) => new FakeSocket(url),
  minuterie: minuterieDuTest,
  compression: compressionFactice,
  stockage: stockageEnMap().stockage,
  ...sur,
});

const PLAFOND = OPTIONAL_RULES.find((r) => r.id === 'combat-plafond-avantage')!;
const RIEN = { ok: true, rien: true };
const OCTETS_DU_JOUEUR = '{"emplacement":"du joueur"}';

/** Le pont du test dont une partie est ouverte ou se rejoint, que `afterEach` ramène sans partie. */
let courant: Appel | null = null;
beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.instances = [];
});
afterEach(() => {
  if (courant) courant('quitter');
  if (courant) courant('salon', { salon: 'quitter' });
  courant = null;
  resetCadence();
  vi.useRealTimers();
});

const zonesDe = (appel: Appel): ZonesDuSalon => (appel('salon') as unknown as { zones: ZonesDuSalon }).zones;
const gestes = (z: ZonesDuSalon) => z['salon.gestes'].map((g) => g.id);
const textesDuJournal = (journal: LigneDuJournal[]) => journal.flatMap((l) => (l.de === 'journal' && l.entree.sorte === 'narration' ? [l.entree.texte] : []));
/** Les lignes de la `quittee` de `r`. */
const lignesDeQuittee = (r: Reponse): Ligne[] => {
  const q = (r as unknown as { quittee?: { lignes: Ligne[] } }).quittee;
  if (!q) throw new Error(`aucune quittee : ${JSON.stringify(r).slice(0, 200)}`);
  return q.lignes;
};
const estUneDate = (l: Ligne) => l.id.startsWith('journal/jour/');
/** Les textes de la `quittee` de `r`, hors la date d'un jour (`lignesDuJournal`). */
const quitteeDe = (r: Reponse): string[] => lignesDeQuittee(r).filter((l) => !estUneDate(l)).map((l) => l.texte);
const bouton = (entites: Entite[], id: string, prefixe: string): Bouton =>
  entites.find((e) => e.id === id)!.elements.find((e): e is Bouton => e.type === 'bouton' && e.id.startsWith(`${prefixe}/`))!;
const message = (m: Parameters<typeof serializeMessage>[0]) => JSON.stringify({ data: serializeMessage(m) });
const HELLO = message({ kind: 'hello', protocol: PROTOCOL_VERSION, build: buildDeLaCoop(), label: 'Hôte' });

/** La scène et la case du groupe de la projection de la vue de `appel`. */
const sceneEtGroupe = (appel: Appel) => {
  const { projection } = (appel('vue') as unknown as { vue: { projection: { scene: { id: string } | null; exploration: { groupe: unknown } | null } } }).vue;
  return [projection.scene?.id, projection.exploration?.groupe];
};

/** `appel` héberge la room `ABC234`, Anna assise au siège 1 ; la socket de l'hôte. */
async function hebergerAnna(appel: Appel) {
  appel('salon', { type: 'heberger', args: ['Hôte'] });
  await vi.advanceTimersByTimeAsync(0);
  const ws = FakeSocket.last!;
  ws.open();
  ws.receive(JSON.stringify({ evt: 'join', seat: 1, name: 'Anna' }));
  ws.receive(JSON.stringify({ from: 1, data: serializeMessage({ kind: 'hello', protocol: PROTOCOL_VERSION, build: buildDeLaCoop(), label: 'Anna' }) }));
  await vi.advanceTimersByTimeAsync(200);
  return ws;
}

/** L'hôte `appel` quitté, sans socket. */
function quitterLHote(appel: Appel) {
  expect(appel('quitter')).toEqual({ ok: true });
  FakeSocket.instances = [];
}

/** Le plafond d'Avantage que montrent les réglages de `appel` : celui du catalogue de la partie ouverte, sinon celui
 *  des règles du joueur. */
function plafondDe(appel: Appel): number {
  const { zones } = appel('reglages') as unknown as { zones: ZonesDesReglages };
  const aplatir = (es: readonly Element[]): Element[] => es.flatMap((e) => (e.type === 'entite' ? [e, ...aplatir(e.elements)] : [e]));
  return (aplatir(zones['reglages.regles']).find((e) => e.id === `regle/${PLAFOND.id}`) as Curseur).valeur;
}

/** Les ids des règles optionnelles que les réglages de `appel` offrent. */
function reglesOffertes(appel: Appel): string[] {
  const { zones } = appel('reglages') as unknown as { zones: ZonesDesReglages };
  const aplatir = (es: readonly Element[]): Element[] => es.flatMap((e) => (e.type === 'entite' ? [e, ...aplatir(e.elements)] : [e]));
  return aplatir(zones['reglages.regles']).flatMap((e) => (e.id.startsWith('regle/') ? [e.id.slice('regle/'.length)] : []));
}

/** Un hôte (règle maison PLAFOND à 12) du contenu `contenu` qui a ouvert une partie et recruté deux prétirés : son
 *  `appel` et sa dernière `Suite`. */
function groupeDeLHote(contenu: ContenuDUnJeu = contenuDeTest) {
  const { appel } = table(stockageEnMemoire(), reseau(), contenu);
  appel('reglages', { type: 'regle', args: [PLAFOND.id, 12] });
  let s = suiteDe(appel('ouvrir', { graine: 7 }));
  s = fenetresVidees(appel, suiteDe(appel('jouer', bouton(s.vue.zones['groupe.pretires'], 'pretire/harbull-piedvelu', 'recruter').jeu)));
  s = fenetresVidees(appel, suiteDe(appel('jouer', bouton(s.vue.zones['groupe.pretires'], 'pretire/werner-murrmann', 'recruter').jeu)));
  return { appel, s };
}

/** Le dernier instantané envoyé au siège 1 par l'hôte de `groupeDeLHote`, Anna assise, sans campagne lancée : le
 *  lobby. L'hôte quitté ensuite. */
async function lobbyDeLHote(contenu: ContenuDUnJeu = contenuDeTest) {
  const { appel } = groupeDeLHote(contenu);
  const instantanes = instantanesAuSiege1(await hebergerAnna(appel));
  quitterLHote(appel);
  return instantanes[instantanes.length - 1];
}

/** Les trames de l'hôte de `groupeDeLHote` qui a lancé la campagne de test, Anna assise au siège 1, puis validé
 *  l'ouverture et déplacé le groupe : chaque instantané envoyé au siège 1, et la scène et la case du groupe de sa vue
 *  au départ de chacun. L'hôte quitté ensuite. */
async function tramesDeLHote() {
  const { appel, s } = groupeDeLHote();
  suiteDe(appel('lancer', bouton(s.vue.zones['groupe.campagnes'], `campagne/${campagneDeTest.id}`, 'lancer').jeu));
  const ws = await hebergerAnna(appel);
  const vues: unknown[][] = [];
  const noter = () => {
    while (vues.length < instantanesAuSiege1(ws).length) vues.push(sceneEtGroupe(appel));
  };
  noter();
  drainer(appel, appel('jouer', { type: 'fenetreValider', args: ['ouverture'] }));
  await vi.advanceTimersByTimeAsync(200);
  noter();
  const [x, y] = sceneEtGroupe(appel)[1] as number[];
  drainer(appel, appel('jouer', { type: 'cliquerLaCase', args: [{ x, y: y + 2 }] }));
  await vi.advanceTimersByTimeAsync(200);
  noter();
  const instantanes = instantanesAuSiege1(ws);
  expect(new Set(vues.map((v) => JSON.stringify(v))).size, 'témoin : la vue de l’hôte n’a pas changé d’un instantané à l’autre').toBeGreaterThan(1);
  quitterLHote(appel);
  return { instantanes, vues, dernier: JSON.parse(instantanes[instantanes.length - 1]).data as Record<string, unknown> };
}

/** Le dernier instantané envoyé au siège 1 par un hôte qui a démarré le dôme et ouvert son premier round, puis
 *  affecté ses deux héros au siège 1 d'Anna. Au tour de la sorcière ou de l'ennemi, l'hôte se quitte. */
async function combatDeLHote(actif: 'heros' | 'ennemi' = 'heros') {
  const { appel } = table(stockageEnMemoire(), reseau());
  appel('demarrer', { scenario: 'dome', graine: 7 });
  drainer(appel, appel('jouer', { type: 'fenetreValider', args: ['debutDuRound'] }));
  if (actif === 'ennemi') {
    for (let i = 0; i < 8; i++) {
      const fin = suiteDe(appel('jouer', { type: 'terminerLeTour', args: [] }));
      if (fin.programmes.length) break;
    }
  }
  const ws = await hebergerAnna(appel);
  for (const id of ['heros/sorciere/1', 'heros/protegee/1']) appel('salon', zonesDe(appel)['salon.sieges'].flatMap((c) => c.valeurs).find((v) => v.id === id)!.jeu);
  await vi.advanceTimersByTimeAsync(200);
  const instantanes = instantanesAuSiege1(ws);
  quitterLHote(appel);
  return instantanes[instantanes.length - 1];
}

/** Un pont invité du contenu `contenu` sur un stockage où le joueur a écrit son emplacement automatique et PLAFOND à 8. */
function invite(r: ReseauDuPont = reseau(), contenu: ContenuDUnJeu = contenuDeTest) {
  const stockage = stockageEnMemoire();
  stockage.setItem(cleDEmplacement(contenu, AUTO_SLOT), OCTETS_DU_JOUEUR);
  const { appel } = table(stockage, r, contenu);
  appel('reglages', { type: 'regle', args: [PLAFOND.id, 8] });
  courant = appel;
  return { appel, stockage };
}

/** `appel` rejoint `ABC234` et s'assoit au siège 1, le hello de l'hôte reçu ; la socket de l'invité. */
async function assis(appel: Appel) {
  expect(appel('salon', { type: 'rejoindre', args: ['ABC234', 'Anna'] })).toMatchObject({ ok: true });
  const ws = FakeSocket.last!;
  ws.open();
  ws.receive(JSON.stringify({ evt: 'seated', seat: 1, token: 'TOK' }));
  await vi.advanceTimersByTimeAsync(0);
  ws.receive(HELLO);
  await vi.advanceTimersByTimeAsync(0);
  return ws;
}

/** La socket `ws` reçoit l'instantané `texte`. */
async function recevoir(ws: FakeSocket, texte: string) {
  ws.receive(JSON.stringify({ data: texte }));
  await vi.advanceTimersByTimeAsync(0);
}

/** Les intentions `[action, args]` que la socket `ws` de l'invité a envoyées, la chaîne d'envoi vidée d'abord. */
async function intentionsParties(ws: FakeSocket): Promise<[string, unknown[]][]> {
  await vi.advanceTimersByTimeAsync(0);
  return ws.sent.flatMap((raw) => {
    if (raw === 'ping') return [];
    const m = JSON.parse((JSON.parse(raw) as { data: string }).data) as { kind: string; action?: string; args?: unknown[] };
    return m.kind === 'intent' ? [[m.action!, m.args!] as [string, unknown[]]] : [];
  });
}

/** La valeur `id` d'un choix de `combat.offres`. */
const offre = (s: { vue: { zones: { 'combat.offres': Element[] } } }, id: string) =>
  s.vue.zones['combat.offres'].flatMap((c) => (c.type === 'choix' ? c.valeurs : [])).find((v) => v.id === id);

describe('le pont rejoint un salon', () => {
  it('le réglage Auto de l’hôte publie la cadence de la table et relance le tour en cours', async () => {
    const { appel } = table(stockageEnMemoire(), reseau());
    try {
      appel('demarrer', { scenario: 'dome', graine: 7 });
      const debut = drainer(appel, appel('jouer', { type: 'fenetreValider', args: ['debutDuRound'] })).suite;
      expect(debut.vue.zones['combat.actif'].map((e) => e.id)).toEqual(['sorciere']);
      const ws = await hebergerAnna(appel);
      const cadenceRecue = () => {
        const instantanes = instantanesAuSiege1(ws);
        const { data } = JSON.parse(instantanes[instantanes.length - 1]!);
        return appliquerLInstantane(data, etatInitialDuJeu()).etat.cadenceHote;
      };
      suiteDe(appel('nouvelles'));
      expect(cadenceRecue()).toBe('manuel');

      const auto = { type: 'preference', args: ['combat-cadence', 'auto'] };
      expect(appel('reglages', auto).ok).toBe(true);
      let reprise = suiteDe(appel('nouvelles'));
      expect(reprise.programmes.some(({ delai }) => delai > 0)).toBe(true);
      await vi.advanceTimersByTimeAsync(200);
      expect(cadenceRecue()).toBe('auto');

      const envoyes = instantanesAuSiege1(ws).length;
      expect(appel('reglages', auto).ok).toBe(true);
      await vi.advanceTimersByTimeAsync(200);
      expect(instantanesAuSiege1(ws)).toHaveLength(envoyes);
      expect(appel('nouvelles')).toEqual(RIEN);

      const actif = () => reprise.vue.projection.combat?.actif?.id;
      const horloge = horlogeVirtuelle((jeton) => {
        reprise = suiteDe(appel('reprendre', { jeton }));
        return reprise.programmes;
      }, reprise.programmes);
      expect(actif()).toBe('sorciere');
      for (let i = 0; i < 30 && actif() === 'sorciere' && horloge.enAttente(); i++) horloge.jusquALaProchaine();
      expect(actif()).toBeTruthy();
      expect(actif()).not.toBe('sorciere');
    } finally {
      quitterLHote(appel);
    }
  });

  it('Contre-sort : nouvelles filtre le lancer du MJ jusqu’à la réponse du candidat dans la Suite JSON', async () => {
    const lancer = ['cascadeEnBande', repondantDuContreSort];
    const trames = surUnBancHorsTest((banc) => {
      const get = banc.getState;
      const instantane = () => serializeMessage({ kind: 'snapshot', data: instantaneDeLaCoop(get()) });
      const courante = () => { const seq = get().pendingCascade!; return seq.participants[seq.cursor]; };
      armerLeCarreau(banc, testScene(), () => herosDeScenario(idsDeTest, 'sorcier'));
      lancerLeCarreau(banc, 95);
      try {
        expect(incantationEnCours(get())!.result).toMatchObject({ roll: 30, target: 75, sl: 4 });
        const avant = instantane();
        get().jetValider('cascade');
        const declaration = courante();
        expect(declaration).toMatchObject({ kind: 'declaration-de-contre-sort', actorId: repondantDuContreSort });
        const declarer: [string, unknown[]][] = [['jetRegler', ['cascade', 'choix', 'solo', declaration.id]], ['jetValider', ['cascade']]];
        const declarations = declarer.map(([verbe, args]) => {
          const trame = instantane();
          appliquerLIntentionDUnSiege(get, 1, verbe, args);
          return trame;
        });
        expect(courante().kind, 'chemin : la bande du Contre-sort tient le curseur').toBe('contre-sort');
        const bande = instantane();
        appliquerLIntentionDUnSiege(get, 1, 'jetLancer', lancer);
        expect(courante().participants![0].result).toBeTruthy();
        return { avant, declarer, declarations, bande, apres: instantane() };
      } finally {
        vi.restoreAllMocks();
      }
    });

    const { appel } = invite();
    const ws = await assis(appel);
    suiteDe(appel('nouvelles'));
    await recevoir(ws, trames.avant);
    const avant = suiteDe(appel('nouvelles'));
    expect(avant.vue.projection.jets.find((j) => j.flux === 'cascade')?.lignes[0])
      .toMatchObject({ etat: 'masque', cible: null, jet: null });
    expect(avant.vue.zones['fenetre.corps'].find((e) => e.id === 'jet'))
      .toMatchObject({ resultat: t('ecran.jet.cache'), cible: null, dr: null, verdict: null, detail: null });
    expect(avant.vue.zones['fenetre.corps'].map((e) => e.id)).not.toContain('surincantation');
    const fenetre = avant.vue.projection.fenetre!;
    expect(fenetre.gestes.filter((g) => g.flux === 'cascade'), 'du jet masqué, seule la validation, qui cède la main').toEqual([{ verbe: 'jetValider', flux: 'cascade' }]);
    expect(Object.keys(fenetre.fermes).every((id) => !/^jet.*@cascade/.test(id))).toBe(true);
    expect(avant.vue.zones['fenetre.reglages'].some((e) => e.id.includes('@cascade'))).toBe(false);
    expect(JSON.stringify(avant)).not.toMatch(/"≤ 75"|"d100":30|"resultat":"30"|"DR \+4"|"1 pas sur 1"/);

    for (const [i, [type, args]] of trames.declarer.entries()) {
      await recevoir(ws, trames.declarations[i]);
      suiteDe(appel('nouvelles'));
      expect(appel('jouer', { type, args })).toMatchObject({ ok: true });
    }
    await recevoir(ws, trames.bande);
    const bande = suiteDe(appel('nouvelles'));
    expect(bande.vue.projection.jets.find((j) => j.flux === 'cascadeEnBande')?.lignes.map((l) => l.etat), 'la bande : le jet figé masqué, la rangée à jouer')
      .toEqual(['masque', 'aJouer']);
    expect(JSON.stringify(bande)).not.toMatch(/"d100":30|"DR \+4"/);
    expect(appel('jouer', { type: 'jetLancer', args: lancer })).toMatchObject({ ok: true });
    expect(await intentionsParties(ws)).toEqual([...trames.declarer, ['jetLancer', lancer]]);
    await recevoir(ws, trames.apres);
    const apres = suiteDe(appel('nouvelles'));
    expect(apres.vue.projection.jets.find((j) => j.flux === 'cascadeEnBande')?.lignes[0])
      .toMatchObject({ etat: 'revele', jet: { d100: 30, dr: 4, verdict: 'reussite' } });
  });

  it('M1, M2 — assis, après chaque instantané sa vue est celle de l’hôte, ses gestes émettent des intentions ; le journal de l’hôte arrive une fois', async () => {
    const { instantanes, vues } = await tramesDeLHote();
    const { appel } = invite();
    const ws = await assis(appel);
    suiteDe(appel('nouvelles'));
    const parInstantane: number[] = [];
    for (const [i, texte] of instantanes.entries()) {
      await recevoir(ws, texte);
      expect(sceneEtGroupe(appel), `la vue de l’invité n’est pas celle de l’hôte à l’instantané ${i}`).toEqual(vues[i]);
      parInstantane.push(textesDuJournal(suiteDe(appel('nouvelles')).journal).length);
    }
    expect(parInstantane, 'le journal de l’hôte n’est pas arrivé').toEqual([0, 0, 0, 1]);
    expect(plafondDe(appel), 'les règles de l’hôte reçues ne composent pas le catalogue de l’invité').toBe(12);
    const [x, y] = vues[vues.length - 1][1] as number[];
    suiteDe(appel('jouer', { type: 'cliquerLaCase', args: [{ x, y: y + 1 }] }));
    expect(await intentionsParties(ws), 'le geste de l’invité n’est pas parti').toEqual([['cliquerLaCase', [{ x, y: y + 1 }]]]);
    await recevoir(ws, instantanes[instantanes.length - 1]);
    expect(textesDuJournal(suiteDe(appel('nouvelles')).journal), 'le même instantané redit le journal').toEqual([]);
  });

  it('nouvelles dit deux refus identiques dans l’ordre, même avec un instantané avant chaque relève', async () => {
    const { instantanes, vues } = await tramesDeLHote();
    const { appel } = invite();
    const ws = await assis(appel);
    suiteDe(appel('nouvelles'));
    const texte = t('refus.courseNonArmee');
    const autre = t('refus.jetFerme.horsSiege');
    const verdicts = [texte, autre, texte];
    for (const verdict of verdicts) {
      await recevoir(ws, serializeMessage({ kind: 'intent-refused', texte: verdict }));
    }
    await recevoir(ws, instantanes[0]);
    const suites = [suiteDe(appel('nouvelles'))];
    for (const [i, message] of verdicts.entries()) {
      const instantane = instantanes[i + 1];
      await recevoir(ws, instantane);
      expect(erreurDe(appel('nouvelles'))).toEqual({ categorie: 'regle', message });
      await recevoir(ws, instantane);
      suites.push(suiteDe(appel('nouvelles')));
    }
    expect(suites.map(({ vue: { projection } }) => [projection.scene?.id, projection.exploration?.groupe])).toEqual(vues);
    const journaux = suites.map(({ journal }) => textesDuJournal(journal));
    expect(journaux.map((lignes) => lignes.length)).toEqual([0, 0, 0, 1]);
    for (const verdict of verdicts) expect(journaux.flat()).not.toContain(verdict);
    expect(appel('nouvelles')).toEqual(RIEN);
  });

  it('M3 (a, b, c) — en combat, au tour du héros de son siège : l’attaque armée chez lui puis le clic du champ partent, un verbe `local` ne part pas, un verbe de l’hôte et un verbe du monde en `regle`', async () => {
    const instantane = await combatDeLHote();
    const { battle, net } = JSON.parse(instantane).data as { battle: { combatants: { id: string; pos: { x: number; y: number } }[] }; net: { ownership: Record<string, number> } };
    const ennemi = battle.combatants.find((c) => net.ownership[c.id] === undefined)!;
    const { appel } = invite();
    const ws = await assis(appel);
    await recevoir(ws, instantane);
    expect(suiteDe(appel('nouvelles')).vue.zones['combat.actif'].map((e) => e.id), 'témoin : le tour n’est pas au héros de l’invité').toEqual(['sorciere']);
    const armee = suiteDe(appel('jouer', { type: 'armerLAttaque', args: ['arme'] }));
    expect(offre(armee, 'attaque'), 'l’attaque ne s’est pas armée chez l’invité').toMatchObject({ presse: true });
    suiteDe(appel('jouer', { type: 'cliquerLaCase', args: [ennemi.pos, ennemi.id, { confirm: true }] }));
    const partiesEnA = [['armerLAttaque', ['arme']], ['cliquerLaCase', [ennemi.pos, ennemi.id, { confirm: true }]]];
    expect(await intentionsParties(ws), '(a)').toEqual(partiesEnA);
    expect(offre(suiteDe(appel('jouer', { type: 'armerLIntention', args: ['course'] })), 'course'), 'la course ne s’est pas armée chez l’invité').toMatchObject({ presse: true });
    expect(await intentionsParties(ws), '(b) le verbe `local` est parti').toEqual(partiesEnA);
    expect(erreurDe(appel('jouer', { type: 'affecterLeSiegeMJ', args: [1] }))).toEqual({ categorie: 'regle', message: t('refus.hoteSeul') });
    expect(await intentionsParties(ws), '(c) le verbe de l’hôte est parti').toEqual(partiesEnA);
    const { message } = erreurDe(appel('jouer', { type: 'ouvrirLaCarte', args: [] }));
    expect(message, '(c) un verbe du monde, hors du siège du monde').toBe(t('refus.decideParUnAutreSiege', { siege: nomDuSiege(net as never, 0) }));
    expect(await intentionsParties(ws), '(c) le verbe du monde est parti d’un siège qui ne le tient pas').toEqual(partiesEnA);
  });

  it('les règles de l’hôte reçues recomposent le catalogue de l’invité sous la composition de son contenu (#5232)', async () => {
    poserLaCouleurAModifier();
    try {
      const contenu = { ...contenuDeTest, composition: { regles: {}, modifications: renommerLaCouleur('Couleur renommée') } };
      const instantane = await lobbyDeLHote(contenu);
      const { appel } = invite(reseau(), contenu);
      await recevoir(await assis(appel), instantane);
      suiteDe(appel('nouvelles'));
      expect(plafondDe(appel), 'témoin : les règles de l’hôte reçues recomposent le catalogue de l’invité').toBe(12);
      const nuancier = (appel('catalogues') as unknown as ReturnType<typeof cataloguesDeComposition>).nuancier;
      expect(nuancier.find((c) => c.id === COULEUR_A_MODIFIER)?.label).toBe('Couleur renommée');
    } finally {
      remettreLaBibliotheque();
    }
  });

  it('le cœur de l’hôte reçu, à règles égales, recompose le catalogue de l’invité sous ce cœur (#6167)', async () => {
    const hote = table(stockageEnMemoire(), reseau()).appel;
    hote('reglages', { type: 'regle', args: [PLAFOND.id, 8] });
    suiteDe(hote('ouvrir', { graine: 7, coeur: '5e' }));
    const instantanes = instantanesAuSiege1(await hebergerAnna(hote));
    quitterLHote(hote);
    const { appel } = invite();
    expect(reglesOffertes(appel), 'témoin : l’invité s’ouvre sous le cœur 4e de son jeu').toContain('creation-5e');
    await recevoir(await assis(appel), instantanes[instantanes.length - 1]);
    suiteDe(appel('nouvelles'));
    expect(reglesOffertes(appel), 'le cœur 5e de l’hôte : `creation-5e` ne s’offre plus').not.toContain('creation-5e');
  });

  it('M3 (d) — le miroir d’un lobby : `lancer` et une règle maison en `regle` avec la raison du noyau, les règles et le stockage intacts', async () => {
    const instantane = await lobbyDeLHote();
    const { appel, stockage } = invite();
    const ws = await assis(appel);
    await recevoir(ws, instantane);
    suiteDe(appel('nouvelles'));
    const avant = [...stockage.contenu];
    expect(erreurDe(appel('lancer', { lancer: campagneDeTest.id }))).toEqual({ categorie: 'regle', message: t('refus.lancementParLHote') });
    expect(erreurDe(appel('reglages', { type: 'regle', args: [PLAFOND.id, 3] }))).toEqual({ categorie: 'regle', message: t('refus.reglesALHote') });
    expect(plafondDe(appel), 'les règles de l’hôte ont changé').toBe(12);
    expect([...stockage.contenu], 'le stockage du joueur a changé').toEqual(avant);
  });

  it('M3 (e) — un invité : un geste qui porte `siege` ne part pas', async () => {
    const { instantanes } = await tramesDeLHote();
    const { appel } = invite();
    const ws = await assis(appel);
    await recevoir(ws, instantanes[instantanes.length - 1]);
    suiteDe(appel('nouvelles'));
    const envoyes = ws.sent.length;
    expect(erreurDe(appel('jouer', { type: 'renvoyerLeHeros', args: ['pretire-harbull-piedvelu'], siege: 1 }))).toEqual({ categorie: 'regle', message: t('refus.siegeHoteSeul') });
    const refus = suiteDe(appel('nouvelles'));
    expect(textesDuJournal(refus.journal)).toEqual([]);
    expect(refus.vue.zones['groupe.heros'].map((h) => h.id), 'l’intention du siège s’est jouée chez l’invité').toContain('heros/pretire-harbull-piedvelu');
    expect(ws.sent.length, 'l’intention du siège est partie').toBe(envoyes);
  });

  it('M4 — la room fermée par l’hôte : « aucune partie », `quittee` une fois avec la raison, emplacement et règles intacts', async () => {
    const { instantanes, dernier } = await tramesDeLHote();
    const miroir = appliquerLInstantane(dernier, etatInitialDuJeu()).etat;
    expect(pointDeRepriseAGarder({ ...miroir, net: { ...miroir.net, mode: 'hote' } }), 'témoin : la même partie chez l’hôte serait à garder').toBe(true);
    expect(pointDeRepriseAGarder(miroir), 'le miroir d’un invité').toBe(false);
    const { appel, stockage } = invite();
    const ws = await assis(appel);
    await recevoir(ws, instantanes[instantanes.length - 1]);
    suiteDe(appel('nouvelles'));
    expect(plafondDe(appel)).toBe(12);
    ws.dropFromServer(4404, 'room fermée');
    expect(erreurDe(appel('vue')).message).toMatch(/^aucune partie/);
    expect(quitteeDe(appel('nouvelles'))).toEqual([t('coop.reason', { reason: 'room fermée' })]);
    expect(appel('nouvelles')).toEqual(RIEN);
    expect(plafondDe(appel), 'les règles du joueur ont changé').toBe(8);
    expect(stockage.getItem(cleDEmplacement(contenuDeTest, AUTO_SLOT)), 'l’emplacement automatique du joueur écrasé').toBe(OCTETS_DU_JOUEUR);
    expect(gestes(zonesDe(appel))).toEqual(['heberger', 'rejoindre', 'fermer']);
  });

  it('M4 — `quitter` puis `{ salon: \'quitter\' }` : emplacement et règles intacts, `quitter` sans `quittee`', async () => {
    const { instantanes } = await tramesDeLHote();
    const { appel, stockage } = invite();
    for (const fin of [['quitter'], ['salon', { salon: 'quitter' }]] as [string, unknown?][]) {
      const ws = await assis(appel);
      await recevoir(ws, instantanes[instantanes.length - 1]);
      suiteDe(appel('nouvelles'));
      expect(appel(...fin), fin[0]).toMatchObject({ ok: true });
      await vi.advanceTimersByTimeAsync(0);
      expect(ws.closedWith, fin[0]).not.toBeNull();
      expect(plafondDe(appel), fin[0]).toBe(8);
      expect(stockage.getItem(cleDEmplacement(contenuDeTest, AUTO_SLOT)), fin[0]).toBe(OCTETS_DU_JOUEUR);
      if (fin[0] === 'quitter') expect(appel('nouvelles'), '`quitter` laisse une `quittee`').toEqual(RIEN);
      else expect(quitteeDe(appel('nouvelles'))).toEqual([]);
      expect(vi.getTimerCount(), fin[0]).toBe(0);
    }
  });

  it('M4 — une clôture venue du réseau vue par un `salon`, puis une jonction ratée : `quittee` porte les deux avis dans l’ordre des fins, chacun son id', async () => {
    const { appel } = invite();
    const ws = await assis(appel);
    ws.dropFromServer(4404, 'room fermée');
    expect(gestes(zonesDe(appel))).toEqual(['heberger', 'rejoindre', 'fermer']);
    appel('salon', { type: 'rejoindre', args: ['abc-23', 'Anna'] });
    await vi.advanceTimersByTimeAsync(0);
    expect(lignesDeQuittee(appel('nouvelles'))).toEqual([ligne('avis/0', t('coop.reason', { reason: 'room fermée' })), ligne('avis/1', t('coop.badCode'))]);
    expect(appel('nouvelles')).toEqual(RIEN);
  });
});

describe('M5 — la jonction', () => {
  it('entre `rejoindre` et l’assise : sans partie, les ouvertures refusées, `salon` et `nouvelles` répondent ; quitter l’abandonne', async () => {
    const { appel } = invite();
    const z = (appel('salon', { type: 'rejoindre', args: ['ABC234', 'Anna'] }) as unknown as { zones: ZonesDuSalon }).zones;
    expect(gestes(z)).toEqual(['quitter']);
    for (const m of ['jouer', 'lancer', 'roster', 'creation', 'vue']) expect(erreurDe(appel(m, m === 'jouer' ? { type: 'terminerLeTour' } : m === 'lancer' ? { lancer: campagneDeTest.id } : undefined)).message, m).toMatch(/aucune partie/);
    for (const [m, e] of [['ouvrir', {}], ['charger', { charger: AUTO_SLOT }], ['demarrer', { scenario: 'voyage' }]] as const) expect(erreurDe(appel(m, e)).message, m).toBe(`${m} : un salon se rejoint ; quitter le salon d’abord`);
    expect(appel('nouvelles')).toEqual(RIEN);
    expect(gestes(zonesDe(appel))).toEqual(['quitter']);
    expect(gestes((appel('salon', { salon: 'quitter' }) as unknown as { zones: ZonesDuSalon }).zones)).toEqual(['heberger', 'rejoindre', 'fermer']);
    expect(quitteeDe(appel('nouvelles'))).toEqual([]);
    expect(appel('nouvelles')).toEqual(RIEN);
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeSocket.instances.every((s) => s.closedWith !== null), 'une socket reste ouverte').toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(appel('ouvrir', { graine: 1 }), 'une partie s’ouvre après la jonction abandonnée').toMatchObject({ ok: true });
  });

  it('le code refusé par le relay, le délai écoulé, le code mal formé : `quittee` avec son texte, les formulaires de nouveau', async () => {
    const { appel } = invite();
    for (const [code, finir, texte] of [
      ['ABC234', async () => { FakeSocket.last!.dropFromServer(4404, 'room inconnue'); }, 'room inconnue'],
      ['ABC234', () => vi.advanceTimersByTimeAsync(15_000), t('coop.joinFailed')],
      ['abc-23', async () => {}, t('coop.badCode')],
    ] as const) {
      appel('salon', { type: 'rejoindre', args: [code, 'Anna'] });
      await finir();
      await vi.advanceTimersByTimeAsync(0);
      expect(quitteeDe(appel('nouvelles')), code).toEqual([texte]);
      const z = zonesDe(appel);
      expect([gestes(z), z['salon.etat']], texte).toEqual([['heberger', 'rejoindre', 'fermer'], []]);
      expect(vi.getTimerCount(), texte).toBe(0);
    }
  });
});

describe('M6, M7, M8 — chez un invité', () => {
  it('M6 (a) — le stockage du jeton lève à l’assise : la levée dite, `coop.joinFailed` au délai, aucune minuterie', async () => {
    const { appel } = invite(reseau({ stockage: () => ({ getItem: () => null, setItem: () => { throw new Error('stockage plein'); } }) }));
    appel('salon', { type: 'rejoindre', args: ['ABC234', 'Anna'] });
    const ws = FakeSocket.last!;
    ws.open();
    ws.receive(JSON.stringify({ evt: 'seated', seat: 1, token: 'TOK' }));
    expect(appel('erreursGlobales')).toEqual({ ok: true, erreurs: [{ message: 'stockage plein', source: 'reseau' }] });
    expect(gestes(zonesDe(appel))).toEqual(['quitter']);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(quitteeDe(appel('nouvelles'))).toEqual([t('coop.joinFailed')]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('M6 (a) — le stockage du jeton lève à la lecture : la levée dite, `coop.joinFailed`, plus de jonction, `ouvrir` ensuite', async () => {
    const { appel } = invite(reseau({ stockage: () => ({ getItem: () => { throw new Error('lecture impossible'); }, setItem: () => {} }) }));
    expect(appel('salon', { type: 'rejoindre', args: ['ABC234', 'Anna'] })).toMatchObject({ ok: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(appel('erreursGlobales')).toEqual({ ok: true, erreurs: [{ message: 'lecture impossible', source: 'reseau' }] });
    expect(quitteeDe(appel('nouvelles'))).toEqual([t('coop.joinFailed')]);
    expect(gestes(zonesDe(appel))).toEqual(['heberger', 'rejoindre', 'fermer']);
    expect(vi.getTimerCount()).toBe(0);
    expect(appel('ouvrir', { graine: 1 }), 'la jonction tient encore').toMatchObject({ ok: true });
  });

  it('M6 (b) — un instantané que `recevoir` ne sait pas appliquer : la levée dite, le suivant appliqué', async () => {
    const { instantanes } = await tramesDeLHote();
    const { appel } = invite();
    const ws = await assis(appel);
    suiteDe(appel('nouvelles'));
    await recevoir(ws, serializeMessage({ kind: 'snapshot', data: { campaignDoc: { scenes: 3 } } }));
    expect((appel('erreursGlobales') as unknown as { erreurs: { source: string }[] }).erreurs.map((e) => e.source)).toEqual(['reseau']);
    await recevoir(ws, instantanes[instantanes.length - 1]);
    expect(suiteDe(appel('nouvelles')).vue.projection.scene, 'l’instantané suivant n’est pas appliqué').not.toBeNull();
  });

  it('M7 — pendant un tour ennemi, le miroir en préférence Auto ne programme rien ; sa partie suivante programme normalement', async () => {
    const instantane = await combatDeLHote('ennemi');
    const { battle } = JSON.parse(instantane).data;
    expect(battle.combatants.find((c: { id: string }) => c.id === battle.order[battle.turn]).kind).toBe('ennemi');
    const { appel } = invite();
    expect(appel('reglages', { type: 'preference', args: ['combat-cadence', 'auto'] }).ok).toBe(true);
    const ws = await assis(appel);
    await recevoir(ws, instantane);
    const { vue, programmes } = suiteDe(appel('nouvelles'));
    expect(programmes).toEqual([]);
    expect(appel('preferences')).toMatchObject({ preferences: { 'combat-cadence': 'auto' } });
    expect(appel('reglages', { type: 'preference', args: ['combat-cadence', 'rapide'] }).ok).toBe(true);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(appel('nouvelles')).toEqual(RIEN);
    expect(appel('vue')).toMatchObject({ vue });
    expect(await intentionsParties(ws)).toEqual([]);

    appel('salon', { salon: 'quitter' });
    quitteeDe(appel('nouvelles'));
    const ouverte = suiteDe(appel('ouvrir', { graine: 7 }));
    const recrue = suiteDe(appel('jouer', bouton(ouverte.vue.zones['groupe.pretires'], 'pretire/wanda-weltschmertz', 'recruter').jeu));
    expect(recrue.programmes.length).toBeGreaterThan(0);
  });

  it('M7 — un second `rejoindre` ouvre un miroir neuf : son premier instantané ne dit aucune ligne', async () => {
    const { instantanes } = await tramesDeLHote();
    const { appel } = invite();
    let ws = await assis(appel);
    await recevoir(ws, instantanes[0]);
    suiteDe(appel('nouvelles'));
    appel('salon', { salon: 'quitter' });
    quitteeDe(appel('nouvelles'));
    ws = await assis(appel);
    await recevoir(ws, instantanes[instantanes.length - 1]);
    expect(suiteDe(appel('nouvelles')).journal).toEqual([]);
  });

  it('M8 — l’hôte absent, hors appel : `nouvelles` rend une `Suite`, `salon.etat` montre le lien', async () => {
    const { appel } = invite();
    const ws = await assis(appel);
    suiteDe(appel('nouvelles'));
    expect(appel('nouvelles')).toEqual(RIEN);
    ws.receive(JSON.stringify({ evt: 'host-down' }));
    suiteDe(appel('nouvelles'));
    expect(zonesDe(appel)['salon.etat'].map((l) => l.texte)).toContain(t('coop.invite.attente.hoteAbsent'));
  });
});

describe('la création d’un héros chez un invité (#6048)', () => {
  it('l’ouverture part à l’hôte, la page se montre à l’instantané qui porte la création ; chaque geste et l’engagement partent à l’hôte, le héros entre au siège de l’invité', async () => {
    const { appel: hote } = groupeDeLHote();
    const wsHote = await hebergerAnna(hote);
    expect(hote('salon', { type: 'affecterLEmplacementAuSiege', args: [2, 1] })).toMatchObject({ ok: true });
    await vi.advanceTimersByTimeAsync(200);
    const { appel } = invite();
    const ws = await assis(appel);
    let relayees = 0;
    /** Les intentions de l'invité non encore relayées remises à l'hôte, puis son dernier instantané à l'invité : la vue
     *  de l'invité. */
    const relayer = async () => {
      const parties = await intentionsParties(ws);
      for (const [action, args] of parties.slice(relayees)) wsHote.receive(JSON.stringify({ from: 1, data: serializeMessage({ kind: 'intent', action, args, seat: 0 }) }));
      relayees = parties.length;
      await vi.advanceTimersByTimeAsync(200);
      const instantanes = instantanesAuSiege1(wsHote);
      await recevoir(ws, instantanes[instantanes.length - 1]);
      return suiteDe(appel('nouvelles')).vue;
    };
    let vue = await relayer();
    const creer = vue.zones['groupe.gestes'].find((b) => b.id === 'creation')!;
    expect(creer.refus, 'témoin : l’invité peut créer').toBeNull();
    const ouverte = suiteDe(appel('creation', creer.jeu)).vue;
    expect(ouverte.zones['creation.titre'], 'avant l’instantané, aucune page').toEqual([]);
    expect((await intentionsParties(ws)).map(([action]) => action), 'l’ouverture partie à l’hôte').toEqual(['ouvrirLaCreation']);
    vue = await relayer();
    expect(vue.zones['creation.titre'].map((l) => l.texte), 'la création arrivée, sa première page').toEqual([expect.stringMatching(/^Race · 1\//)]);
    /** Le bouton de la création d'id `id` de la zone `zone`. */
    const boutonDe = (zone: 'creation.corps' | 'creation.gestes', id: string) => (vue.zones[zone] as Element[]).find((e): e is Bouton => e.type === 'bouton' && e.id === id);
    // Chaque page tranchée comme au pont seul (`creation.hors-store.test.ts`) : un choix ouvert par sa première option
    // libre, chaque geste du corps une fois, les Augmentations et le Destin à leur dernière option ; puis la suivante.
    // Une fenêtre de dés ouverte par un tirage se vide d'abord, à son geste focalisé (`fenetresVidees`).
    const joues = new Set<string>();
    for (let n = 0; !boutonDe('creation.gestes', 'engager') && n < 200; n++) {
      if (vue.projection.fenetre) {
        const lancer = gestesDessines(vue).find((x): x is Bouton => x.type === 'bouton' && x.focus)!;
        suiteDe(appel('jouer', lancer.jeu));
        vue = await relayer();
        continue;
      }
      const suivante = boutonDe('creation.gestes', 'suivante')!;
      const choix = vue.zones['creation.corps'].filter((e): e is Choix => e.type === 'choix' || e.type === 'liste');
      const ouvert = choix.find((e) => !e.valeurs.some((v) => v.presse) && e.valeurs.some((v) => !v.refus));
      const bouton = vue.zones['creation.corps'].find((e): e is Bouton => e.type === 'bouton' && !e.presse && !e.refus && !joues.has(e.id));
      const aRepartir = choix.filter((e) => e.id.startsWith('augmentation/') || e.id === 'destin')
        .map((e) => e.valeurs.filter((v) => !v.refus).slice(-1)[0]).find((v) => v && !v.presse);
      const geste = suivante.refus === null ? suivante : ouvert ? ouvert.valeurs.find((v) => !v.refus)! : bouton ?? aRepartir!;
      joues.add(geste.id);
      suiteDe(appel('creation', geste.jeu));
      vue = await relayer();
      if (geste === suivante) joues.clear();
    }
    const parties = (await intentionsParties(ws)).map(([action]) => action);
    expect(parties.filter((a) => a === 'fenetreChoisir').length, 'chaque geste du brouillon parti à l’hôte').toBeGreaterThan(0);
    const engager = boutonDe('creation.gestes', 'engager')!;
    expect(engager.refus, 'témoin : le brouillon s’engage').toBeNull();
    const avant = vue.zones['groupe.heros'].length;
    suiteDe(appel('creation', engager.jeu));
    expect((await intentionsParties(ws)).slice(-1).map(([action, args]) => [action, args]), 'l’engagement parti à l’hôte').toEqual([['fenetreValider', ['creation']]]);
    vue = await relayer();
    expect([vue.zones['groupe.heros'].length, vue.zones['creation.titre']], 'le héros entré au groupe, la création close').toEqual([avant + 1, []]);
    quitterLHote(hote);
  });
});
