/**
 * LA PAUSE D'UNE PARTIE EN SCÈNE (MyEdO/game#7875) : le menu de la partie (`menuDeScene`) et ses options (`optionsDeScene`), posés sur
 * la scène que joue la page de gestion ou l'écran de combat. Elle tient ce que le joueur y choisit et y cherche, demande avant de lui
 * faire perdre une sauvegarde ou la partie en cours, et garde ses touches pour elle. Aucune règle n'y entre.
 */
import type { Appel } from '../../src/hote/elements';
import { terrainDeLaScene } from '../../src/hote/projection';
import { reglagesEnScene, type ReglagesEnScene } from '../../src/hote/reglages';
import { reglesDuStockage } from '../../src/hote/reglesMaison';
import { ouGarder, type AnySlot, type JeuQuiRelitSesSauvegardes, type SauvegardeEnScene } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { jeuDuClic, jeuDuCurseur, type DessinsDeLHote, type GesteDePage } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import type { VueDuMenuDeScene } from '../kit/menuDeScene';
import { sectionDesRegles } from '../kit/optionsDeScene';
import type { GesteDeScene } from '../kit/piecesDeScene';
import { poserLEcran } from '../kit/pose';
import { mettreEnForme } from '../kit/survols';
import type { GardeDeLaPartie } from './gardeDeLaPartie';
import { CHOISIR_LE_THEME, choisirLeTheme, reglageDuTheme } from './page';
import { dessinerLePlateau, placeDuPion } from './plateau';
import { entreeDuSignalement, SIGNALER } from './signalement';
import { lieuEnImage } from './solEnImage';
import { gesteALaTouche, lacherALaSouris, nomDeLaTouche, repondAEntree } from './touches';

/** Ce qu'une partie en scène dit à son menu : où elle s'est arrêtée, sa bourse, ses sauvegardes (`null` là où elle ne se garde pas), les règles
 *  que son jeu règle (`null` : il n'en laisse régler aucune), et le geste qui la quitte, `null` sans lui. */
export interface PartieEnPause { sous: string; niveau: (GesteDeScene & { precision: string }) | null; bourse: VueDuMenuDeScene['bourse']; garde: GardeDeLaPartie | null; reglesDuJeu: JeuQuiRelitSesSauvegardes['composition']['regles'] | null; sortie: (GesteDeScene & { precision: string | null }) | null }
/** Le menu d'une partie en scène, `null` sans partie, où les options s'ouvrent seules ; et ses réglages. */
export interface MenuEnScene { partie: PartieEnPause | null; reglages(): ReglagesEnScene; raccourcis: readonly GesteDePage[] }

/** Le menu de la partie `etat` du jeu `jeu` sur `stockage`, ce que `partie` en dit, `null` sans elle, puis les `raccourcis` de sa page ;
 *  `etat` vaut `null` sans partie à lire (l'écran titre, un combat rejoué). */
export const menuDeLaPage = (stockage: Stockage | null, jeu: Pick<JeuQuiRelitSesSauvegardes, 'composition'> | null, etat: Parameters<typeof reglagesEnScene>[2], partie: PartieEnPause | null, raccourcis: readonly GesteDePage[] = []): MenuEnScene =>
  ({ partie, raccourcis, reglages: () => {
    const reglages = reglagesEnScene(stockage, reglesDuStockage(stockage), etat, partie?.reglesDuJeu ?? jeu?.composition.regles ?? {});
    return partie?.reglesDuJeu === null ? { ...reglages, familles: [], verrou: null, retraits: null } : reglages;
  } });

export type PageDeLaPause = 'menu' | 'options';

const MOTS = {
  reprendre: 'Reprendre', garder: 'Sauvegarder', garde: 'Partie sauvegardée', options: 'Options',
  signaler: 'Votre message part avec l’image et la partie', revenir: 'Revenir à la partie', auTitre: 'Revenir à l’écran titre', renoncer: 'Ne rien changer', remplacer: 'Remplacer', effacer: 'Effacer', charger: 'Charger cette sauvegarde',
};

