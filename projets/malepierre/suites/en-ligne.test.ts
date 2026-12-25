// @vitest-environment jsdom
/** La partie en ligne de Malepierre, jouée au clic sur la page de chaque joueur, le vrai salon sur un relay factice : la
 *  faction de chacun, deux fondations en parallèle, une semaine, un rechargement. MyEdO/game#5325 */
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { entreeDe } from '../../../src/noyau';
import { reglerUnePreference } from '../../../src/hote/preferences';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import type { Compression } from '../../../src/hote/coop/relay';
import { parseMessage } from '../../../src/hote/coop/protocol';
import { FakeSocket, minuterieDuTest, relaisFactice, roomOuverte, stockageEnMap } from '../../../src/hote/coop/relay.testkit';
import { GRACE_MS } from '../../../src/hote/coop/salon';
import { zonesDeLaTable, type TableVue } from '../../../src/hote/table';
import { t } from '../../../src/i18n';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { entreeDeLAccueil } from '../../../hotes/pions/accueil.testkit';
import { cliquer, passer, PLAQUE_DE_LA_FENETRE } from '../../../hotes/pions/ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { COMPOSITION, type Bande } from '../livre';
import { demarrer } from '../page';
import { partie } from '../partie';

const [MORDHEIM, SIGMAR, ESHIN]: Bande[] = ['bande-de-mordheim', 'soeurs-de-sigmar', 'clan-eshin'];
/** Le quartier gardé voisin du départ du clan Eshin. */
const QUARTIER = 'La Fosse';
const CATALOGUE = composerLeJeu(COMPOSITION);
const nomDe = (faction: Bande) => entreeDe('factions', faction, CATALOGUE)!.label;

/** La compression du navigateur (`compression.ts`), rendue d'un coup : un monde nu dépasse ce que le relay porte. */
const lire = (b64: string) => inflateRawSync(Buffer.from(b64, 'base64')).toString();
const compression: Compression = { comprimer: async (texte) => deflateRawSync(texte).toString('base64'), decomprimer: async (b64) => lire(b64) };

/** Laisse le relay livrer ce qui est en vol. */
const livrer = (duree = 0) => vi.advanceTimersByTimeAsync(duree);

/** Ce que le siège `siege` a reçu à jouer ou à lire, hors le monde qu'il garde pour un autre soir. */
const recusAJouer = (relais: ReturnType<typeof relaisFactice>, siege: number) => relais.recu[siege].filter((texte) => parseMessage(texte)!.kind !== 'monde');

/** La page d'un joueur : ce qu'elle montre, et ses gestes ; `ouvrir` la recharge, sa session gardée ; `solo`, ce que son
 *  navigateur garde d'un soir à l'autre. */
