/** Le montage et le rafraîchissement de l'atelier des personnages. MyEdO/game#5236 */
import { graineDEntropie } from '../../src/hote/entropie';
import { ficheEnTexte } from '../../src/hote/ficheDePnj';
import { dialogue } from '../kit/dialogues';
import { cadre, esc, onglets, plaque } from '../kit/kit';
import { creationDAtelier, type CreationAMener } from './creationDAtelier';
import { brancherLesGestesDAtelier } from './gestesDAtelier';
import { titre } from '../kit/textes';
import { ficheSurPapier } from './ficheDePnj';
import { listeDesPnj } from './dialoguesDAtelier';
import { choix, optionsDeLaFiche, type ListeDAtelier } from './saisieDAtelier';
import {
  competencesDAtelier, dialogueDAtelier, encadreDAtelier, grilleDAtelier, saisieDAtelier,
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

/** Les gestes de saisie d'un texte : ils ne redessinent que l'encadré et les blocs de la saisie qui en montrent des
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
  pnj: number;
  rencontres: number;
  message: string;
  mode: string;
  encadre: EncadreDAtelier;
  /** Les PNJ que « Quel PNJ ? » offre de prendre. MyEdO/game#6554 */
  offreDePnj: ListeDAtelier;
  /** Le personnage affiché se reprend pas à pas. */
  aReprendre: boolean;
  options: Omit<OptionsDAtelier, 'ouvertes'>;
};

type Gestes = Parameters<typeof brancherLesGestesDAtelier>[2];

/** Le projet fournit le document et ses commandes. Les transitions et la fréquence du rendu restent dans l'hôte. */
export interface ProjetDAtelier extends Pick<Gestes, 'saisir' | 'fiche' | 'importer' | 'convertir'> {
  onglets: [Onglet, string][];
  modes: [string, string, string][];
  donnees: () => Donnees;
  saisie: (onglet: Onglet, reserves: ReadonlySet<string>) => OngletDAtelier;
  valeurs: ValeursCalculees;
  memoriser: () => void;
  message: (texte: string) => void;
  consulter: (categorie: string, id: string) => ReturnType<Gestes['fiche']>;
  mesPnj: () => Extract<DialogueDAtelier, { sorte: 'mesPnj' }>['selection'];
  troupe: () => Extract<DialogueDAtelier, { sorte: 'troupe' }>['troupe'];
  rencontres: () => Extract<DialogueDAtelier, { sorte: 'rencontres' }>['rencontres'];
  rencontre: (nom: string) => Rencontre;
  creation: (sorte: SorteDeCreation) => Pick<CreationAMener, 'partie' | 'brouillon'> & { garder: (rendu: CreationAMener['brouillon']) => void };
  exporter: () => { nom: string; contenu: string };
  fiches: (selection: boolean) => EncadreDAtelier[];
}

export function pageDAtelier(configurer: (tirerUneGraine: () => number) => ProjetDAtelier) {
  return (racine = racineDeLaPage(), tirerUneGraine = graineDEntropie) => monterLAtelier(racine, configurer(tirerUneGraine));
}

/** Le menu des autres gestes sur le PNJ affiché : copies, impression, troupe (MyEdO/game#5817). */
const autresGestes = (): string => `<details class="autres-gestes"><summary aria-label="Autres gestes">⋮</summary><div class="menu">${[
    plaque('Copier le texte', 'data-a="copierTexte"'), plaque('Copier en Markdown', 'data-a="copierMarkdown"'), plaque('Copier pour Word / Docs', 'data-a="copierPourWord"'),
    plaque('Imprimer', 'data-a="imprimer"'),
    plaque('Garder en troupe…', 'data-a="troupe"'),
  ].join('')}</div></details>`;

