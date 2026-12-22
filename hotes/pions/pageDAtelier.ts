/** Le montage et le rafraîchissement de l'atelier des personnages. MyEdO/game#5236 */
import { graineDEntropie } from '../../src/hote/entropie';
import { ficheEnTexte } from '../../src/hote/ficheDePnj';
import { dialogue } from '../kit/dialogues';
import { cadre, onglets, plaque } from '../kit/kit';
import { creationDAtelier, type CreationAMener } from './creationDAtelier';
import { brancherLesGestesDAtelier } from './gestesDAtelier';
import { glose, titre } from '../kit/textes';
import { ficheSurPapier } from './ficheDePnj';
import { optionsDeLaFiche } from './saisieDAtelier';
import {
  autresGestes, competencesDAtelier, dialogueDAtelier, encadreDAtelier, gestesDeLaFiche, grilleDAtelier, lignesDesPersonnages,
  personnagesDAtelier, rencontresDAtelier, saisieDAtelier, teteDesReglages, type PersonnagesDAtelier,
  type DialogueDAtelier, type DonneesDuCatalogue, type EncadreDAtelier, type FicheDAtelier, type OngletDAtelier, type OptionsDAtelier,
} from './vueDAtelier';
import { dessinsDeLaPage, installerLaPage, racineDeLaPage } from './page';
import { ouvrirLeCombat, type SourceVivante } from './ecranDeCombat';
import { inspecteurDuPion } from '../../src/hote/editeur';
import { placementDeRencontre } from './placementDeRencontre';
import { monterLEditeurDuPlateau } from './editeurDuPlateau';
import { monterLesPlateaux } from './plateaux';
import { plateauxDesProjets, type PaquetLu, type PlateauDuProjet } from '../../src/hote/plateauxDesProjets';

export type { FicheDuCatalogue, FaitDuCatalogue, SectionsDuCatalogue } from './ficheDePnj';
export type { BaseDuPersonnage, ListeDAtelier } from './saisieDAtelier';
export type { SaisieDAtelier, SourceDeListe } from './gestesDAtelier';
export type { DonneesDuCatalogue, EncadreDAtelier, OngletDAtelier } from './vueDAtelier';

/** A4 à 7 mm de marge. La v1 passe en paysage au-delà de 60 % de la hauteur utile. */
const LARGEUR_UTILE = 196;
const HAUTEUR_LIMITE = 0.6 * 283;

/** Les gestes de saisie d'un texte : ils ne redessinent que la fiche et les blocs de la saisie qui en montrent des
 *  valeurs calculées (`data-rafraichir`), le reste de la saisie restant en place (MyEdO/game#5814, MyEdO/game#5815). */
const GESTES_DE_TEXTE = new Set(['nom', 'notes', 'rencontre', 'sousTitre', 'car', 'champDuStatbloc', 'apparence', 'description', 'apparenceDansLEncadre', 'notesDansLEncadre', 'augmCar', 'augmComp', 'rangTalent', 'champDuTrait']);

type Session = Parameters<typeof monterLEditeurDuPlateau>[1];
type Scene = PlateauDuProjet['scene'];
type Rencontre = {
  donnees: () => Parameters<typeof placementDeRencontre>[0] & { combat: string | null };
  edition: () => Session;
  remplacer: (scene?: Scene) => void;
  choisir: (rang: number) => void;
  poser: () => Scene['entities'][number] | undefined;
  editer: (session: Session) => { rencontre: string | null; enrole: true } | undefined;
  ennemisALaMain: () => void;
  jouer: () => Omit<SourceVivante, 'dessins'>;
  mesurer: () => void;
};
type ValeursCalculees = {
  grille: () => DonneesDuCatalogue<'grille'> | undefined;
  competences: () => DonneesDuCatalogue<'competences'>;
};

const encadresDe = (fiches: readonly FicheDAtelier[]) =>
  fiches.map((f) => `<article class="fiche">${ficheSurPapier(f.fiche, f.habillage, f.complements)}</article>`).join('');

