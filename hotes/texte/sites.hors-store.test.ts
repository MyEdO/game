/**
 * Le site joué à l'hôte texte (Lustria 84 l.9-51) : la vue montre la rangée du site et chaque fouille, avec les héros
 * qui la mènent ou son refus ; une fouille jouée se close et la vue le dit.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { fermerLaTable, partie, verbe } from './hote.testkit';
import { FOUILLES, RANGEES, REGLE_DU_SITE, poserLaTableDesSites } from '../../src/noyau/sites.testkit';

poserLaTableDesSites();
afterEach(fermerLaTable);

describe('le site à l’hôte texte', () => {
  it('entrer, voir les fouilles, fouiller sans Test, voir la fouille close', () => {
    const t = partie('porte-close', verbe('entrerAuSite', RANGEES.profanee));
    const vue = t.lire('vue').lignes;
    const site = vue.findIndex((l) => l.startsWith('site '));
    expect(vue[site]).toBe(`site ${RANGEES.profanee} « Profanée » · règles ${REGLE_DU_SITE}`);
    expect(vue[site + 1]).toMatch(new RegExp(`^ {2}fouille ${FOUILLES.sansTest} « .+ » · 0 j : fouillerLeSite par `));
    const [heros] = vue[site + 1].split('fouillerLeSite par ')[1].split(', ');
    expect(t.jouer(verbe('fouillerLeSite', heros, FOUILLES.sansTest)).erreur).toBeFalsy();
    expect(t.lire('vue').lignes.find((l) => l.startsWith(`  fouille ${FOUILLES.sansTest}`))).toMatch(/ · close : Cette fouille a déjà livré sa trouvaille\.$/);
  });
});