/** Les zones qui restent montées entre deux éditions. */
function monterLAtelier(racine: HTMLElement, projet: ProjetDAtelier) {
  let onglet: Onglet = 'base';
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
  function remplirLeDialogue(contenu: string, listeSeule = false): void {
    const cible = listeSeule ? dialogues.querySelector('.liste')! : dialogues;
    const actif = document.activeElement;
    const precedent = actif instanceof HTMLElement && dialogues.contains(actif) ? actif.dataset : undefined;
    if (!listeSeule) {
      if (!dialogues.firstChild && contenu && actif instanceof HTMLElement && vue.contains(actif)) {
        retour = actif.closest('details:not([open])')?.querySelector('summary') ?? actif;
      }
      vue.inert = !!contenu;
    }
    cible.innerHTML = contenu;
    for (const c of dialogues.querySelectorAll<HTMLInputElement>('[data-partiel]')) c.indeterminate = true;
    if (listeSeule) return;
    if (!contenu) {
      retour?.focus({ preventScroll: true });
      retour = undefined;
      return;
    }
    const surface = dialogues.querySelector<HTMLElement>('.dialogue')!;
    surface.insertAdjacentHTML('beforeend', avisEtCopie(false));
    const meme = precedent && [...dialogues.querySelectorAll<HTMLElement>('[data-a]')].find(({ dataset: d }) =>
      d.a === precedent.a && d.i === precedent.i && d.k === precedent.k && d.rencontre === precedent.rencontre);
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

  /** Redessine la page ; le champ qui tenait le focus le reprend. */
  function afficher(geste?: string): void {
    const e = projet.donnees();
    projet.memoriser();
    if (geste && GESTES_DE_TEXTE.has(geste)) {
      rafraichir(e.encadre, projet.valeurs);
      return annoncer(e.message);
    }
    const saisie = projet.saisie(onglet, reserves);
    const focus = cleDeFocus(document.activeElement);
    vue.innerHTML = `<header class="atelier-tete">${titre({ texte: 'Atelier des PNJ', ecran: true })}<div class="gestes">${
      plaque('Vider la saisie', 'data-a="nouveau"', { titre: 'Repart d’un PNJ vierge, les cadenas gardés' })}${plaque('PNJ au hasard', 'data-a="auHasard"')}${
      plaque('Créer un PNJ', 'data-a="creer" data-k="pnj"', { titre: 'Pas à pas : espèce, carrière, caractéristiques… Remplace la saisie en cours' })}${plaque('Créer un PJ', 'data-a="creer" data-k="pj"', { titre: 'Pas à pas, avec Destin et Résilience. Remplace la saisie en cours' })}${plaque(`Mes PNJ (${e.pnj})`, 'data-a="voirMesPnj"')}${plaque(`Rencontres (${e.rencontres})`, 'data-a="voirRencontres"')}</div></header>
      ${avisEtCopie(true)}${cadre(choix('Quel PNJ ?', 'data-a="quelPnj" data-codex="pnj"', e.offreDePnj, undefined, 'Un garde, un prêtre, un gobelin…'), { fond: 'parchemin', classe: 'saisie' })}
      <div class="atelier-corps" data-onglet="${esc(saisie.onglet)}">${
        cadre(saisieDAtelier(saisie, projet.modes, e.mode), { fond: 'parchemin', classe: 'saisie', tete: onglets(projet.onglets, saisie.onglet) })
      }<aside class="encadre"><div class="gestes">${e.aReprendre ? plaque('Reprendre pas à pas', 'data-a="creer" data-k="reprise"') : ''}${plaque('Garder', 'data-a="garder"', { armee: true })}${autresGestes()}</div>${
        cadre(`<div class="fiche">${encadreDAtelier(e.encadre)}</div>`, { fond: 'parchemin', classe: 'encadre-du-pnj' })}${optionsDeLaFiche({ ...e.options, ouvertes: optionsOuvertes })}</aside></div>`;
    montrerLeDialogue();
    if (e.message) annoncer(e.message);
    if (!focus) return;
    const el = [...vue.querySelectorAll<HTMLElement>('[data-a], [data-filtre]')].find((x) => cleDeFocus(x) === focus);
    (el?.closest('.liste-a-choisir')?.querySelector<HTMLElement>('[data-filtre]') ?? el)?.focus({ preventScroll: true });
  }

  /** Redessine l'encadré, les blocs de la saisie à valeurs calculées et le message, le reste de la saisie restant en
   *  place ; le champ qui tenait le focus dans un bloc redessiné le reprend. */
  function rafraichir(fiche: EncadreDAtelier, valeurs: ValeursCalculees): void {
    const blocs: Record<string, () => string> = {
      grille: () => grilleDAtelier(valeurs.grille()),
      competences: () => competencesDAtelier(valeurs.competences()),
    };
    racine.querySelector('.atelier-corps .fiche')!.innerHTML = encadreDAtelier(fiche);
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
      inviter(`${globalThis.matchMedia?.('(pointer:coarse)').matches ? 'Touchez Partager, puis Imprimer, dans votre navigateur' : 'Faites Ctrl+P (⌘P sur Mac)'} : seuls les encadrés choisis s’impriment.`);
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
          onglet = 'base';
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
  function dire(texte: string): void {
    projet.message(texte);
    annoncer(texte);
  }
  const mesPnj = (): DialogueDAtelier => ({ sorte: 'mesPnj', selection: projet.mesPnj() });
  const rencontres = (): DialogueDAtelier => ({ sorte: 'rencontres', rencontres: projet.rencontres() });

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
        dialogueOuvert = rencontres;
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
    importer(texte) { projet.importer(texte); afficher(); },
    convertir(texte) { projet.convertir(texte); afficher(); },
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
        case 'exporterLaSelection': {
          const fichier = projet.exporter();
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
      }
      projet.saisir(action, saisie);
      switch (action) {
        case 'onglet': onglet = saisie.k as Onglet; break;
        case 'nouveau': case 'quelPnj': onglet = 'base'; break;
        case 'voirMesPnj': dialogueOuvert = mesPnj; return montrerLeDialogue();
        case 'voirRencontres': dialogueOuvert = rencontres; return montrerLeDialogue();
        case 'fermerDialogue': dialogueOuvert = undefined; return montrerLeDialogue();
        case 'ouvrirLaRencontre':
          dialogueOuvert = undefined;
          montrerLeDialogue();
          return monterLaScene(projet.rencontre(saisie.rencontre!));
        case 'troupe': dialogueOuvert = () => ({ sorte: 'troupe', troupe: projet.troupe() }); return montrerLeDialogue();
        case 'garderLaTroupe': dialogueOuvert = mesPnj; break;
        case 'ouvrir': dialogueOuvert = undefined; break;
        case 'recherche': return remplirLeDialogue(listeDesPnj(projet.mesPnj().groupes), true);
        case 'troupeNombre': case 'troupeNoms': case 'troupeVaries': return;
        case 'ranger': case 'deranger': case 'confirmerSuppression': break;
        case 'tri': case 'toutChoisir': case 'aucunChoisir': case 'choisirGroupe': case 'choisir':
        case 'rangement': case 'troupeRencontre': case 'supprimer': case 'annulerSuppression':
          return montrerLeDialogue();
      }
      afficher(action);
    },
  });
  afficher();
}
