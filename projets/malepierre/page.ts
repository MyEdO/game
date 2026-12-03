/** La page du projet malepierre, jouée en local (MyEdO/game#5205) : la partie de sa façade (`partie.ts`) dessinée par
 *  les éléments communs (`dessinerLesZones`), où se créent les membres de la bande (le premier en chef, les suivants à
 *  gages, `leverLeMembre`) ; l'écran de la bande (`ecranDeLaBande`), dont chaque membre ouvre sa fiche ; la bataille
 *  contre une bande adverse levée à son effectif (`leverLaBandeAdverse`, `livrerBataille`), rejouée par les pions
 *  (`ouvrirLeRejeu`), soldée et ses morts renvoyés à la fin du rejeu ; la nuit, le bourg, l'interlude ; la sauvegarde
 *  gardée dans le stockage du navigateur et reprise. */
import type { Jeu, Ligne, PanneauDeLHote } from '../../src/hote/elements';
import { jouerLeJeu, jouerLeResultat, type CoupJoue, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { libelleDEtat, nomDeSort } from '../../src/hote/journal';
import { stockageWeb } from '../../src/hote/stockageWeb';
import type { Stockage } from '../../src/lib/stockage';
import { DESSINS_DES_MOTIFS, formatMoney, gesteDuRepos, ICON_DEFS, membresDeLaCompagnieDuGroupe, totalDesBourses } from '../../src/noyau';
import { esc, glose, plaque } from '../../hotes/kit/kit';
import { ecranDeLaBande } from '../../hotes/pions/bande';
import { brancherLesElements, dessinerLesZones, type DessinsDeLHote } from '../../hotes/pions/elements';
import { cliquerDansLeRejeu, ouvrirLeRejeu, rejeuOuvert } from '../../hotes/pions/rejeu';
import { livrerBataille, solderLaBataille } from './bataille';
import { bourg } from './bourg';
import { ecranDe, garder, leverLaBandeAdverse, leverLeMembre, ouvrir, ouvrirLInterlude, reprendre } from './partie';

/** La graine de la partie neuve. */
const GRAINE = 1;

/** Les dessins de la page : les icônes du registre, ses motifs ; ni fond, ni paysage, ni portrait. */
const DESSINS: DessinsDeLHote = {
  icone: (id) => ICON_DEFS[id as keyof typeof ICON_DEFS]?.svg ?? '',
  fond: () => '',
  paysage: () => '',
  portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: DESSINS_DES_MOTIFS },
  decor: { largeur: 100, hauteur: 64 },
};

/** Les onglets de la page, par leur titre. */
const ONGLETS = { partie: 'La partie', bande: 'La bande' } as const;
type Onglet = keyof typeof ONGLETS;

/** Les gestes propres à la page, par leur libellé. */
const GESTES = {
  bataille: 'Livrer la bataille', dormir: 'Dormir', bourg: 'Au bourg', interlude: 'Interlude', sauvegarder: 'Sauvegarder', recharger: 'Recharger',
} as const;
type Geste = keyof typeof GESTES;

/** Le libellé du geste qui ouvre la création d'un membre. */
const RECRUTER = 'Recruter';

