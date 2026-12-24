/** La carte de l'hôte texte dit, avant d'entrer, l'accueil que l'établissement du lieu réserve aux héros selon leur Statut
 *  (`visiteursEnVue`), sur le scénario `accueil-selon-le-statut`. GMB 33 l.19-43 ; MyEdO/game#7489 */
import { afterEach, expect, it } from 'vitest';
import { fermerLaTable, table } from './hote.testkit';

afterEach(fermerLaTable);

it('un héros touché par ligne : son Trait, son écart et l’étiquette qui lui manque ; rien de qui est des leurs', () => {
  const hote = table();
  expect(hote.nouvelle('accueil-selon-le-statut', { graine: 7 }).erreur).toBeNull();
  const accueils = hote.lire('carte').lignes.join('\n').split('Accueil · ').slice(1);
  expect(accueils.map((l) => l.replace(/\s+/g, ' ').match(/\(([\w-]+)\) : (\S+) · (\d) crans? d’écart · sans /)?.slice(1))).toEqual([['soldat-de-test', 'Animosité', '2'], ['voleur-de-test', 'Haine', '3']]);
});
