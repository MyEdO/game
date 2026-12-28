/** Le montage et le rafraîchissement de l'atelier des personnages. MyEdO/game#5236 */
import { graineDEntropie } from '../../src/hote/entropie';
import { jsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import type { FicheOuverte } from '../../src/hote/elements';
import { ficheEnTexte } from '../../src/hote/ficheDePnj';
import { reglerUnePreference } from '../../src/hote/preferences';
import { enregistrerLeFichier, FICHIER_REFUSE } from '../kit/fichier';
import { choseDOffice, type OngletDeFiche } from '../kit/ficheDeScene';
import { monterLeGabarit } from '../kit/gabarits';
import type { VueDuPersonnage } from '../kit/personnageDeScene';
import { poserLeDialogue, poserLEcran, poserLesCouches, poserLImpression } from '../kit/pose';
import { creationDAtelier, type CreationAMener } from './creationDAtelier';
import { brancherLesGestesDAtelier, type SaisieDAtelier } from './gestesDAtelier';
import { ficheSurPapier } from './ficheDePnj';
import { dialogueDesRencontres, type DialogueDesRencontres, type PageDesRencontres } from './rencontresDAtelier';
import { monterLaSceneDesRencontres, type RencontreAPlacer } from './sceneDesRencontres';
import {
  avecLeMessage, dialogueDAtelier, membreEnScene, ouvertEnScene, reglagesEnScene, tousEnScene, type CreationLaissee, type DialogueDAtelier, type DonneesDAtelier, type FicheDAtelier,
  type EncadreDAtelier, type FicheLue, type LieuDAtelier, type MembreRegarde, type OngletDAtelier, type PersonnagesDAtelier, type SorteDeCreation,
} from './vueDAtelier';
import {
  dessinsAuxFigures,
  dessinsDeLaPage,
  dessinsSansPartie,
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
import { monterLesPlateaux } from './plateaux';
import { plateauxDesProjets, type PaquetLu, type PlateauDuProjet } from '../../src/hote/plateauxDesProjets';

export { motsDuFiltre, pourLeFiltre } from '../kit/saisies';
export { texteDuCatalogue } from './ficheDePnj';
export type { FicheDuCatalogue, FaitDuCatalogue, SectionsDuCatalogue } from './ficheDePnj';
export type { BaseDuPersonnage, ListeDAtelier } from './saisieDAtelier';
export type { BilanDeLaRencontre } from './rencontresDAtelier';
export type { SaisieDAtelier, SourceDeListe } from './gestesDAtelier';
export type {
  CreationLaissee,
  DonneesDuCatalogue,
  EncadreDAtelier,
  FicheLue,
  LieuDAtelier,
  MembreRegarde,
  OngletDAtelier,
  SorteDeCreation,
} from './vueDAtelier';

/** A4 à 7 mm de marge. La v1 passe en paysage au-delà de 60 % de la hauteur utile. */
const LARGEUR_UTILE = 196;
const HAUTEUR_LIMITE = 0.6 * 283;

type Scene = PlateauDuProjet['scene'];

type Onglet = OngletDAtelier['onglet'];
/** Ce qu'on regarde de Personnages : tous, un seul, ou ses réglages. */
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
  importer: (texte: string) => Promise<LieuDAtelier | undefined>;
  onglets: [Onglet, string][];
  donnees: () => DonneesDAtelier;
  saisie: (onglet: Onglet, reserves: ReadonlySet<string>) => OngletDAtelier;
  memoriser: () => void;
  /** Reprend ce qu'un autre onglet a gardé ; vrai s'il y en avait. */
  reprendre: () => boolean;
  message: (texte: string) => void;
  personnages: () => Omit<PersonnagesDAtelier, 'laissees'>;
  aSupprimer: (choisies: boolean) => string[];
  troupe: () => Extract<DialogueDAtelier, { sorte: 'troupe' }>['troupe'];
  rencontre: (nom: string) => RencontreAPlacer;
  pageDesRencontres: {
    donnees: () => PageDesRencontres;
    dialogue: () => DialogueDesRencontres | undefined;
    /** Le membre dont on regarde la fiche. */
    regarde: () => MembreRegarde | undefined;
    saisir: Gestes['saisir'];
    /** Joue un combat de la mesure en cours, ou sa part que `rendre` interrompt : s'il en `reste`, et s'il s'en est fini un. */
    avancerLaMesure: (rendre?: () => boolean) => { reste: boolean; neuf: boolean };
    jouer: () => Required<Omit<SourceVivante, 'dessins' | 'aLaTable' | 'enScene'>>;
    poserSurLeTerrain: (scene: Scene) => void;
    exporter: () => { nom: string; contenu: string };
    /** Le journal du combat gardé de ce rang, ou de tous sans lui. */
    exporterLesJournaux: (rang?: number) => { nom: string; contenu: string };
  };
  /** Les créations laissées en route que le navigateur garde ; `garder` rend faux s'il refuse. */
  laissees: { lire: () => Map<SorteDeCreation, CreationLaissee>; garder: (laissees: ReadonlyMap<SorteDeCreation, CreationLaissee>) => boolean };
  creation: (sorte: SorteDeCreation) => Pick<CreationAMener, 'partie' | 'brouillon'> & { garder: (rendu: CreationAMener['brouillon']) => void };
  exporter: (quoi: 'tout' | 'selection' | 'fiche') => { nom: string; contenu: string };
  /** La fiche ouverte au format de Foundry VTT ; `undefined` si elle comporte des erreurs. */
  exporterPourFoundry: () => Promise<{ nom: string; contenu: string } | undefined>;
  fiches: (selection: boolean) => EncadreDAtelier[];
  options: () => Extract<DialogueDAtelier, { sorte: 'sortie' }>['options'];
}

export function pageDAtelier(configurer: (tirerUneGraine: () => number) => ProjetDAtelier) {
  return (racine = racineDeLaPage(), tirerUneGraine = graineDEntropie) => monterLAtelier(racine, configurer(tirerUneGraine));
}

/** Le choix d'un fichier du disque à importer. */
function champDeFichier(): HTMLInputElement {
  const champ = document.createElement('input');
  champ.type = 'file';
  champ.accept = '.json,application/json';
  champ.dataset.a = 'importer';
  return champ;
}

/** L'état de l'atelier, sa vue posée par le gabarit du kit, et les couches qui le couvrent. */
function monterLAtelier(racine: HTMLElement, projet: ProjetDAtelier) {
  let lieu: LieuDAtelier = 'personnages';
  let vueOuverte: Vue = 'fiche';
  let vueDessinee: VueDuPersonnage['sorte'] | undefined;
  /** Où se tient la fiche montrée : le personnage dont elle est, sa page, la chose pressée. */
  let regard: { de?: string; onglet: OngletDeFiche; objet?: string } = { onglet: 'combat' };
  const dessins = dessinsSansPartie();
  let ongletDesReglages: Onglet = projet.onglets[0][0];
  let ficheOuverte: string | undefined;
  let rencontreOuverte: string | undefined;
  let membreRegarde: string | undefined;
  // Un combat ou une création tient l'écran par-dessus la page.
  let couverte = false;
  const reserves = new Set<string>();
  let dialogueOuvert: (() => DialogueDAtelier) | undefined;
  const { vue, scene, message, fichiers, combat, creation, impression, dialogues } = poserLesCouches(racine, {
    vue: { classes: 'vue atelier grande-scene en-scene' }, scene: { classes: 'grande-scene en-scene rencontres-en-scene', cachee: true }, message: { classes: 'message', cachee: true }, fichiers: { classes: 'fichiers', cachee: true },
    combat: { classes: 'combat en-scene', cachee: true }, creation: { classes: 'creation en-scene', cachee: true },
    impression: { classes: 'impression atelier parchemin' }, dialogues: { classes: 'dialogues atelier en-scene' },
  });
  message.id = 'toast';
  message.role = 'status';
  fichiers.append(champDeFichier());
  const poserLaVue = installerLaPage('empire');
  tenirLOuvrage(() => projet.exporter('tout'));
  const ouvrirLaCreation = creationDAtelier(creation, poserLaVue);
  const enScene = monterLaSceneDesRencontres(scene, { donnees: projet.pageDesRencontres.donnees, rencontre: projet.rencontre, apres: poserLaVue });
  /** La couche du lieu ouvert. */
  const page = () => (lieu === 'rencontres' && vue.hidden ? scene : vue);

  /** Cache la couche des personnages, vidée (`cacher` de `sceneDesRencontres.ts`). */
  function quitterLesPersonnages(): void {
    vue.hidden = true;
    vue.replaceChildren();
    vueDessinee = undefined;
  }
  /** La fiche de `p` où la page la tient, et la chose qu'elle ouvre d'elle-même tant que rien n'y est pressé. */
  function lireLaFiche({ id, lire }: { id: string; lire: (objet?: string) => FicheLue }): [FicheLue, typeof regard & { pressee: boolean }] {
    if (regard.de !== id) regard = { de: id, onglet: 'combat' };
    const lue = lire(regard.objet);
    if ('fautes' in lue || lue.zones['fiche.objet'].length || lue.scene.arme) return [lue, { ...regard, pressee: true }];
    const objet = choseDOffice(lue.zones, regard.onglet);
    return [lire(objet), { ...regard, objet, pressee: false }];
  }
  /** Pose la vue `montree` à la couche des personnages, sous les figures des personnages `figures`. */
  function poserUnPersonnage(montree: VueDuPersonnage, figures: Parameters<typeof dessinsAuxFigures>[0]): void {
    vue.hidden = false;
    poserLEcran(vue, monterLeGabarit('personnageDeScene', montree, dessinsAuxFigures(figures, dessins)), { forcer: true, apres: poserLaVue });
  }
  const figuresDe = (montres: readonly (Pick<MembreRegarde, 'id' | 'figure'> | undefined)[]) => montres.flatMap((p) => (p?.figure ? [{ ...p.figure, id: p.id }] : []));
  /** Pose la vue de l'état courant. Une valeur refusée se relit au document : les réglages et la rencontre ouverte se
   *  redessinent toujours. */
  function dessiner(): void {
    if (couverte) return;
    if (lieu === 'rencontres') {
      rencontreOuverte = projet.pageDesRencontres.donnees().ouverte?.nom;
      const membre = projet.pageDesRencontres.regarde();
      membreRegarde = membre?.id;
      if (membre) {
        enScene.cacher();
        return poserUnPersonnage(membreEnScene(membre, ...lireLaFiche(membre)), figuresDe([membre]));
      }
      quitterLesPersonnages();
      return enScene.rendre();
    }
    enScene.fermer();
    const { fiche } = projet.donnees();
    const tous = { ...projet.personnages(), laissees: [...laissees.keys()] };
    const montree = !fiche || vueOuverte === 'liste' ? tousEnScene(tous) : vueOuverte === 'fiche' ? ouvertEnScene(fiche, ...lireLaFiche(fiche))
      : reglagesEnScene(fiche, projet.onglets, projet.saisie(ongletDesReglages, reserves));
    poserUnPersonnage(montree, figuresDe([...tous.lignes, tous.neuf, fiche]));
    // La galerie revient où l'on ouvrait le personnage qu'on quitte.
    if (vueDessinee !== undefined && vueDessinee !== montree.sorte) vue.querySelector('.gs-galerie [aria-current]')?.scrollIntoView?.({ block: 'nearest' });
    vueDessinee = montree.sorte;
  }
  function montrer(): void {
    const { fiche, message: dit } = projet.donnees();
    projet.memoriser();
    if (!fiche) vueOuverte = 'liste';
    if (fiche?.id !== ficheOuverte) ongletDesReglages = projet.onglets[0][0];
    ficheOuverte = fiche?.id;
    dessiner();
    annoncer(dit);
  }

  /** L'étape de l'historique du navigateur où se tient la page : ce que « Retour » quitte. */
  interface Etape { lieu: LieuDAtelier; vue?: Vue; rencontre?: string; membre?: string }
  const etape = (): Etape => (lieu === 'rencontres' ? { lieu, rencontre: rencontreOuverte, membre: membreRegarde } : { lieu, vue: vueOuverte });
  let posee: Etape | undefined;
  const memeEtape = (a: Etape, b: Etape) => a.lieu === b.lieu && a.vue === b.vue && a.rencontre === b.rencontre && a.membre === b.membre;
  function afficher(): void {
    montrer();
    const ici = etape();
    if (!posee) history.replaceState({ atelier: ici }, '');
    else if (!memeEtape(posee, ici)) history.pushState({ atelier: ici }, '');
    posee = ici;
  }
  /** « Retour » et « Suivant » du navigateur : ils ferment le dialogue ouvert, laissent un combat ou une
   *  création en cours, sinon mènent à l'étape `voulue`. */
  addEventListener('popstate', ({ state }) => {
    const voulue = (state as { atelier?: Etape } | null)?.atelier;
    if (!voulue || !posee || !racine.isConnected) return;
    if (couverte || dialogueOuvert || projet.pageDesRencontres.dialogue()) {
      history.pushState({ atelier: posee }, '');
      if (couverte) dialogueOuvert = undefined;
      else fermerLeDialogue();
      return;
    }
    revenirA(voulue);
    montrer();
    posee = etape();
  });
  /** Ouvre le lieu, la vue, la rencontre et le membre de l'étape `voulue` ; une rencontre qui n'est plus laisse leur liste. */
  function revenirA(voulue: Etape): void {
    lieu = voulue.lieu;
    vueOuverte = voulue.vue ?? vueOuverte;
    if (lieu !== 'rencontres') return;
    projet.pageDesRencontres.saisir('voirLaRencontre', { ...SANS_SAISIE, k: projet.pageDesRencontres.donnees().liste.find((r) => r.nom === voulue.rencontre)?.nom });
    if (voulue.membre !== undefined) projet.pageDesRencontres.saisir('ficheDeLaRencontre', { ...SANS_SAISIE, id: voulue.membre });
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
    const desRencontres = projet.pageDesRencontres.dialogue();
    const ouvert = dialogueOuvert ? dialogueDAtelier(dialogueOuvert()) : desRencontres && dialogueDesRencontres(desRencontres);
    message.textContent = m;
    message.hidden = !m || !!ouvert;
    poserLeDialogue(dialogues, ouvert && avecLeMessage(ouvert, m), page(), poserLaVue);
  }
  const montrerLeDialogue = () => annoncer('');
  function fermerLeDialogue(): void {
    if (dialogueOuvert) dialogueOuvert = undefined;
    else projet.pageDesRencontres.saisir('fermerDialogue', SANS_SAISIE);
    montrerLeDialogue();
  }
  /** Laisse la page à la couche qui s'ouvre par-dessus elle : le message de la vue se tait avec elle. */
  function cacherLaVue(): void {
    couverte = true;
    message.hidden = true;
    quitterLesPersonnages();
    enScene.cacher();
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

  /** Copie les fiches : mises en forme où l'on colle de la mise en forme, en texte ailleurs. */
  function copierLesFiches(fiches: readonly FicheDAtelier[], dire: (texte: string) => void): void {
    const texte = fiches.map((f) => ficheEnTexte(f.fiche, f.habillage, f.complements)).join('\n\n');
    const html = fiches.map((f) => ficheSurPapier(f.fiche, f.habillage, f.complements)).join('');
    if (typeof ClipboardItem !== 'function' || !navigator.clipboard?.write) return copier(texte, 'Copié en texte : ce navigateur ne copie pas la mise en forme.', dire);
    navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([texte], { type: 'text/plain' }) })])
      .then(() => dire('Copié'), () => copier(texte, 'Copié en texte : la mise en forme est refusée par ce navigateur.', dire));
  }

  /** Les créations laissées en route : le brouillon où elles s'ouvraient, celui où elles en sont et leur étape. */
  const laissees = projet.laissees.lire();
  /** La création de `sorte` laissée telle que `laissee`, ou aucune ; faux si le navigateur ne la garde pas. */
  function laisser(sorte: SorteDeCreation, laissee: CreationLaissee | undefined): boolean {
    if (laissee) laissees.set(sorte, laissee);
    else laissees.delete(sorte);
    return projet.laissees.garder(laissees);
  }
  /** La création laissée de `sorte` : d'un personnage neuf, ou reprise du même personnage, `depart` inchangé. */
  function laisseeDe(sorte: SorteDeCreation, depart: CreationAMener['brouillon']) {
    const l = laissees.get(sorte);
    return l && (sorte !== 'reprise' || jsonCanonique(l.depart) === jsonCanonique(depart)) ? l : undefined;
  }
  /** La création pas à pas de `sorte` par-dessus l'atelier, caché sous elle, où elle avait été laissée sauf `neuve` ; en
   *  sortant, le focus revient à son bouton, ou va au personnage né d'elle. */
  function creer(sorte: SorteDeCreation, neuve = false): void {
    const { garder, ...creation } = projet.creation(sorte);
    const { depart, ...laissee } = (neuve ? undefined : laisseeDe(sorte, creation.brouillon)) ?? { depart: creation.brouillon, brouillon: creation.brouillon };
    const avant = laissees.get(sorte);
    let gardee = true;
    const refus = ouvrirLaCreation({
      ...creation, ...laissee,
      suivre(brouillon, page) { gardee = laisser(sorte, { depart, brouillon, page }); },
      sortir(rendu, fin) {
        if (fin === 'engagee') {
          laisser(sorte, undefined);
          garder(rendu);
          if (sorte !== 'reprise') vueOuverte = 'fiche';
        } else if (fin === 'intacte') {
          laisser(sorte, avant);
          projet.message('Création fermée : rien n’a changé.');
        } else projet.message(gardee ? 'Création mise de côté : rouvrez-la, elle reprend où vous en étiez.' : 'Création mise de côté tant que cette page reste ouverte : le navigateur ne la garde pas.');
        couverte = false;
        afficher();
        if (fin === 'engagee' && sorte !== 'reprise') rendreLeFocus('modifier');
        else rendreLeFocus('creer', sorte);
      },
    });
    if (refus !== null) return dire(refus);
    cacherLaVue();
  }

  /** Montre le lieu où une lecture a fait entrer quelque chose ; refusée, elle laisse la page où elle est. */
  function montrerLaLecture(entree: LieuDAtelier | undefined): void {
    lieu = entree ?? lieu;
    if (entree) dialogueOuvert = undefined;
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
    page().querySelector<HTMLElement>(`[data-a="${a}"]${k === undefined ? '' : `[data-k="${k}"]`}`)?.focus({ preventScroll: true });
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

  /** Ce que la mesure tient la page au plus (ms) avant de la rendre. */
  const PART_DE_MESURE_MS = 12;
  let prochainCombat: ReturnType<typeof setTimeout> | undefined;
  /** Joue la mesure en cours par parts d'un combat : le navigateur dessine et répond entre deux. */
  function mesurer(): void {
    clearTimeout(prochainCombat);
    prochainCombat = setTimeout(() => {
      const debut = performance.now();
      const { reste, neuf } = projet.pageDesRencontres.avancerLaMesure(() => performance.now() - debut >= PART_DE_MESURE_MS);
      if (neuf) dessiner();
      if (reste) mesurer();
    });
  }

  function jouerLaRencontre(): void {
    const { partie, recus, fin, quitter } = projet.pageDesRencontres.jouer();
    cacherLaVue();
    window.onbeforeunload = (ev) => ev.preventDefault();
    const revenir = () => {
      window.onbeforeunload = null;
      couverte = false;
      afficher();
      rendreLeFocus('jouerLaRencontre');
    };
    ouvrirLeCombat(combat, {
      vie: VIE_DE_LA_PAGE, enScene: {}, partie, recus, dessins: dessinsDeLaPage(() => partie.partie.etat()),
      fin(issue) {
        fin(issue);
        revenir();
      },
      quitter(faits) {
        quitter(faits);
        revenir();
      },
    });
  }

  /** Joue un geste de la page Rencontres ou de ses dialogues, et ce qu'il demande à la page. */
  function menerLesRencontres(action: string, saisie: SaisieDAtelier): void {
    const rencontres = projet.pageDesRencontres;
    if (enScene.jouer(action)) return;
    rencontres.saisir(action, saisie);
    switch (action) {
      case 'lieu': lieu = saisie.k as LieuDAtelier; break;
      case 'cadenceDuCombat': if (saisie.k !== 'auto') reglerUnePreference(STOCKAGE_DE_LA_PAGE, 'combat-cadence', saisie.k); break;
      case 'voirLaRencontre': lieu = 'rencontres'; break;
      case 'poserDansLaRencontre': if (!rencontres.dialogue()) lieu = 'rencontres'; break;
      case 'mesurerLaRencontre': case 'tirerLaBande': case 'tirerANouveau': mesurer(); break;
      case 'jouerLaRencontre': return jouerLaRencontre();
      case 'exporterLaRencontre': return telecharger(rencontres.exporter(), dire);
      case 'exporterLesJournaux': return telecharger(rencontres.exporterLesJournaux(Number.isNaN(saisie.i) ? undefined : saisie.i), dire, 'txt');
    }
    afficher();
    if (action === 'nouvelleRencontre') {
      rendreLeFocus('nomDeLaRencontre');
      scene.querySelector<HTMLInputElement>('[data-a="nomDeLaRencontre"]')!.select();
    }
    if (action === 'changerDeTerrain') void choisirUnTerrain();
  }

  function fiches(choisies: boolean): FicheDAtelier[] {
    const liste = projet.fiches(choisies);
    return liste.every((f): f is FicheDAtelier => !('fautes' in f)) ? liste : [];
  }
  brancherImpression(() => fiches(false));

  function sortie(choisies: boolean, format: 'copier' | 'imprimer'): void {
    const liste = fiches(choisies);
    if (!liste.length) return dire('Une fiche comporte des erreurs. Corrigez-la avant de copier ou d’imprimer.');
    if (format === 'copier') return copierLesFiches(liste, dire);
    imprimer(liste, (texte) => {
      dialogueOuvert = () => ({ sorte: 'imprimer', texte });
      montrerLeDialogue();
    });
  }

  const unDialogueEstOuvert = () => !!dialogueOuvert || !!projet.pageDesRencontres.dialogue();
  /** Montre ce qu'un autre onglet a gardé, quand la page se regarde et que rien ne la couvre. MyEdO/game#7794 */
  const suivreLesAutresOnglets = () => {
    if (!racine.isConnected || document.hidden || couverte || unDialogueEstOuvert() || !projet.reprendre()) return;
    projet.message('');
    afficher();
  };
  document.addEventListener('visibilitychange', suivreLesAutresOnglets);
  addEventListener('storage', suivreLesAutresOnglets);

  brancherLesGestesDAtelier(racine, {
    fiche: projet.fiche, erreur: dire,
    importer: (texte) => void charger(projet.importer(texte), montrerLaLecture),
    dialogueOuvert: unDialogueEstOuvert,
    regarder(jeu) {
      if (!('fiche' in jeu) || !jeu.fiche) return;
      regard = { ...regard, objet: (jeu.fiche as FicheOuverte).objet };
      dessiner();
    },
    tourner(onglet) {
      regard = { ...regard, onglet: onglet as OngletDeFiche, objet: undefined };
      dessiner();
    },
    revenir() { if (membreRegarde !== undefined) menerLesRencontres('quitterLaFiche', SANS_SAISIE); },
    reserve(liste, ouvert) { if (ouvert) reserves.add(liste); else reserves.delete(liste); },
    saisir(action, saisie) {
      switch (action) {
        case 'exporterTout': return telecharger(projet.exporter('tout'), dire);
        case 'exporterLaSelection': return telecharger(projet.exporter('selection'), dire);
        case 'exporterLaFiche': return telecharger(projet.exporter('fiche'), dire);
        case 'exporterPourFoundry': return void charger(projet.exporterPourFoundry(), (fichier) => {
          if (!fichier) return dire('La fiche comporte des erreurs. Corrigez-la avant de l’exporter.');
          telecharger(fichier, dire, 'json', 'Fichier téléchargé : dans Foundry, créez un acteur PNJ, puis clic droit et Importer les données.');
        });
        case CHOISIR_LE_THEME:
          choisirLeTheme(saisie.k!);
          dessiner();
          return montrerLeDialogue();
        case 'fichiersEtTheme':
          dialogueOuvert = () => ({ sorte: 'fichiers', vide: !projet.donnees().personnages && !projet.donnees().rencontres, theme: reglageDuTheme() });
          return montrerLeDialogue();
        case 'sortirLaFiche':
          dialogueOuvert = () => ({ sorte: 'sortie', encadre: projet.fiches(false)[0], options: projet.options() });
          return montrerLeDialogue();
        case 'creer': return creer(saisie.k as SorteDeCreation);
        case 'recreer': return creer(saisie.k as SorteDeCreation, true);
        case 'imprimer': return sortie(false, 'imprimer');
        case 'imprimerLaSelection': return sortie(true, 'imprimer');
        case 'copierLaSelection': return sortie(true, 'copier');
        case 'copier': return sortie(false, 'copier');
        case 'supprimer': case 'supprimerLaSelection': {
          const cible = action === 'supprimer' ? 'fiche' : 'selection';
          dialogueOuvert = () => ({ sorte: 'supprimer', noms: projet.aSupprimer(cible === 'selection'), cible });
          return montrerLeDialogue();
        }
        case 'fermerDialogue': return fermerLeDialogue();
      }
      if (lieu === 'rencontres' || action === 'dansUneRencontre' || projet.pageDesRencontres.dialogue()) return menerLesRencontres(action, saisie);
      projet.saisir(action, saisie);
      vueOuverte = VUE_DU_GESTE[action] ?? vueOuverte;
      switch (action) {
        case 'lieu': lieu = saisie.k as LieuDAtelier; break;
        case 'onglet': ongletDesReglages = saisie.k as Onglet; break;
        case 'troupe': dialogueOuvert = () => ({ sorte: 'troupe', troupe: projet.troupe() }); return montrerLeDialogue();
        case 'garderLaTroupe': case 'confirmerSuppression': dialogueOuvert = undefined; break;
        case 'troupeNombre': case 'troupeNoms': case 'troupeVaries': return;
      }
      afficher();
    },
  });
  // Rechargée, la page se rouvre à la rencontre où le navigateur la garde ; un personnage en cours se rouvre de lui-même.
  const gardee = (history.state as { atelier?: Etape } | null)?.atelier;
  if (gardee?.lieu === 'rencontres') revenirA(gardee);
  afficher();
}