/** Ce qu'une création pas à pas crée : un PNJ, un Personnage Joueur, ou le personnage affiché, repris. */
type SorteDeCreation = 'pnj' | 'pj' | 'reprise';

type Onglet = OngletDAtelier['onglet'];
type Donnees = {
  personnages: number;
  rencontres: number;
  message: string;
  /** Le personnage ouvert : `neuve`, il n'est pas gardé ; `modifiee`, il a changé depuis l'ouverture de ses réglages. */
  fiche?: { id: string; nom: string; neuve: boolean; duHasard: boolean; modifiee: boolean; encadre: EncadreDAtelier; options: Omit<OptionsDAtelier, 'ouvertes'> };
};
type Lieu = 'personnages' | 'rencontres';
/** Ce qu'on regarde de Personnages : une seule vue à la fois sur une colonne ; sur deux, la fiche à droite de la liste ou
 *  des réglages. */
type Vue = 'liste' | 'fiche' | 'reglages';
/** La vue où mène chaque geste. */
const VUE_DU_GESTE: Record<string, Vue> = {
  liste: 'liste', garderLaTroupe: 'liste', quelPnj: 'fiche', auHasard: 'fiche', unAutre: 'fiche', ouvrir: 'fiche', terminer: 'fiche', modifier: 'reglages', partirDeRien: 'reglages',
};
/** Le geste qui reçoit le focus après celui dont le bouton a disparu. */
const SUITE_DU_GESTE: Record<string, string> = {
  modifier: 'terminer', partirDeRien: 'terminer', terminer: 'modifier', garder: 'modifier', choisirPlusieurs: 'finirDeChoisir', finirDeChoisir: 'choisirPlusieurs',
  toutChoisir: 'aucunChoisir', aucunChoisir: 'toutChoisir',
};
/** La largeur sous laquelle la page n'a qu'une colonne, celle du kit. */
const UNE_COLONNE = '(max-width: 899px)';

type Gestes = Parameters<typeof brancherLesGestesDAtelier>[2];

/** Le projet fournit le document et ses commandes. Les transitions et la fréquence du rendu restent dans l'hôte. */
export interface ProjetDAtelier extends Pick<Gestes, 'saisir' | 'fiche' | 'importer' | 'convertir'> {
  onglets: [Onglet, string][];
  donnees: () => Donnees;
  saisie: (onglet: Onglet, reserves: ReadonlySet<string>) => OngletDAtelier;
  valeurs: ValeursCalculees;
  memoriser: () => void;
  message: (texte: string) => void;
  consulter: (categorie: string, id: string) => ReturnType<Gestes['fiche']>;
  personnages: () => PersonnagesDAtelier;
  aSupprimer: (choisies: boolean) => string[];
  troupe: () => Extract<DialogueDAtelier, { sorte: 'troupe' }>['troupe'];
  rencontres: () => Parameters<typeof rencontresDAtelier>[0];
  rencontre: (nom: string) => Rencontre;
  creation: (sorte: SorteDeCreation) => Pick<CreationAMener, 'partie' | 'brouillon'> & { garder: (rendu: CreationAMener['brouillon']) => void };
  exporter: (tout: boolean) => { nom: string; contenu: string };
  fiches: (selection: boolean) => EncadreDAtelier[];
}

export function pageDAtelier(configurer: (tirerUneGraine: () => number) => ProjetDAtelier) {
  return (racine = racineDeLaPage(), tirerUneGraine = graineDEntropie) => monterLAtelier(racine, configurer(tirerUneGraine));
}

