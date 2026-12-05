/** La page du projet malepierre, jouée en local (MyEdO/game#5205) : la fondation de la bande, phase où ouvre une partie
 *  neuve ou reprise sans membre vivant, au gabarit `gestion` du kit (`monterLeGabarit`), le chef créé, les candidats
 *  hommes de main (`leverLesCandidats`) engagés, entrés à la bande s'il y a place (`entrerALaBande`) et liés au chef (`lierAuChef`), « Livrer la bataille » en action de
 *  coin, refusé tant que la bande n'aligne pas ses membres (`refusDeLivrer`), l'écran seul, ni tête ni cadence ni onglets,
 *  sa scène posée à l'écran, ses survols et le glossaire du livre (`installerLaPage`) (MyEdO/game#5742) ; puis la partie de sa
 *  façade (`partie.ts`) dessinée par les éléments communs (`dessinerLesZones`), où se créent les membres de la bande (le premier en chef, les suivants à
 *  gages, à l'ouverture de leur création, `optionsDuMembre`) ; l'écran de la bande (`ecranDeLaBande`), dont chaque membre ouvre sa fiche ; la bataille
 *  contre une bande adverse levée à son effectif (`leverLaBandeAdverse`), livrée en cadence `auto` puis rejouée par les
 *  pions (`livrerBataille`, `ouvrirLeRejeu`), jouée au clic en cadence `manuel` ou `rapide` (`entrerEnBataille`,
 *  `ouvrirLeCombatTenu`), soldée à sa fin, ses morts et la bande adverse renvoyés ; tant qu'un écran de combat tient la
 *  main, la page n'accepte aucun geste ; la nuit, le bourg, l'interlude ; le choix de la cadence de combat
 *  (`dessinerLaCadence`, `brancherLaCadence`) ; les préférences et la partie gardées dans le stockage du navigateur après
 *  chaque geste, la partie reprise à l'ouverture. */
