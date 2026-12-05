// @vitest-environment jsdom
/** Les gabarits de créature à l'atelier (MyEdO/game#6005) : sur un PNJ de profil du bestiaire ou de statbloc, la liste
 *  offre chaque gabarit que son profil n'exclut pas ; l'appliquer écrit `combat.gabarits` à ses choix par défaut, la
 *  première option de chacun, et la fiche montrée est celle du noyau ; un choix changé et un gabarit retiré s'écrivent ;
 *  le gabarit fixe les quotas de sorts que montre la magie ; une fiche de carrière ou de héros les dit sans objet. */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, fautesDeLEntite, type SceneEntity } from '../../../src/noyau';
import { t } from '../../../src/i18n';
import { entreesDuCodex, gabaritsDuPersonnage, personnageDuProfil, profilsDuBestiaire, sortsDuPersonnage } from '../atelier';
import { cat, choisir, cles, ecrite, montreLaFiche, page, presser } from './page.testkit';

/** Les gabarits du catalogue. */
const gabarits = entreesDuCodex('creatureTemplates').map((g) => entreeDe('creatureTemplates', g.id, cat)!);
/** Un profil du bestiaire qu'aucun gabarit n'exclut. */
const libre = profilsDuBestiaire().find((p) => !gabarits.some((g) => g.exclut?.some((x) => x === p.id)) && !fautesDeLEntite(personnageDuProfil(p.id, 'pnj-0'), cat).length)!;
/** Un gabarit qui exclut un profil du bestiaire, et ce profil. */
const [exclusif, exclu] = gabarits.flatMap((g) => (g.exclut ?? []).filter((x) => entreeDe('creatures', x, cat)).map((x) => [g.id, x] as const))[0];
/** Un gabarit qui fixe des quotas de sorts. */
const lanceur = gabarits.find((g) => g.sorts)!;

/** La page sur le profil `profil`, le gabarit `id` appliqué par sa liste. */
function avecLeGabarit(profil: string, id: string): HTMLElement {
  const racine = page();
  choisir(racine, 'profil', profil);
  choisir(racine, 'ajouterGabarit', id);
  return racine;
}

beforeEach(() => localStorage.clear());

describe('gabarits de créature à l’atelier', () => {
  it('la liste offre chaque gabarit au profil qu’aucun n’exclut, et retire celui qui exclut le profil (TT p.15)', () => {
    const racine = page();
    choisir(racine, 'profil', libre.id);
    expect(cles(racine, 'ajouterGabarit').sort()).toEqual(gabarits.map((g) => g.id).sort());
    choisir(racine, 'profil', exclu);
    expect(cles(racine, 'ajouterGabarit')).not.toContain(exclusif);
  });

  it.each(gabarits.map((g) => [g.id]))('%s s’applique à la première option de chaque choix, sans faute, et la fiche est celle du noyau', (id) => {
    const racine = avecLeGabarit(libre.id, id);
    const ent = ecrite(racine);
    expect(ent.combat?.gabarits?.map((g) => g.id)).toEqual([id]);
    expect(fautesDeLEntite(ent, cat)).toEqual([]);
    const vus = new Map<string, number>();
    for (const c of gabaritsDuPersonnage(ent)[0].choix) {
      const memes = `${c.cle.split(':')[0]}|${JSON.stringify(c.valeurs)}`;
      const k = vus.get(memes) ?? 0;
      vus.set(memes, k + 1);
      expect(c.valeur, c.cle).toBe(c.valeurs[k].id);
    }
    montreLaFiche(racine, ent);
  });

  it('un choix changé et un gabarit retiré s’écrivent', () => {
    const avecChoix = gabarits.find((g) => gabaritsDuPersonnage({ ...personnageDuProfil(libre.id, 'pnj-0'), combat: { gabarits: [{ id: g.id }] } })[0].choix.some((c) => c.valeurs.length > 1))!;
    const racine = avecLeGabarit(libre.id, avecChoix.id);
    const tous = gabaritsDuPersonnage(ecrite(racine))[0].choix;
    const choix = tous.find((c) => c.valeurs.length > 1)!;
    const autre = choix.valeurs.find((v) => !tous.some((c) => c.valeur === v.id))!.id;
    const rang = [...racine.querySelectorAll<HTMLElement>('.liste-a-choisir')].filter((l) => l.dataset.attrs!.includes('data-a="choixDuGabarit"'))
      .findIndex((l) => l.dataset.attrs!.includes(`data-cle="${choix.cle}"`));
    choisir(racine, 'choixDuGabarit', autre, { rang });
    const ent = ecrite(racine);
    expect(gabaritsDuPersonnage(ent)[0].choix.find((c) => c.cle === choix.cle)!.valeur).toBe(autre);
    montreLaFiche(racine, ent);
    presser(racine, 'retirerGabarit');
    expect(ecrite(racine).combat?.gabarits).toBeUndefined();
  });

  it('le gabarit fixe les quotas de Magie mineure et du Domaine que montre la magie (CRB 113 l.119)', () => {
    const ent = ecrite(avecLeGabarit(libre.id, lanceur.id));
    expect(sortsDuPersonnage(ent).listes.map((l) => l.quota)).toEqual([lanceur.sorts!.mineure, lanceur.sorts!.domaine]);
  });

  it('une fiche de carrière les dit sans objet, et le passage en carrière retire les gabarits appliqués', () => {
    const racine = avecLeGabarit(libre.id, lanceur.id);
    presser(racine, 'mode', 'carriere');
    const ent: SceneEntity = ecrite(racine);
    expect(ent.combat?.gabarits).toBeUndefined();
    expect(racine.querySelector('.bloc.gabarits .message')?.textContent).toBe(t('ecran.editeur.combat.gabaritsSansObjet'));
  });
});