const images = new Map<string, Promise<string | null>>();
/** L'image du lieu où la sauvegarde `s` fut écrite, peinte une fois ; `null` hors de tout lieu, ou là où le navigateur n'en peint pas. */
function imageDuLieu({ scene, ou }: SauvegardeEnScene, catalogue: GardeDeLaPartie['catalogue']): Promise<string | null> {
  if (!scene) return Promise.resolve(null);
  const cle = `${scene.id}/${ou.x}/${ou.y}`;
  const peinte = images.get(cle) ?? new Promise((rendre) => { setTimeout(rendre); }).then(() => {
    const plateau = dessinerLePlateau(terrainDeLaScene(scene, catalogue));
    const { px, py } = placeDuPion(plateau, ou.x, ou.y, 1, 0);
    return lieuEnImage(plateau, [px, py]);
  }).catch(() => null);
  images.set(cle, peinte);
  return peinte;
}

const nommer = ({ lieu, quand }: SauvegardeEnScene): string => `« ${lieu} », ${quand[0].toLowerCase()}${quand.slice(1)}`;

/** Ouvre dans `place` la page `page` de la pause : `menu` rend le menu du moment, `regler` joue un réglage, `fermer` la referme. */
export function ouvrirLaPauseDeScene(place: HTMLElement, page: PageDeLaPause, { menu, dessins, regler, fermer }: { menu: () => MenuEnScene; dessins: DessinsDeLHote; regler: (reglage: Appel) => void; fermer: () => void }) {
  const ecoute = new AbortController(), { signal } = ecoute;
  const garde = () => menu().partie!.garde!;
  let gardees = menu().partie?.garde?.lire() ?? [];
  let choisie = gardees[0]?.slot ?? null;
  const peintes = new Map<AnySlot, string>();
  // Ce que le joueur veut, qui lui ferait perdre quelque chose : reste à le confirmer.
  let demande: 'garder' | 'charger' | 'effacer' | 'remettre' | null = null;
  let vientDEtreGardee = false;
  let refus: string | null = null;
  let section: string | null = null;
  let regle: string | null = null;
  let cherche = '';

  /** La question que pose ce que le joueur veut faire de la sauvegarde `tenue`. */
  const question = (tenue: SauvegardeEnScene): VueDuMenuDeScene['demande'] => {
    if (!demande || demande === 'remettre') return null;
    const [texte, nom] = demande === 'garder' ? [`Vos trois places sont prises. Remplacer ${nommer(ouGarder(gardees).remplace!)} ?`, MOTS.remplacer]
      : demande === 'effacer' ? [`Effacer ${nommer(tenue)} ? Elle ne reviendra pas.`, MOTS.effacer]
        : ['Ce que vous avez fait depuis sera perdu, sauf vos sauvegardes.', MOTS.charger];
    return { question: texte, oui: { nom, touche: 'Entrée', attrs: 'data-pause="oui"' }, non: { nom: MOTS.renoncer, touche: 'Échap', attrs: 'data-pause="annuler"' } };
  };

  const vueDuMenu = ({ sous, niveau, bourse, garde: siens, sortie }: PartieEnPause, raccourcis: readonly GesteDePage[]): VueDuMenuDeScene => {
    const signaler = entreeDuSignalement(), tenue = gardees.find((x) => x.slot === choisie);
    return {
      sous, bourse, refus, demande: tenue ? question(tenue) : null,
      sauvegardes: siens && { toutes: gardees, choisie, images: peintes },
      reprendre: { nom: MOTS.reprendre, touche: 'Échap', attrs: 'data-pause="fermer"' },
      entrees: [
        ...(siens ? [{ nom: MOTS.garder, precision: vientDEtreGardee ? MOTS.garde : null, touche: 'S', attrs: 'data-pause="garder"', fermee: siens.refus }] : []),
        { nom: MOTS.options, touche: 'O', attrs: 'data-pause="options"' },
        ...(niveau ? [niveau] : []),
        ...raccourcis.map((g) => ({ nom: g.libelle, attrs: `data-geste="${g.id}"`, fermee: g.refus })),
        { nom: signaler.libelle, precision: MOTS.signaler, touche: 'P', attrs: `data-geste="${SIGNALER}"` },
        ...(sortie ? [sortie] : []),
      ],
    };
  };

  const listeDesReglages = () => place.querySelector<HTMLElement>('.gs-sections');
  const amener = (id: string) => {
    const cible = [...place.querySelectorAll<HTMLElement>('[data-section]')].find((s) => s.dataset.section === id), liste = listeDesReglages();
    if (cible && liste) liste.scrollTop += cible.getBoundingClientRect().top - liste.getBoundingClientRect().top;
  };
  const rendre = () => {
    const m = menu();
    if (page === 'menu' && m.partie) return poserLEcran(place, monterLeGabarit('menuDeScene', vueDuMenu(m.partie, m.raccourcis), dessins), { apres: mettreEnForme });
    const reglages = m.reglages(), [premiere] = reglages.familles;
    const sOuvre = section === null;
    section ??= reglages.verrou === null && premiere ? sectionDesRegles(premiere.nom) : 'son';
    regle ??= premiere?.regles[0]?.id ?? null;
    poserLEcran(place, monterLeGabarit('optionsDeScene', {
      reglages, theme: reglageDuTheme(), section, regle, cherche, remettre: demande === 'remettre',
      revenir: { nom: m.partie ? MOTS.revenir : MOTS.auTitre, touche: 'Échap', attrs: 'data-pause="fermer"' }, enPartie: !!m.partie,
    }, dessins), { apres: mettreEnForme });
    if (sOuvre) amener(section);
  };

  /** Peint l'une après l'autre les images des lieux gardés, que la page montre à mesure. */
  const peindre = async () => {
    for (const s of gardees) {
      const image = await imageDuLieu(s, garde().catalogue);
      if (signal.aborted) return;
      if (!image || peintes.get(s.slot) === image) continue;
      peintes.set(s.slot, image);
      if (page === 'menu') rendre();
    }
  };
  const relire = (choix: AnySlot | null) => {
    gardees = garde().lire();
    choisie = choix ?? gardees[0]?.slot ?? null;
    peintes.clear();
    void peindre();
  };

  const refuser = (raison: string) => {
    refus = raison;
    if (!signal.aborted) rendre();
  };
  const faire = {
    garder: () => {
      const { slot } = ouGarder(gardees);
      refus = garde().garder(slot);
      vientDEtreGardee = refus === null;
      if (vientDEtreGardee) relire(slot);
    },
    effacer: () => {
      garde().effacer(choisie!);
      vientDEtreGardee = false;
      relire(null);
    },
    charger: () => garde().charger(choisie!),
    remettre: () => {
      for (const r of menu().reglages().familles.flatMap((f) => f.regles)) if (r.changee) regler(r.depart.remettre);
    },
  };
  const gestes: Readonly<Record<string, () => void>> = {
    fermer,
    options: () => { page = 'options'; },
    garder: () => { if (ouGarder(gardees).remplace) demande = 'garder'; else faire.garder(); },
    effacer: () => { demande = 'effacer'; },
    // L'automatique tient l'instant présent : la reprendre, c'est revenir au jeu.
    charger: () => { if (choisie === 'auto' && garde().aJour) fermer(); else demande = 'charger'; },
    enregistrer: () => garde().enregistrer(choisie!, refuser),
    ouvrir: () => garde().ouvrir(refuser),
    remettre: () => { demande = 'remettre'; },
    annuler: () => { demande = null; },
    oui: () => {
      const voulu = demande!;
      demande = null;
      faire[voulu]();
    },
  };

  lacherALaSouris(place);
  place.addEventListener('click', (ev) => {
    const presse = (ev.target as Element).closest<HTMLElement>('button');
    if (!presse) return;
    if (presse.closest('[aria-disabled="true"], :disabled')) return ev.stopPropagation();
    refus = null;
    const { pause, sauvegarde, versSection, regle: choix, a, k } = presse.dataset;
    const jeu = pause || sauvegarde ? null : jeuDuClic(presse);
    if (pause) gestes[pause]();
    else if (sauvegarde) [choisie, demande] = [gardees.find((x) => String(x.slot) === sauvegarde)!.slot, null];
    else if (versSection) section = versSection;
    else if (choix) regle = choix;
    else if (a === CHOISIR_LE_THEME) choisirLeTheme(k!);
    else if (jeu && 'type' in jeu) regler(jeu);
    // Ce que la pause ne joue pas va à la page qui la porte.
    else return;
    ev.stopPropagation();
    if (signal.aborted) return;
    rendre();
    if (versSection) amener(versSection);
  }, { signal });
  place.addEventListener('change', (ev) => {
    ev.stopPropagation();
    const jeu = jeuDuCurseur(ev.target);
    if (!jeu || !('type' in jeu)) return;
    regler(jeu);
    if (!signal.aborted) rendre();
  }, { signal });
  place.addEventListener('input', (ev) => {
    const champ = ev.target as HTMLInputElement;
    if (champ.dataset.champ === 'cherche') {
      cherche = champ.value;
      return rendre();
    }
    // La valeur dite suit la prise, à son signe et à son unité.
    const dite = champ.closest('.gs-curseur')?.querySelector('output');
    if (dite) dite.textContent = dite.textContent!.replace(/\d+(,\d+)?/, champ.value.replace('.', ','));
  }, { signal });
  // La liste défilée dit à gauche la section qu'elle montre.
  place.addEventListener('scroll', (ev) => {
    const liste = listeDesReglages();
    if (!liste || ev.target !== liste) return;
    const seuil = liste.getBoundingClientRect().top + liste.clientHeight / 4;
    const vues = [...liste.querySelectorAll<HTMLElement>('[data-section]')].filter((s) => s.getBoundingClientRect().top <= seuil);
    const vue = vues[vues.length - 1]?.dataset.section;
    if (!vue || vue === section) return;
    section = vue;
    for (const b of place.querySelectorAll<HTMLElement>('[data-vers-section]')) {
      const ici = b.dataset.versSection === vue;
      b.classList.toggle('tenu', ici);
      b.setAttribute('aria-pressed', String(ici));
      if (ici) b.scrollIntoView({ block: 'nearest' });
    }
  }, { signal, capture: true });
  document.addEventListener('keydown', (ev) => {
    if (!place.isConnected || place.inert || ev.key === 'Tab') return;
    ev.stopPropagation();
    if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const touche = nomDeLaTouche(ev), champ = place.querySelector<HTMLInputElement>('[data-champ="cherche"]');
    if (champ && document.activeElement === champ) {
      if (touche !== 'Échap') return;
      ev.preventDefault();
      cherche = champ.value = '';
      champ.blur();
      return rendre();
    }
    if (touche === 'Entrée' && repondAEntree(place)) return;
    const geste = gesteALaTouche(place.querySelector('.gs-demande') ?? place, touche);
    if (!geste || geste.closest('[aria-disabled="true"]')) return;
    ev.preventDefault();
    if (geste.localName === 'label') champ!.focus();
    else geste.click();
  }, { signal, capture: true });

  place.classList.add('grande-scene', 'gs-pause');
  place.tabIndex = -1;
  rendre();
  place.focus({ preventScroll: true });
  void peindre();
  return {
    rendre,
    clore: () => {
      ecoute.abort();
      place.classList.remove('grande-scene', 'gs-pause');
      place.replaceChildren();
    },
  };
}
