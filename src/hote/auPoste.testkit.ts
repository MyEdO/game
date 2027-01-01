/** Le poste d'un auteur pour les suites : l'éditeur de campagne et le Compendium sur un même catalogue, chaque geste
 *  passé en JSON, tel qu'un hôte l'envoie, et ce qu'il en reçoit. MyEdO/game#5004 */
import { entreesDeLaFiche } from '../data/schemas/source/dossier';
import { cotesDeMarchesDeLaScene } from '../noyau/monde/cotesDeMarches';
import { areteDessinee } from '../noyau/monde/aretes';
import { aretesHorsDesNavires } from '../noyau/planDeNavire';
import { paquetDisqueDuJeu } from '../noyau/campagneLivree';
import type { GesteDuCompendium, SessionDuCompendium } from '../noyau/index';
import {
  editer,
  essaiDeLaScene,
  ouvrirLEdition,
  paquetDuJeu,
  projetDuDepot,
  projetEdite,
  texteAEnregistrer,
  transactionDemandee,
  vueDeLaScene,
  type Scene,
  type SessionDEdition,
} from '../noyau/index';
import { hash32 } from '../lib/hash';
import { contenu as contenuDuCommun, fichesDuCommun } from '../scenes/fixtures/contenuDuCommun';
import { composerLeJeu } from './catalogue';
import {
  compendiumOuvert,
  confirmerLaTransaction,
  gesteDesZones,
  jouerAuCompendium,
  jouerLaTransaction,
  zonesDuCompendium,
  type ZonesDuCompendium,
} from './compendium';
import type { Appel } from './elements';
import { calquesGardes, suiteDesCalques } from './editeur/calques';
import { gesteDuJeuDeLEdition, surcoucheDeLEdition } from './editeur/gestes';
import { zonesDeLEditeur } from './editeur/vues';
import { ErreurDeGeste, valider, type CategorieDErreur } from './partie';

type Manifeste = NonNullable<SessionDEdition['source']['manifeste']>;
type Chapitre = { book: string; ch: string };

/** Ce qu'un geste de l'éditeur rend à l'hôte ; `scene`, la scène à redessiner quand elle a changé, hors d'un geste en cours. */
export type Edition = {
  vue: { zones: ReturnType<typeof zonesDeLEditeur>; couche: number }; surcouche: ReturnType<typeof surcoucheDeLEdition>; scene?: Scene;
  aretes: ReturnType<typeof areteDessinee>[]; cotesDeMarches: ReturnType<typeof cotesDeMarchesDeLaScene>;
  depot?: { id: string; texte: string }; essai?: Extract<ReturnType<typeof essaiDeLaScene>, { ok: true }>; chapitre?: Chapitre;
} & ReturnType<typeof suiteDesCalques>;
/** Ce qu'un geste du Compendium rend à l'hôte. */
export type Codex = { zones: ZonesDuCompendium; chapitre?: Chapitre; donnees?: { fichier: string; texte: string; avant: number } };
export type Refus = { categorie: CategorieDErreur; message: string };
type Entree = Record<string, unknown>;

const json = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
/** Le chapitre que `apres` se met à attendre, que `avant` n'attendait pas. */
const chapitreDemande = (avant: Chapitre | null | undefined, apres: Chapitre | null): { chapitre?: Chapitre } =>
  (apres && (apres.book !== avant?.book || apres.ch !== avant.ch) ? { chapitre: apres } : {});