import type { Jeu, Ligne, PanneauDeLHote } from '../../src/hote/elements';
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import { jouerLeJeu, jouerLeResultat, type CoupJoue, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { graineDEntropie } from '../../src/hote/entropie';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { chargerLesPreferences } from '../../src/hote/preferences';
import { stockageWeb } from '../../src/hote/stockageWeb';
import type { Stockage } from '../../src/lib/stockage';
import { t, type MsgKey } from '../../src/i18n';
import {
  creationDuSiege,
  formatMoney,
  gesteDuRepos,
  membresDeLaCompagnieDuGroupe,
  preferenceDef,
  totalDesBourses,
  type AdversaireDuCombat,
  type ResultatDeLAppel,
} from '../../src/noyau';
import { CADRES, place } from '../../hotes/kit/ecran';
import { brancherLesElements } from '../../hotes/kit/elements';
import { esc, onglets, plaque } from '../../hotes/kit/kit';
import { monterLeGabarit } from '../../hotes/kit/gabarits';
import { glose } from '../../hotes/kit/textes';
import { ecranDeLaBande } from '../../hotes/pions/bande';
import { brancherLaCadence, dessinerLaCadence } from '../../hotes/pions/cadence';
import { ouvrirLeCombatTenu } from '../../hotes/pions/combatTenu';
import { dessinerLesZones } from '../../hotes/pions/elements';
import { dessinsDeLaPage, installerLaPage } from '../../hotes/pions/page';
import { cliquerDansLeRejeu, ouvrirLeRejeu } from '../../hotes/pions/rejeu';
import { entrerEnBataille, livrerBataille, solderLaBataille } from './bataille';
import { bourg } from './bourg';
import {
  ecranDe, entrerALaBande, garder, leverLaBandeAdverse, leverLesCandidats, lierAuChef, optionsDuMembre, ouvrir, ouvrirLInterlude, refusDeLivrer, refusPendantLaCreation, renvoyerLaBandeAdverse,
  reprendre, titreDeLaFondation,
} from './partie';

/** Le nombre de candidats hommes de main levés à l'ouverture d'une partie neuve, valeur d'adaptation.
 *  MyEdO/game#5201 § 7 */
const CANDIDATS = 9;

/** Les onglets de la page, par la clé de leur titre. */
const ONGLETS = { partie: 'malepierre.onglet.partie', bande: 'malepierre.onglet.bande' } as const satisfies Record<string, MsgKey>;
type Onglet = keyof typeof ONGLETS;

/** Les gestes propres à la page, par la clé de leur libellé. */
const GESTES = {
  bataille: 'malepierre.geste.bataille', dormir: 'lieu.dormir', bourg: 'malepierre.geste.bourg', interlude: 'malepierre.interlude',
} as const satisfies Record<string, MsgKey>;
type Geste = keyof typeof GESTES;

/** Rouvre sous `racine` la partie que `stockage` garde (`reprendre`), ou ouvre une partie neuve aux dés de la graine
 *  `graine` et lève ses candidats, aux préférences que `stockage` garde, et la joue au clic ; `stockage` garde la partie
 *  après chaque geste joué. */
export function demarrer(racine: HTMLElement, stockage: Stockage | null, graine: number): void {
  chargerLesPreferences(stockage);
  const reprise = reprendre(stockage);
  const o: PartieDeLHote = reprise ?? ouvrir(graine);
  /** Les dessins de la page, chaque portrait au combattant de la partie. */
  const dessins = dessinsDeLaPage(() => o.partie.etat());
  let panneau: PanneauDeLHote = null;
  let onglet: Onglet = 'partie';
  let lignes: Ligne[] = reprise ? [] : leverLesCandidats(o, CANDIDATS);
  /** La page est-elle à la fondation de la bande : aucun membre vivant. */
  let fonder = !membresDeLaCompagnieDuGroupe(o.partie.etat()).some((h) => !h.dead);
  let refus: string | null = null;
  const poserLaVue = installerLaPage();
  racine.innerHTML = '<header class="tete"></header><div class="cadence"></div><div class="vue"></div><div class="combat" hidden></div>';
  const tete = racine.querySelector<HTMLElement>('.tete')!;
  const cadence = racine.querySelector<HTMLElement>('.cadence')!;
  const vue = racine.querySelector<HTMLElement>('.vue')!;
  const combat = racine.querySelector<HTMLElement>('.combat')!;

  /** Le coup `coup` posé : son panneau tenu, ses lignes au journal. */
  const poser = (coup: CoupJoue): void => {
    panneau = coup.panneau;
    lignes = [...lignes, ...coup.journal];
  };

  /** Le résultat `r` d'un appel que la page a joué posé (`poser`) ; son refus levé. */
  const resoudre = (r: ResultatDeLAppel): void => {
    if (r.refus) throw new Error(r.refus);
    poser(jouerLeResultat(o, r, panneau));
  };

  /** Les zones de l'écran à la fondation (`ecranDe`), le titre du groupe à sa phase (`titreDeLaFondation`). */
  const zonesDeLaFondation = (): ZonesDeLEcran => {
    const z = ecranDe(o, panneau);
    return { ...z, 'groupe.titre': z['groupe.titre'].map(titreDeLaFondation) };
  };

  const rendre = (): void => {
    const etat = o.partie.etat();
    const membres = membresDeLaCompagnieDuGroupe(etat);
    const aucun = !membres.some((h) => !h.dead);
    const repos = gesteDuRepos(etat);
    const bataille = refusDeLivrer(etat);
    const ferme: Record<Geste, boolean> = { bataille: bataille !== null, dormir: aucun || repos.refus !== null, bourg: aucun, interlude: aucun };
    const raisons: Partial<Record<Geste, string>> = { bataille: bataille ?? '', dormir: repos.refus ?? '' };
    const avis = refus ? glose({ texte: esc(refus), variante: 'avertissement' }) : '';
    if (fonder) {
      tete.innerHTML = '';
      cadence.innerHTML = '';
      if (panneau !== null) {
        vue.innerHTML = (avis ? `<div class="refus">${avis}</div>` : '') + dessinerLesZones({ ...zonesDeLaFondation(), 'journal.lignes': lignes }, dessins);
        return poserLaVue(vue);
      }
      const livrer = plaque(esc(t(GESTES.bataille)), 'data-geste="bataille"', { armee: true, taille: 'appel', fermee: ferme.bataille, titre: esc(raisons.bataille!) });
      vue.innerHTML = monterLeGabarit('gestion', { ...zonesDeLaFondation(), 'salon.sieges': [] }, dessins, { geste: livrer });
      if (avis) vue.querySelector('.scene-fixe')!.insertAdjacentHTML('beforeend', `<div class="place-cadre refus" ${place(CADRES.avis)}>${avis}</div>`);
      return poserLaVue(vue, 720);
    }
    tete.innerHTML = `<div class="gestes">${plaque(esc(t('ecran.groupe.recruter')), `data-jeu="${esc(JSON.stringify({ creation: { geste: 'ouvrir', args: [] } } satisfies Jeu))}"`, { taille: 'petite' })}`
      + `${(Object.keys(GESTES) as Geste[]).map((k) => plaque(esc(t(GESTES[k])), `data-geste="${k}"`, { taille: 'petite', fermee: ferme[k], titre: esc(raisons[k] ?? '') })).join('')}</div>`
      + (avis ? `<div class="refus">${avis}</div>` : '');
    cadence.innerHTML = dessinerLaCadence(dessins);
    vue.innerHTML = onglets((Object.keys(ONGLETS) as Onglet[]).map((k) => [k, esc(t(ONGLETS[k]))]), onglet)
      + (onglet === 'bande'
        ? ecranDeLaBande({ membres, bourseDe: (c) => formatMoney(totalDesBourses([c])) })
        : dessinerLesZones({ ...ecranDe(o, panneau), 'journal.lignes': lignes }, dessins));
    poserLaVue(vue);
  };

  /** Un écran de combat, rejeu ou combat tenu, tient la main : il est montré dans `combat`, qu'il cache avant de
   *  rendre la main à la page (`fin`). */
  const combatOuvert = (): boolean => !combat.hidden;

  /** Joue `faire`, puis garde la partie dans `stockage` (`garder`) ; le refus qu'il lève dit en tête de la page, ou au rôle
   *  `avis` de l'écran de la fondation ; puis redessine. Rien tant qu'un écran de combat tient la main. */
  const tenter = (faire: () => void): void => {
    if (combatOuvert()) return;
    refus = null;
    try {
      faire();
      if (!garder(o, stockage, new Date().toISOString())) refus = t('saveload.error.save');
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    rendre();
  };

  /** Solde la bataille contre la bande `adversaire` de chef `chefAdverse`, renvoie les morts du groupe, leur bien à sa
   *  compagnie, puis la bande adverse (`renvoyerLaBandeAdverse`). */
  const apresLaBataille = (adversaire: AdversaireDuCombat, chefAdverse: string): void => tenter(() => {
    resoudre(solderLaBataille(o, chefAdverse));
    const morts = o.partie.etat().party.filter((h) => h.dead).map((h) => h.id);
    if (morts.length) resoudre(o.partie.renvoyerLesHeros(morts, 'compagnie'));
    resoudre(renvoyerLaBandeAdverse(o, adversaire));
  });

  /** Lève une bande adverse à l'effectif vivant du groupe et la combat : en cadence `auto`, le rejeu montre la bataille
   *  livrée ; sinon, elle se joue au clic dans l'écran tenu. */
  const livrer = (): void => {
    const refusDeLaBataille = refusDeLivrer(o.partie.etat());
    if (refusDeLaBataille) throw new Error(refusDeLaBataille);
    fonder = false;
    const effectif = o.partie.etat().party.filter((h) => !h.dead).length;
    const { adversaire, journal } = leverLaBandeAdverse(o, effectif);
    lignes = [...lignes, ...journal];
    if (preferenceDef('combat-cadence')!.get() !== 'auto') {
      const { entree, chefAdverse } = entrerEnBataille(o, adversaire);
      ouvrirLeCombatTenu(combat, o, [entree], { dessins, stockage, fin: () => apresLaBataille(adversaire, chefAdverse) });
      return;
    }
    const issue = livrerBataille(o, adversaire);
    ouvrirLeRejeu(combat, {
      issue, suite: '', fin: () => apresLaBataille(adversaire, issue.chefAdverse),
    });
  };

  const gestes: Record<Geste, () => void> = {
    bataille: livrer,
    dormir: () => {
      const { geste } = gesteDuRepos(o.partie.etat());
      poser(jouerLeJeu(o, { type: geste.verbe, args: geste.args }, panneau));
    },
    bourg: () => resoudre(o.partie.entrer({ scene: bourg() })),
    interlude: () => resoudre(ouvrirLInterlude(o)),
  };

  brancherLesElements(racine, (jeu) => tenter(() => {
    if ('creation' in jeu && jeu.creation?.geste === 'ouvrir' && !creationDuSiege(o.partie.etat())) {
      const compagnie = o.partie.etat().compagnieDuGroupe;
      poser(jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLaCreation, args: [{ compagnie, options: optionsDuMembre(o, compagnie) }] }, panneau));
    }
    const candidat = 'type' in jeu && jeu.type === NOM_DE_VERBE.changerDeCompagnie ? jeu.args[0] : undefined;
    const sansChef = !optionsDuMembre(o, o.partie.etat().compagnieDuGroupe).aGages;
    const refusDuCandidat = candidat !== undefined && sansChef ? refusPendantLaCreation(o.partie.etat()) : null;
    if (refusDuCandidat) throw new Error(refusDuCandidat);
    poser(jouerLeJeu(o, jeu, panneau));
    if (typeof candidat === 'string') {
      const entree = entrerALaBande(o, candidat);
      if ('refus' in entree) refus = entree.refus;
      else lignes = [...lignes, ...entree.journal];
    }
    lignes = [...lignes, ...lierAuChef(o)];
  }));
  brancherLaCadence(cadence, stockage, null, (regler) => tenter(() => void regler()));
  racine.addEventListener('click', (ev) => {
    const cible = ev.target as Element;
    if (combatOuvert()) {
      if (combat.contains(cible)) cliquerDansLeRejeu(cible);
      return;
    }
    const ong = cible.closest<HTMLElement>('[data-a="onglet"]');
    if (ong) {
      onglet = ong.dataset.k as Onglet;
      return rendre();
    }
    const geste = cible.closest<HTMLButtonElement>('[data-geste]');
    if (geste && !geste.disabled) return tenter(gestes[geste.dataset.geste as Geste]);
    const membre = cible.closest<HTMLElement>('.membre[data-id]');
    if (membre) {
      onglet = 'partie';
      tenter(() => poser(jouerLeJeu(o, { fiche: { porteur: membre.dataset.id! } }, panneau)));
    }
  });
  rendre();
}

if (import.meta.main) demarrer(document.getElementById('malepierre')!, stockageWeb('localStorage'), graineDEntropie());