/** L'en-tête de l'atelier : ses deux lieux, l'ouvert marqué, et ses fichiers. */
const enTete = (lieu: Lieu, { personnages, rencontres }: Donnees): string => `${titre({ texte: 'Atelier', ecran: true })}${
  onglets([['personnages', 'Personnages', personnages], ['rencontres', 'Rencontres', rencontres]], lieu, { geste: 'lieu' })}${
  autresGestes('Fichiers', [
    plaque('Importer un fichier', 'data-a="importerFichier"', { titre: 'Ajoute les personnages et les rencontres d’un export de l’atelier' }),
    plaque('Exporter tout', 'data-a="exporterTout"', { fermee: !personnages && !rencontres, titre: 'Tout est gardé dans ce navigateur seulement : un export le retrouve ailleurs' }),
    plaque('Convertir un export v1', 'data-a="convertirFichier"', { titre: 'Un fichier de l’ancien atelier' }),
  ].join(''))}<input type="file" accept=".json,application/json" data-a="importer" hidden><input type="file" accept=".json,application/json" data-a="convertir" hidden>`;

/** Les zones qui restent montées entre deux éditions. */
function monterLAtelier(racine: HTMLElement, projet: ProjetDAtelier) {
  let lieu: Lieu = 'personnages';
  let vueOuverte: Vue = 'fiche';
  let onglet: Onglet = projet.onglets[0][0];
  let ficheOuverte: string | undefined;
  let optionsOuvertes = false;
  const reserves = new Set<string>();
  let dialogueOuvert: (() => DialogueDAtelier) | undefined;
  racine.innerHTML = '<div class="vue atelier"></div><div class="composition atelier" hidden><div class="plateaux-a-choisir"></div><div class="editeur-de-la-rencontre"></div></div><div class="combat" hidden></div><div class="creation" hidden></div><div class="impression atelier parchemin"></div><div class="dialogues atelier"></div>';
  const poserLaVue = installerLaPage();
  const vue = racine.querySelector<HTMLElement>('.vue')!;
  const combat = racine.querySelector<HTMLElement>('.combat')!;
  const composition = racine.querySelector<HTMLElement>('.composition')!;
  const ouvrirLaCreation = creationDAtelier(racine.querySelector<HTMLElement>('.creation')!, poserLaVue);
  const dialogues = racine.querySelector<HTMLElement>('.dialogues')!;
  const editeur = composition.querySelector<HTMLElement>('.editeur-de-la-rencontre')!;
  const plateauxAChoisir = composition.querySelector<HTMLElement>('.plateaux-a-choisir')!;

  let retour: HTMLElement | undefined;
  const avisEtCopie = (dansLaVue: boolean) => `<p${dansLaVue ? ' id="toast"' : ''} class="message" role="status" hidden></p><textarea class="repli" hidden readonly></textarea>`;
  function remplirLeDialogue(contenu: string): void {
    const actif = document.activeElement;
    const precedent = actif instanceof HTMLElement && dialogues.contains(actif) ? actif.dataset : undefined;
    if (!dialogues.firstChild && contenu && actif instanceof HTMLElement && vue.contains(actif)) {
      retour = actif.closest('details:not([open])')?.querySelector('summary') ?? actif;
    }
    vue.inert = !!contenu;
    dialogues.innerHTML = contenu;
    if (!contenu) {
      retour?.focus({ preventScroll: true });
      retour = undefined;
      return;
    }
    const surface = dialogues.querySelector<HTMLElement>('.dialogue')!;
    surface.insertAdjacentHTML('beforeend', avisEtCopie(false));
    const meme = precedent && [...dialogues.querySelectorAll<HTMLElement>('[data-a]')].find(({ dataset: d }) =>
      d.a === precedent.a && d.i === precedent.i && d.k === precedent.k);
    (meme ?? dialogues.querySelector<HTMLElement>('.fermer'))?.focus({ preventScroll: true });
  }

  /** Chaque ouverture donne à la galerie un conteneur neuf avec son propre geste de désignation. */
  function ouvrirLesPlateaux(): HTMLElement {
    plateauxAChoisir.innerHTML = dialogue({ titre: 'Choisir un plateau', fermer: 'data-fermer-plateaux', corps: '' });
    editeur.inert = true;
    plateauxAChoisir.querySelector<HTMLButtonElement>('[data-fermer-plateaux]')!.focus();
    return plateauxAChoisir.querySelector<HTMLElement>('.dialogue > .corps')!;
  }
  function fermerLesPlateaux(): void {
    if (!plateauxAChoisir.firstChild) return;
    plateauxAChoisir.replaceChildren();
    editeur.inert = false;
    editeur.querySelector<HTMLButtonElement>('[data-id="choisirUnPlateau"]')?.focus({ preventScroll: true });
  }
  plateauxAChoisir.addEventListener('click', (ev) => {
    const cible = ev.target as HTMLElement;
    if (cible.matches('.voile-du-dialogue') || cible.closest('[data-fermer-plateaux]')) {
      ev.stopPropagation();
      fermerLesPlateaux();
    }
  });
  plateauxAChoisir.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation();
    fermerLesPlateaux();
  });

  function composer(ouvrir: boolean): void {
    if (!ouvrir) editeur.replaceChildren();
    fermerLesPlateaux();
    vue.hidden = ouvrir;
    composition.hidden = !ouvrir;
  }

  /** La clé du champ ou du bouton `el` de la vue, qui le retrouve après un redessin : sa liste à choisir, ou son geste et
   *  sa place. */
  const cleDeFocus = (el: Element | null): string | undefined => {
    if (!(el instanceof HTMLElement) || !vue.contains(el)) return undefined;
    const rang = el.closest<HTMLElement>('[data-rang]')?.dataset.rang ?? '';
    const listeDuChamp = el.closest<HTMLElement>('.liste-a-choisir');
    if (listeDuChamp) return `liste ${listeDuChamp.dataset.attrs} ${rang}`;
    const { a = '', k = '', champ: c = '', i = '', sorte = '' } = el.dataset;
    return a ? `${a} ${k} ${c} ${i} ${sorte} ${rang}` : undefined;
  };

  /** Ce que chaque zone de la page porte, pour ne redessiner que ce qui change. */
  const portees = new WeakMap<Element, string>();
  function poser(zone: string, contenu: string): void {
    const el = vue.querySelector(zone)!;
    if (portees.get(el) === contenu) return;
    el.innerHTML = contenu;
    portees.set(el, contenu);
  }
  /** Redessine la zone `zone`, dont les champs ont pu quitter ce qu'elle portait. */
  function reposer(zone: string, contenu: string): void {
    vue.querySelector(zone)!.innerHTML = contenu;
  }

  /** Monte les zones de la page si le lieu ou la colonne de gauche change ; elles restent sinon, à leur défilement. */
  let montee = '';
  function monter(): void {
    const reglages = vueOuverte === 'reglages';
    const voulue = `${lieu}${lieu === 'personnages' && reglages ? '/reglages' : ''}`;
    if (voulue === montee) return;
    montee = voulue;
    vue.innerHTML = `<header class="atelier-tete"></header>${avisEtCopie(true)}${lieu === 'rencontres' ? '<div class="colonne-de-saisie"></div>'
      : `<div class="atelier-corps"><div>${reglages ? `<div class="tete-des-reglages">${plaque('‹ Terminé', 'data-a="terminer"')}<div class="qui"></div></div><div class="onglets-des-reglages"></div>` : ''
      }<div class="colonne-de-saisie"></div></div><aside class="encadre"><div class="gestes"></div><div class="fiche-ouverte"></div></aside></div>`}`;
  }

  /** Redessine la page ; le champ qui tenait le focus le reprend. Une autre vue s'ouvre à son haut. */
  function afficher(geste?: string): void {
    const e = projet.donnees();
    projet.memoriser();
    if (e.fiche && geste && GESTES_DE_TEXTE.has(geste)) {
      rafraichir(e.fiche, projet.valeurs);
      return annoncer(e.message);
    }
    if (!e.fiche) vueOuverte = 'liste';
    const autre = e.fiche?.id !== ficheOuverte;
    ficheOuverte = e.fiche?.id;
    if (autre) onglet = projet.onglets[0][0];
    const focus = cleDeFocus(document.activeElement);
    const avant = vueMontree();
    monter();
    vue.dataset.vue = lieu === 'rencontres' ? lieu : vueOuverte;
    poser('.atelier-tete', enTete(lieu, e));
    if (lieu === 'rencontres') reposer('.colonne-de-saisie', rencontresDAtelier(projet.rencontres()));
    else dessinerLesPersonnages(e.fiche);
    if (avant !== undefined && avant !== vueMontree()) document.documentElement.scrollTop = 0;
    if (autre) vue.querySelector('.encadre')?.scrollTo?.(0, 0);
    montrerLeDialogue();
    annoncer(e.message);
    if (!focus || vue.contains(document.activeElement)) return;
    const el = [...vue.querySelectorAll<HTMLElement>('[data-a], [data-filtre]')].find((x) => cleDeFocus(x) === focus)
      ?? vue.querySelector<HTMLElement>(`[data-a="${SUITE_DU_GESTE[geste ?? '']}"]`);
    (el?.closest('.liste-a-choisir')?.querySelector<HTMLElement>('[data-filtre]') ?? el)?.focus({ preventScroll: true });
  }

  /** Personnages, sur le personnage ouvert `fiche` s'il y en a un. */
  function dessinerLesPersonnages(fiche: Donnees['fiche']): void {
    if (vueOuverte === 'reglages') {
      poser('.tete-des-reglages > .qui', teteDesReglages(fiche!.nom, fiche!.modifiee));
      poser('.onglets-des-reglages', onglets(projet.onglets, onglet));
      vue.querySelector<HTMLElement>('.atelier-corps')!.dataset.onglet = onglet;
      reposer('.colonne-de-saisie', cadre(saisieDAtelier(projet.saisie(onglet, reserves)), { fond: 'parchemin', classe: 'saisie' }));
    } else reposer('.colonne-de-saisie', personnagesDAtelier(projet.personnages()));
    poser('.encadre > .gestes', fiche && vueOuverte !== 'reglages' ? gestesDeLaFiche(fiche) : '');
    reposer('.fiche-ouverte', fiche ? `${cadre(`<div class="fiche">${encadreDAtelier(fiche.encadre)}</div>`, { fond: 'parchemin', classe: 'encadre-du-pnj' })}${
      optionsDeLaFiche({ ...fiche.options, ouvertes: optionsOuvertes })}`
      : glose({ texte: 'Cherchez un PNJ, tirez-en un au hasard ou ouvrez un de vos personnages : sa fiche se lira ici.', variante: 'vide' }));
  }

  /** La vue que l'écran montre : sur deux colonnes, la liste et la fiche n'en font qu'une. */
  function vueMontree(): string | undefined {
    if (!montee) return undefined;
    return `${montee}${montee === 'personnages' && globalThis.matchMedia?.(UNE_COLONNE).matches ? `/${vue.dataset.vue}` : ''}`;
  }

  /** Redessine la fiche, les blocs de la saisie à valeurs calculées et le message, le reste de la saisie restant en
   *  place ; le champ qui tenait le focus dans un bloc redessiné le reprend. */
  function rafraichir(fiche: NonNullable<Donnees['fiche']>, valeurs: ValeursCalculees): void {
    const blocs: Record<string, () => string> = {
      grille: () => grilleDAtelier(valeurs.grille()),
      competences: () => competencesDAtelier(valeurs.competences()),
    };
    vue.querySelector('.atelier-corps .fiche')!.innerHTML = encadreDAtelier(fiche.encadre);
    if (vueOuverte === 'reglages') poser('.tete-des-reglages > .qui', teteDesReglages(fiche.nom, fiche.modifiee));
    const focus = cleDeFocus(document.activeElement);
    for (const el of vue.querySelectorAll<HTMLElement>('[data-rafraichir]')) el.outerHTML = blocs[el.dataset.rafraichir!]();
    if (focus) [...vue.querySelectorAll<HTMLElement>('[data-rafraichir] [data-a]')].find((x) => cleDeFocus(x) === focus)?.focus({ preventScroll: true });
  }

  /** Copie `texte` au presse-papiers, sinon le sélectionne dans le champ de repli. */
  function copier(texte: string, ok: string, dire: (texte: string) => void): void {
    const repli = () => {
      const t = (dialogues.querySelector('.dialogue') ?? vue).querySelector<HTMLTextAreaElement>('.repli')!;
      t.hidden = false;
      t.value = texte;
      t.select();
      dire('Copie refusée par ce navigateur : le texte est sélectionné ci-dessous, faites Ctrl+C.');
    };
    if (!navigator.clipboard?.writeText) return repli();
    navigator.clipboard.writeText(texte).then(() => dire(ok), repli);
  }

  function annoncer(m: string): void {
    const toast = racine.querySelector<HTMLElement>('.message[role="status"]')!;
    toast.textContent = m;
    toast.hidden = !m;
    const avis = dialogues.querySelector<HTMLElement>('[role="status"]');
    if (avis) {
      avis.textContent = m;
      avis.hidden = !m;
    }
  }

  function telecharger(nom: string, documentJson: string): void {
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([documentJson], { type: 'application/json' }));
    a.href = url;
    a.download = `${nom}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL?.(url), 0);
  }

  const impression = racine.querySelector<HTMLElement>(':scope > .impression')!;
  let selection: readonly FicheDAtelier[] | undefined;
  function preparer(fiches: readonly FicheDAtelier[]): void {
    impression.innerHTML = encadresDe(fiches);
    impression.classList.add('a-mesurer');
    const seuil = HAUTEUR_LIMITE * impression.offsetWidth / LARGEUR_UTILE;
    const hauts = [...impression.querySelectorAll<HTMLElement>('article')].filter((a) => a.offsetHeight > seuil);
    impression.classList.remove('a-mesurer');
    for (const a of hauts) a.classList.add('deux-colonnes');
  }

  /** Ctrl+P sans passage par le menu imprime la fiche en cours. */
  function brancherImpression(courante: () => readonly FicheDAtelier[]): void {
    addEventListener('beforeprint', () => { if (racine.isConnected) preparer(selection ?? courante()); });
    addEventListener('afterprint', () => {
      selection = undefined;
      impression.replaceChildren();
    });
  }

  /** Prépare aussi la sélection pour les navigateurs qui bloquent print(). */
  function imprimer(fiches: readonly FicheDAtelier[], inviter: (texte: string) => void): void {
    selection = fiches;
    preparer(fiches);
    let ouverte = false;
    const marque = () => { ouverte = true; };
    addEventListener('beforeprint', marque, { once: true });
    try { print(); } catch { /* Le dialogue ci-dessous explique le raccourci. */ }
    setTimeout(() => {
      removeEventListener('beforeprint', marque);
      if (ouverte) return;
      inviter(`${globalThis.matchMedia?.('(pointer:coarse)').matches ? 'Touchez Partager, puis Imprimer, dans votre navigateur' : 'Faites Ctrl+P (⌘P sur Mac)'} : seules les fiches choisies s’impriment.`);
    }, 400);
  }

  function copierLesFiches(fiches: readonly FicheDAtelier[], format: 'texte' | 'markdown' | 'word', dire: (texte: string) => void): void {
    const markdown = format === 'markdown';
    const texte = fiches.map((f) => ficheEnTexte(f.fiche, markdown, f.habillage, f.complements)).join(markdown ? '\n\n---\n\n' : '\n\n');
    if (format !== 'word') return copier(texte, markdown ? 'Copié en Markdown' : 'Copié', dire);
    const html = fiches.map((f) => ficheSurPapier(f.fiche, f.habillage, f.complements)).join('');
    if (typeof ClipboardItem !== 'function' || !navigator.clipboard?.write) return copier(texte, 'Copié en texte : ce navigateur ne copie pas la mise en forme.', dire);
    navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([texte], { type: 'text/plain' }) })])
      .then(() => dire('Copié pour Word / Docs'), () => copier(texte, 'Copié en texte : la mise en forme est refusée par ce navigateur.', dire));
  }

  /** La création pas à pas de `sorte` par-dessus l'atelier, caché sous elle ; en sortant, le focus revient à son bouton. */
  function creer(sorte: SorteDeCreation): void {
    const { garder, ...depart } = projet.creation(sorte);
    const refus = ouvrirLaCreation({
      ...depart,
      sortir(rendu) {
        if (rendu) {
          garder(rendu);
          if (sorte !== 'reprise') vueOuverte = 'fiche';
        } else projet.message('Création abandonnée : rien n’a changé.');
        vue.hidden = false;
        afficher();
        vue.querySelector<HTMLElement>(`[data-a="creer"][data-k="${sorte}"]`)?.focus({ preventScroll: true });
      },
    });
    if (refus !== null) return dire(refus);
    vue.hidden = true;
  }

  let placement: ReturnType<typeof monterLEditeurDuPlateau> | undefined;
  let rencontre: Rencontre | undefined;

  function montrerLeDialogue(): void {
    remplirLeDialogue(dialogueDAtelier(dialogueOuvert?.()));
  }
  function montrerLaListe(): void {
    lieu = 'personnages';
    vueOuverte = 'liste';
    afficher();
  }
  function dire(texte: string): void {
    projet.message(texte);
    annoncer(texte);
  }

  /** Une réponse tardive ne rouvre ni un éditeur fermé ni une rencontre déjà peuplée. */
  async function choisirUnPlateau(r: Rencontre): Promise<void> {
    const demande = placement;
    try {
      const reponse = await fetch('paquets.json');
      if (!reponse.ok) throw new Error(reponse.statusText);
      const paquets: PaquetLu[] = await reponse.json();
      if (demande !== placement || r.donnees().enroles) return;
      const projets = plateauxDesProjets(paquets);
      monterLesPlateaux(ouvrirLesPlateaux(), projets, ({ scene }) => changerDeScene(r, scene));
    } catch (err) {
      if (demande !== placement) return;
      fermerLesPlateaux();
      projet.message(`Les plateaux ne se chargent pas : ${(err as Error).message}`);
      placement?.rendre();
    }
  }

  function changerDeScene(r: Rencontre, scene?: Scene): void {
    projet.message('');
    r.remplacer(scene);
    monterLaScene(r);
  }

  function monterLaScene(r: Rencontre): void {
    composer(true);
    rencontre = r;
    placement = monterLEditeurDuPlateau(editeur, r.edition(), {
      dessins: dessinsDeLaPage(() => { throw new Error('l’éditeur d’une rencontre ne dessine aucun combattant'); }),
      quandEdite(session) {
        const patch = r.editer(session);
        if (patch) placement!.jouer({ edition: { geste: 'membre', patch } });
      },
      fermer() {
        placement?.fermer();
        placement = undefined;
        rencontre = undefined;
        composer(false);
        afficher();
      },
      projet: {
        zones: (session) => {
          const v = r.donnees();
          return { ...placementDeRencontre(v), 'editeur.inspecteur': inspecteurDuPion(session, v.combat) };
        },
        jouer: {
          aPoser: ([rang]) => { r.choisir(Number(rang)); placement?.rendre(); },
          areneVide: () => changerDeScene(r),
          choisirUnPlateau: () => { void choisirUnPlateau(r); },
          ennemisALaMain: () => { r.ennemisALaMain(); placement?.rendre(); },
          mesurer: () => { r.mesurer(); placement?.rendre(); },
          jouer() {
            const { partie, recus, fin } = r.jouer();
            composition.hidden = true;
            ouvrirLeCombat(combat, {
              partie, recus, dessins: dessinsDeLaPage(() => partie.partie.etat()),
              fin(issue) {
                composition.hidden = false;
                fin(issue);
                placement?.rendre();
              },
            });
          },
        },
      },
    });
  }

  function fiches(choisies: boolean): FicheDAtelier[] {
    const liste = projet.fiches(choisies);
    return liste.every((f): f is FicheDAtelier => !('fautes' in f)) ? liste : [];
  }
  brancherImpression(() => fiches(false));

  function sortie(choisies: boolean, format: 'texte' | 'markdown' | 'word' | 'imprimer'): void {
    const liste = fiches(choisies);
    if (!liste.length) return dire('Une fiche comporte des erreurs. Corrigez-la avant de copier ou d’imprimer.');
    if (format !== 'imprimer') return copierLesFiches(liste, format, dire);
    imprimer(liste, (texte) => {
      dialogueOuvert = () => ({ sorte: 'imprimer', texte });
      montrerLeDialogue();
    });
  }

  brancherLesGestesDAtelier(racine, editeur, {
    fiche: projet.fiche, erreur: dire,
    importer(texte) { projet.importer(texte); montrerLaListe(); },
    convertir(texte) { projet.convertir(texte); montrerLaListe(); },
    poser() {
      const entite = rencontre?.poser();
      if (entite) placement?.jouer({ edition: { geste: 'coller', entite } });
    },
    consulter(categorie, id) {
      dialogueOuvert = () => ({ sorte: 'fiche', fiche: projet.consulter(categorie, id) });
      montrerLeDialogue();
    },
    dialogueOuvert: () => !!dialogueOuvert,
    options(ouvert) { optionsOuvertes = ouvert; },
    reserve(liste, ouvert) { if (ouvert) reserves.add(liste); else reserves.delete(liste); },
    saisir(action, saisie) {
      switch (action) {
        case 'exporterTout': case 'exporterLaSelection': {
          const fichier = projet.exporter(action === 'exporterTout');
          telecharger(fichier.nom, fichier.contenu);
          return dire('Fichier téléchargé');
        }
        case 'creer': return creer(saisie.k as SorteDeCreation);
        case 'imprimer': return sortie(false, 'imprimer');
        case 'imprimerLaSelection': return sortie(true, 'imprimer');
        case 'copierPourWordLaSelection': return sortie(true, 'word');
        case 'copierTexteLaSelection': return sortie(true, 'texte');
        case 'copierPourWord': return sortie(false, 'word');
        case 'copierTexte': return sortie(false, 'texte');
        case 'copierMarkdown': return sortie(false, 'markdown');
        case 'supprimer': case 'supprimerLaSelection': {
          const cible = action === 'supprimer' ? 'fiche' : 'selection';
          dialogueOuvert = () => ({ sorte: 'supprimer', noms: projet.aSupprimer(cible === 'selection'), cible });
          return montrerLeDialogue();
        }
        case 'fermerDialogue': dialogueOuvert = undefined; return montrerLeDialogue();
      }
      projet.saisir(action, saisie);
      vueOuverte = VUE_DU_GESTE[action] ?? vueOuverte;
      switch (action) {
        case 'lieu': lieu = saisie.k as Lieu; break;
        case 'onglet': onglet = saisie.k as Onglet; break;
        case 'ouvrirLaRencontre': return monterLaScene(projet.rencontre(saisie.rencontre!));
        case 'troupe': dialogueOuvert = () => ({ sorte: 'troupe', troupe: projet.troupe() }); return montrerLeDialogue();
        case 'garderLaTroupe': case 'confirmerSuppression': dialogueOuvert = undefined; break;
        case 'recherche': return reposer('.mes-personnages', lignesDesPersonnages(projet.personnages()));
        case 'troupeNombre': case 'troupeNoms': case 'troupeVaries': return;
        case 'troupeRencontre': return montrerLeDialogue();
      }
      afficher(action);
    },
  });
  afficher();
}