/** Ouvre une partie neuve sous `racine` et la joue au clic ; `stockage` garde sa sauvegarde. */
export function demarrer(racine: HTMLElement, stockage: Stockage | null): void {
  let o: PartieDeLHote = ouvrir(GRAINE);
  let panneau: PanneauDeLHote = null;
  let onglet: Onglet = 'partie';
  let lignes: Ligne[] = [];
  let refus: string | null = null;
  racine.innerHTML = '<header class="tete"></header><div class="vue"></div><div class="combat" hidden></div>';
  const tete = racine.querySelector<HTMLElement>('.tete')!;
  const vue = racine.querySelector<HTMLElement>('.vue')!;
  const combat = racine.querySelector<HTMLElement>('.combat')!;

  /** Le coup `coup` posé : son panneau tenu, ses lignes au journal. */
  const poser = (coup: CoupJoue): void => {
    panneau = coup.panneau;
    lignes = [...lignes, ...coup.journal];
  };

  const rendre = (): void => {
    const etat = o.partie.etat();
    const membres = membresDeLaCompagnieDuGroupe(etat);
    const aucun = !membres.some((h) => !h.dead);
    const repos = gesteDuRepos(etat);
    const ferme: Record<Geste, boolean> = {
      bataille: aucun, dormir: aucun || repos.refus !== null, bourg: aucun, interlude: aucun, sauvegarder: false, recharger: false,
    };
    const raisons: Partial<Record<Geste, string>> = { dormir: repos.refus ?? '' };
    tete.innerHTML = `<nav class="onglets">${(Object.keys(ONGLETS) as Onglet[]).map((k) => plaque(esc(ONGLETS[k]), `data-onglet="${k}" aria-pressed="${k === onglet}"`, { taille: 'petite', armee: k === onglet })).join('')}</nav>`
      + `<div class="gestes">${plaque(esc(RECRUTER), `data-jeu="${esc(JSON.stringify({ creation: { geste: 'ouvrir', args: [] } } satisfies Jeu))}"`, { taille: 'petite' })}`
      + `${(Object.keys(GESTES) as Geste[]).map((k) => plaque(esc(GESTES[k]), `data-geste="${k}"`, { taille: 'petite', fermee: ferme[k], titre: esc(raisons[k] ?? '') })).join('')}</div>`
      + (refus ? `<div class="refus">${glose(esc(refus), 'avertissement')}</div>` : '');
    vue.innerHTML = onglet === 'bande'
      ? ecranDeLaBande({ membres, bourseDe: (c) => formatMoney(totalDesBourses([c])) })
      : dessinerLesZones({ ...ecranDe(o, panneau), 'journal.lignes': lignes }, DESSINS);
  };

  /** Joue `faire`, le refus qu'il lève dit en tête de la page ; puis redessine. */
  const tenter = (faire: () => void): void => {
    refus = null;
    try {
      faire();
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    rendre();
  };

  /** Solde la bataille contre la bande de `chefAdverse` et renvoie les morts du groupe à sa compagnie. */
  const apresLaBataille = (chefAdverse: string): void => tenter(() => {
    poser(jouerLeResultat(o, solderLaBataille(o, chefAdverse), panneau));
    const morts = o.partie.etat().party.filter((h) => h.dead).map((h) => h.id);
    if (morts.length) poser(jouerLeResultat(o, o.partie.renvoyerLesHeros(morts, 'compagnie'), panneau));
  });

  /** Lève une bande adverse à l'effectif vivant du groupe et la combat ; le rejeu montre la bataille. */
  const livrer = (): void => {
    const effectif = o.partie.etat().party.filter((h) => !h.dead).length;
    const { adversaire, journal } = leverLaBandeAdverse(o, effectif);
    lignes = [...lignes, ...journal];
    const issue = livrerBataille(o, adversaire);
    ouvrirLeRejeu(combat, {
      issue, suite: '', fin: () => apresLaBataille(issue.chefAdverse), habillage: {},
      icones: { combat: ICON_DEFS['action/attaquer'].svg, journal: ICON_DEFS['navigation/compendium'].svg },
      libelleDEtat, nomDeSort, gloser: () => {},
    });
  };

  const gestes: Record<Geste, () => void> = {
    bataille: livrer,
    dormir: () => {
      const { geste } = gesteDuRepos(o.partie.etat());
      poser(jouerLeJeu(o, { type: geste.verbe, args: geste.args }, panneau));
    },
    bourg: () => poser(jouerLeResultat(o, o.partie.entrer({ scene: bourg() }), panneau)),
    interlude: () => poser(jouerLeResultat(o, ouvrirLInterlude(o), panneau)),
    sauvegarder: () => {
      if (!garder(o, stockage, new Date().toISOString())) throw new Error('La sauvegarde n’a pas pu s’écrire.');
    },
    recharger: () => {
      const reprise = reprendre(stockage);
      if (!reprise) throw new Error('Aucune sauvegarde à reprendre.');
      o.partie.fermer();
      o = reprise;
      panneau = null;
      lignes = [];
    },
  };

  brancherLesElements(racine, (jeu) => tenter(() => {
    const creation = panneau && 'creation' in panneau ? panneau.creation : null;
    if (creation && 'creation' in jeu && jeu.creation?.geste === 'engager') {
      lignes = [...lignes, ...leverLeMembre(o, creation.brouillon)];
      panneau = null;
      return;
    }
    poser(jouerLeJeu(o, jeu, panneau));
  }));
  racine.addEventListener('click', (ev) => {
    const cible = ev.target as Element;
    if (rejeuOuvert()) {
      cliquerDansLeRejeu(cible);
      return;
    }
    const ong = cible.closest<HTMLElement>('[data-onglet]');
    if (ong) {
      onglet = ong.dataset.onglet as Onglet;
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

if (import.meta.main) demarrer(document.getElementById('malepierre')!, stockageWeb('localStorage'));