/** Un poste neuf sur le contenu `contenu` d'un jeu, la seule campagne de test par défaut. */
export function auPoste(contenu: typeof contenuDuCommun = contenuDuCommun) {
  const catalogue = () => composerLeJeu(contenu.composition);
  let edition: SessionDEdition | null = null;
  let dessinee: Scene | null = null;
  let couche = 0;
  let codex: SessionDuCompendium | null = null;
  let enAttente: Extract<ReturnType<typeof jouerLaTransaction>, { ok: true }> | null = null;

  /** La carte ouverte de la campagne `ouvrir`, telle que le jeu l'embarque ou telle que `projet`, lu au dépôt, la porte. */
  function carteOuverte({ ouvrir, projet, calques, manifeste }: Entree): SessionDEdition {
    const campagne = contenu.campagnes.find((c) => c.id === ouvrir)!;
    const servis = { gardes: calques === undefined ? undefined : calquesGardes(calques as string), manifeste: (manifeste ?? null) as Manifeste | null, entreesDeFiche: fichesDuCommun.flatMap(({ abbr, nn, fiche }) => entreesDeLaFiche(abbr, nn, fiche)), tester: true };
    if (projet === undefined) return ouvrirLEdition(paquetDuJeu(campagne), { ...servis, duDepot: false }, catalogue());
    const passe = projetDuDepot(projet, catalogue());
    valider(passe.ok, passe.ok ? '' : passe.refus);
    return ouvrirLEdition((passe as Extract<typeof passe, { ok: true }>).valeur, { ...servis, duDepot: true }, catalogue());
  }

  function editerAuPoste(e: Entree): Edition {
    const avant = 'ouvrir' in e ? null : edition;
    let effet: Pick<Edition, 'depot' | 'essai'> = {};
    let s: SessionDEdition;
    if (avant) {
      const geste = gesteDuJeuDeLEdition(avant, e);
      if (geste.geste === 'enregistrer') {
        const texte = texteAEnregistrer(avant);
        if (!texte.ok) throw new ErreurDeGeste('regle', texte.refus);
        effet = { depot: { id: projetEdite(avant).id, texte: texte.valeur } };
      }
      if (geste.geste === 'tester') {
        const essai = essaiDeLaScene(avant);
        if (!essai.ok) throw new ErreurDeGeste('regle', essai.refus);
        effet = { essai };
      }
      s = editer(avant, geste);
    } else s = carteOuverte(e);
    const scene = vueDeLaScene(s);
    const neuve = s.geste === null && (!avant || scene !== dessinee || s.z !== couche);
    if (neuve) [dessinee, couche] = [scene, s.z];
    edition = s;
    return {
      vue: { zones: zonesDeLEditeur(s), couche: s.z }, surcouche: surcoucheDeLEdition(s), ...(neuve ? { scene } : {}),
      aretes: aretesHorsDesNavires(scene, s.catalogue).filter((seg) => (seg.z ?? 0) === s.z).map((seg) => areteDessinee(scene, seg, s.catalogue)), cotesDeMarches: cotesDeMarchesDeLaScene(scene, s.catalogue).filter((c) => c.case.z === s.z),
      ...suiteDesCalques(avant, s), ...effet, ...chapitreDemande(avant?.source.chapitreEnAttente, s.source.chapitreEnAttente),
    };
  }

  function compendiumAuPoste(e: Entree): Codex {
    const avant = 'ouvrir' in e ? null : codex;
    if (!avant) {
      const { manifeste, categorie, id, instance } = e as { manifeste?: Manifeste; categorie?: string; id?: string; instance?: string };
      const paquets = contenu.campagnes.map((c) => ({ fichier: c.fichier, projet: paquetDisqueDuJeu(c) }));
      codex = compendiumOuvert(manifeste ?? null, paquets, categorie === undefined ? undefined : { categorie, id: id!, ...(instance === undefined ? {} : { instance }) }, catalogue(), null);
      return { zones: zonesDuCompendium(codex) };
    }
    const issue = e.compendium as GesteDuCompendium | undefined;
    if (issue?.geste === 'enregistrement') {
      if (issue.reussi) {
        confirmerLaTransaction(enAttente!);
        if (edition) edition = { ...edition, catalogue: catalogue() };
      }
      enAttente = null;
      codex = jouerAuCompendium(issue.reussi ? { ...avant, catalogue: catalogue() } : avant, issue);
      return { zones: zonesDuCompendium(codex) };
    }
    codex = jouerAuCompendium(avant, issue?.geste === 'chapitre' ? issue : gesteDesZones(zonesDuCompendium(avant), avant, e as Appel | { compendium: unknown }));
    const chapitre = chapitreDemande(avant.source.chapitreEnAttente, codex.source.chapitreEnAttente);
    if (!transactionDemandee(codex)) return { zones: zonesDuCompendium(codex), ...chapitre };
    const jouee = jouerLaTransaction(codex);
    if (!jouee.ok) {
      codex = jouerAuCompendium(codex, { geste: 'enregistrement', reussi: false, refus: jouee.erreurs.join(' ; ') });
      throw new ErreurDeGeste('regle', jouee.erreurs.join(' ; '));
    }
    enAttente = jouee;
    return { zones: zonesDuCompendium(codex), donnees: { fichier: jouee.fichier, texte: jouee.texte, avant: hash32(jouee.avant) } };
  }

  return { editer: (e: object): Edition => { const { essai, ...rendu } = editerAuPoste(json(e) as Entree); return { ...json(rendu), ...(essai ? { essai } : {}) }; }, compendium: (e: object) => json(compendiumAuPoste(json(e) as Entree)) };
}

/** Le refus que lève `jouer`. */
export function refusDe(jouer: () => unknown): Refus {
  try {
    jouer();
  } catch (e) {
    if (e instanceof ErreurDeGeste) return { categorie: e.categorie, message: e.message };
    throw e;
  }
  throw new Error('geste accepté, refus attendu');
}
