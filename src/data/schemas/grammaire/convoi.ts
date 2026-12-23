/**
 * LE CONVOI (`noyau/convoi.ts`) : ce qu'une personne d'un poste couvre d'une cargaison (`activities.json › convoi`), et les
 * porteurs d'un véhicule sans attelage (`vehicles.json › porteurs`). LDB 75 l.17-23 ; EDOC 07 l.231-249 ; MyEdO/game#7625
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { enumNomme } from './valeurs';

const DU_CONVOI = { raison: 'les bras d’un convoi, que son poste et son véhicule composent seuls', ticket: 7625 } as const;

/** Ce qu'une personne d'un poste de convoi couvre d'une cargaison : `part` points d'Encombrement de trop, `part` véhicules
 *  chargés, `part` places d'Équipage, ou `part` sous de cuivre à la racine de sa valeur. LDB 75 l.17-23 */
export const partDuConvoiSchema = structureDuDomaine(nommerChamps(z.strictObject({
  mesure: enumNomme({ excedent: 'Encombrement de trop', vehicules: 'Véhicules attelés et chargés', equipage: 'Places d’Équipage du bateau chargé', valeur: 'Valeur en sous de cuivre' }),
  part: z.number().int().positive(),
}), { mesure: { label: 'mesure' }, part: { label: 'part d’une personne' } }), DU_CONVOI);

/** Les porteurs d'un véhicule : leur nombre, et la part de son Encombrement et de sa charge qui leur pèse. EDOC 07 l.248-249 */
export const porteursDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  nombre: z.number().int().positive(),
  part: z.number().positive().max(1),
}), { nombre: { label: 'nombre' }, part: { label: 'part du poids portée' } }), DU_CONVOI);
