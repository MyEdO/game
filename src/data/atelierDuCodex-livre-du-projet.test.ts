/** L'atelier sous le livre d'un projet (MyEdO/game#5218) : ses entrées se créent, se modifient et se suppriment au livre,
 *  jugées par la composition, dont les modifications sont gardées ; la base et sa bibliothèque ne changent pas. */
import { describe, expect, it } from 'vitest';
import { enregistrerEntree, supprimerEntree, type Enregistrement } from './atelierDuCodex';
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { bibliothequeDe, documentsDe, entreeDe, type Catalogue } from './schemas/catalogue/catalogue';
import { composerLaComposition, type Livre } from './schemas/catalogue/composition';
import { entreesDeLaCategorie } from './schemas/catalogue/atelier';

const GROUPE = { id: 'groupe-du-livre', type: 'groups', label: 'Groupe du livre' };
const AUTRE = { ...GROUPE, id: 'autre-groupe-du-livre', label: 'Autre groupe du livre' };
const DIEU = { ...entreesDeLaCategorie('gods', BIBLIOTHEQUE)[0], id: 'dieu-du-livre', label: 'Dieu du livre', grantGroups: [GROUPE.id] };
const PREMIER = entreesDeLaCategorie('groups', BIBLIOTHEQUE)[0].id as string;
const MODIFICATIONS = { groups: { [PREMIER]: { label: 'Renommé par le projet' } } };

/** Le catalogue de la base sous le livre `livre` et `MODIFICATIONS`. */
function sousLeLivre(livre: Livre): Catalogue {
  const composee = composerLaComposition(BIBLIOTHEQUE, { regles: {}, modifications: MODIFICATIONS, livre });
  if (!composee.ok) throw new Error(JSON.stringify(composee.refus));
  return composee.catalogue;
}
const rangDe = (categorie: string, id: string, cat: Catalogue) => entreesDeLaCategorie(categorie, documentsDe(cat)).findIndex((e) => e.id === id);
/** Ce que l'issue `issue` écrit : son fichier et son document ; ses refus sinon. */
const ecrit = (issue: Enregistrement) => (issue.ok ? [issue.fichier, JSON.parse(issue.texte)] : issue.erreurs);

describe('atelier du Codex — le livre d’un projet', () => {
  it('sous un livre vide, une entrée neuve s’y écrit, et la bibliothèque reste celle de la base', () => {
    const cat = sousLeLivre({});
    const issue = enregistrerEntree('groups', GROUPE, -1, [], cat);
    expect(ecrit(issue)).toEqual(['composition.json', { modifications: MODIFICATIONS, livre: { 'groups.json': [GROUPE] } }]);
    if (!issue.ok) return;
    expect(JSON.parse(issue.avant)).toEqual({ modifications: MODIFICATIONS, livre: {} });
    expect(issue.bibliotheque).toBe(bibliothequeDe(cat));
    expect(entreeDe('groups', GROUPE.id as never, sousLeLivre(issue.livre!))?.label).toBe(GROUPE.label);
  }, 60_000);

  it('une entrée du livre se modifie et se supprime à son rang ; la dernière emporte son fichier', () => {
    const cat = sousLeLivre({ 'groups.json': [GROUPE, AUTRE] });
    const modifiee = { ...AUTRE, label: 'Relu' };
    expect(ecrit(enregistrerEntree('groups', modifiee, rangDe('groups', AUTRE.id, cat), [], cat)))
      .toEqual(['composition.json', { modifications: MODIFICATIONS, livre: { 'groups.json': [GROUPE, modifiee] } }]);
    const seule = supprimerEntree('groups', rangDe('groups', GROUPE.id, cat), [], cat);
    expect(ecrit(seule)).toEqual(['composition.json', { modifications: MODIFICATIONS, livre: { 'groups.json': [AUTRE] } }]);
    if (!seule.ok) return;
    const reste = sousLeLivre(seule.livre!);
    expect(ecrit(supprimerEntree('groups', rangDe('groups', AUTRE.id, reste), [], reste))).toEqual(['composition.json', { modifications: MODIFICATIONS, livre: {} }]);
  }, 60_000);

  it('une entrée du livre qu’une autre du livre désigne ne se supprime pas, et une référence morte se refuse', () => {
    const cat = sousLeLivre({ 'groups.json': [GROUPE], 'gods.json': [DIEU] });
    expect(ecrit(supprimerEntree('groups', rangDe('groups', GROUPE.id, cat), [], cat)).join('\n')).toContain(DIEU.id);
    expect(ecrit(enregistrerEntree('gods', { ...DIEU, grantGroups: ['groupe-mort'] }, rangDe('gods', DIEU.id, cat), [], cat)).join('\n')).toContain('groupe-mort');
  }, 60_000);

  it('une entrée de la base ne s’écrit pas au livre', () => {
    const cat = sousLeLivre({});
    const base = entreesDeLaCategorie('groups', documentsDe(cat))[0];
    expect(ecrit(enregistrerEntree('groups', base, 0, [], cat))).toEqual([expect.stringContaining('de la base')]);
  }, 60_000);
});
