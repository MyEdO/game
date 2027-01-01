import { tableTotale } from '../../../src/lib/tableTotale';

/** Les rencontres du Compagnon déjà faites : le fleuve laisse passer la barge, et le comte Boorman est monté en ville. */
export const FLEUVE_PASSE: Record<string, boolean> = tableTotale([
  'msrc-sophie-croisee', 'msrc-haleur-croise', 'msrc-naufrageurs-croises', 'msrc-pirates-croises', 'maria-borger-croisee', 'msrc-isabelle-croisee', 'msrc-klaus-croise', 'msrc-boorman-arrive',
], () => true);
