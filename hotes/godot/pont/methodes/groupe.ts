import { type MethodesDuPont, demarree } from '../etat';
import { entreeDe } from '../entrees';
import { estObjet } from '../../../../src/lib/objet.mjs';
import { DESIGNATIONS, enTeteDuPorteur, herosDuRosterOfferts, porteurEnVue } from '../../../../src/noyau';
import { ErreurDeGeste, valider } from '../../../../src/hote/partie';
import { t } from '../../../../src/i18n';
import { zonesDeLaFiche } from '../../../../src/hote/fiche';
import { panneauApres } from '../../../../src/hote/jouerLeJeu';
import { hoteDe, relireLeRoster, suite } from '../tenue';
import { boutonDeLaCreation } from '../../../../src/hote/creation';
import { vueDe } from '../vue';
import type { GesteDuRoster } from '../../../../src/hote/elements';
import { boutonDuRoster } from '../../../../src/hote/groupe';
import { fichierDuHeros, importerAuRoster, retirerDuRoster, rosterAMontrer } from '../../../../src/hote/roster';
import { garanti } from '../../../../src/lib/garanti';
import { envoyerLIntention } from '../../../../src/hote/geste';

/**
 * @contrat Méthodes
 * La fiche est un état du pont, jamais de la partie : aucun verbe ne l'ouvre ni ne la ferme. Elle reste ouverte, à sa
 * possession choisie, tant qu'aucun `fiche` ne la change, la partie avançant. Sans son porteur ou si celui-ci
 * est hors de vue, ses zones sont vides. Les gestes d'une possession sont des verbes de la partie, joués par
 * `jouer` ; une possession donnée ou consommée quitte la fiche.
 */
/**
 * @contrat Méthodes
 * La création d'un héros est à la partie (`Jeu.creation`, #6048 : le brouillon en cours, une création à la fois, que
 * seul le siège qui l'ouvre joue) ; sa page ouverte est un état du pont (`CreationOuverte`). `{ geste: 'ouvrir' }`
 * l'ouvre sur le prochain brouillon de la partie (`ouvrirLaCreation`), à engager au roster sous un id de l'entropie
 * du pont, ou reprend celle que le siège a en cours, à sa première page, montrée quand la création arrive (chez un
 * invité, l'ouverture part à l'hôte), et ferme la fiche (`PanneauDeLHote`, `src/hote/elements.ts` : la fiche ou la
 * création, une seule à la fois) ; refusée avec sa raison quand un autre siège crée ou que le groupe n'accueille
 * aucun héros nouveau (`refusDOuvrirLaCreation`). `{ geste: 'ouvrir', args: [heroId] }`, « Modifier » sur la carte du
 * héros (`groupe.heros`), l'ouvre sur ce héros, au brouillon exact de son entrée de roster, sinon à celui que son héros
 * rend (`draftFromHero`), à engager en sa place sous cette entrée ; refusée quand une création est en cours, que le
 * héros est d'un autre siège ou que la partie est en cours. Un appel dont le noyau émet `heros_a_creer` (l'Effet de scène `openCharacterCreator`) l'ouvre de même,
 * sauf si une création est déjà montrée ou en cours chez un autre siège ; ouvrir la fiche ne l'abandonne pas. Chaque
 * geste se joue tel qu'un bouton de l'écran l'offre (égal en profondeur), et ce bouton refusé se refuse avec sa
 * raison : `{ geste: 'page' }` va à une page (`pagesDeCreation`), la suivante tant que la page ouverte ne se quitte
 * pas (`refusDeLaPage`) ; un geste du brouillon (`GesteDuBrouillon`, surface du noyau) le change par la fenêtre de la
 * création (`fenetreChoisir('creation', 'jouer', cle)`), chaque tirage par la porte des jets, son résultat dit
 * seulement après le geste ; `{ geste: 'engager' }`, à la dernière page, écrit l'entrée du héros au
 * roster du jeu (`engagerLeHeros`, `src/hote/roster.ts`), puis l'engage au groupe (`fenetreValider('creation')`), où
 * le noyau bâtit le héros et crédite sa Richesse de départ, et ferme la création ; `null` l'abandonne
 * (`fenetreFermer('creation')`).
 */
