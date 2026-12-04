/** La page du projet malepierre, jouée en local (MyEdO/game#5205) : la fondation de la bande, phase où ouvre une partie
 *  neuve ou reprise sans membre vivant, au gabarit `gestion` du kit (`monterLeGabarit`), le chef créé, les candidats
 *  hommes de main (`leverLesCandidats`) engagés et liés au chef (`lierAuChef`), « Livrer la bataille » en action de
 *  coin, refusé tant que la bande n'aligne pas ses membres (`refusDeLivrer`) (MyEdO/game#5742) ; puis la partie de sa
 *  façade (`partie.ts`) dessinée par les éléments communs (`dessinerLesZones`), où se créent les membres de la bande (le premier en chef, les suivants à
 *  gages, `leverLeMembre`) ; l'écran de la bande (`ecranDeLaBande`), dont chaque membre ouvre sa fiche ; la bataille
 *  contre une bande adverse levée à son effectif (`leverLaBandeAdverse`), livrée en cadence `auto` puis rejouée par les
 *  pions (`livrerBataille`, `ouvrirLeRejeu`), jouée au clic en cadence `manuel` ou `rapide` (`entrerEnBataille`,
 *  `ouvrirLeCombatTenu`), soldée à sa fin, ses morts et la bande adverse renvoyés ; tant qu'un écran de combat tient la
 *  main, la page n'accepte aucun geste ; la nuit, le bourg, l'interlude ; le choix de la cadence de combat
 *  (`dessinerLaCadence`, `brancherLaCadence`) ; les préférences et la sauvegarde gardées dans le stockage du navigateur
 *  et reprises. */
