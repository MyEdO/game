/** Ce qui sort de la page : fichiers, presse-papiers, impression. */
import { ficheEnTexte } from '../../../src/hote/ficheDePnj';
import { enregistrerLeFichier, FICHIER_REFUSE } from '../../kit/fichier';
import { poserLImpression } from '../../kit/pose';
import { ficheSurPapier } from '../ficheDePnj';
import type { FicheDAtelier } from '../vueDAtelier';
import type { PageOuverte } from './tenue';
import { dire, montrerLeDialogue } from './vue';

/** A4 à 7 mm de marge. La v1 passe en paysage au-delà de 60 % de la hauteur utile. */
const LARGEUR_UTILE = 196;
const HAUTEUR_LIMITE = 0.6 * 283;
const FORMATS = { json: 'application/json', txt: 'text/plain;charset=utf-8' } as const;

/** Copie `texte` au presse-papiers, sinon le montre sélectionné. */
function copier(p: PageOuverte, texte: string, ok: string, dire: (texte: string) => void): void {
  const repli = () => {
    p.dialogueOuvert = () => ({ sorte: 'copier', texte });
    montrerLeDialogue(p);
    p.dialogues.querySelector('textarea')?.select();
  };
  if (!navigator.clipboard?.writeText) return repli();
  navigator.clipboard.writeText(texte).then(() => dire(ok), repli);
}
export const telecharger = ({ nom, contenu }: { nom: string; contenu: string }, dire: (texte: string) => void, format: keyof typeof FORMATS = 'json', reussite = 'Fichier téléchargé'): void => {
  void enregistrerLeFichier(`${nom}.${format}`, new Blob([contenu], { type: FORMATS[format] })).then((fait) => dire(fait ? reussite : FICHIER_REFUSE));
};

function preparer(p: PageOuverte, fiches: readonly FicheDAtelier[]): void {
  const articles = poserLImpression(p.impression, fiches.map((f) => ficheSurPapier(f.fiche, f.habillage, f.complements)));
  p.impression.classList.add('a-mesurer');
  const seuil = HAUTEUR_LIMITE * p.impression.offsetWidth / LARGEUR_UTILE;
  const hauts = articles.filter((a) => a.offsetHeight > seuil);
  p.impression.classList.remove('a-mesurer');
  for (const a of hauts) a.classList.add('deux-colonnes');
}

/** Ctrl+P sans passage par le menu imprime la fiche en cours. */
export function brancherImpression(p: PageOuverte, courante: () => readonly FicheDAtelier[]): void {
  addEventListener('beforeprint', () => { if (p.racine.isConnected) preparer(p, p.selection ?? courante()); });
  addEventListener('afterprint', () => {
    p.selection = undefined;
    p.impression.replaceChildren();
  });
}

/** Prépare aussi la sélection pour les navigateurs qui bloquent print(). */
function imprimer(p: PageOuverte, fiches: readonly FicheDAtelier[], inviter: (texte: string) => void): void {
  p.selection = fiches;
  preparer(p, fiches);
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
function copierLesFiches(p: PageOuverte, fiches: readonly FicheDAtelier[], dire: (texte: string) => void): void {
  const texte = fiches.map((f) => ficheEnTexte(f.fiche, f.habillage, f.complements)).join('\n\n');
  const html = fiches.map((f) => ficheSurPapier(f.fiche, f.habillage, f.complements)).join('');
  if (typeof ClipboardItem !== 'function' || !navigator.clipboard?.write) return copier(p, texte, 'Copié en texte : ce navigateur ne copie pas la mise en forme.', dire);
  navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([texte], { type: 'text/plain' }) })])
    .then(() => dire('Copié'), () => copier(p, texte, 'Copié en texte : la mise en forme est refusée par ce navigateur.', dire));
}

export function fiches(p: PageOuverte, choisies: boolean): FicheDAtelier[] {
  const liste = p.projet.fiches(choisies);
  return liste.every((f): f is FicheDAtelier => !('fautes' in f)) ? liste : [];
}

export function sortie(p: PageOuverte, choisies: boolean, format: 'copier' | 'imprimer'): void {
  const liste = fiches(p, choisies);
  if (!liste.length) return dire(p, 'Une fiche comporte des erreurs. Corrigez-la avant de copier ou d’imprimer.');
  if (format === 'copier') return copierLesFiches(p, liste, (texte) => dire(p, texte));
  imprimer(p, liste, (texte) => {
    p.dialogueOuvert = () => ({ sorte: 'imprimer', texte });
    montrerLeDialogue(p);
  });
}