/**
 * @contrat Méthodes
 * Le roster du jeu, les héros que le joueur y a créés, vit dans le stockage du pont sous l'id du jeu, traverse ses
 * parties et se lit sous le catalogue de la partie ; un jeu ne voit jamais le roster d'un autre. Tant
 * que le groupe de la partie se compose, le pont le montre (zones `groupe.roster` et `groupe.avis`), relu du
 * stockage à l'ouverture de la partie et après chaque geste qui l'écrit ; ce que son chargement retire se dit
 * jusqu'au lancement. En partie, le héros du roster que le noyau persiste (`persisterLeHeros`) y est mis à jour.
 */
/** Les méthodes du groupe que l'écran compose : la fiche ouverte, la création d'un héros, le roster du jeu. */
export const METHODES_DU_GROUPE = {
  /**
   * `{ fiche }` : la fiche que l'écran montre, `{ porteur, objet?, nombre? }` (l'id d'un porteur à fiche, `enTeteDuPorteur`,
   * en vue : un héros du groupe, sa bête, un combattant de la bataille ou un PNJ connu de la scène en exploration, hors
   * engins de siège, et la chose ouverte au volet, l'`objet` que porte le geste de sa puce ou de son bouton : une possession, une Faveur, un bien, une
   * Compétence, un Talent, un sort, une case du profil, une couche d'armure, la carrière ; `nombre`, les unités de la
   * possession que son bouton « Combien » retient), ou `null` pour la fermer.
   * Le noyau donne le même statbloc (`zonesDeLaFiche`).
   *
   * @returns une `Suite` : la vue, la fiche posée ; la partie n'est pas touchée
   */
  fiche(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('fiche', json, ['fiche']);
    const f = e.fiche as Record<string, unknown> | null | undefined;
    const etat = o.partie.etat();
    const porteur = estObjet(f) && typeof f.porteur === 'string' && enTeteDuPorteur(etat, f.porteur) ? f.porteur : null;
    valider(porteur === null || porteurEnVue(etat, porteur), `fiche : porteur, ${t('vision.ficheHorsDeVue')}`);
    if (f !== null && (porteur === null || !Object.keys(f!).every((k) => k === 'porteur' || k === 'objet' || k === 'nombre'))) {
      const { IdDeCombattant, IdDePossession, IdDEntiteDeScene } = DESIGNATIONS;
      const porteurs = [...new Set([IdDeCombattant, IdDePossession, IdDEntiteDeScene].flatMap((d) => d.lire(etat)))].filter((id) => enTeteDuPorteur(etat, id) && porteurEnVue(etat, id));
      throw new ErreurDeGeste('validation', `fiche : fiche, null ou { porteur, objet?, nombre? } : l’id d’un porteur à fiche (${porteurs.join(', ')})`);
    }
    const fiche = f ? { porteur: f.porteur as string, ...(f.objet === undefined ? {} : { objet: f.objet as string }), ...(f.nombre === undefined ? {} : { nombre: f.nombre as number }) } : null;
    valider(fiche?.nombre === undefined || (Number.isInteger(fiche.nombre) && fiche.nombre > 0), 'fiche : nombre, un entier d’au moins 1');
    valider(fiche?.objet === undefined || zonesDeLaFiche(etat, fiche)['fiche.objet'].length > 0, 'fiche : objet, une chose que la fiche ouvre (le jeu de sa puce ou de son bouton)');
    o.panneau = panneauApres(o, { fiche }, o.panneau, hoteDe(pont, o));
    return suite(pont, o);
  },
  /**
   * `{ creation }` : un geste de la création d'un héros (`GesteDeLaCreation`, `src/hote/elements.ts`), celui que
   * porte un bouton de l'écran, ou `null` pour l'abandonner
   *
   * @returns une `Suite` : la page posée ; l'ouverture, un geste du brouillon et l'abandon joués sur la création en
   * cours de la partie ; à l'engagement, celle de la validation qui engage le brouillon au groupe, où le noyau bâtit
   * le héros, son entrée écrite au roster
   */
  creation(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('creation', json, ['creation']);
    const b = boutonDeLaCreation(vueDe(pont, o).zones, e.creation);
    valider(b, 'creation : creation, un geste de la création que l’écran offre (`{ creation }` d’un bouton des zones groupe.gestes, groupe.heros et creation.*)');
    if (b!.refus) throw new ErreurDeGeste('regle', b!.refus);
    const g = b!.jeu.creation;
    o.panneau = panneauApres(o, { creation: g }, o.panneau, hoteDe(pont, o));
    return suite(pont, g?.geste === 'engager' ? relireLeRoster(pont, o) : o);
  },
  /**
   * `{ roster }` : un geste sur le roster du jeu (`GesteDuRoster`, `src/hote/elements.ts`), celui que porte un
   * bouton des zones `groupe.roster` et `groupe.import`, ou `{ importe }`, le texte du fichier que le joueur a choisi
   * (`null` s'il renonce), tant que l'écran offre l'import
   *
   * @returns une `Suite` : `{ recruter }`, celle de l'intention qui recrute au groupe le héros de l'entrée, que le
   * noyau rebâtit de son brouillon sous l'id que le roster garde ; les autres, la partie n'étant pas touchée.
   * `{ retirer }` : l'entrée retirée du roster. `{ exporter }` : la suite porte `fichier: { nom, texte }`, le
   * fichier d'export du héros, que l'hôte remet au joueur. `{ importer }` : la suite porte `choix: true`, l'hôte
   * fait choisir un fichier au joueur et en rend le texte par `{ importe }`.
   * `{ importe }` : le héros du fichier entre au roster, en place de l'entrée du même héros ; un fichier refusé, ou
   * ce que le jeu ne connaît plus et retire du héros, se dit en `groupe.avis`. Un bouton refusé se refuse avec sa
   * raison.
   */
  roster(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('roster', json, ['roster']);
    const zones = vueDe(pont, o).zones;
    const g = e.roster as GesteDuRoster;
    if (estObjet(g) && 'importe' in g) {
      valider((g.importe === null || typeof g.importe === 'string') && Object.keys(g).length === 1 && boutonDuRoster(zones, { importer: true }), 'roster : importe, le texte du fichier choisi ou null, tant que l’écran offre l’import');
      if (g.importe === null) return suite(pont, o);
      const cat = o.partie.etat().catalogue;
      const importe = importerAuRoster(pont.rosterDuJeu, cat, g.importe);
      o.roster = rosterAMontrer(pont.rosterDuJeu, cat, 'refus' in importe ? importe.refus : importe.avis);
      return suite(pont, o);
    }
    const b = boutonDuRoster(zones, g);
    valider(b, 'roster : roster, un geste du roster que l’écran offre (`{ roster }` d’un bouton des zones groupe.roster et groupe.import)');
    if (b!.refus) throw new ErreurDeGeste('regle', b!.refus);
    if ('importer' in g) return { ...suite(pont, o), choix: true };
    if ('exporter' in g) {
      const fichier = garanti(fichierDuHeros(pont.rosterDuJeu, o.partie.etat().catalogue, g.exporter), g.exporter, 'héros du roster');
      return { ...suite(pont, o), fichier };
    }
    if ('retirer' in g) {
      retirerDuRoster(pont.rosterDuJeu, o.partie.etat().catalogue, g.retirer);
      return suite(pont, relireLeRoster(pont, o));
    }
    const offert = garanti(herosDuRosterOfferts(o.partie.etat(), o.roster.heros).find((h) => h.id === g.recruter), g.recruter, 'héros du roster');
    envoyerLIntention(o.partie, offert.recrutement);
    o.pas++;
    return suite(pont, o);
  },
} satisfies MethodesDuPont;
