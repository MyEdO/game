/** La barre de l'éditeur de campagne. MyEdO/game#6789 */
import type { ZonesDeLEditeur } from '../../src/hote/editeur/zones';
import type { Bouton } from '../../src/hote/elements';
import { gesteDuBouton, type DessinsDeLHote } from '../kit/elements';
import { esc, picto } from '../kit/kit';
import { medaillon, plaque } from './primitives';
import { segments } from '../kit/saisies';
import { sousTitre } from '../kit/textes';
import { titre } from './primitives';

const ICONES: Readonly<Record<string, string>> = {
  annuler: 'interface/revenir', retablir: 'interface/refaire',
  copier: 'fichier/copier', coller: 'fichier/coller', dupliquer: 'fichier/dupliquer',
  enregistrer: 'fichier/enregistrer', tester: 'interface/jouer',
};

const edition = (b: Bouton) => 'edition' in b.jeu ? b.jeu.edition : undefined;

/** Chaque segment porte le jeu du bouton de document correspondant, y compris les réglages du projet. */
function documents(boutons: Bouton[], d: DessinsDeLHote): string {
  if (!boutons.length) return '';
  const attributs = new Map<string, string>();
  const choix = boutons.map((b) => {
    const geste = edition(b);
    const reglages = geste?.geste === 'document' && geste.document === 'projet';
    const nom = esc(b.libelle);
    attributs.set(b.id, `${gesteDuBouton(b)} aria-label="${nom}"${reglages ? ` data-bulle="${nom}"` : ''}`);
    return [b.id, reglages ? picto(d.icone('interface/reglages'), 16) : nom, b.refus] as const;
  });
  return segments(choix, boutons.find((b) => b.presse)?.id ?? '', (cle) => attributs.get(cle)!);
}

function lot(boutons: Bouton[], d: DessinsDeLHote, groupe: 'historique' | 'presse' | 'fichier'): string {
  if (!boutons.length) return '';
  const plaques = boutons.map((b) => {
    const geste = edition(b)?.geste;
    const nom = esc(b.libelle);
    const icone = b.icone ?? (geste && ICONES[geste]);
    const principal = geste === 'tester';
    const attrs = `${gesteDuBouton(b)} aria-label="${nom}"${principal ? ' data-principal' : ''}`;
    return plaque(nom, attrs, {
      taille: 'petite', icone: icone ? d.icone(icone) : undefined, armee: principal && !b.refus,
      fermee: b.refus !== null, titre: esc(b.refus ?? b.detail ?? b.libelle),
    });
  });
  return `<div class="lot-de-gestes ${groupe}-edition">${plaques.join('')}</div>`;
}

export function barreDEdition(zones: Partial<ZonesDeLEditeur>, d: DessinsDeLHote): string {
  const fichier = zones['editeur.fichier'] ?? [];
  const historique = zones['editeur.historique'] ?? [];
  const presse = zones['editeur.presse'] ?? [];
  const ligne = zones['editeur.titre']?.[0];
  if (!ligne && !fichier.length && !historique.length && !presse.length) return '';
  const projet = esc(ligne?.detail ?? ligne?.texte ?? '');
  const entete = `${medaillon(d.icone('interface/editer'), { inerte: true })}<div class="projet-edite"${ligne ? ` data-element="ligne" data-id="${esc(ligne.id)}"` : ''} data-bulle="${projet}">
    ${titre({ texte: 'Éditeur de campagne', cle: 'titre', ecran: true })}${sousTitre({ texte: projet })}</div>`;
  const estDocument = (b: Bouton) => edition(b)?.geste === 'document';
  return `<div class="barre-d-edition">${entete}${documents(fichier.filter(estDocument), d)}<div class="espace"></div>
    ${lot(historique, d, 'historique')}${lot(presse, d, 'presse')}${lot(fichier.filter((b) => !estDocument(b)), d, 'fichier')}</div>`;
}
