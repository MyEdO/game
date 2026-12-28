/**
 * LE CŒUR DE RÈGLES CHOISI À LA NOUVELLE PARTIE PAR LE PONT (#6167) : la valeur 5e de la zone `groupe.coeur` jouée à
 * `coeur` ferme la partie neuve et la rouvre à la même graine sous la 5e, ses brouillons à sa procédure ; refusée, un
 * membre au groupe, elle ne change rien ; la partie en cours ne l'offre plus.
 * Fixtures : le prétiré de test (`poserLesPretires`), la campagne de test du contenu du commun.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { erreurDe, fenetresVidees, suiteDe, table, vueDe } from './pont.testkit';
import { cleDEmplacement } from '../../../src/hote/sauvegardes';
import { chargerLaSave } from '../../../src/noyau/index';
import { PRETIRE_DE_TEST, poserLesPretires } from '../../../src/noyau/creation/pretireDeTest.testkit';
import { campagneDeTest, contenu } from '../../../src/scenes/fixtures/contenuDuCommun';
import { t } from '../../../src/i18n';
import type { Bouton, Entite } from '../../../src/hote/elements';
import type { Pont } from './pont';
import type { Suite } from './vue';

let ouvert: Pont | null = null;
afterEach(() => { ouvert?.appeler('quitter'); ouvert = null; });

/** La valeur `coeur` du choix des règles de `s`, ou l'échec qui dit la zone. */
function valeur({ vue }: Pick<Suite, 'vue'>, coeur: '4e' | '5e'): Bouton {
  const b = vue.zones['groupe.coeur'][0]?.valeurs.find((v) => v.id === `coeur/${coeur}`);
  if (!b) throw new Error(`aucune valeur ${coeur} dans groupe.coeur : ${JSON.stringify(vue.zones['groupe.coeur'])}`);
  return b;
}
/** Le bouton d'id `prefixe/…` de l'entité `id` de `entites`. */
function bouton(entites: Entite[], id: string, prefixe: string): Bouton {
  const b = entites.find((e) => e.id === id)?.elements.find((e): e is Bouton => e.type === 'bouton' && e.id.startsWith(`${prefixe}/`));
  if (!b) throw new Error(`aucun bouton ${prefixe} sur ${id} (${entites.map((e) => e.id).join(', ')})`);
  return b;
}

describe('le cœur de règles choisi à la nouvelle partie par le pont', () => {
  it('la valeur 5e rouvre la partie neuve à la même graine sous la 5e, ses brouillons à la procédure 5e', () => {
    const { pont, appel, stockage, catalogue } = table();
    ouvert = pont;
    let s = suiteDe(appel('ouvrir', { graine: 7 }));
    expect([valeur(s, '4e').presse, valeur(s, '5e').presse], 'témoin : la partie neuve sous le cœur du jeu').toEqual([true, false]);
    s = suiteDe(appel('coeur', valeur(s, '5e').jeu));
    expect([valeur(s, '4e').presse, valeur(s, '5e').presse], 'rouverte sous la 5e').toEqual([false, true]);
    const creer = s.vue.zones['groupe.gestes'].find((e): e is Bouton => e.type === 'bouton' && e.id === 'creation');
    if (!creer) throw new Error(`aucune création au groupe : ${JSON.stringify(s.vue.zones['groupe.gestes'])}`);
    suiteDe(appel('creation', creer.jeu));
    expect(appel('sauvegarder', { sauvegarder: 1 }).ok, 'témoin : la partie sauvée').toBe(true);
    const save = JSON.parse(stockage.getItem(cleDEmplacement(contenu, 1))!);
    const { etat } = chargerLaSave(save, catalogue);
    expect([save.coeur, etat.suiteDesBrouillons.graine, etat.creation?.brouillon.procedure]).toEqual(['5e', 7, '5e']);
  });

  it('un membre au groupe : la valeur 5e refusée avec sa raison, la partie inchangée', () => {
    poserLesPretires();
    const { pont, appel } = table();
    ouvert = pont;
    let s = suiteDe(appel('ouvrir', { graine: 7 }));
    s = fenetresVidees(appel, suiteDe(appel('jouer', bouton(s.vue.zones['groupe.pretires'], `pretire/${PRETIRE_DE_TEST.id}`, 'recruter').jeu)));
    const refus = t('ecran.groupe.coeur.refus.groupe');
    expect(valeur(s, '5e').refus).toBe(refus);
    expect(erreurDe(appel('coeur', valeur(s, '5e').jeu))).toEqual({ categorie: 'regle', message: refus });
    const apres = { vue: vueDe(appel('vue')) };
    expect([apres.vue.zones['groupe.heros'].map((e) => e.nom), valeur(apres, '4e').presse], 'le groupe et le cœur intacts').toEqual([[PRETIRE_DE_TEST.label], true]);
  });

  it('la partie en cours ne l’offre plus : le geste se refuse en validation', () => {
    poserLesPretires();
    const { pont, appel } = table();
    ouvert = pont;
    let s = suiteDe(appel('ouvrir', { graine: 7 }));
    s = fenetresVidees(appel, suiteDe(appel('jouer', bouton(s.vue.zones['groupe.pretires'], `pretire/${PRETIRE_DE_TEST.id}`, 'recruter').jeu)));
    s = suiteDe(appel('lancer', bouton(s.vue.zones['groupe.campagnes'], `campagne/${campagneDeTest.id}`, 'lancer').jeu));
    expect(s.vue.zones['groupe.coeur'], 'la partie en cours, aucun choix des règles').toEqual([]);
    expect(erreurDe(appel('coeur', { coeur: '5e' })).categorie).toBe('validation');
  });
});
