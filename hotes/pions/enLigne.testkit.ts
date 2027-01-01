/** Les pages des joueurs d'une partie en ligne, le vrai salon sur un relay factice, menées au clic. MyEdO/game#5325 */
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { afterEach, beforeAll, beforeEach, expect, vi } from 'vitest';
import { garanti } from '../../src/lib/garanti';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import { t } from '../../src/i18n';
import { sousLaCadence } from '../../src/hote/cadence.testkit';
import type { Compression } from '../../src/hote/coop/relay';
import { parseMessage } from '../../src/hote/coop/protocol';
import { FakeSocket, minuterieDuTest, relaisFactice, roomOuverte, stockageEnMap } from '../../src/hote/coop/relay.testkit';
import { ouvrirAuDepartRetenu } from '../../src/hote/departsRetenus.testkit';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { installerLesListesAChoisir } from '../kit/saisies';
import { entreeDeLAccueil } from './accueil.testkit';
import { cliquer, memoireNeuve, passer, PLAQUE_DE_LA_FENETRE, prochainClic } from './ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { AUX_ORDRES, PREDICTION, SUITES } from './joueurDeCampagne.testkit';
import { vecue } from './guide';
import type { pageDeCampagne } from './pageDeCampagne';

/** Le geste de la carte qui ouvre la page de la semaine au camp. */
export const RESTER = '.gs-cite [data-interlude]';

/** La compression du navigateur (`compression.ts`), rendue d'un coup : un monde nu dépasse ce que le relay porte. */
export const lire = (b64: string) => inflateRawSync(Buffer.from(b64, 'base64')).toString();
const compression: Compression = { comprimer: async (texte) => deflateRawSync(texte).toString('base64'), decomprimer: async (b64) => lire(b64) };

/** Laisse le relay livrer ce qui est en vol. */
export const livrer = (duree = 0) => vi.advanceTimersByTimeAsync(duree);

/** Ce que le siège `siege` a reçu à jouer ou à lire, hors le monde qu'il garde pour un autre soir. */
export const recusAJouer = (relais: ReturnType<typeof relaisFactice>, siege: number) => relais.recu[siege].filter((texte) => parseMessage(texte)!.kind !== 'monde');

/** Les écoutes que la fenêtre et le document tiennent, posées par les pages de la suite. */
const tenues = new Set<{ cible: EventTarget; type: string; suite: unknown }>();
/** Le type de chacune, dans l'ordre où elles sont venues. */
export const ecoutes = (): string[] => [...tenues].map((e) => e.type);
/** Relève dans `tenues` chaque écoute que `cible` prend et rend. */
function releverLesEcoutes(cible: Window | Document): void {
  const { addEventListener, removeEventListener } = cible;
  cible.addEventListener = (type: string, suite: EventListener, options?: AddEventListenerOptions | boolean) => {
    const ecoute = { cible, type, suite };
    tenues.add(ecoute);
    if (typeof options === 'object') options.signal?.addEventListener('abort', () => tenues.delete(ecoute));
    addEventListener.call(cible, type, suite, options);
  };
  cible.removeEventListener = (type: string, suite: EventListener, options?: EventListenerOptions | boolean) => {
    for (const e of tenues) if (e.cible === cible && e.type === type && e.suite === suite) tenues.delete(e);
    removeEventListener.call(cible, type, suite, options);
  };
}

type Ouverte = ReturnType<PartieDeCampagne['ouvrir']>;
/** Les pages du jeu de campagne `partie` que `demarrer` ouvre : Marc y tient la faction `deMarc`, Anna `dAnna` par défaut ;
 *  `reduire` change le monde qu'ouvre l'hôte aux factions des joueurs. */
