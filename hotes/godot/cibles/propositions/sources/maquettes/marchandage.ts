/**
 * Le Marchandage (#4411) : à la conclusion de l'achat dans la halle, le jet opposé d'Aldric contre le négociant prend la
 * place du bandeau ; l'offre et la page du chargement restent lisibles au-dessus (LDB 59 l.43, MSRC 13 l.127-129)
 * (`../../commerce.md`, sections `marchandage-avant-le-de`, `marchandage`).
 */
import type { Element, Jet } from '../../../../../../src/hote/elements.ts';
import { RESERVES } from './compagnie.ts';
import { apresLeDe, avantLeDe, boutonsDuJet, consequence, reservesDuJet } from './dome.ts';
import { bouton, jet, ligne, puce } from './elements.ts';
import { halle, LAINE } from './halle.ts';
import type { Ecran } from './maquette.ts';

/** Le Marchandage d'Aldric et celui du négociant, leurs dés posés, ou tombés (`tombe`). */
const duel = (tombe?: { aldric: Partial<Jet>; negociant: Partial<Jet> }): Element[] => [
  jet('jet', { qui: 'Aldric', combattant: 'aldric', libelle: 'Marchandage', cible: '≤ 45', reserves: reservesDuJet(RESERVES.aldric), ...tombe?.aldric }),
  jet('defense', { qui: 'Le négociant en laine', combattant: 'drapier', libelle: 'Marchandage', cible: '≤ ?', ...tombe?.negociant }),
];
const terme = (id: string, issue: string, effet: string) => puce(`terme/${id}`, issue, effet);
const REUSSITE = { verdict: 'Réussite', ton: 'reussite' } as const, ECHEC = { verdict: 'Échec', ton: 'echec' } as const;
const PRIX = { de: '2 CO 15/–', vers: '2 CO 9/– 6 sc' };

export default {
  etats: [
    halle('marchandage-avant-le-de', [LAINE.avant], { zones: {
      'fenetre.titre': [ligne('titre', 'Marchander l’achat')],
      'fenetre.corps': [
        ...duel(), ligne('sujet', `Laine · 25 Enc · estimation ${PRIX.de}`), ligne('sorte', 'Test opposé'),
        terme('gagne', 'Gagné', '−10 %'), terme('stupefiant', 'Succès Stupéfiant', '−20 %'), terme('perdu', 'Perdu', '+10 %'), terme('negociateur', 'Négociateur', '10 % de plus'),
      ],
      'fenetre.gestes': boutonsDuJet(avantLeDe(RESERVES.aldric, { annuler: true }), 'cascade'),
    } }),
    { ...halle('marchandage', [LAINE.apres], { zones: {
      'fenetre.titre': [ligne('titre', 'Marchander l’achat')],
      'fenetre.corps': [
        ...duel({ aldric: { resultat: '27', dr: 'DR +2', ...REUSSITE }, negociant: { resultat: '61', dr: 'DR −2', ...ECHEC } }), ligne('sujet', 'Laine · 25 Enc'),
        { ...consequence('prix', 'Prix', '−10 %', 'reussite', 'marchand/pieces', 'Prix · Prix conclu : 594 sous au lieu de 660'), prix: PRIX },
        ligne('drNet', 'DR net +4'), ligne('issue', 'Marchandage gagné'),
      ],
      'fenetre.gestes': [...boutonsDuJet(apresLeDe(RESERVES.aldric, { valider: 'Conclure' }), 'cascade'), bouton('refuser', 'Refuser le marché', { type: 'jetAnnuler', args: ['cascade'] })],
    } }), survol: 'consequence/prix' },
  ],
} satisfies Ecran;
