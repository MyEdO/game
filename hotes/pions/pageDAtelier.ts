/** Le montage et le rafraîchissement de l'atelier des personnages. MyEdO/game#5236 */
import { graineDEntropie } from '../../src/hote/entropie';
import { ficheEnTexte } from '../../src/hote/ficheDePnj';
import { dessinDeLIcone } from '../../src/hote/icones';
import { monterLeGabarit } from '../kit/gabarits';
import { poserLeDialogue, poserLEcran, poserLesCouches, poserLImpression } from '../kit/pose';
import { creationDAtelier, type CreationAMener } from './creationDAtelier';
import { brancherLesGestesDAtelier } from './gestesDAtelier';
import { ficheSurPapier } from './ficheDePnj';
import {
  dialogueDAtelier, vueDAtelier, type DialogueDAtelier, type DonneesDAtelier, type FicheDAtelier, type EncadreDAtelier, type LieuDAtelier,
  type OngletDAtelier, type PersonnagesDAtelier, type RencontreDAtelier,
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
/** Ce qu'une création pas à pas crée : un PNJ, un Personnage Joueur, ou le personnage affiché, repris. */
type SorteDeCreation = 'pnj' | 'pj' | 'reprise';

type Onglet = OngletDAtelier['onglet'];
/** Ce qu'on regarde de Personnages : une seule vue à la fois sur une colonne ; sur deux, la fiche à droite de la liste ou
 *  des réglages. */
type Vue = 'liste' | 'fiche' | 'reglages';
/** La vue où mène chaque geste. */
const VUE_DU_GESTE: Record<string, Vue> = {
  liste: 'liste', garderLaTroupe: 'liste', quelPnj: 'fiche', auHasard: 'fiche', unAutre: 'fiche', ouvrir: 'fiche', terminer: 'fiche', modifier: 'reglages', partirDeRien: 'reglages',
};
type Gestes = Parameters<typeof brancherLesGestesDAtelier>[2];

/** Le projet fournit le document et ses commandes. Les transitions et la fréquence du rendu restent dans l'hôte. */
export interface ProjetDAtelier extends Pick<Gestes, 'saisir' | 'fiche' | 'importer' | 'convertir'> {
  onglets: [Onglet, string][];
  donnees: () => DonneesDAtelier;
  saisie: (onglet: Onglet, reserves: ReadonlySet<string>) => OngletDAtelier;
  memoriser: () => void;
  message: (texte: string) => void;
  consulter: (categorie: string, id: string) => ReturnType<Gestes['fiche']>;
  personnages: () => PersonnagesDAtelier;
  aSupprimer: (choisies: boolean) => string[];
  troupe: () => Extract<DialogueDAtelier, { sorte: 'troupe' }>['troupe'];
  rencontres: () => readonly RencontreDAtelier[];
  rencontre: (nom: string) => Rencontre;
  creation: (sorte: SorteDeCreation) => Pick<CreationAMener, 'partie' | 'brouillon'> & { garder: (rendu: CreationAMener['brouillon']) => void };
  exporter: (tout: boolean) => { nom: string; contenu: string };
  fiches: (selection: boolean) => EncadreDAtelier[];
}

export function pageDAtelier(configurer: (tirerUneGraine: () => number) => ProjetDAtelier) {
  return (racine = racineDeLaPage(), tirerUneGraine = graineDEntropie) => monterLAtelier(racine, configurer(tirerUneGraine));
}

/** Un choix de fichier du disque, dont le geste `a` reçoit le contenu. */
function champDeFichier(a: 'importer' | 'convertir'): HTMLInputElement {
  const champ = document.createElement('input');
  champ.type = 'file';
  champ.accept = '.json,application/json';
  champ.dataset.a = a;
  return champ;
}

/** L'état de l'atelier, sa vue posée par le gabarit du kit, et les couches qui le couvrent. */
function monterLAtelier(racine: HTMLElement, projet: ProjetDAtelier) {
  let lieu: LieuDAtelier = 'personnages';
  let vueOuverte: Vue = 'fiche';
  let onglet: Onglet = projet.onglets[0][0];
  let ficheOuverte: string | undefined;
  let optionsOuvertes = false;
  const reserves = new Set<string>();
  let dialogueOuvert: (() => DialogueDAtelier) | undefined;
  const { vue, message, fichiers, composition, combat, creation, impression, dialogues } = poserLesCouches(racine, {
    vue: { classes: 'vue atelier' }, message: { classes: 'message', cachee: true }, fichiers: { classes: 'fichiers', cachee: true },
    composition: { classes: 'composition atelier', cachee: true }, combat: { classes: 'combat', cachee: true }, creation: { classes: 'creation', cachee: true },
    impression: { classes: 'impression atelier parchemin' }, dialogues: { classes: 'dialogues atelier' },
  });
  message.id = 'toast';
  message.role = 'status';
  fichiers.append(champDeFichier('importer'), champDeFichier('convertir'));
  const { plateaux: plateauxAChoisir, editeur } = poserLesCouches(composition, { plateaux: { classes: 'plateaux-a-choisir' }, editeur: { classes: 'editeur-de-la-rencontre' } });
  const poserLaVue = installerLaPage();
  const ouvrirLaCreation = creationDAtelier(creation, poserLaVue);

  /** Chaque ouverture donne à la galerie un conteneur neuf avec son propre geste de désignation. */
  function ouvrirLesPlateaux(): HTMLElement {
    poserLeDialogue(plateauxAChoisir, { titre: 'Choisir un plateau', fermer: 'data-fermer-plateaux', corps: '' }, editeur);
    return plateauxAChoisir.querySelector<HTMLElement>('.dialogue > .corps')!;
  }
  const fermerLesPlateaux = () => poserLeDialogue(plateauxAChoisir, undefined, editeur);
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

  /** Pose la vue de l'état courant. Une valeur refusée se relit au document : les réglages se redessinent toujours. */
  function afficher(): void {
    const e = projet.donnees();
    projet.memoriser();
    if (!e.fiche) vueOuverte = 'liste';
    if (e.fiche?.id !== ficheOuverte) onglet = projet.onglets[0][0];
    ficheOuverte = e.fiche?.id;
    const ecran = vueDAtelier(e, lieu === 'rencontres' ? { lieu, rencontres: projet.rencontres() }
      : vueOuverte === 'reglages' ? { lieu, onglets: projet.onglets, saisie: projet.saisie(onglet, reserves) }
      : { lieu, personnages: projet.personnages(), ficheMontree: vueOuverte === 'fiche' }, optionsOuvertes);
    poserLEcran(vue, monterLeGabarit('atelier', ecran, { icone: dessinDeLIcone }), { forcer: ['atelier-gauche/corps'], apres: poserLaVue });
    annoncer(e.message);
  }

  /** Copie `texte` au presse-papiers, sinon le montre sélectionné. */
  function copier(texte: string, ok: string, dire: (texte: string) => void): void {
    const repli = () => {
      dialogueOuvert = () => ({ sorte: 'copier', texte });
      montrerLeDialogue();
      dialogues.querySelector('textarea')?.select();
    };
    if (!navigator.clipboard?.writeText) return repli();
    navigator.clipboard.writeText(texte).then(() => dire(ok), repli);
  }

  /** Dit `m`, dans le dialogue ouvert s'il y en a un, que la page derrière lui ne couvre pas. */
  function annoncer(m: string): void {
    message.textContent = m;
    message.hidden = !m || !!dialogueOuvert;
    poserLeDialogue(dialogues, dialogueDAtelier(dialogueOuvert?.(), m), vue, poserLaVue);
  }
  const montrerLeDialogue = () => annoncer('');

  function telecharger(nom: string, documentJson: string): void {
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([documentJson], { type: 'application/json' }));
    a.href = url;
    a.download = `${nom}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL?.(url), 0);
  }

  let selection: readonly FicheDAtelier[] | undefined;
  function preparer(fiches: readonly FicheDAtelier[]): void {
    const articles = poserLImpression(impression, fiches.map((f) => ficheSurPapier(f.fiche, f.habillage, f.complements)));
    impression.classList.add('a-mesurer');
    const seuil = HAUTEUR_LIMITE * impression.offsetWidth / LARGEUR_UTILE;
    const hauts = articles.filter((a) => a.offsetHeight > seuil);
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
  let nomDeLaRencontre = '';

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
        [...vue.querySelectorAll<HTMLElement>('[data-a="ouvrirLaRencontre"]')].find((b) => b.dataset.rencontre === nomDeLaRencontre)?.focus({ preventScroll: true });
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
        case 'lieu': lieu = saisie.k as LieuDAtelier; break;
        case 'onglet': onglet = saisie.k as Onglet; break;
        case 'ouvrirLaRencontre':
          nomDeLaRencontre = saisie.rencontre!;
          return monterLaScene(projet.rencontre(nomDeLaRencontre));
        case 'troupe': dialogueOuvert = () => ({ sorte: 'troupe', troupe: projet.troupe() }); return montrerLeDialogue();
        case 'garderLaTroupe': case 'confirmerSuppression': dialogueOuvert = undefined; break;
        case 'troupeNombre': case 'troupeNoms': case 'troupeVaries': return;
      }
      afficher();
    },
  });
  afficher();
}
