/** Le montage et le rafraîchissement de l'atelier des personnages. MyEdO/game#5236 */
import { graineDEntropie } from '../../src/hote/entropie';
import { jsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import { ficheEnTexte } from '../../src/hote/ficheDePnj';
import { dessinDeLIcone } from '../../src/hote/icones';
import { reglerUnePreference } from '../../src/hote/preferences';
import { enregistrerLeFichier, FICHIER_REFUSE } from '../kit/fichier';
import { monterLeGabarit } from '../kit/gabarits';
import { poserLeDialogue, poserLEcran, poserLesCouches, poserLImpression } from '../kit/pose';
import { creationDAtelier, type CreationAMener } from './creationDAtelier';
import { brancherLesGestesDAtelier, type SaisieDAtelier } from './gestesDAtelier';
import { ficheSurPapier } from './ficheDePnj';
import { dialogueDesRencontres, rencontresDAtelier, type DialogueDesRencontres, type PageDesRencontres } from './rencontresDAtelier';
import {
  avecLeMessage, cadresDesPersonnages, dialogueDAtelier, vueDAtelier, type DialogueDAtelier, type DonneesDAtelier, type FicheDAtelier,
  type EncadreDAtelier, type LieuDAtelier, type OngletDAtelier, type PersonnagesDAtelier, type SorteDeCreation,
} from './vueDAtelier';
import {
  dessinsDeLaPage,
  installerLaPage,
  racineDeLaPage,
  STOCKAGE_DE_LA_PAGE,
  VIE_DE_LA_PAGE,
  reglageDuTheme,
  choisirLeTheme,
  CHOISIR_LE_THEME,
} from './page';
import { tenirLOuvrage } from './signalement';
import { ouvrirLeCombat, type SourceVivante } from './ecranDeCombat';
import { inspecteurDuPion, pionsDuPlacement } from '../../src/hote/editeur';
import { bouton, ligne } from '../../src/hote/elements';
import { monterLEditeurDuPlateau } from './editeurDuPlateau';
import { monterLesPlateaux } from './plateaux';
import { plateauxDesProjets, type PaquetLu, type PlateauDuProjet } from '../../src/hote/plateauxDesProjets';

export { motsDuFiltre, pourLeFiltre } from '../kit/saisies';
export { texteDuCatalogue } from './ficheDePnj';
export type { FicheDuCatalogue, FaitDuCatalogue, SectionsDuCatalogue } from './ficheDePnj';
export type { BaseDuPersonnage, ListeDAtelier } from './saisieDAtelier';
export type { BilanDeLaRencontre } from './rencontresDAtelier';
export type { SaisieDAtelier, SourceDeListe } from './gestesDAtelier';
export type { DonneesDuCatalogue, EncadreDAtelier, LieuDAtelier, OngletDAtelier } from './vueDAtelier';

/** A4 à 7 mm de marge. La v1 passe en paysage au-delà de 60 % de la hauteur utile. */
const LARGEUR_UTILE = 196;
const HAUTEUR_LIMITE = 0.6 * 283;

type Session = Parameters<typeof monterLEditeurDuPlateau>[1];
type Scene = PlateauDuProjet['scene'];
/** La scène d'une rencontre, à placer : le combat qu'elle lance, ce qui empêche de le jouer, et ce que l'éditeur en écrit. */
type Rencontre = {
  combat: () => string | null;
  refus: () => string | undefined;
  edition: () => Session;
  editer: (session: Session) => void;
};

type Onglet = OngletDAtelier['onglet'];
/** Ce qu'on regarde de Personnages : une seule vue à la fois sur une colonne ; sur deux, la fiche à droite de la liste ou
 *  des réglages. */
type Vue = 'liste' | 'fiche' | 'reglages';
/** La vue où mène chaque geste. */
const VUE_DU_GESTE: Record<string, Vue> = {
  liste: 'liste', garderLaTroupe: 'liste', quelPnj: 'fiche', auHasard: 'fiche', unAutre: 'fiche', ouvrir: 'fiche', terminer: 'fiche', modifier: 'reglages', partirDeRien: 'reglages',
};
type Gestes = Parameters<typeof brancherLesGestesDAtelier>[1];

/** Un geste que la page joue d'elle-même, sans rien saisir. */
const SANS_SAISIE: SaisieDAtelier = { valeur: '', rang: 0, cochee: false, nombre: false, i: 0 };

/** Le projet fournit le document et ses commandes. Les transitions et la fréquence du rendu restent dans l'hôte. */
export interface ProjetDAtelier extends Pick<Gestes, 'saisir' | 'fiche'> {
  /** Garde ce que lit le texte d'un fichier, et rend le lieu où il est entré. */
  importer: (texte: string) => LieuDAtelier | undefined;
  convertir: (texte: string) => Promise<LieuDAtelier | undefined>;
  onglets: [Onglet, string][];
  donnees: () => DonneesDAtelier;
  saisie: (onglet: Onglet, reserves: ReadonlySet<string>) => OngletDAtelier;
  memoriser: () => void;
  /** Reprend ce qu'un autre onglet a gardé ; vrai s'il y en avait. */
  reprendre: () => boolean;
  message: (texte: string) => void;
  consulter: (categorie: string, id: string) => ReturnType<Gestes['fiche']>;
  personnages: () => Omit<PersonnagesDAtelier, 'laissees'>;
  aSupprimer: (choisies: boolean) => string[];
  troupe: () => Extract<DialogueDAtelier, { sorte: 'troupe' }>['troupe'];
  rencontre: (nom: string) => Rencontre;
  pageDesRencontres: {
    donnees: () => PageDesRencontres;
    dialogue: () => DialogueDesRencontres | undefined;
    saisir: Gestes['saisir'];
    /** Joue un combat de la mesure en cours ; vrai s'il en reste. */
    avancerLaMesure: () => boolean;
    jouer: () => Required<Omit<SourceVivante, 'dessins' | 'aLaTable' | 'enScene'>>;
    poserSurLeTerrain: (scene: Scene) => void;
    exporter: () => { nom: string; contenu: string };
    /** Le journal du combat gardé de ce rang, ou de tous sans lui. */
    exporterLesJournaux: (rang?: number) => { nom: string; contenu: string };
  };
  creation: (sorte: SorteDeCreation) => Pick<CreationAMener, 'partie' | 'brouillon'> & { garder: (rendu: CreationAMener['brouillon']) => void };
  exporter: (tout: boolean) => { nom: string; contenu: string };
  /** La fiche ouverte au format de Foundry VTT ; `undefined` si elle comporte des erreurs. */
  exporterPourFoundry: () => Promise<{ nom: string; contenu: string } | undefined>;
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
  let rencontreOuverte: string | undefined;
  let optionsOuvertes = false;
  const reserves = new Set<string>();
  let dialogueOuvert: (() => DialogueDAtelier) | undefined;
  const { vue, message, fichiers, placement, combat, creation, impression, dialogues } = poserLesCouches(racine, {
    vue: { classes: 'vue atelier' }, message: { classes: 'message', cachee: true }, fichiers: { classes: 'fichiers', cachee: true },
    placement: { classes: 'placement atelier', cachee: true }, combat: { classes: 'combat', cachee: true }, creation: { classes: 'creation', cachee: true },
    impression: { classes: 'impression atelier parchemin' }, dialogues: { classes: 'dialogues atelier' },
  });
  message.id = 'toast';
  message.role = 'status';
  fichiers.append(champDeFichier('importer'), champDeFichier('convertir'));
  const poserLaVue = installerLaPage('clair');
  tenirLOuvrage(() => projet.exporter(true));
  const ouvrirLaCreation = creationDAtelier(creation, poserLaVue);

  /** Pose la vue de l'état courant. Une valeur refusée se relit au document : les réglages et la rencontre ouverte se
   *  redessinent toujours. */
  function dessiner(): void {
    const e = projet.donnees();
    const desRencontres = lieu === 'rencontres' ? projet.pageDesRencontres.donnees() : undefined;
    if (desRencontres) rencontreOuverte = desRencontres.ouverte?.nom;
    const cadres = desRencontres ? rencontresDAtelier(desRencontres)
      : cadresDesPersonnages(e.fiche, vueOuverte === 'reglages' ? { onglets: projet.onglets, saisie: projet.saisie(onglet, reserves) }
        : { personnages: { ...projet.personnages(), laissees: [...laissees.keys()] }, ficheMontree: vueOuverte === 'fiche' }, optionsOuvertes);
    poserLEcran(vue, monterLeGabarit('atelier', vueDAtelier(e, lieu, cadres, reglageDuTheme()), { icone: dessinDeLIcone }), {
      forcer: [lieu === 'rencontres' ? 'atelier-droite/corps' : 'atelier-gauche/corps'], apres: poserLaVue,
    });
  }
  function montrer(): void {
    const { fiche, message: dit } = projet.donnees();
    projet.memoriser();
    if (!fiche) vueOuverte = 'liste';
    if (fiche?.id !== ficheOuverte) onglet = projet.onglets[0][0];
    ficheOuverte = fiche?.id;
    dessiner();
    annoncer(dit);
  }

  /** L'étape de l'historique du navigateur où se tient la page : ce que « Retour » quitte, liste et fiche une seule sur
   *  deux colonnes. */
  interface Etape { lieu: LieuDAtelier; vue?: Vue; rencontre?: string }
  const etape = (): Etape => (lieu === 'rencontres' ? { lieu, rencontre: rencontreOuverte }
    : { lieu, vue: vueOuverte === 'liste' && !globalThis.matchMedia?.('(max-width: 899px)').matches ? 'fiche' : vueOuverte });
  let posee: Etape | undefined;
  const memeEtape = (a: Etape, b: Etape) => a.lieu === b.lieu && a.vue === b.vue && a.rencontre === b.rencontre;
  function afficher(): void {
    montrer();
    const ici = etape();
    if (!posee) history.replaceState({ atelier: ici }, '');
    else if (!memeEtape(posee, ici)) history.pushState({ atelier: ici }, '');
    posee = ici;
  }
  /** « Retour » et « Suivant » du navigateur : ils ferment le dialogue ouvert, laissent un combat, un placement ou une
   *  création en cours, sinon mènent à l'étape `voulue`. */
  addEventListener('popstate', ({ state }) => {
    const voulue = (state as { atelier?: Etape } | null)?.atelier;
    if (!voulue || !posee || !racine.isConnected) return;
    if (vue.hidden || dialogueOuvert || projet.pageDesRencontres.dialogue()) {
      history.pushState({ atelier: posee }, '');
      if (dialogueOuvert) dialogueOuvert = undefined;
      else if (!vue.hidden) projet.pageDesRencontres.saisir('fermerDialogue', SANS_SAISIE);
      if (!vue.hidden) montrerLeDialogue();
      return;
    }
    lieu = voulue.lieu;
    vueOuverte = voulue.vue === 'reglages' && !projet.donnees().fiche ? 'liste' : voulue.vue ?? vueOuverte;
    if (lieu === 'rencontres')
      projet.pageDesRencontres.saisir('voirLaRencontre', { ...SANS_SAISIE, k: projet.pageDesRencontres.donnees().liste.find((r) => r.nom === voulue.rencontre)?.nom });
    montrer();
    posee = etape();
  });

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
    const desRencontres = projet.pageDesRencontres.dialogue();
    const ouvert = dialogueOuvert ? dialogueDAtelier(dialogueOuvert()) : desRencontres && dialogueDesRencontres(desRencontres);
    message.textContent = m;
    message.hidden = !m || !!ouvert;
    poserLeDialogue(dialogues, ouvert && avecLeMessage(ouvert, m), vue, poserLaVue);
  }
  const montrerLeDialogue = () => annoncer('');
  /** Laisse la page à la couche qui s'ouvre par-dessus elle : le message de la vue se tait avec elle. */
  function cacherLaVue(): void {
    vue.hidden = true;
    message.hidden = true;
  }

  const FORMATS = { json: 'application/json', txt: 'text/plain;charset=utf-8' } as const;
  const telecharger = ({ nom, contenu }: { nom: string; contenu: string }, dire: (texte: string) => void, format: keyof typeof FORMATS = 'json', reussite = 'Fichier téléchargé'): void => {
    void enregistrerLeFichier(`${nom}.${format}`, new Blob([contenu], { type: FORMATS[format] })).then((fait) => dire(fait ? reussite : FICHIER_REFUSE));
  };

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

  /** Les créations laissées en route : le brouillon où elles s'ouvraient, celui où elles en sont et leur panneau. */
  const laissees = new Map<SorteDeCreation, Pick<CreationAMener, 'brouillon' | 'panneau'> & { depart: CreationAMener['brouillon'] }>();
  /** La création laissée de `sorte` : d'un personnage neuf, ou reprise du même personnage, `depart` inchangé. */
  function laisseeDe(sorte: SorteDeCreation, depart: CreationAMener['brouillon']) {
    const l = laissees.get(sorte);
    return l && (sorte !== 'reprise' || jsonCanonique(l.depart) === jsonCanonique(depart)) ? l : undefined;
  }
  /** La création pas à pas de `sorte` par-dessus l'atelier, caché sous elle, où elle avait été laissée sauf `neuve` ; en
   *  sortant, le focus revient à son bouton. */
  function creer(sorte: SorteDeCreation, neuve = false): void {
    const { garder, ...creation } = projet.creation(sorte);
    const { depart, ...laissee } = (neuve ? undefined : laisseeDe(sorte, creation.brouillon)) ?? { depart: creation.brouillon, brouillon: creation.brouillon };
    const refus = ouvrirLaCreation({
      ...creation, ...laissee,
      sortir(rendu, fin, panneau) {
        if (fin === 'engagee') {
          laissees.delete(sorte);
          garder(rendu);
          if (sorte !== 'reprise') vueOuverte = 'fiche';
        } else if (fin === 'intacte') projet.message('Création fermée : rien n’a changé.');
        else {
          laissees.set(sorte, { depart, brouillon: rendu, panneau });
          projet.message('Création mise de côté : rouvrez-la, elle reprend où vous en étiez.');
        }
        vue.hidden = false;
        afficher();
        rendreLeFocus('creer', sorte);
      },
    });
    if (refus !== null) return dire(refus);
    cacherLaVue();
  }

  /** Montre le lieu où une lecture a fait entrer quelque chose ; refusée, elle laisse la page où elle est. */
  function montrerLaLecture(entree: LieuDAtelier | undefined): void {
    lieu = entree ?? lieu;
    if (entree === 'personnages') vueOuverte = 'liste';
    afficher();
  }
  function dire(texte: string): void {
    projet.message(texte);
    annoncer(texte);
  }

  /** Joue `suite` sur ce qu'un geste rend une fois son module chargé ; un module qui ne se charge pas se dit. */
  const charger = <T>(rendu: Promise<T>, suite: (rendu: T) => void): Promise<void> =>
    rendu.then(suite, (err: Error) => dire(`Ce geste ne se charge pas : ${err.message}`));

  /** Le geste `a` de la vue, clé `k`, reprend le focus. */
  function rendreLeFocus(a: string, k?: string): void {
    vue.querySelector<HTMLElement>(`[data-a="${a}"]${k === undefined ? '' : `[data-k="${k}"]`}`)?.focus({ preventScroll: true });
  }

  /** La galerie des terrains dans le corps du dialogue ouvert. Fermé ou rouvert entre-temps, son corps n'est plus à la
   *  page : une réponse tardive s'y perd, un échec tardif se tait. */
  async function choisirUnTerrain(): Promise<void> {
    annoncer('Les terrains se chargent…');
    const corps = dialogues.querySelector<HTMLElement>('.dialogue > .corps')!;
    try {
      const reponse = await fetch('paquets.json');
      if (!reponse.ok) throw new Error(reponse.statusText);
      monterLesPlateaux(corps, plateauxDesProjets(await reponse.json() as PaquetLu[]), ({ scene }) => {
        projet.pageDesRencontres.poserSurLeTerrain(scene);
        afficher();
      });
    } catch (err) {
      if (corps.isConnected) dire(`Les terrains ne se chargent pas : ${(err as Error).message}`);
    }
  }

  let prochainCombat: ReturnType<typeof setTimeout> | undefined;
  /** Joue la mesure en cours, un combat par tâche : le navigateur dessine et répond entre deux. */
  function mesurer(): void {
    clearTimeout(prochainCombat);
    prochainCombat = setTimeout(() => {
      const reste = projet.pageDesRencontres.avancerLaMesure();
      dessiner();
      if (reste) mesurer();
    });
  }

  function jouerLaRencontre(): void {
    const { partie, recus, fin, quitter } = projet.pageDesRencontres.jouer();
    cacherLaVue();
    const revenir = () => {
      vue.hidden = false;
      afficher();
      rendreLeFocus('jouerLaRencontre');
    };
    ouvrirLeCombat(combat, {
      vie: VIE_DE_LA_PAGE, partie, recus, dessins: dessinsDeLaPage(() => partie.partie.etat()),
      fin(issue) {
        fin(issue);
        revenir();
        vue.querySelector('.bilan')?.scrollIntoView?.({ block: 'nearest' });
      },
      quitter(faits) {
        quitter(faits);
        revenir();
      },
    });
  }

  /** L'éditeur du plateau sur la scène de la rencontre ouverte, de nom `nom`. */
  function placerSurLePlateau(nom: string): void {
    const r = projet.rencontre(nom);
    const { terrain } = projet.pageDesRencontres.donnees().ouverte!;
    cacherLaVue();
    placement.hidden = false;
    const fermer = () => {
      editeur.fermer();
      placement.hidden = true;
    };
    const terminer = () => {
      fermer();
      vue.hidden = false;
      afficher();
      rendreLeFocus('placerSurLePlateau');
    };
    const editeur = monterLEditeurDuPlateau(placement, r.edition(), {
      dessins: dessinsDeLaPage(() => { throw new Error('l’éditeur d’une rencontre ne dessine aucun combattant'); }),
      quandEdite: r.editer,
      pions: (session) => pionsDuPlacement(session, r.combat()),
      projet: {
        zones(session) {
          const refus = r.refus();
          return {
            'editeur.titre': [ligne('rencontre', nom), ligne('terrain', terrain)],
            'editeur.presse': [
              bouton('terminer', 'Retour', { type: 'terminer', args: [] }),
              { ...bouton('jouer', 'Jouer', { type: 'jouer', args: [] }, false, refus ?? null), focus: true },
            ],
            'editeur.inspecteur': inspecteurDuPion(session, r.combat()),
            'editeur.pointee': refus ? [ligne('jouer/refus', refus)] : [],
          };
        },
        jouer: {
          terminer,
          jouer() {
            fermer();
            jouerLaRencontre();
          },
        },
      },
    });
  }

  /** Joue un geste de la page Rencontres ou de ses dialogues, et ce qu'il demande à la page. */
  function menerLesRencontres(action: string, saisie: SaisieDAtelier): void {
    const rencontres = projet.pageDesRencontres;
    rencontres.saisir(action, saisie);
    switch (action) {
      case 'lieu': lieu = saisie.k as LieuDAtelier; break;
      case 'cadenceDuCombat': reglerUnePreference(STOCKAGE_DE_LA_PAGE, 'combat-cadence', saisie.k); break;
      case 'voirLaRencontre': lieu = 'rencontres'; break;
      case 'mesurerLaRencontre': case 'tirerLaBande': case 'tirerANouveau': mesurer(); break;
      case 'jouerLaRencontre': return jouerLaRencontre();
      case 'placerSurLePlateau':
        rencontres.saisir('arreterLaMesure', saisie);
        return placerSurLePlateau(saisie.k!);
      case 'exporterLaRencontre': return telecharger(rencontres.exporter(), dire);
      case 'exporterLesJournaux': return telecharger(rencontres.exporterLesJournaux(Number.isNaN(saisie.i) ? undefined : saisie.i), dire, 'txt');
    }
    afficher();
    if (action === 'nouvelleRencontre') {
      rendreLeFocus('nomDeLaRencontre');
      vue.querySelector<HTMLInputElement>('[data-a="nomDeLaRencontre"]')!.select();
    }
    if (action === 'changerDeTerrain') void choisirUnTerrain();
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

  const unDialogueEstOuvert = () => !!dialogueOuvert || !!projet.pageDesRencontres.dialogue();
  /** Montre ce qu'un autre onglet a gardé, quand la page se regarde et que rien ne la couvre. MyEdO/game#7794 */
  const suivreLesAutresOnglets = () => {
    if (!racine.isConnected || document.hidden || vue.hidden || unDialogueEstOuvert() || !projet.reprendre()) return;
    projet.message('');
    afficher();
  };
  document.addEventListener('visibilitychange', suivreLesAutresOnglets);
  addEventListener('storage', suivreLesAutresOnglets);

  brancherLesGestesDAtelier(racine, {
    fiche: projet.fiche, erreur: dire,
    importer: (texte) => montrerLaLecture(projet.importer(texte)),
    convertir: (texte) => void charger(projet.convertir(texte), montrerLaLecture),
    consulter(categorie, id) {
      dialogueOuvert = () => ({ sorte: 'fiche', fiche: projet.consulter(categorie, id) });
      montrerLeDialogue();
    },
    dialogueOuvert: unDialogueEstOuvert,
    options(ouvert) { optionsOuvertes = ouvert; },
    reserve(liste, ouvert) { if (ouvert) reserves.add(liste); else reserves.delete(liste); },
    saisir(action, saisie) {
      switch (action) {
        case 'exporterTout': case 'exporterLaSelection': return telecharger(projet.exporter(action === 'exporterTout'), dire);
        case 'exporterPourFoundry': return void charger(projet.exporterPourFoundry(), (fichier) => {
          if (!fichier) return dire('La fiche comporte des erreurs. Corrigez-la avant de l’exporter.');
          telecharger(fichier, dire, 'json', 'Fichier téléchargé : dans Foundry, créez un acteur PNJ, puis clic droit et Importer les données.');
        });
        case CHOISIR_LE_THEME:
          choisirLeTheme(saisie.k!);
          return dessiner();
        case 'creer': return creer(saisie.k as SorteDeCreation);
        case 'recreer': return creer(saisie.k as SorteDeCreation, true);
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
        case 'fermerDialogue':
          if (dialogueOuvert) dialogueOuvert = undefined;
          else projet.pageDesRencontres.saisir(action, saisie);
          return montrerLeDialogue();
      }
      if (lieu === 'rencontres' || action === 'dansUneRencontre' || projet.pageDesRencontres.dialogue()) return menerLesRencontres(action, saisie);
      projet.saisir(action, saisie);
      vueOuverte = VUE_DU_GESTE[action] ?? vueOuverte;
      switch (action) {
        case 'lieu': lieu = saisie.k as LieuDAtelier; break;
        case 'onglet': onglet = saisie.k as Onglet; break;
        case 'troupe': dialogueOuvert = () => ({ sorte: 'troupe', troupe: projet.troupe() }); return montrerLeDialogue();
        case 'garderLaTroupe': case 'confirmerSuppression': dialogueOuvert = undefined; break;
        case 'troupeNombre': case 'troupeNoms': case 'troupeVaries': return;
      }
      afficher();
    },
  });
  afficher();
}
