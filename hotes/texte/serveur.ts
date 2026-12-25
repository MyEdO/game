/**
 * L'HÔTE TEXTE SERVI EN MCP (#2898 lot D) : ce que font les trois outils (`outils.ts`), sans le protocole. Le lanceur
 * (`scripts/hote-texte.mjs`) inscrit chaque outil auprès du serveur MCP et lui passe ses entrées validées ; l'hôte rend le
 * texte borné et la catégorie de son erreur. La partie ouverte vit en mémoire d'un appel à l'autre, une à la fois,
 * tenue par ce serveur seul (`Disque.prendre`). Le fichier reste la
 * vérité : chaque geste appliqué s'y ajoute ; un fichier changé hors de l'hôte, ou une mémoire qu'un geste refusé a
 * touchée, se rejoue. Doc généré : `npm run docs:hote-texte`.
 */
import {
  empreinte,
  fermerLaPartie,
  jouerUnGeste,
  ligneDuFichier,
  lireLeFichier,
  nouvelEnteteDuFichier,
  rejouer,
  PISTES_DU_TEXTE,
  type LigneNumerotee,
  type PartieRejouee,
} from './partieTexte';
import { ErreurDeGeste, type CategorieDErreur, type JeuOuvert } from '../../src/hote/partie';
import { catalogueDeLaPartie, type ContenuDUnJeu } from '../../src/hote/contenu';
import { lireGeste, offresDeLaBarre, type Geste } from '../../src/hote/geste';
import { VERBES } from '../../src/hote/verbes.generated';
import { appelEcrit, type Lecture } from './outils';
import { casesAtteignables, offresDuTour } from '../../src/hote/projection';
import {
  borner,
  enSuspens,
  projeter,
  rendreLaCarte,
  rendreLeCarnet,
  rendreLaFiche,
  rendreLaSuite,
  rendreLesChoix,
  rendreLaVue,
  rendreLeJournal,
  rendreLesCases,
  rendreLesGestes,
  rendreLesOffres,
  rendreLesOffresDeLEcran,
  rendreLesVerbes,
  replier,
} from './vue';
import { etatDeLaBarre, gestesDExploration, porteurEnVue, type Livre, humanizeRefus } from '../../src/noyau/index';
import { t } from '../../src/i18n';

/** Le disque que le lanceur prête, par NOM de partie : lire son fichier (`null` s'il n'existe pas), l'écrire, y ajouter ;
 *  la prendre pour ce serveur (`null`, ou qui la tient déjà) et la rendre. */
export interface Disque {
  lire: (nom: string) => string | null;
  ecrire: (nom: string, texte: string) => void;
  ajouter: (nom: string, texte: string) => void;
  prendre: (nom: string) => string | null;
  rendre: (nom: string) => void;
}

/** Ce qu'un appel d'outil rend : le texte borné, et la catégorie de son erreur (`isError` du protocole), `null` sans
 *  erreur. Le texte seul porte la réponse : un client MCP qui reçoit des données structurées les montre à l'agent à la
 *  place du texte, hors de ses bornes. */
export interface Reponse {
  texte: string;
  erreur: CategorieDErreur | null;
}

/** Les entrées de chaque outil, validées par le schéma de `outils` avant l'hôte. */
export interface EntreesDeNouvelle {
  partie: string;
  scenario?: string;
  campagne?: string;
  graine?: number;
  cadence?: string;
  desFixes?: boolean;
  regles?: Record<string, unknown>;
  coeur?: string;
}
export interface EntreesDeLire {
  quoi: Lecture;
  partie?: string;
  id?: string;
  depuis?: number;
  ligne?: number;
  toutes?: boolean;
}
export interface GesteDeLAgent { verbe: string; args?: unknown[]; siege?: number }
export interface EntreesDeJouer {
  gestes: GesteDeLAgent[];
  partie?: string;
}

/** Le geste lu d'un geste de l'agent : un verbe et ses arguments, que `jouerUnGeste` contrôle. */
const gesteLu = (g: GesteDeLAgent): Geste => lireGeste({ type: g.verbe, args: g.args ?? [], siege: g.siege });

/** Le nom d'un geste dans une réponse. */
const nomDuGeste = (g: Geste): string => g.type;

/** Une erreur structurée, rendue : son texte borné et sa catégorie. */
const reponseDErreur = (e: ErreurDeGeste): Reponse => ({
  texte: borner(replier(`erreur ${e.categorie} : ${e.message}`), 'erreur').join('\n'),
  erreur: e.categorie,
});

