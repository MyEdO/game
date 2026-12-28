import {
  type Catalogue,
  type GesteDEdition,
  type ProjectDoc,
  type SessionDEdition,
  aretesDeLaCouche,
  coquesDeLaScene,
  cotesDeMarchesDeLaCouche,
  editer,
  essaiDeLaScene,
  ouvrirLEdition,
  paquetDuJeu,
  projetDuDepot,
  projetEdite,
  retraitDuMonde,
  texteAEnregistrer,
  volumeDuMonde,
  vueDeLaScene,
} from '../../../../src/noyau';
import { ErreurDeGeste, valider } from '../../../../src/hote/partie';
import { entreeDe, manifesteServi } from '../entrees';
import { calquesGardes, suiteDesCalques } from '../../../../src/hote/editeur/calques';
import { type MethodesDuPont, catalogueDuPont } from '../etat';
import { gesteDuJeuDeLEdition, surcoucheDeLEdition } from '../../../../src/hote/editeur/gestes';
import { decorsDePrise, decorsServis, memeSelection, selectionDe } from '../decors';
import { zonesDeLEditeur } from '../../../../src/hote/editeur/vues';
import { manifesteDe, publierLeMonde } from '../monde';
import { coquesServies } from '../corps';

/** Le projet de la campagne `id` que porte `texte`, le texte que le dépôt sert (`servir.mjs`, `depot/<id>`) : du JSON,
 *  que la porte prouve sous le catalogue `cat` (`projetDuDepot`), de cet `id`. */
function projetServi(id: string, texte: unknown, cat: Catalogue): ProjectDoc {
  valider(typeof texte === 'string', 'editer : projet, le texte du projet que sert le dépôt');
  let lu: unknown;
  try {
    lu = JSON.parse(texte as string);
  } catch {
    throw new ErreurDeGeste('validation', 'editer : projet, JSON illisible');
  }
  const passe = projetDuDepot(lu, cat);
  if (!passe.ok) throw new ErreurDeGeste('validation', `editer : ${passe.refus}`);
  valider(passe.valeur.id === id, `editer : projet, le projet ${passe.valeur.id} au lieu de ${id}`);
  return passe.valeur;
}