export function pagesEnLigne({ demarrer, partie, deMarc, dAnna, reduire }: {
  demarrer: ReturnType<typeof pageDeCampagne>; partie: PartieDeCampagne; deMarc: string; dAnna: string;
  reduire: (o: Ouverte['partie'], factions: readonly string[]) => void;
}) {
  /** Ce que ferment les pages ouvertes par le test en cours. */
  const fermetures: (() => void)[] = [];
  /** Le monde que l'hôte du test a ouvert, et la dernière partie qu'une page a reçue. */
  let monde: Ouverte | null = null, recue: Ouverte | null = null;
  const ouvrirLaPartie = ouvrirAuDepartRetenu(partie), { recharger: rechargerLaPartie } = partie;

  /** Ferme chaque page ouverte, comme un navigateur qui se ferme : ses minuteurs, ses connexions et sa partie avec elle. */
  function fermerLesPages(): void {
    for (const fermer of fermetures.splice(0)) fermer();
    vi.clearAllTimers();
    FakeSocket.instances = [];
    monde = recue = null;
  }
  /** Pose, autour des tests de la suite qui l'appelle, l'écran, la `cadence` de combat et les minuteurs de ces pages, et les ferme après
   *  chacun : la fenêtre et le document n'en gardent aucune écoute. */
  function tenirLesPages(cadence: Parameters<typeof sousLaCadence>[0] = 'auto'): void {
    poserLEcranDeJsdom();
    sousLaCadence(cadence);
    let avant: string[];
    beforeAll(() => {
      for (const cible of [window, document]) releverLesEcoutes(cible);
      // Le kit pose les siennes une fois par document.
      installerLesListesAChoisir();
      joueur(relaisFactice(lire), 'Marc', 0);
      fermerLesPages();
    });
    beforeEach(() => {
      avant = ecoutes();
      vi.spyOn(partie, 'ouvrir').mockImplementation((graine, options) => {
        const o = ouvrirLaPartie(graine, options), factions = options?.humaines;
        if (factions && factions.length > 1) {
          monde = o;
          reduire(o.partie, factions);
        }
        return o;
      });
      vi.spyOn(partie, 'recharger').mockImplementation((save) => (recue = rechargerLaPartie(save)));
      // Les effets qui s'animent (`effets.ts`) redemandent une image à chacune : deux minutes d'attente en joueraient des milliers.
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
      vi.stubGlobal('requestAnimationFrame', () => 0);
    });
    afterEach(() => {
      fermerLesPages();
      document.body.replaceChildren();
      vi.useRealTimers();
      expect(ecoutes(), 'les écoutes de la fenêtre et du document après la fermeture des pages').toEqual(avant);
    });
  }

  /** La page d'un joueur : ce qu'elle montre, et ses gestes ; `ouvrir` la recharge, sa session gardée ; `solo`, ce que son
   *  navigateur garde d'un soir à l'autre. */
  function joueur(relais: ReturnType<typeof relaisFactice>, nom: string, siege: number, solo = stockageEnMemoire()) {
    const { stocke, stockage } = stockageEnMap(), automate = memoireNeuve();
    let racine: HTMLElement;
    let vie = new AbortController();
    const fermer = () => {
      vie.abort();
      racine.remove();
    };
    fermetures.push(fermer);
    const ouvrir = () => {
      if (racine) fermer();
      vie = new AbortController();
      racine = document.createElement('main');
      document.body.append(racine);
      demarrer(racine, solo, () => 1 + siege, {
        relais: () => 'http://localhost:8787', fetch: roomOuverte, compression, minuterie: minuterieDuTest, stockage,
        socket: siege === 0 ? relais.socketDeLHote : relais.socketDuSiege(siege), panne: (erreur) => { throw erreur; },
      }, vie.signal);
      vecue.choisir('faite');
      entreeDeLAccueil(racine, 'salon')!.click();
    };
    const $ = (sel: string) => racine.querySelector<HTMLElement>(`.joueur-de-campagne:not([hidden]) ${sel}`);
    const tous = (sel: string) => [...racine.querySelectorAll<HTMLElement>(`.joueur-de-campagne:not([hidden]) ${sel}`)];
    const clic = async (sel: string) => {
      const el = $(sel);
      if (!el) expect.unreachable(`${nom} : ${sel}\n${tous('button').map((b) => `[${b.textContent}${(b as HTMLButtonElement).disabled ? ' fermé' : ''} ${b.dataset.jeu ?? b.dataset.a ?? ''}]`)}`);
      el.click();
      await livrer();
    };
    /** Les gestes de la table, et ceux de son avis sur l'écran de combat. */
    const gestes = () => tous(':is(.gs-table > footer, .avis-de-la-table) button') as HTMLButtonElement[];
    /** Le nom d'un geste, sans la touche ni la raison qu'il montre. */
    const nomDe = (b: HTMLButtonElement) => { const seul = b.cloneNode(true) as HTMLElement; seul.querySelectorAll('.gs-touche, small').forEach((e) => e.remove()); return seul.textContent; };
    const ouvert = (b?: HTMLButtonElement) => b && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
    const geste = (libelle: string) => gestes().find((b) => nomDe(b) === libelle);
    /** L'écran de combat ouvert sur sa page. */
    const combat = () => $('.combat:not([hidden]) .combat-ecran');
    const j = {
      nom, siege, solo, stocke, $, tous, clic, ouvrir, geste, combat,
      /** Le geste `libelle` se montre, fermé. */
      ferme: (libelle: string) => !!geste(libelle) && !ouvert(geste(libelle)),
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
        expect(ouvert(geste(libelle)), `${nom} : ${libelle} parmi ${gestes().map(nomDe)}`).toBe(true);
        geste(libelle)!.click();
        await livrer();
      },
      async choisir(faction: string) {
        await clic(`.gs-faction [data-regarde="faction/${faction}"]`);
        await clic(`.gs-faction [data-id="choisir/${faction}"]:not([aria-disabled="true"])`);
      },
      /** Fonde sa bande de trois, une recrue partie sitôt payée remplacée par la suivante ; rend les noms de ses membres. */
      async fonder() {
        await clic('[data-id^="recruter/chef-pret/"]:enabled');
        const effectif = () => Number(/(\d+) sur \d+/.exec($('.gs-fondation .gs-devise')!.textContent!)![1]);
        for (let n = 0; n < 12 && effectif() < 3; n++) {
          await clic('.gs-fondation [data-regarde^="recrue/"]');
          await clic('[data-id^="engager/"]:not([aria-disabled="true"])');
        }
        return j.membres();
      },
      /** Répond à la question de l'écran titre : reprendre la campagne en hôte, ou ouvrir le salon. */
      async repondre(reponse: 'reprendre' | 'salon') {
        racine.querySelector<HTMLElement>(`[data-en-ligne="${reponse}"]`)!.click();
        await livrer();
      },
      /** Les noms de sa bande à la fondation, lus à son onglet. */
      membres(): string[] {
        const onglet = $('.gs-fondation [data-regarde^="membre/"]');
        if (!onglet) return [];
        onglet.click();
        const noms = tous('.gs-fondation .gs-compagnon[data-regarde^="membre/"] > b').map((e) => e.textContent!);
        $('.gs-fondation [data-regarde=""]')!.click();
        return noms;
      },
      /** Chaque siège de la table : son nom, sa faction, où il en est. */
      sieges: () => tous('.gs-sieges > li').map((p) => [...p.querySelectorAll(':scope > :is(b, span, em)')].map((c) => c.textContent)),
      titre: () => $('.gs-table h1')?.textContent,
      /** Ce que montre sa table. */
      table: () => ($('.gs-table')?.textContent ?? '').replace(/\s/g, ' '),
      /** Ce que la table dit sur son écran de combat. */
      avis: () => (combat()?.querySelector('.avis-de-la-table:not([hidden])')?.textContent ?? '').replace(/\s/g, ' '),
      /** Mène ses fenêtres jusqu'à sa scène, passe sa semaine au camp depuis la carte, puis mène ce qu'elle lui demande. */
      async ordonner() {
        await j.mener();
        await clic(AUX_ORDRES);
        // La mort que son geste révèle se tranche avant la carte.
        while ($(PREDICTION)) await j.pas();
        await clic(RESTER);
        await j.mener();
      },
      /** Ce que son écran attend de lui (`SUITES`), ou de rendre la visite finie. */
      suite: () => ['[data-repartir]:enabled', ...SUITES].find((s) => $(s)),
      /** Presse ce que son écran attend de lui. */
      pas: () => clic(j.suite() ?? 'une suite'),
      /** Mène ses fenêtres et sa fouille jusqu'à la table ou à sa scène. */
      async mener() {
        for (let n = 0; n < 300 && !$('.gs-table') && ($(PREDICTION) || !$(AUX_ORDRES)) && !j.seBat(); n++) await j.pas();
      },
      /** Une bataille est-elle ouverte sur sa page ? */
      seBat: () => combat() !== null,
      /** Presse ce que l'automate presserait sur son écran de combat ; `vite` : la fin de son tour d'abord. */
      jouer(vite: boolean): void {
        const ecran = combat();
        const el = ecran && ((vite && ecran.querySelector(`${PLAQUE_DE_LA_FENETRE}, .main [data-id="fin-de-tour"]:enabled`)) || prochainClic(ecran, automate));
        if (el) cliquer(el);
      },
      /** Les tours que l'automate a finis à sa place. */
      toursFinis: () => automate.compte.fin,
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
      fermer,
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
  async function auxFondations(sienne = dAnna) {
    const table = await aDeux(), { marc, anna } = table;
    await marc.presser(t('ecran.table.choisirMaFaction'));
    await marc.choisir(deMarc);
    await anna.choisir(sienne);
    await marc.presser(t('ecran.table.fonder'));
    return table;
  }
  /** Marc et Anna dans la cité, leurs membres. */
  async function enCite(sienne = dAnna) {
    const table = await auxFondations(sienne), { marc, anna } = table;
    const membresDeMarc = await marc.fonder(), membresDAnna = await anna.fonder();
    await anna.clic('[data-geste="commencer"]:enabled');
    await marc.clic('[data-geste="commencer"]:enabled');
    await marc.presser(t('ecran.fondation.entrer'));
    return { ...table, membresDeMarc, membresDAnna };
  }

  return {
    joueur, aDeux, auxFondations, enCite, tenirLesPages, fermerLesPages,
    monde: () => garanti(monde, 'monde', 'monde de l’hôte').partie,
    recue: () => garanti(recue, 'recue', 'partie reçue').partie,
  };
}
