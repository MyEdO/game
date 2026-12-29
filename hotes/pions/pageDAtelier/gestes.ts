/** Le geste de la page, mené au projet ou à ce qui le joue. */
import type { SaisieDAtelier } from '../gestesDAtelier';
import type { LieuDAtelier, SorteDeCreation } from '../vueDAtelier';
import { reglageDuTheme, choisirLeTheme, CHOISIR_LE_THEME } from '../page';
import type { Vue, PageOuverte, Onglet } from './tenue';
import { afficher, dire, dessiner, montrerLeDialogue, fermerLeDialogue } from './vue';
import { telecharger, sortie } from './sorties';
import { creer } from './creations';
import { menerLesRencontres } from './rencontres';

/** La vue où mène chaque geste. */
const VUE_DU_GESTE: Record<string, Vue> = {
  liste: 'liste', garderLaTroupe: 'liste', quelPnj: 'fiche', auHasard: 'fiche', unAutre: 'fiche', ouvrir: 'fiche', terminer: 'fiche', modifier: 'reglages', partirDeRien: 'reglages',
};

/** Montre le lieu où une lecture a fait entrer quelque chose ; refusée, elle laisse la page où elle est. */
export function montrerLaLecture(p: PageOuverte, entree: LieuDAtelier | undefined): void {
  p.lieu = entree ?? p.lieu;
  if (entree) p.dialogueOuvert = undefined;
  if (entree === 'personnages') p.vueOuverte = 'liste';
  afficher(p);
}

/** Joue `suite` sur ce qu'un geste rend une fois son module chargé ; un module qui ne se charge pas se dit. */
export const charger = <T>(p: PageOuverte, rendu: Promise<T>, suite: (rendu: T) => void): Promise<void> =>
  rendu.then(suite, (err: Error) => dire(p, `Ce geste ne se charge pas : ${err.message}`));

/** Joue le geste `action` de la page ou d'un de ses dialogues. */
export function jouerUnGeste(p: PageOuverte, action: string, saisie: SaisieDAtelier): void {
  switch (action) {
    case 'exporterTout': return telecharger(p.projet.exporter('tout'), (texte) => dire(p, texte));
    case 'exporterLaSelection': return telecharger(p.projet.exporter('selection'), (texte) => dire(p, texte));
    case 'exporterLaFiche': return telecharger(p.projet.exporter('fiche'), (texte) => dire(p, texte));
    case 'exporterPourFoundry': return void charger(p, p.projet.exporterPourFoundry(), (fichier) => {
      if (!fichier) return dire(p, 'La fiche comporte des erreurs. Corrigez-la avant de l’exporter.');
      telecharger(fichier, (texte) => dire(p, texte), 'json', 'Fichier téléchargé : dans Foundry, créez un acteur PNJ, puis clic droit et Importer les données.');
    });
    case CHOISIR_LE_THEME:
      choisirLeTheme(saisie.k!);
      dessiner(p);
      return montrerLeDialogue(p);
    case 'fichiersEtTheme':
      p.dialogueOuvert = () => ({ sorte: 'fichiers', vide: !p.projet.donnees().personnages && !p.projet.donnees().rencontres, theme: reglageDuTheme() });
      return montrerLeDialogue(p);
    case 'sortirLaFiche':
      p.dialogueOuvert = () => ({ sorte: 'sortie', encadre: p.projet.fiches(false)[0], options: p.projet.options() });
      return montrerLeDialogue(p);
    case 'creer': return creer(p, saisie.k as SorteDeCreation);
    case 'recreer': return creer(p, saisie.k as SorteDeCreation, true);
    case 'imprimer': return sortie(p, false, 'imprimer');
    case 'imprimerLaSelection': return sortie(p, true, 'imprimer');
    case 'copierLaSelection': return sortie(p, true, 'copier');
    case 'copier': return sortie(p, false, 'copier');
    case 'supprimer': case 'supprimerLaSelection': {
      const cible = action === 'supprimer' ? 'fiche' : 'selection';
      p.dialogueOuvert = () => ({ sorte: 'supprimer', noms: p.projet.aSupprimer(cible === 'selection'), cible });
      return montrerLeDialogue(p);
    }
    case 'fermerDialogue': return fermerLeDialogue(p);
  }
  if (p.lieu === 'rencontres' || action === 'dansUneRencontre' || p.projet.pageDesRencontres.dialogue()) return menerLesRencontres(p, action, saisie);
  p.projet.saisir(action, saisie);
  p.vueOuverte = VUE_DU_GESTE[action] ?? p.vueOuverte;
  switch (action) {
    case 'lieu': p.lieu = saisie.k as LieuDAtelier; break;
    case 'onglet': p.ongletDesReglages = saisie.k as Onglet; break;
    case 'troupe': p.dialogueOuvert = () => ({ sorte: 'troupe', troupe: p.projet.troupe() }); return montrerLeDialogue(p);
    case 'garderLaTroupe': case 'confirmerSuppression': p.dialogueOuvert = undefined; break;
    case 'troupeNombre': case 'troupeNoms': case 'troupeVaries': return;
  }
  afficher(p);
}