/** L'hôte sur le disque `disque` et sur le contenu `contenu` que le jeu lui remet : ses scénarios de test, joués avec
 *  le catalogue commun (`catalogueDeLaPartie`, qui lève sur un id remis déjà au catalogue), ses campagnes, et la taille
 *  de son groupe ; la partie ouverte et les trois outils. */
export function creerHote(disque: Disque, contenu: Pick<ContenuDUnJeu, 'scenarios' | 'campagnes'> & JeuOuvert<Livre>) {
  const catalogue = catalogueDeLaPartie(contenu.scenarios);
  const { campagnes } = contenu;
  let ouverte: { nom: string; texte: string; r: PartieRejouee } | null = null;

  /** Ferme la partie ouverte et la rend. */
  const fermer = (): void => {
    if (!ouverte) return;
    const { nom, r } = ouverte;
    ouverte = null;
    try {
      fermerLaPartie(r);
    } finally {
      disque.rendre(nom);
    }
  };

  /** Ouvre la partie `nom` pour ce serveur, sur le texte de son fichier rejoué. */
  function ouvrir(nom: string, texte: string, r: () => PartieRejouee): PartieRejouee {
    fermer();
    const tenue = disque.prendre(nom);
    if (tenue) throw new ErreurDeGeste('permission', `la partie ${nom} est tenue par ${tenue} ; une autre partie, ou ce serveur fermé`);
    try {
      ouverte = { nom, texte, r: r() };
      return ouverte.r;
    } catch (erreur) {
      disque.rendre(nom);
      throw erreur;
    }
  }

  /** La partie `nom` (la dernière ouverte par défaut) : celle en mémoire tant que son fichier n'a pas changé hors de
   *  l'hôte, sinon le fichier rejoué. */
  function partie(nom = ouverte?.nom): { nom: string; r: PartieRejouee } {
    if (!nom) throw new ErreurDeGeste('validation', `aucune partie ouverte : ${appelEcrit('nouvelle')} d’abord, ou \`partie\``);
    const texte = disque.lire(nom);
    if (texte === null) throw new ErreurDeGeste('validation', `aucune partie ${nom} : ${appelEcrit('nouvelle')} d’abord`);
    if (ouverte?.nom === nom && ouverte.texte === texte) return ouverte;
    const { entete, gestes } = lireLeFichier(catalogue, campagnes, texte);
    return { nom, r: ouvrir(nom, texte, () => rejouer(catalogue, campagnes, contenu, entete, gestes)) };
  }

  const projection = (r: PartieRejouee) => projeter(r.partie.etat(), r.gestes.length, r.journal.length, r.affaire && 'visite' in r.affaire ? r.affaire.visite : null);

  function nouvelle(e: EntreesDeNouvelle): Reponse {
    const entete = nouvelEnteteDuFichier(catalogue, campagnes, e);
    const texte = ligneDuFichier(entete);
    const r = ouvrir(e.partie, texte, () => rejouer(catalogue, campagnes, contenu, entete, []));
    disque.ecrire(e.partie, texte);
    const p = projection(r);
    const sujet = 'campagne' in entete ? `campagne ${entete.campagne}` : entete.scenario;
    return { texte: borner([`partie neuve ${e.partie} : ${sujet}, graine ${entete.graine}, cadence ${entete.cadence}`, ...rendreLaVue(p)], 'nouvelle').join('\n'), erreur: null };
  }

  function lire(e: EntreesDeLire): Reponse {
    const { quoi, id, depuis } = e;
    const rendu = (lignes: string[]): Reponse => ({ texte: lignes.join('\n'), erreur: null });
    if (quoi === 'verbes') return rendu(rendreLesVerbes(VERBES, id, depuis));
    const { r } = partie(e.partie);
    const etat = r.partie.etat();
    switch (quoi) {
      case 'vue':
        return rendu(rendreLaVue(projection(r)));
      case 'choix':
        return rendu(rendreLesChoix(projection(r), depuis));
      case 'fiche': {
        if (id && !porteurEnVue(etat, id)) throw new ErreurDeGeste('validation', `fiche : ${t('vision.ficheHorsDeVue')}`);
        const fiche = id ? rendreLaFiche(etat, id) : null;
        if (!fiche) throw new ErreurDeGeste('validation', `fiche : aucun combattant ${id ?? '(`id` attendu)'} (${appelEcrit('lire', { quoi: 'carte' })})`);
        return rendu(fiche);
      }
      case 'carte':
        return rendu(rendreLaCarte(etat, projection(r), depuis));
      case 'cases':
        return rendu(rendreLesCases(casesAtteignables(etat), depuis));
      case 'journal':
        return rendu(rendreLeJournal(etat, r.journal, depuis, e.ligne ?? 0));
      case 'carnet':
        return rendu(rendreLeCarnet(etat, depuis));
      case 'offres': {
        const aLEcran = rendreLesOffresDeLEcran(etat, projection(r), { id, toutes: e.toutes, depuis });
        if (aLEcran) return rendu(aLEcran);
        if (etat.mode === 'exploration') return rendu(rendreLesGestes(gestesDExploration(etat), depuis));
        const barre = etatDeLaBarre(etat);
        if (barre.forme !== 'ouverte' && !offresDuTour(etat)) return rendu([t('hote.refus.aucuneOffre', { raison: humanizeRefus(barre.raison, etat.catalogue), pistes: '' })]);
        return rendu(rendreLesOffres(etat, offresDeLaBarre(etat, PISTES_DU_TEXTE), { id, toutes: e.toutes ?? false, depuis }));
      }
    }
  }

  function jouer(e: EntreesDeJouer): Reponse {
    const lue = partie(e.partie);
    const nom = lue.nom;
    let r = lue.r;
    const refusAvant = r.partie.etat().refus;
    const appliques: string[] = [];
    const lignes: LigneNumerotee[] = [];
    let jetons = 0;
    let refus: ErreurDeGeste | null = null;
    const leves: string[] = [];
    for (const brut of e.gestes) {
      const avant = empreinte(r.partie.etat());
      const suspendus = enSuspens(r.partie.etat());
      try {
        lignes.push(...jouerUnGeste(r, gesteLu(brut)));
        const geste = r.gestes[r.gestes.length - 1];
        const ligne = ligneDuFichier(geste);
        disque.ajouter(nom, ligne);
        ouverte!.texte += ligne;
        jetons += r.reprises[r.gestes.length];
        appliques.push(nomDuGeste(geste));
        const restent = enSuspens(r.partie.etat());
        leves.push(...suspendus.filter((x) => !restent.includes(x)));
      } catch (erreur) {
        if (!(erreur instanceof ErreurDeGeste)) throw erreur;
        refus = erreur;
        // Un geste refusé après son envoi a pu toucher l'état (son refus, une mutation en place) : la mémoire se rejoue
        // depuis le fichier, qui ne l'a pas écrit.
        if (empreinte(r.partie.etat()) !== avant) {
          fermer();
          r = partie(nom).r;
        }
        break;
      }
    }
    const etat = r.partie.etat();
    const p = projection(r);
    const total = e.gestes.length;
    const refusNeuf = etat.refus && etat.refus !== refusAvant ? ` · refus : ${humanizeRefus(etat.refus.raison, etat.catalogue)}` : '';
    const issue = appliques.length
      ? [`${appliques.length === total ? '' : `${appliques.length}/${total} `}appliqué${appliques.length > 1 ? 's' : ''} : ${appliques.join(' · ')}${jetons ? ` · ${jetons} jeton${jetons > 1 ? 's' : ''} repris` : ''}${leves.length ? ` · levé : ${leves.join(', ')}` : ''}${refusNeuf}`]
      : [];
    const refuse = refus ? replier(`geste ${appliques.length + 1}/${total} refusé, rien de lui ne s’écrit : erreur ${refus.categorie} : ${refus.message}`) : [];
    return { texte: rendreLaSuite(etat, [...issue, ...refuse], lignes, rendreLaVue(p)).join('\n'), erreur: refus?.categorie ?? null };
  }

  /** Un appel d'outil : son rendu, ou l'erreur structurée qui le refuse. Une faute interne ferme la partie, que l'appel
   *  suivant rejoue depuis son fichier. */
  const appel = <E>(faire: (e: E) => Reponse) => (e: E): Reponse => {
    try {
      return faire(e);
    } catch (erreur) {
      if (erreur instanceof ErreurDeGeste) return reponseDErreur(erreur);
      fermer();
      throw erreur;
    }
  };

  return { nouvelle: appel(nouvelle), lire: appel(lire), jouer: appel(jouer), fermer };
}
