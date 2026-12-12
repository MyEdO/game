/** Les données d'un onglet de l'atelier. Le projet fournit les valeurs du personnage, l'hôte choisit les blocs
 *  et leur ordre, y compris les deux blocs qui se rafraîchissent après une saisie. MyEdO/game#5236, #5817 */
import * as catalogue from './catalogueDAtelier';
import * as dialogues from './dialoguesDAtelier';
import { ficheDuCatalogue, ficheEnHtml, type FicheDuCatalogue } from './ficheDePnj';
import {
  baseDeCreation, choixDuDieu, entreesDuStatbloc, fautesDeSaisie, identiteDeCreation,
  optionsDeLaFiche, profilDeCreation, variation, type BaseDuPersonnage,
} from './saisieDAtelier';

export type FicheDAtelier = {
  fiche: Parameters<typeof ficheEnHtml>[0];
  habillage: Parameters<typeof ficheEnHtml>[1];
  complements: Parameters<typeof ficheEnHtml>[2];
};
export type EncadreDAtelier = FicheDAtelier | { fautes: string[] };
export type OptionsDAtelier = Parameters<typeof optionsDeLaFiche>[0];
export type DonneesDuCatalogue<K extends keyof typeof catalogue> = Parameters<(typeof catalogue)[K]>;
type Statbloc = Parameters<typeof entreesDuStatbloc>[0];
type Identite = Omit<Parameters<typeof identiteDeCreation>[0], 'peuple'> & { peuple?: DonneesDuCatalogue<'peuple'> };
type Magie = Omit<DonneesDuCatalogue<'magie'>[0], 'champDuDieu'> & { dieu?: Parameters<typeof choixDuDieu>[0] };

export type OngletDAtelier =
  | { onglet: 'base'; profil: BaseDuPersonnage; recapitulatif: (FicheDuCatalogue | undefined)[];
      aides?: DonneesDuCatalogue<'aides'>; gabarits?: DonneesDuCatalogue<'gabarits'> }
  | { onglet: 'identite'; identite: Identite }
  | { onglet: 'caracteristiques'; grille?: DonneesDuCatalogue<'grille'>; variation?: Parameters<typeof variation>;
      espece?: DonneesDuCatalogue<'competencesDEspece'> } & ({ statbloc: Statbloc } | { competences: DonneesDuCatalogue<'competences'> })
  | { onglet: 'talents'; espece?: DonneesDuCatalogue<'talentsDEspece'>; carriere?: DonneesDuCatalogue<'talentsDeCarriere'>;
      mutations: DonneesDuCatalogue<'liste'> } & ({ statbloc: { talents: Statbloc; traits: Statbloc } }
      | { talents: DonneesDuCatalogue<'talents'>; traits?: DonneesDuCatalogue<'traits'> })
  | { onglet: 'equipement'; possessions: DonneesDuCatalogue<'possessions'>; bourse: DonneesDuCatalogue<'bourse'> }
  | { onglet: 'magie'; magie: Magie }
  | { onglet: 'encadre' };

export type DialogueDAtelier =
  | { sorte: 'mesPnj'; selection: Parameters<typeof dialogues.dialogueDesPnj>[0] }
  | { sorte: 'rencontres'; rencontres: Parameters<typeof dialogues.dialogueDesRencontres>[0] }
  | { sorte: 'troupe'; troupe: Parameters<typeof dialogues.dialogueDeTroupe>[0] }
  | { sorte: 'imprimer'; texte: string }
  | { sorte: 'fiche'; fiche?: FicheDuCatalogue };

export const encadreDAtelier = (f: EncadreDAtelier) => 'fautes' in f
  ? fautesDeSaisie(f.fautes) : ficheEnHtml(f.fiche, f.habillage, f.complements);

export function dialogueDAtelier(d?: DialogueDAtelier): string {
  if (!d) return '';
  switch (d.sorte) {
    case 'mesPnj': return dialogues.dialogueDesPnj(d.selection);
    case 'rencontres': return dialogues.dialogueDesRencontres(d.rencontres);
    case 'troupe': return dialogues.dialogueDeTroupe(d.troupe);
    case 'imprimer': return dialogues.dialogueDImpression(d.texte);
    case 'fiche': return dialogues.dialogueDuCodex(d.fiche ? ficheDuCatalogue(d.fiche) : '');
  }
}

export const grilleDAtelier = (g?: DonneesDuCatalogue<'grille'>) => g ? catalogue.grille(...g) : '';
export const competencesDAtelier = (c: DonneesDuCatalogue<'competences'>) => catalogue.competences(...c);

function blocsDeLOnglet(v: OngletDAtelier): string {
  switch (v.onglet) {
    case 'base': return [
      profilDeCreation(v.profil),
      catalogue.recapitulatif(v.recapitulatif.map((f) => f ? ficheDuCatalogue(f) : '')),
      v.aides && catalogue.aides(...v.aides), v.gabarits && catalogue.gabarits(...v.gabarits),
    ].join('');
    case 'identite': return identiteDeCreation({
      ...v.identite, peuple: v.identite.peuple ? catalogue.peuple(...v.identite.peuple) : '',
    });
    case 'caracteristiques': return [
      grilleDAtelier(v.grille), v.variation && variation(...v.variation),
      v.espece && catalogue.competencesDEspece(...v.espece),
      'statbloc' in v ? entreesDuStatbloc(v.statbloc) : competencesDAtelier(v.competences),
    ].join('');
    case 'talents': return [
      'statbloc' in v ? entreesDuStatbloc(v.statbloc.talents) : catalogue.talents(...v.talents),
      v.espece && catalogue.talentsDEspece(...v.espece), v.carriere && catalogue.talentsDeCarriere(...v.carriere),
      'statbloc' in v ? entreesDuStatbloc(v.statbloc.traits) : v.traits && catalogue.traits(...v.traits),
      catalogue.liste(...v.mutations),
    ].join('');
    case 'equipement': return catalogue.possessions(...v.possessions) + catalogue.bourse(...v.bourse);
    case 'magie': return catalogue.magie({ ...v.magie, champDuDieu: v.magie.dieu ? choixDuDieu(v.magie.dieu) : '' });
    case 'encadre': return '';
  }
}

export function saisieDAtelier(v: OngletDAtelier, modes: [string, string, string][], mode: string): string {
  return v.onglet === 'encadre' ? '' : baseDeCreation(modes, mode, blocsDeLOnglet(v));
}
