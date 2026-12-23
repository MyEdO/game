/**
 * L'ÉTAT DONT LES DÉGÂTS NE BLESSENT PAS LE PORTEUR D'UN TALENT (#7465, `traits.json › capabilities.etatSansDegats`).
 * VDM 13 l.510
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { structureDuDomaine } from './interne/domaine';

export const etatSansDegatsSchema = structureDuDomaine(nommerChamps(z.strictObject({
  etat: ref('etat'),
  talent: ref('talent'),
  domaine: ref('domain'),
}), {
  etat: { label: 'État' },
  talent: { label: 'Talent exigé' },
  domaine: { label: 'Domaine sans Dégâts', hint: 'Domaine des Sorts dont l’État reste sans Dégâts ; toute autre source magique blesse' },
}), { raison: 'l’exception du familier créé à un État : seul un Trait la compose', ticket: 7465 });
