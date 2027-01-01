import { idsDeTest } from './idsDeTest.testkit';
import { afterEach, describe, expect, it } from 'vitest';
import { itemFromTrappingRef, itemFromTrappingById } from './items/gabarit';
import { itemFromGive } from './items/don';
import { contexteDeNaissanceDObjet } from './items/naissance';
import { inventaireDesDotations, recomputeLoadout } from './items/armesDuPorteur';
import { preparerLesObjetsDuCatalogue } from './items/dotations';
import { apparencesCandidates } from './items/apparence';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { objetDuNarratif } from '../noyau/monde/resolveursDuNarratif';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { applyOps } from './ops';
import { makeRNG } from './dice';
import { giveTrappingSchema } from '../data/schemas/defs-scenes/variantesDEffet';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { dotationDeCatalogueSchema, possessionDeCreatureSchema, trappingRefSchema } from '../data/schemas/grammaire/reference';
import { herosDeNaissance, poserVariantesDeNaissance, restaurerApparencesDeNaissance, varianteDeNaissance } from './apparenceNaissance.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { poserLInventaire } from './items/pose';

const CAT = catalogueDuBanc();

afterEach(restaurerApparencesDeNaissance);

describe('apparence décidée à la naissance', () => {
  it('la naissance et les candidats lisent le même objet de campagne absent du catalogue', () => {
    poserVariantesDeNaissance(varianteDeNaissance({ shape: { id: 'hache' } }));
    const objet = objetDeCampagne({ id: 'hache-de-campagne', shape: { id: 'hache' }, formChoices: ['hache'] }, CAT);
    const resolve = objetDuNarratif({ ...emptyNarratif(), objets: [objet] });
    const instance = itemFromGive({ trappingId: objet.id }, idsDeTest, undefined, resolve, { espece: 'nains' });
    expect(instance.apparence).toBe('naissance-naine');
    expect(apparencesCandidates(instance)).toEqual(['naissance-naine', 'hache']);
  });

  it('une apparence d’auteur de campagne est jugée sur sa définition de campagne', () => {
    const objet = objetDeCampagne({ id: 'hache-de-campagne', shape: { id: 'hache' }, formChoices: ['hache'] }, CAT);
    const resolve = objetDuNarratif({ ...emptyNarratif(), objets: [objet] });
    expect(itemFromGive({ trappingId: objet.id, appearance: { id: 'hache_naine' } }, idsDeTest, undefined, resolve).apparence).toBe('hache_naine');
  });
  it.each([
    { patch: { species: ['nains'] }, contexte: { espece: 'nains' } },
    { patch: { species: undefined, classes: ['guerriers'] }, contexte: { classe: 'guerriers' } },
  ])('correspondance par espèce ou classe : %j', ({ patch, contexte }) => {
    poserVariantesDeNaissance(varianteDeNaissance(patch));
    expect(itemFromTrappingRef({ id: 'arme-simple' }, idsDeTest, undefined, contexte)?.apparence).toBe('naissance-naine');
  });

  it.each(['raffine', 'laid'] as const)('les qualités finales de la ref et du give sont prises en compte : %s', (id) => {
    poserVariantesDeNaissance(varianteDeNaissance({ species: undefined, qualities: [id] }));
    expect(itemFromTrappingRef({ id: 'arme-simple', qualities: [{ id }] }, idsDeTest, undefined, {})?.apparence).toBe('naissance-naine');
    expect(itemFromGive({ trappingId: 'arme-simple', qualities: [id] }, idsDeTest, undefined, undefined, {}).apparence).toBe('naissance-naine');
  });

  it('sans contexte ou sans correspondance, aucune clé ne naît, quel que soit le constructeur', () => {
    poserVariantesDeNaissance(varianteDeNaissance());
    for (const objet of [
      itemFromTrappingById('arme-simple', idsDeTest),
      itemFromTrappingRef({ id: 'arme-simple' }, idsDeTest),
      itemFromGive({ trappingId: 'arme-simple' }, idsDeTest),
      itemFromTrappingById('arme-simple', idsDeTest, undefined, { espece: 'humains-reiklander' }),
    ]) expect(objet).not.toHaveProperty('appearance');
  });

  it('les listes sont alternatives sur un axe, et les axes renseignés sont cumulatifs', () => {
    poserVariantesDeNaissance(varianteDeNaissance({ species: ['humains-reiklander', 'nains'], classes: ['guerriers'] }));
    expect(itemFromTrappingById('arme-simple', idsDeTest, undefined, { espece: 'nains', classe: 'guerriers' })?.apparence).toBe('naissance-naine');
    expect(itemFromTrappingById('arme-simple', idsDeTest, undefined, { espece: 'nains', classe: 'courtisans' })).not.toHaveProperty('appearance');
  });

  it('la spécificité prime, puis l’id tranche sans dépendre de l’ordre du catalogue', () => {
    const simple = varianteDeNaissance({ id: 'a-simple' });
    const z = varianteDeNaissance({ id: 'z-specialisee', classes: ['guerriers'] });
    const a = varianteDeNaissance({ id: 'a-specialisee', classes: ['guerriers'] });
    for (const variantes of [[simple, z, a], [a, z, simple]]) {
      poserVariantesDeNaissance(...variantes);
      expect(itemFromTrappingById('arme-simple', idsDeTest, undefined, { espece: 'nains', classe: 'guerriers' })?.apparence).toBe('a-specialisee');
    }
  });

  it('la naissance ne change pas la forme de départ et ne choisit pas une variante sans étiquette', () => {
    poserVariantesDeNaissance(varianteDeNaissance({ shape: { id: 'hache' } }), varianteDeNaissance({ id: 'sans-etiquette', species: undefined }));
    expect(itemFromTrappingById('arme-simple', idsDeTest, undefined, { espece: 'nains' })).not.toHaveProperty('appearance');
  });

  it('une décision d’auteur prime le contexte, même en son absence', () => {
    poserVariantesDeNaissance(varianteDeNaissance(), varianteDeNaissance({ id: 'auteur', species: ['humains-reiklander'] }));
    const ref = parserSousCatalogue(dotationDeCatalogueSchema, {
      id: 'arme-simple', appearance: { id: 'auteur' }, qualityChoice: 'qualite',
    }, catalogueDuProcessus());
    expect(ref.success, ref.error?.message).toBe(true);
    if (!ref.success) return;
    for (const contexte of [undefined, { espece: 'nains' }]) {
      const objet = itemFromGive({ trappingId: 'arme-simple', appearance: { id: 'auteur' } }, idsDeTest, undefined, undefined, contexte);
      expect(objet.apparence).toBe('auteur');
      const dotations = preparerLesObjetsDuCatalogue([ref.data], {}, makeRNG(1));
      expect(inventaireDesDotations(dotations, idsDeTest, contexte)[0].apparence).toBe('auteur');
    }
  });

  it('un appel direct refuse aussi une apparence étrangère ou un custom sans identité', () => {
    expect(() => itemFromGive({ trappingId: 'arme-simple', appearance: { id: 'cape' } }, idsDeTest)).toThrow(/arme-simple.*cape/);
    expect(() => itemFromGive({ custom: 'Souvenir', appearance: { id: 'cape' } }, idsDeTest)).toThrow(/custom.*cape/);
  });

  it('les refs d’auteur sont validées au parse pour l’effet, l’op et la dotation', () => {
    poserVariantesDeNaissance(varianteDeNaissance());
    for (const [schema, payload] of [
      [giveTrappingSchema, { type: 'giveTrapping', objet: { id: 'arme-simple' } }],
      [gameOpSchema, { op: 'giveTrapping', objet: { id: 'arme-simple' } }],
      [dotationDeCatalogueSchema, { id: 'arme-simple' }],
    ] as const) {
      expect(parserSousCatalogue(schema, { ...payload, appearance: { id: 'naissance-naine' } }, catalogueDuProcessus()).success).toBe(true);
      const refus = parserSousCatalogue(schema, { ...payload, appearance: { id: 'inconnue-naissance' } }, catalogueDuProcessus());
      expect(refus.success).toBe(false);
      if (!refus.success) expect(refus.error.message).toContain('inconnue-naissance');
    }
    const cat = catalogueDuProcessus();
    const dotation = (id: string) => ({ id: 'arme-simple', appearance: { id } });
    expect(parserSousCatalogue(dotationDeCatalogueSchema, dotation('cape'), cat).error?.issues).toContainEqual(
      expect.objectContaining({ path: ['appearance', 'id'], message: expect.stringMatching(/arme-simple.*cape/) }),
    );
    const choix = (branche: unknown) => ({ pick: 1, of: [branche, { id: 'dague' }] });
    expect(parserSousCatalogue(trappingRefSchema, choix(dotation('naissance-naine')), cat).success).toBe(true);
    expect(parserSousCatalogue(trappingRefSchema, choix(dotation('cape')), cat).success).toBe(false);
    expect(parserSousCatalogue(possessionDeCreatureSchema, { id: 'arme-simple', qualityChoice: 'qualite' }, cat).success).toBe(true);
    expect(parserSousCatalogue(possessionDeCreatureSchema, dotation('naissance-naine'), cat).success).toBe(false);
    for (const schema of [trappingRefSchema, possessionDeCreatureSchema]) {
      expect(parserSousCatalogue(schema, choix({ lot: [{ id: 'arme-simple' }, { id: 'dague' }] }), cat).success).toBe(true);
      expect(parserSousCatalogue(schema, choix({ lot: [dotation('naissance-naine'), { id: 'dague' }] }), cat).success).toBe(false);
    }
  });

  it('createHero transmet le contexte aux possessions de départ', () => {
    poserVariantesDeNaissance(varianteDeNaissance({ species: undefined, classes: ['guerriers'] }));
    const hero = herosDeNaissance();
    const objet = hero.items?.find((i) => i.trappingId === 'arme-simple');
    expect(objet).toBeDefined();
    expect(objet?.apparence).toBe('naissance-naine');
  });

  it('l’op donne à son destinataire puis conserve la décision lors du re-dérivage', () => {
    poserVariantesDeNaissance(varianteDeNaissance());
    const hero = herosDeNaissance();
    poserLInventaire(hero, []);
    applyOps(hero, [{ op: 'giveTrapping', objet: { id: 'arme-simple' } }], { auteurId: null, idNeuf: idsDeTest });
    const objet = hero.items![0];
    expect(objet.apparence).toBe('naissance-naine');
    hero.species = 'humains-reiklander';
    hero.career = 'noble';
    recomputeLoadout(hero);
    expect(objet.apparence).toBe('naissance-naine');
    expect(contexteDeNaissanceDObjet(hero)).toEqual({ espece: 'humains-reiklander', classe: 'courtisans', taille: 'moyenne' });
  });
});
