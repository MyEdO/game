/** Côte de Lustrie (MyEdO/game#6497, #6499, #6502, #6503). La carte, ses scènes et le livre d'établissements
 * sont les données du projet. Le noyau décide de la croissance, du ravitaillement, du marché et de la traversée. */
import { campagneDuPaquet, idDeLieuSchema } from '../../src/noyau';
import paquet from './cote-de-lustrie-projet.json';

/** Le paquet de la côte : sa carte, la scène de chaque lieu, le plan de chaque site et son maître caché. MyEdO/game#7031 */
export const COTE = campagneDuPaquet(paquet, 'cote-de-lustrie-projet.json');

export const COLONIE = idDeLieuSchema.parse('colonie-de-lustrie');

export const RELAIS_DU_COMPTOIR = 'relais-du-comptoir';
export const SALLE_DU_COMPTOIR = 'salle-du-comptoir';

// Lustria 88 l.37-41.
const source = { book: 'lustria', page: 216, note: 'Lignes 37 à 41' };
const adaptation = 'Coûts de la compagnie sur la côte de Lustrie, valeurs d’adaptation MyEdO/game#6503';

/** Les quatre établissements de la compagnie se paient sur le fret de la colonie. Ils ne portent ni apport ni
 * consommation de ravitaillement et ne figurent pas dans les paliers de croissance du livre. */
const niveau = (enc: number, sorte: string) => ({
  price: { montant: { brass: 0 }, objets: [{ cargo: { id: 'bois-mer' }, enc }], payeur: 'groupe' },
  prerequis: { kind: 'not', of: { kind: 'etablissements', sortes: [sorte], min: 1 } },
  maison: adaptation,
});
const couchage = (id: string) => ({ id, price: { brass: 0 }, source: { book: 'livre-de-base', page: 302 } });
const offre = (id: string, ecran: 'repos' | 'boutique') => ({
  id, flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran } }, temps: { minutes: 0 },
});
const etablissements = [
  { id: RELAIS_DU_COMPTOIR, label: 'Relais', icon: 'repos/chope', hebergement: true, couchages: [couchage('chambre'), couchage('repas')], offres: [offre('dormir', 'repos'), offre('entrer', 'boutique')], merchantArchetype: { id: 'avitailleur' }, bois: 20 },
  { id: 'hospice-du-comptoir', label: 'Hospice', icon: 'journal/soin', hebergement: true, couchages: [couchage('commune'), couchage('repas')], offres: [offre('dormir', 'repos'), offre('entrer', 'boutique')], merchantArchetype: { id: 'medecin' }, bois: 40 },
  { id: 'forge-du-comptoir', label: 'Forge', icon: 'navigation/atelier', offres: [offre('entrer', 'boutique')], merchantArchetype: { id: 'armurier' }, ateliers: ['atelier-forgeron'], bois: 40 },
  { id: SALLE_DU_COMPTOIR, label: 'Salle d’armes', icon: 'objet/arme', bois: 30 },
] as const;
export const LIVRE_DE_LUSTRIE = {
  'lieux-services.json': etablissements.map(({ bois, ...e }) => ({ type: 'lieux-services', ...e, niveaux: [niveau(bois, e.id)] })),
  'activities.json': [{
    id: 'batir-au-comptoir', type: 'activities', label: 'Bâtir un établissement', icon: 'navigation/atelier', contexts: ['interlude'],
    source, maison: adaptation, temps: { activites: 1 },
    when: { kind: 'all', of: [{ kind: 'croissance', croissance: { id: 'colonie' } }, { kind: 'not', of: { kind: 'jungle' } }] },
    refus: { texte: 'La compagnie doit se trouver à la colonie et avoir dégagé la jungle.', adapteDe: source },
    flow: { kind: 'effet', effet: { type: 'batir', sortes: etablissements.map((e) => e.id) } },
  }],
};
