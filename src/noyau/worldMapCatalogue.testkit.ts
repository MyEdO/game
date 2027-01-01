import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

export const LIVRE_DES_SERVICES_DE_CARTE = {
  'lieux-services.json': [
    {
      id: 'auberge', type: 'lieux-services', profil: 'auberge', label: 'Auberge de la Traverse', icon: 'repos/lit', hebergement: true,
      couchages: [
        { id: 'commune', source: { book: 'registre-du-bourg', page: 11 } },
        { id: 'chambre', source: { book: 'registre-du-bourg', page: 12 } },
        { id: 'grande', source: { book: 'registre-du-bourg', page: 13 } },
        { id: 'repas', source: { book: 'registre-du-bourg', page: 14 } },
      ],
    },
    { id: 'port', type: 'lieux-services', profil: 'port', label: 'Quai de la Traverse', icon: 'voyage/phare' },
    { id: 'marche', type: 'lieux-services', profil: 'marche', label: 'Halle de la Traverse', icon: 'marchand/pieces' },
    { id: 'temple', type: 'lieux-services', label: 'Temple du Clocher', icon: 'foi/priere' },
    { id: 'forgeron', type: 'lieux-services', label: 'Forge de la Traverse', icon: 'objet/marteau' },
  ],
} satisfies LivreDeTest;