/** La méthode de l'éditeur de carte. */
export const METHODES_DE_L_EDITEUR = {
  /**
   * `{ ouvrir, projet?, calques?, manifeste? }` : l'id d'une campagne que le jeu remet à `creerPont`, le texte de
   * son projet que sert le dépôt, celui des calques que l'hôte garde, et celui de l'index des chapitres du
   * `Source/` que sert le poste ; ou `{ edition }` : un geste d'édition (`GesteDEdition`,
   * `src/noyau/edition/session.ts`), un geste du pointeur sur le plan du document ouvert (la case et le point de la
   * scène ; sur la carte du monde, le point du cadre du plan `editeur.carte` multiplié par ses `unites`, sa
   * case la partie entière), l'issue d'un enregistrement, d'un chargement de planche ou
   * de celui du chapitre attendu (refusée en `validation` hors d'une attente, ou d'un autre chapitre), ou celui que
   * porte un bouton des zones de l'éditeur, un qui l'offre sans refus d'abord ; ou `{ type: 'nommer' | 'identifier' |
   * 'decrire' | 'drapeau', args }` : le formulaire de l'inspecteur
   * qui nomme la sélection ou la scène, `args` le nom saisi ou rien, qui change l'identifiant de la zone d'effet
   * sélectionnée, `args` l'identifiant saisi, ou celui d'un élément du porteur sélectionné (l'action d'un décor, le
   * nœud d'un dialogue), `args` l'élément puis l'identifiant saisi, ou celui de la réponse d'un nœud, `args` le nœud,
   * la réponse puis l'identifiant saisi, qui décrit la scène, `args` la description ou rien, ou qui ajoute un
   * drapeau de départ, `args` son nom ; ou `{ type: 'valeur', args: [porteur, chemin, valeur?] }` : un formulaire
   * tiré du schéma, ses deux saisies posées égales en profondeur à celles d'un formulaire des zones, `valeur` absente
   * pour retirer le champ, ou, d'un retrait déclaré de son porteur, l'objet ou l'élément entier (section « Éditeur »)
   *
   * @returns `{ vue: { zones, couche }, surcouche, calque, monde?, retrait?, aretes?, cotesDeMarches?, coques?,
   * decors?, depot?, essai?, planche?, chapitre?, memoire? }` (section « Éditeur »), `chapitre` le `{ book, ch }` du
   * chapitre que la session se met à attendre, que l'hôte charge (`GET source/<book>/<ch>.md`) puis rend en `{ edition: { geste: 'chapitre', book,
   * ch, texte } }` ; un bouton refusé se refuse en `regle`, avec sa raison (supprimer une rencontre que lance une
   * embuscade de route de la carte du monde), comme un formulaire refusé et un enregistrement que la porte refuse ;
   * nommer une rencontre que lance une embuscade de route la renomme aussi à cette embuscade ; ouvrir la carte du
   * monde du menu Fichier (`{ geste: 'document' }`) la crée vide au projet qui n'en a pas ; nommer une entrée du
   * narratif, ou identifier sa sous-entrée, le nœud d'un dialogue ou la réponse d'un nœud, d'un identifiant vide ou
   * déjà porté se refuse en `regle`, avec sa raison
   * (`refusDuRenommage`), et le renommage retenu se propage aux scènes et à la carte, sur un seul cran ; changer la forme
   * d'un état du narratif (`{ geste: 'forme', kind }`) qu'une référence désigne ou qui porte une identité se refuse en
   * `regle`, avec sa raison (`refusDeForme`) ; la carte ouverte, le
   * pointeur la sélectionne, glisse un lieu, en pose un à l'outil Lieu et tire une route à l'outil Chemin, et les zones
   * propres à la scène se vident ; le plan d'un lieu ouvert (`lieu/plan`), le pointeur y désigne, glisse et épingle
   * ses points d'intérêt au point du cadre de ce plan, aux mêmes unités
   */
  editer(pont, json) {
    const e = entreeDe('editer', json, (e) => ('ouvrir' in e ? ['ouvrir', 'projet', 'calques', 'manifeste'] : 'type' in e ? ['type', 'args'] : ['edition']));
    const avant = 'ouvrir' in e ? null : pont.edition?.session ?? null;
    let session: SessionDEdition;
    let depot: { id: string; texte: string } | null = null;
    if ('ouvrir' in e) {
      const campagne = pont.contenu.campagnes.find((c) => c.id === e.ouvrir);
      valider(campagne !== undefined, `editer : ouvrir, l’id d’une campagne du jeu (${pont.contenu.campagnes.map((c) => c.id).join(', ')})`);
      valider(e.calques === undefined || typeof e.calques === 'string', 'editer : calques, le texte des calques que l’hôte garde');
      const gardes = e.calques === undefined ? undefined : calquesGardes(e.calques as string);
      const manifeste = e.manifeste === undefined ? null : manifesteServi(e.manifeste);
      const servis = { gardes, manifeste, entreesDeFiche: pont.entreesServies, tester: true };
      const catalogue = catalogueDuPont(pont);
      session = e.projet === undefined ? ouvrirLEdition(paquetDuJeu(campagne!), { ...servis, duDepot: false }, catalogue) : ouvrirLEdition(projetServi(campagne!.id, e.projet, catalogue), { ...servis, duDepot: true }, catalogue);
    } else {
      valider(pont.edition !== null, 'editer : aucune carte ouverte, editer { ouvrir } d’abord');
      const s = pont.edition!.session;
      const geste = gesteDuJeuDeLEdition(s, e);
      if (geste.geste === 'enregistrer') {
        const passe = texteAEnregistrer(s);
        if (!passe.ok) throw new ErreurDeGeste('regle', passe.refus);
        depot = { id: projetEdite(s).id, texte: passe.valeur };
      }
      if (geste.geste === 'tester') {
        const lance = essaiDeLaScene(s);
        if (!lance.ok) throw new ErreurDeGeste('regle', lance.refus);
        pont.essai = lance.valeur;
      }
      session = editer(s, geste);
    }
    const vue = vueDeLaScene(session);
    const publiee = pont.mondesPublies.edition;
    const selection = session.geste === null ? selectionDe(pont, vue, session.catalogue) : null;
    const neuf = selection && (!pont.edition || !publiee || 'ouvrir' in e || vue !== publiee.scene
      || session.z !== pont.edition.coucheRendue || session.catalogue !== publiee.catalogue || !memeSelection(publiee.selection, selection));
    pont.edition = { session, coucheRendue: neuf ? session.z : pont.edition!.coucheRendue };
    const attendu = session.source.chapitreEnAttente;
    const demande = attendu && (attendu.book !== avant?.source.chapitreEnAttente?.book || attendu.ch !== avant.source.chapitreEnAttente.ch) ? attendu : null;
    return {
      vue: { zones: zonesDeLEditeur(session), couche: session.z },
      surcouche: surcoucheDeLEdition(session),
      ...suiteDesCalques(avant, session),
      ...(neuf ? {
        monde: manifesteDe(volumeDuMonde(vue, decorsDePrise(pont, selection), session.catalogue), publierLeMonde(pont, 'edition', vue, selection, session.catalogue)),
        retrait: retraitDuMonde(vue, session.z, undefined, session.catalogue),
        aretes: aretesDeLaCouche(vue, session.z, session.catalogue),
        cotesDeMarches: cotesDeMarchesDeLaCouche(vue, session.z, session.catalogue),
        coques: coquesServies(pont, vue, coquesDeLaScene(vue, session.catalogue)),
        decors: decorsServis(vue, selection, null, session.catalogue),
      } : {}),
      ...(depot ? { depot } : {}),
      ...('edition' in e && (e.edition as GesteDEdition).geste === 'tester' ? { essai: true } : {}),
      ...(demande ? { chapitre: demande } : {}),
    };
  },
} satisfies MethodesDuPont;
