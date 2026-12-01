import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import { RACINE_D_APPARENCE } from '../data/schemas/grammaire/sousListes';

const SOURCE = { book: 'livre-de-base', page: 294 };
const OBJET = 'objet-prive-d-apparence';
const VARIANTE = 'variante-privee-d-apparence';
const RACINE_ADMISE = 'racine-privee-admise';
const RACINE_ETRANGERE = 'racine-privee-etrangere';

const racines: NonNullable<LivreDeTest['apparences.json']> = [
  { id: RACINE_ADMISE, type: 'apparences', label: 'Racine admise' },
  { id: RACINE_ETRANGERE, type: 'apparences', label: 'Racine étrangère' },
];

export function cataloguesDApparenceDObjetDeTest(
  composer: (
    apparences: NonNullable<LivreDeTest['apparences.json']>,
    trappings: NonNullable<LivreDeTest['trappings.json']>,
  ) => Catalogue,
) {
  const catalogueDesRacines = composer(racines, []);
  const idDeRacine = idDe('apparence', RACINE_D_APPARENCE);
  const racineAdmise = jugerSousCatalogue(catalogueDesRacines, () => idDeRacine.parse(RACINE_ADMISE));
  const racineEtrangere = jugerSousCatalogue(catalogueDesRacines, () => idDeRacine.parse(RACINE_ETRANGERE));

  const possessions: NonNullable<LivreDeTest['trappings.json']> = [
    {
      id: OBJET, type: 'trappings', label: 'Objet de la fixture', categorie: 'trapping', subType: null,
      availability: null, qualities: [], price: null, source: SOURCE,
      shape: { id: racineAdmise }, formChoices: [racineAdmise],
    },
    {
      id: 'mains-nues', type: 'trappings', label: 'Mains nues', categorie: 'melee', subType: null,
      availability: null, qualities: [], price: null, source: SOURCE, unarmed: true,
      damage: { plusBF: true, flat: 0 },
    },
  ];

  const catalogueDApparence = (id: typeof racineAdmise) => composer(
    [...racines, { id: VARIANTE, type: 'apparences', label: 'Variante privée', forme: { id } }],
    possessions,
  );

  const a = catalogueDApparence(racineAdmise);
  const b = catalogueDApparence(racineEtrangere);
  const attendu = { trappingId: OBJET, shape: { id: RACINE_ADMISE }, apparence: VARIANTE };
  const candidats = [VARIANTE, RACINE_ADMISE];
  const refus = new RegExp(`${OBJET}.*${VARIANTE}`);
  return { a, b, attendu, candidats, refus, objet: OBJET, variante: VARIANTE, racine: RACINE_ADMISE, racineEtrangere };
}