import type { Jeu, Ligne, PanneauDeLHote } from '../../src/hote/elements';
import { jouerLeJeu, jouerLeResultat, type CoupJoue, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { graineDEntropie } from '../../src/hote/entropie';
import { chargerLesPreferences } from '../../src/hote/preferences';
import { stockageWeb } from '../../src/hote/stockageWeb';
import { jsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import type { Stockage } from '../../src/lib/stockage';
import { t, type MsgKey } from '../../src/i18n';
import {
  candidatsOfferts,
  DESSINS_DES_MOTIFS,
  formatMoney,
  gesteDuRepos,
  ICON_DEFS,
  membresDeLaCompagnieDuGroupe,
  preferenceDef,
  refLabel,
  texteDeLEtat,
  totalDesBourses,
  type AdversaireDuCombat,
  type ResultatDeLAppel,
} from '../../src/noyau';
import { brancherLesElements, type DessinsDeLHote } from '../../hotes/kit/elements';
import { esc, onglets, plaque } from '../../hotes/kit/kit';
import { monterLeGabarit } from '../../hotes/kit/gabarits';
import { glose } from '../../hotes/kit/textes';
import { ecranDeLaBande } from '../../hotes/pions/bande';
import { brancherLaCadence, dessinerLaCadence } from '../../hotes/pions/cadence';
import { ouvrirLeCombatTenu } from '../../hotes/pions/combatTenu';
import { dessinerLesZones } from '../../hotes/pions/elements';
import { cliquerDansLeRejeu, ouvrirLeRejeu } from '../../hotes/pions/rejeu';
import { entrerEnBataille, livrerBataille, solderLaBataille } from './bataille';
import { bourg } from './bourg';
import {
  ecranDe, garder, leverLaBandeAdverse, leverLesCandidats, leverLeMembre, lierAuChef, ouvrir, ouvrirLInterlude, refusDeLivrer, renvoyerLaBandeAdverse,
  reprendre,
} from './partie';

/** Le nombre de candidats hommes de main levés à l'ouverture d'une partie neuve, valeur d'adaptation.
 *  MyEdO/game#5201 § 7 */
const CANDIDATS = 9;

/** Les dessins de la page : les icônes du registre, ses motifs ; ni fond, ni paysage, ni portrait. */
const DESSINS: DessinsDeLHote = {
  icone: (id) => ICON_DEFS[id as keyof typeof ICON_DEFS]?.svg ?? '',
  fond: () => '',
  paysage: () => '',
  portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: DESSINS_DES_MOTIFS },
  decor: { largeur: 100, hauteur: 64 },
};

/** Les onglets de la page, par la clé de leur titre. */
const ONGLETS = { partie: 'malepierre.onglet.partie', bande: 'malepierre.onglet.bande' } as const satisfies Record<string, MsgKey>;
type Onglet = keyof typeof ONGLETS;

/** Les gestes propres à la page, par la clé de leur libellé. */
const GESTES = {
  bataille: 'malepierre.geste.bataille', dormir: 'lieu.dormir', bourg: 'malepierre.geste.bourg', interlude: 'malepierre.interlude',
  sauvegarder: 'saveload.btn.save', recharger: 'malepierre.geste.recharger',
} as const satisfies Record<string, MsgKey>;
type Geste = keyof typeof GESTES;

/** Ouvre une partie neuve aux dés de la graine `graine` sous `racine`, aux préférences que `stockage` garde, et la joue
 *  au clic ; `stockage` garde sa sauvegarde. */
export function demarrer(racine: HTMLElement, stockage: Stockage | null, graine: number): void {
  chargerLesPreferences(stockage);
  let o: PartieDeLHote = ouvrir(graine);
  let panneau: PanneauDeLHote = null;
  let onglet: Onglet = 'partie';
  let lignes: Ligne[] = leverLesCandidats(o, CANDIDATS);
  /** La page est-elle à la fondation de la bande. */
  let fonder = true;
  let refus: string | null = null;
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

  const rendre = (): void => {
    const etat = o.partie.etat();
    const membres = membresDeLaCompagnieDuGroupe(etat);
    const aucun = !membres.some((h) => !h.dead);
    const repos = gesteDuRepos(etat);
    const bataille = refusDeLivrer(etat);
    const ferme: Record<Geste, boolean> = {
      bataille: bataille !== null, dormir: aucun || repos.refus !== null, bourg: aucun, interlude: aucun, sauvegarder: false, recharger: false,
    };
    const raisons: Partial<Record<Geste, string>> = { bataille: bataille ?? '', dormir: repos.refus ?? '' };
    tete.innerHTML = `<div class="gestes">${plaque(esc(t('ecran.groupe.recruter')), `data-jeu="${esc(JSON.stringify({ creation: { geste: 'ouvrir', args: [] } } satisfies Jeu))}"`, { taille: 'petite' })}`
      + `${(Object.keys(GESTES) as Geste[]).map((k) => plaque(esc(t(GESTES[k])), `data-geste="${k}"`, { taille: 'petite', fermee: ferme[k], titre: esc(raisons[k] ?? '') })).join('')}</div>`
      + (refus ? `<div class="refus">${glose({ texte: esc(refus), variante: 'avertissement' })}</div>` : '');
    cadence.innerHTML = dessinerLaCadence(DESSINS);
    if (fonder && panneau === null) {
      const livrer = plaque(esc(t(GESTES.bataille)), 'data-geste="bataille"', { armee: true, taille: 'appel', fermee: ferme.bataille, titre: esc(raisons.bataille!) });
      vue.innerHTML = monterLeGabarit('gestion', { ...ecranDe(o, null), 'salon.sieges': [] }, DESSINS, livrer);
      return;
    }
    vue.innerHTML = onglets((Object.keys(ONGLETS) as Onglet[]).map((k) => [k, esc(t(ONGLETS[k]))]), onglet)
      + (onglet === 'bande'
        ? ecranDeLaBande({ membres, bourseDe: (c) => formatMoney(totalDesBourses([c])) })
        : dessinerLesZones({ ...ecranDe(o, panneau), 'journal.lignes': lignes }, DESSINS));
  };

  /** Un écran de combat, rejeu ou combat tenu, tient la main : il est montré dans `combat`, qu'il cache avant de
   *  rendre la main à la page (`fin`). */
  const combatOuvert = (): boolean => !combat.hidden;

  /** Joue `faire`, le refus qu'il lève dit en tête de la page ; puis redessine. Rien tant qu'un écran de combat tient
   *  la main. */
  const tenter = (faire: () => void): void => {
    if (combatOuvert()) return;
    refus = null;
    try {
      faire();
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
      ouvrirLeCombatTenu(combat, o, [entree], { habillage: {}, dessins: DESSINS, stockage, fin: () => apresLaBataille(adversaire, chefAdverse) });
      return;
    }
    const issue = livrerBataille(o, adversaire);
    ouvrirLeRejeu(combat, {
      issue, suite: '', fin: () => apresLaBataille(adversaire, issue.chefAdverse), habillage: {},
      icones: { combat: ICON_DEFS['action/attaquer'].svg, journal: ICON_DEFS['navigation/compendium'].svg },
      libelleDEtat: texteDeLEtat, nomDeSort: (id) => refLabel('spells', { id }), gloser: () => {},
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
    sauvegarder: () => {
      if (!garder(o, stockage, new Date().toISOString())) throw new Error(t('saveload.error.save'));
    },
    recharger: () => {
      const reprise = reprendre(stockage);
      if (!reprise) throw new Error(t('ecran.accueil.reprendre.aucune'));
      o.partie.fermer();
      o = reprise;
      panneau = null;
      lignes = [];
      fonder = !membresDeLaCompagnieDuGroupe(o.partie.etat()).some((h) => !h.dead);
    },
  };

  brancherLesElements(racine, (jeu) => tenter(() => {
    const creation = panneau && 'creation' in panneau ? panneau.creation : null;
    if (creation && 'creation' in jeu && jeu.creation?.geste === 'engager') {
      lignes = [...lignes, ...leverLeMembre(o, creation.brouillon)];
      panneau = null;
      return;
    }
    const engagement = candidatsOfferts(o.partie.etat()).some((c) => jsonCanonique(c.engagement) === jsonCanonique(jeu));
    poser(jouerLeJeu(o, jeu, panneau));
    if (engagement) lignes = [...lignes, ...lierAuChef(o)];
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
