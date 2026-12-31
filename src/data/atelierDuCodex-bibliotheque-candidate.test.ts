/**
 * Le Compendium décide une écriture sur une bibliothèque CANDIDATE en valeur (#5070, #5081) : une entrée créée, puis une
 * seconde qui la référence jugée sous le catalogue de la première, sans `npm run gen` et sans
 * rien poser ; la bibliothèque reçue garde son identité et son contenu, la base vivante reste intacte ; un id mort est
 * refusé.
 */
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { enregistrerEntree, supprimerEntree } from './atelierDuCodex';
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { bibliothequeDe, collectionDuCatalogue, composer, entreeDe, type Catalogue } from './schemas/catalogue/catalogue';
import { composerLaComposition } from './schemas/catalogue/composition';

const GROUPE = 'groupe-de-la-bibliotheque-candidate';
const DIEU = 'dieu-de-la-bibliotheque-candidate';
const MORT = 'id-mort-de-la-bibliotheque-candidate';

/** Un dieu neuf qui accorde le groupe `groupe`, sur la forme du premier dieu de `cat`. */
const dieu = (groupe: string, cat: Catalogue) => ({ ...collectionDuCatalogue('gods', cat)[0], id: DIEU, label: 'Dieu de la bibliothèque candidate', grantGroups: [groupe] });

/** La bibliothèque candidate de l'issue `issue`, refusée sinon. */
function candidate(issue: ReturnType<typeof enregistrerEntree>): Readonly<Record<string, unknown>> {
  if (!issue.ok) throw new Error(issue.erreurs.join('\n'));
  return issue.bibliotheque;
}

describe('Compendium — la bibliothèque candidate juge la mutation', () => {
  it('bib0 → bib1 → bib2 : la seconde entrée référence la première, bib0 et la base vivante restent intactes', () => {
    const cat0 = composer(BIBLIOTHEQUE, { regles: {} });
    const bib0 = bibliothequeDe(cat0);
    const groupesAvant = bib0['groups.json'];
    const bib1 = candidate(enregistrerEntree('groups', { id: GROUPE, type: 'groups', label: 'Groupe de la bibliothèque candidate' }, -1, [], cat0));
    const cat1 = composer(bib1, { regles: {} });
    const bib2 = candidate(enregistrerEntree('gods', dieu(GROUPE, cat1), -1, [], cat1));
    const cat2 = composer(bib2, { regles: {} });
    expect(entreeDe('groups', GROUPE, cat2)?.id).toBe(GROUPE);
    expect(entreeDe('gods', DIEU, cat2)?.grantGroups).toEqual([GROUPE]);
    expect(bibliothequeDe(cat0)).toBe(bib0);
    expect(bib0['groups.json']).toBe(groupesAvant);
    expect(entreeDe('groups', GROUPE, cat0)).toBeUndefined();
    expect(collectionDuCatalogue('groups', catalogueDuProcessus()).some((g) => (g.id as string) === GROUPE)).toBe(false);
    expect(collectionDuCatalogue('gods', catalogueDuProcessus()).some((g) => (g.id as string) === DIEU)).toBe(false);
  });

  it('une entrée qui désigne l’id que sa propre écriture introduit se juge sous le catalogue de la candidate', () => {
    const cat = composer(BIBLIOTHEQUE, { regles: {} });
    const r = enregistrerEntree('groups', { id: GROUPE, type: 'groups', label: 'Groupe qui se retranche', exceptGroups: [GROUPE] }, -1, [], cat);
    expect(r.ok ? [] : r.erreurs).toEqual([]);
  });

  it('une entrée qui référence un id mort est refusée', () => {
    const cat = composer(BIBLIOTHEQUE, { regles: {} });
    const r = enregistrerEntree('gods', dieu(MORT, cat), -1, [], cat);
    expect(r.ok ? '' : r.erreurs.join('\n')).toContain(MORT);
  });

  it('une suppression qui laisse une modification de la composition sans entrée est refusée, nommée', () => {
    const bib = candidate(enregistrerEntree('groups', { id: GROUPE, type: 'groups', label: 'Groupe modifié' }, -1, [], composer(BIBLIOTHEQUE, { regles: {} })));
    const composee = composerLaComposition(bib, { regles: {}, modifications: { groups: { [GROUPE]: { label: 'Groupe renommé' } } } });
    if (!composee.ok) throw new Error(JSON.stringify(composee.refus));
    expect(entreeDe('groups', GROUPE, composee.catalogue)?.label).toBe('Groupe renommé');
    const rang = (bib['groups.json'] as readonly { id: string }[]).findIndex((g) => g.id === GROUPE);
    const r = supprimerEntree('groups', rang, [], composee.catalogue);
    expect(r.ok ? [] : r.erreurs).toEqual([`modification orpheline : aucune entrée « ${GROUPE} » dans groups`]);
  });
});