function joueur(relais: ReturnType<typeof relaisFactice>, nom: string, siege: number, solo = stockageEnMemoire()) {
  const { stocke, stockage } = stockageEnMap();
  let racine: HTMLElement;
  const ouvrir = () => {
    racine?.remove();
    racine = document.createElement('main');
    document.body.append(racine);
    demarrer(racine, solo, () => 1 + siege, {
      relais: () => 'http://localhost:8787', fetch: roomOuverte, compression, minuterie: minuterieDuTest, stockage,
      socket: siege === 0 ? relais.socketDeLHote : relais.socketDuSiege(siege), panne: (erreur) => { throw erreur; },
    });
    entreeDeLAccueil(racine, 'salon')!.click();
  };
  const $ = (sel: string) => racine.querySelector<HTMLElement>(`.joueur-de-campagne:not([hidden]) ${sel}`);
  const tous = (sel: string) => [...racine.querySelectorAll<HTMLElement>(`.joueur-de-campagne:not([hidden]) ${sel}`)];
  const clic = async (sel: string) => {
    expect($(sel), `${nom} : ${sel}\n${tous('button').map((b) => `[${b.textContent}${(b as HTMLButtonElement).disabled ? ' fermé' : ''} ${b.dataset.jeu ?? b.dataset.a ?? ''}]`)}`).not.toBeNull();
    $(sel)!.click();
    await livrer();
  };
  const geste = (libelle: string) => tous('.gestes-de-la-table button').find((b) => b.textContent === libelle) as HTMLButtonElement | undefined;
  const j = {
    nom, siege, solo, stocke, $, tous, clic, ouvrir, geste,
    page: () => racine,
    dit: () => racine.textContent!.replace(/\s/g, ' '),
    champ: (id: string) => $(`[data-id="${id}"] input`) as HTMLInputElement,
    async heberger() {
      j.champ('heberger/nom').value = nom;
      await clic('[data-verbe="heberger"] [data-a="formulaire"]');
      relais.ouvrirLHote();
      await livrer();
    },
    async rejoindre(evt: 'join' | 'resume' = 'join') {
      if (evt === 'join') {
        j.champ('rejoindre/code').value = 'ABC234';
        j.champ('rejoindre/nom').value = nom;
      }
      await clic('[data-verbe="rejoindre"] [data-a="formulaire"]');
      relais.asseoir(siege, nom, evt);
      await livrer();
    },
    async presser(libelle: string) {
      expect(geste(libelle)?.disabled, `${nom} : ${libelle} parmi ${tous('.gestes-de-la-table button').map((b) => b.textContent)}`).toBe(false);
      geste(libelle)!.click();
      await livrer();
    },
    async choisir(faction: Bande) {
      await clic(`.rang-des-ecus [data-id="faction/${faction}"]`);
      await clic(`.fonder [data-id="choisir/${faction}"]:enabled`);
    },
    /** Fonde sa bande de cinq ; rend les noms de ses membres. */
    async fonder() {
      await clic('[data-id^="recruter/chef-pret/"]:enabled');
      for (let n = 0; n < 4; n++) await clic('[data-id^="engager/"]:enabled');
      return j.membres();
    },
    /** Répond à la question de l'écran titre : reprendre la campagne en hôte, ou ouvrir le salon. */
    async repondre(reponse: 'reprendre' | 'salon') {
      racine.querySelector<HTMLElement>(`[data-en-ligne="${reponse}"]`)!.click();
      await livrer();
    },
    membres: () => tous('.membre .nom-du-membre').map((e) => e.textContent!),
    /** Chaque siège de la table : son nom, sa faction, où il en est. */
    sieges: () => tous('.table-en-ligne .siege .pied').map((p) => [...p.children].map((c) => c.textContent)),
    titre: () => $('.table-en-ligne [role="heading"]')?.textContent,
    /** Mène ses fenêtres jusqu'à ce que « Tour suivant » se presse, puis donne ses ordres. */
    async ordonner() {
      await j.mener();
      await clic('[data-tour]:enabled');
    },
    /** Mène ses fenêtres et sa visite d'un site jusqu'à la table ou à « Tour suivant ». */
    async mener() {
      const suite = [
        '[data-repartir]:enabled', '.vue :is([data-zone], [data-place]) .plaque.armee[data-jeu]:enabled',
        ...['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `.vue [data-jeu*="${v}"]:enabled`),
        ...['fouillerLeSite', 'quitterLeSite', 'entrerAuSite'].map((v) => `.lieu-ouvert [data-jeu*="${v}"]:enabled`), '.vue [data-jeu*="fenetreFermer"]:enabled',
      ];
      for (let n = 0; n < 300 && !$('.table-en-ligne') && !$('[data-tour]:enabled') && !j.seBat(); n++) await clic(suite.find((s) => $(s)) ?? 'une suite');
    },
    /** Une bataille est-elle ouverte sur sa page ? */
    seBat: () => tous('.combat').some((c) => !c.hidden),
    /** Mène la bataille ouverte jusqu'à ce que son récit se ferme. */
    async combattre() {
      const ecran = $('.combat')!, scene = ecran.firstElementChild;
      for (let n = 0; n < 60 && scene?.isConnected; n++) {
        const plaque = ecran.querySelector(PLAQUE_DE_LA_FENETRE);
        if (plaque) cliquer(plaque);
        else passer(ecran);
        await livrer(1_000);
      }
      expect(scene?.isConnected, `la bataille de ${nom} finit`).toBe(false);
    },
    /** Ferme l'onglet. */
    fermer: () => racine.remove(),
  };
  ouvrir();
  return j;
}

/** Marc héberge, Anna le rejoint par le code. */
async function aDeux() {
  const relais = relaisFactice(lire);
  const marc = joueur(relais, 'Marc', 0), anna = joueur(relais, 'Anna', 1);
  await marc.heberger();
  await anna.rejoindre();
  return { relais, marc, anna };
}
/** Marc et Anna devant leur fondation. */
async function auxFondations(sienne = SIGMAR) {
  const table = await aDeux(), { marc, anna } = table;
  await marc.presser(t('ecran.table.choisirMaFaction'));
  await marc.choisir(MORDHEIM);
  await anna.choisir(sienne);
  await marc.presser(t('ecran.table.fonder'));
  return table;
}
/** Marc et Anna dans la cité, leurs membres. */
async function enCite(sienne = SIGMAR) {
  const table = await auxFondations(sienne), { marc, anna } = table;
  const deMarc = await marc.fonder(), dAnna = await anna.fonder();
  await anna.clic('[data-geste="commencer"]:enabled');
  await marc.clic('[data-geste="commencer"]:enabled');
  await marc.presser(t('ecran.fondation.entrer'));
  return { ...table, deMarc, dAnna };
}

describe('la table vue d’un siège (MyEdO/game#5325)', () => {
  const etat = partie.ouvrir(1, undefined, []).partie.etat();
  const vue: TableVue = {
    places: [{ siege: 0, nom: 'Marc', faction: MORDHEIM, etat: 'pret' }, { siege: 1, nom: 'Anna', faction: SIGMAR, etat: 'joue' }],
    coeur: '5e', moment: 1, siege: 0, code: 'ABC234', chezLui: true, aConfier: [], lien: null,
  };
  const gestes = (v: Partial<TableVue>) => zonesDeLaTable(etat, { ...vue, ...v })['table.gestes'].map((g) => [g.libelle, g.jeu]);

  it('un siège dont la partie ne passe pas se confie, lui seul, à l’ordinateur', () => {
    const confier = [t('ecran.table.confier', { nom: 'Anna' }), { table: 'confier', siege: 1 }];
    expect([gestes({ aConfier: [1] }).slice(-1), gestes({}).some(([, jeu]) => JSON.stringify(jeu) === JSON.stringify(confier[1]))]).toEqual([[confier], false]);
  });

  it('le lien perdu de l’hôte se dit sous le titre, à la place de l’attente', () => {
    const sous = (v: Partial<TableVue>) => zonesDeLaTable(etat, { ...vue, siege: 1, ...v })['table.titre'][0].elements;
    expect(sous({})).toEqual([expect.objectContaining({ texte: t('ecran.table.attend', { noms: 'Anna' }), ton: 'neutre' })]);
    expect(sous({ lien: t('coop.invite.attente.hoteAbsent') })).toEqual([expect.objectContaining({ texte: t('coop.invite.attente.hoteAbsent'), ton: 'alerte' })]);
  });
});

describe('la partie en ligne de Malepierre (MyEdO/game#5325)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');
  beforeEach(() => {
    // Les effets qui s'animent (`effets.ts`) redemandent une image à chacune : deux minutes d'attente en joueraient des milliers.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.stubGlobal('requestAnimationFrame', () => 0);
    for (const cible of [window, document]) vi.spyOn(cible, 'addEventListener');
  });
  /** Ferme les pages du test avec ce qu'elles ont branché au document et à la fenêtre, qui tiendrait leurs mondes en mémoire. */
  afterEach(() => {
    for (const cible of [window, document]) {
      for (const [type, suite, options] of vi.mocked(cible.addEventListener).mock.calls) cible.removeEventListener(type, suite, options);
    }
    vi.clearAllMocks();
    FakeSocket.instances = [];
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it('l’hôte voit son code et qui le rejoint ; une faction prise se ferme de son nom, les règles se lisent chez l’hôte', async () => {
    const { marc, anna } = await aDeux();
    expect(marc.$('.comptes.code [role="img"]')!.getAttribute('aria-label')).toBe('ABC234');
    expect(marc.sieges().map((s) => s[0])).toEqual(['Marc', 'Anna', t('ecran.table.libre.code'), t('ecran.table.libre.code')]);
    expect(marc.geste(t('ecran.table.fonder')), 'sans faction, rien ne se fonde').toBeUndefined();
    await marc.presser(t('ecran.table.choisirMaFaction'));
    await marc.clic('[data-jeu*="4e"]');
    await marc.choisir(MORDHEIM);
    const fermes = anna.tous('.rang-des-ecus button:disabled');
    expect([fermes.map((b) => b.textContent), anna.tous('.rang-des-ecus button:enabled').length]).toEqual([[expect.stringContaining('Marc')], 7]);
    expect([...anna.page().querySelectorAll<HTMLButtonElement>('[data-primitive="choixDesRegles"] .plaque')].map((b) => [b.textContent, b.classList.contains('armee'), b.disabled])).toEqual([['4e', true, true], ['5e', false, true]]);
    expect(marc.geste(t('ecran.table.fonder'))!.disabled, 'Anna choisit encore').toBe(true);
    await anna.choisir(SIGMAR);
    expect(marc.sieges().slice(0, 2)).toEqual([['Marc', nomDe(MORDHEIM), t('ecran.table.choisie')], ['Anna', nomDe(SIGMAR), t('ecran.table.choisie')]]);
    expect(marc.geste(t('ecran.table.fonder'))!.disabled).toBe(false);
  }, 120_000);

  it('un joueur parti avant la fondation libère sa place, et la table n’attend plus que les siens', async () => {
    const { relais, marc, anna } = await aDeux();
    await anna.choisir(SIGMAR);
    await marc.presser(t('ecran.table.choisirMaFaction'));
    await marc.choisir(MORDHEIM);
    relais.couper(1);
    await livrer();
    expect(marc.geste(t('ecran.table.fonder'))!.disabled, 'Anna peut revenir').toBe(true);
    await livrer(GRACE_MS);
    expect(marc.sieges().map((s) => s[0]), 'la place d’Anna est libre').toEqual(['Marc', ...Array(3).fill(t('ecran.table.libre.code'))]);
    const carl = joueur(relais, 'Carl', 1);
    await carl.rejoindre();
    await carl.choisir(SIGMAR);
    expect([marc.sieges().slice(0, 2).map((s) => s[0]), marc.geste(t('ecran.table.fonder'))!.disabled]).toEqual([['Marc', 'Carl'], false]);
  }, 120_000);

  it('deux fondations en parallèle : chacun fonde la sienne, la cité s’ouvre quand toutes sont prêtes, et aucun ne lit la bande de l’autre', async () => {
    const { relais, marc, anna } = await auxFondations();
    const dAnna = await anna.fonder();
    const deMarc = await marc.fonder();
    expect([dAnna.length, deMarc.length]).toEqual([5, 5]);
    await marc.clic('[data-geste="commencer"]:enabled');
    expect(marc.sieges()).toEqual([['Marc', nomDe(MORDHEIM), t('ecran.table.prete')], ['Anna', nomDe(SIGMAR), t('ecran.table.fonde')]]);
    expect(marc.geste(t('ecran.fondation.entrer'))!.disabled, 'Anna fonde encore').toBe(true);
    await anna.clic('[data-geste="commencer"]:enabled');
    expect([marc.sieges(), anna.sieges()].map((s) => s.map((x) => x[2]))).toEqual([[t('ecran.table.prete'), t('ecran.table.prete')], [t('ecran.table.prete'), t('ecran.table.prete')]]);
    await marc.presser(t('ecran.fondation.entrer'));
    for (const nom of dAnna) expect(marc.dit(), `Marc lit ${nom}`).not.toContain(nom);
    for (const nom of deMarc) expect([anna.dit().includes(nom), recusAJouer(relais, 1).some((texte) => texte.includes(nom))], `Anna lit ${nom}`).toEqual([false, false]);
  }, 180_000);

  it('une bande prête se retouche tant que la cité n’est pas ouverte', async () => {
    const { marc, anna } = await auxFondations();
    await marc.fonder();
    await marc.clic('[data-geste="commencer"]:enabled');
    const cinq = await anna.fonder();
    await anna.clic('[data-geste="commencer"]:enabled');
    await anna.presser(t('ecran.table.retoucher'));
    expect(marc.geste(t('ecran.fondation.entrer'))!.disabled, 'Anna retouche').toBe(true);
    expect(anna.membres()).toEqual(cinq);
    await anna.clic('[data-id^="engager/"]:enabled');
    await anna.clic('[data-geste="commencer"]:enabled');
    await marc.presser(t('ecran.table.retoucher'));
    await marc.clic('[data-geste="commencer"]:enabled');
    await marc.presser(t('ecran.fondation.entrer'));
    expect(anna.$('.lieu-ouvert')).not.toBeNull();
  }, 180_000);

  it('chacun joue sa semaine ; elle se joue quand tous ont ordonné, et la suivante s’ouvre pour tous', async () => {
    const { relais, marc, anna, dAnna, deMarc } = await enCite();
    await anna.ordonner();
    expect(anna.titre()).toBe(t('ecran.table.semaine', { n: 1 }));
    expect(anna.sieges()).toEqual([['Marc', nomDe(MORDHEIM), t('ecran.table.joue')], ['Anna', nomDe(SIGMAR), t('ecran.table.ordres')]]);
    await anna.presser(t('ecran.table.voirLaCarte'));
    expect(anna.$('.carte-du-tour')!.hidden).toBe(false);
    await anna.clic('[data-observer]:enabled');
    await anna.presser(t('ecran.table.voirMaBande'));
    await anna.clic('[data-observer]:enabled');
    await marc.ordonner();
    await marc.mener();
    await anna.mener();
    expect([marc, anna].map((j) => j.$('[data-tour]:enabled') !== null), 'la semaine 2 chez chacun').toEqual([true, true]);
    await marc.ordonner();
    expect(marc.titre()).toBe(t('ecran.table.semaine', { n: 2 }));
    for (const nom of dAnna) expect(marc.dit(), `Marc lit ${nom}`).not.toContain(nom);
    for (const nom of deMarc) expect(recusAJouer(relais, 1).some((texte) => texte.includes(nom)), `Anna reçoit ${nom}`).toBe(false);
  }, 240_000);

  it('Anna recharge au milieu de sa fondation : elle revient à son siège, sa bande comme elle l’a laissée', async () => {
    const { relais, marc, anna } = await auxFondations();
    const cinq = await anna.fonder();
    relais.couper(1);
    await livrer();
    expect(marc.sieges()[1]).toEqual(undefined);
    await marc.fonder();
    await marc.clic('[data-geste="commencer"]:enabled');
    expect(marc.sieges()[1][2]).toBe(t('ecran.table.absent'));
    anna.ouvrir();
    expect([anna.champ('rejoindre/code').value, anna.champ('rejoindre/nom').value]).toEqual(['ABC234', 'Anna']);
    await anna.rejoindre('resume');
    expect(anna.membres()).toEqual(cinq);
    await anna.clic('[data-geste="commencer"]:enabled');
    expect(marc.sieges()[1][2]).toBe(t('ecran.table.prete'));
  }, 180_000);

  it('Anna partie, l’hôte confie sa bande à l’ordinateur et la partie continue ; un autre la reprend à son départ', async () => {
    const { relais, marc } = await enCite();
    relais.couper(1);
    await marc.mener();
    await marc.clic('[data-observer]:enabled');
    await marc.presser(t('ecran.table.confier', { nom: 'Anna' }));
    expect(marc.dit()).toContain(t('coop.table.siegeQuitte', { nom: 'Anna' }));
    await marc.presser(t('ecran.table.jouerMaSemaine'));
    await marc.ordonner();
    await marc.mener();
    expect(marc.$('[data-tour]:enabled'), 'la semaine se joue sans Anna').not.toBeNull();
    const carl = joueur(relais, 'Carl', 2);
    await carl.rejoindre();
    expect(carl.$('.rang-des-ecus'), 'Carl choisit').not.toBeNull();
    await carl.clic(`.rang-des-ecus [data-id="faction/${ESHIN}"]`);
    await carl.clic(`.fonder [data-id="choisir/${ESHIN}"]:enabled`);
    expect(carl.dit()).toContain(t('ecran.table.factionSansJoueur', { factions: nomDe(SIGMAR) }));
    await carl.choisir(SIGMAR);
    await carl.mener();
    expect(carl.$('[data-tour]:enabled'), 'Carl joue la bande d’Anna').not.toBeNull();
  }, 240_000);

  /** Anna envoie sa bande au quartier que l'IA garde, les ordres donnés chez chacun : le tour ouvre sa bataille. */
  const auCombatDAnna = async () => {
    const table = await enCite(ESHIN), { marc, anna } = table;
    const trajet = anna.tous('.lieu-ouvert [data-id^="trajet/"]').find((e) => e.textContent!.includes(QUARTIER));
    expect(trajet, anna.dit()).toBeDefined();
    (trajet!.querySelector<HTMLElement>('button:enabled') ?? trajet!).click();
    await livrer();
    await anna.ordonner();
    await marc.ordonner();
    await marc.mener();
    return table;
  };

  it('l’affaire d’Anna contre une bande de l’IA se joue chez elle, l’hôte à la table, qui l’attend ; elle y fouille ensuite le site gagné, et la semaine suit', async () => {
    const { relais, marc, anna, deMarc } = await auCombatDAnna();
    expect([anna.seBat(), marc.seBat(), marc.sieges().map((x) => x[2])]).toEqual([true, false, [t('ecran.table.ordres'), t('ecran.table.joue')]]);
    expect(marc.dit()).not.toContain(t('refus.siegeDistant', { sieges: 'Anna' }));
    const affaires = () => recusAJouer(relais, 1).map((texte) => parseMessage(texte)!).flatMap((m) => (m.kind === 'partie' && m.sorte === 'affaire' ? m.save.data.tourDeCampagne!.rencontres.map((r) => 'visite' in r) : []));
    expect(affaires(), 'sa bataille').toEqual([false]);
    for (const nom of deMarc) expect(recusAJouer(relais, 1).some((texte) => texte.includes(nom)), `Anna reçoit ${nom}`).toBe(false);
    await anna.combattre();
    expect([affaires(), marc.$('.table-en-ligne') !== null], 'puis sa visite du site, l’hôte à la table').toEqual([[false, true], true]);
    await marc.mener();
    await anna.mener();
    expect([marc, anna].map((j) => j.$('[data-tour]:enabled') !== null), 'la semaine 2 chez chacun').toEqual([true, true]);
  }, 240_000);

  it('le Test qu’un membre d’Anna doit au tour s’ouvre chez elle ; ses gestes le jouent au monde, et le tour reprend chez l’hôte (MyEdO/game#6356)', async () => {
    const { relais, marc, anna, dAnna } = await enCite();
    await anna.mener();
    // Un de ses membres sort de sa semaine hanté : chaque nuit du tour lui doit un Test.
    const [cle, garde] = [...anna.stocke].filter(([, texte]) => texte.includes('"save":{')).map(([k, texte]) => [k, JSON.parse(texte)] as const)[0];
    garde.save.data.party = garde.save.data.party.map((h: object, i: number) => (i ? h : { ...h, nightmares: true }));
    anna.stocke.set(cle, JSON.stringify(garde));
    reglerUnePreference(null, 'combat-cadence', 'manuel');
    relais.couper(1);
    anna.ouvrir();
    await anna.repondre('salon');
    await anna.rejoindre('resume');
    await anna.ordonner();
    await marc.ordonner();
    await marc.mener();
    expect(marc.titre(), 'l’hôte à la table').toBe(t('ecran.table.semaine', { n: 1 }));
    const sortes = () => recusAJouer(relais, 1).map((texte) => parseMessage(texte)!).flatMap((m) => (m.kind === 'partie' ? [m.sorte] : []));
    expect(sortes().slice(-1)).toEqual(['jet']);
    expect(anna.$('.table-en-ligne'), 'sa fenêtre à l’écran').toBeNull();
    expect(dAnna.some((nom) => anna.dit().includes(nom)), anna.dit()).toBe(true);
    for (let n = 0; n < 2; n++) anna.$('.vue [data-jeu*="jetLancer"]:enabled')!.click();
    await livrer();
    expect(relais.recu[0].filter((texte) => parseMessage(texte)!.kind === 'intent'), 'un double clic ne part qu’une fois').toHaveLength(1);
    await anna.mener();
    for (let n = 0; n < 20 && !marc.$('[data-tour]:enabled'); n++) {
      await marc.mener();
      await anna.mener();
    }
    expect([marc, anna].map((j) => j.$('[data-tour]:enabled') !== null), 'la semaine 2 chez chacun').toEqual([true, true]);
  }, 240_000);

  it('Anna partie en pleine bataille, l’hôte confie sa bande : l’affaire se joue aux dés du monde, et la semaine suit', async () => {
    const { relais, marc, anna } = await auCombatDAnna();
    expect(anna.seBat(), 'prémisse').toBe(true);
    anna.fermer();
    relais.couper(1);
    await livrer();
    await marc.presser(t('ecran.table.confier', { nom: 'Anna' }));
    await marc.mener();
    expect([marc.seBat(), marc.$('[data-tour]:enabled') !== null]).toEqual([false, true]);
  }, 300_000);

  it('un autre soir, Anna rouvre la campagne en hôte ; Marc revient à sa bande par le code du nouveau salon, et le tour se joue', async () => {
    const { marc, anna, dAnna, deMarc } = await enCite();
    await anna.ordonner();
    await marc.ordonner();
    await marc.mener();
    await anna.mener();
    for (const nom of deMarc) expect(anna.dit(), `Anna lit ${nom}`).not.toContain(nom);
    document.body.replaceChildren();

    const relais = relaisFactice(lire);
    const elle = joueur(relais, 'Anna', 0, anna.solo), lui = joueur(relais, 'Marc', 1, marc.solo);
    for (const [j, noms] of [[elle, ['Anna', 'Marc']], [lui, ['Marc', 'Anna']]] as const) {
      expect(j.dit()).toContain(t('ecran.table.reprise', { noms: noms.join(' et '), n: 2 }));
    }
    await elle.repondre('reprendre');
    await lui.repondre('salon');
    await elle.heberger();
    expect(elle.sieges().slice(0, 2)).toEqual([['Anna', nomDe(SIGMAR), t('ecran.table.joue')], ['Marc', nomDe(MORDHEIM), t('ecran.table.absent')]]);
    for (const nom of [...dAnna, ...deMarc]) expect(elle.dit(), `la table dit ${nom}`).not.toContain(nom);
    await lui.rejoindre();
    await lui.choisir(MORDHEIM);
    await elle.presser(t('ecran.table.jouerMaSemaine'));
    await elle.ordonner();
    expect(elle.titre()).toBe(t('ecran.table.semaine', { n: 2 }));
    await lui.ordonner();
    await elle.mener();
    await lui.mener();
    expect([elle, lui].map((j) => j.$('[data-tour]:enabled') !== null), 'la semaine 3 chez chacun').toEqual([true, true]);
    for (const nom of deMarc) expect(elle.dit(), `Anna lit ${nom}`).not.toContain(nom);
  }, 300_000);

  it('Marc absent à la reprise, Anna confie sa semaine à l’ordinateur : le tour se joue sans lui, et sa bande lui revient au tour suivant', async () => {
    const { marc, anna, deMarc } = await enCite();
    await anna.ordonner();
    await marc.ordonner();
    await marc.mener();
    await anna.mener();
    document.body.replaceChildren();
    const relais = relaisFactice(lire);
    const elle = joueur(relais, 'Anna', 0, anna.solo);
    await elle.repondre('reprendre');
    await elle.heberger();
    await elle.presser(t('ecran.table.jouerMaSemaine'));
    await elle.ordonner();
    expect(elle.titre(), 'la semaine attend Marc').toBe(t('ecran.table.semaine', { n: 2 }));
    await elle.presser(t('ecran.table.confier', { nom: 'Marc' }));
    await elle.mener();
    expect(elle.$('[data-tour]:enabled'), 'la semaine se joue sans Marc').not.toBeNull();
    const lui = joueur(relais, 'Marc', 1, marc.solo);
    await lui.repondre('salon');
    await lui.rejoindre();
    await lui.choisir(MORDHEIM);
    await lui.mener();
    expect(lui.$('[data-tour]:enabled'), 'Marc retrouve sa bande').not.toBeNull();
    expect(deMarc.some((nom) => lui.dit().includes(nom))).toBe(true);
  }, 300_000);

  it('un invité quitte la table pour l’écran titre, où il joue seul comme avant', async () => {
    const { anna } = await auxFondations();
    await anna.clic('[data-geste="titre"]');
    await anna.clic('[data-geste="quitter"]');
    expect(entreeDeLAccueil(anna.page(), 'jouer')).not.toBeNull();
    entreeDeLAccueil(anna.page(), 'jouer')!.click();
    expect([anna.tous('.rang-des-ecus button:enabled').length, anna.$('.table-en-ligne')]).toEqual([8, null]);
  }, 120_000);
});
