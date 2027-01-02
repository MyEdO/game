// @vitest-environment jsdom
/** Les gabarits de créature à l'atelier (MyEdO/game#6005) : sur un PNJ de profil du bestiaire ou de statbloc, la liste
 *  offre chaque gabarit que son profil n'exclut pas ; l'appliquer écrit `combat.gabarits` à ses choix par défaut, la
 *  première option de chacun, et la fiche montrée est celle du noyau ; un choix changé et un gabarit retiré s'écrivent ;
 *  le gabarit fixe les quotas de sorts que montre la magie ; une fiche de carrière ou de héros ne les montre pas
 *  (MyEdO/game#6541). Les gabarits réservés, exclusifs ou requis, les options et les options de monture :
 *  MyEdO/game#6016. */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, fautesDeLEntite, type SceneEntity } from '../../../src/noyau';
import { domaineOuvertAuxGroupes, groupsFor } from '../../../src/engine/groups';
import { avecLeGabarit, gabaritsDuPersonnage } from '../gabarits';
import { entreesDuCodex, personnageDuProfil, profilsDuBestiaire } from '../atelier';
import { sortsDuPersonnage } from '../magie';
import { cat, choisir, cles, ecrite, gardes, montreLaFiche, page, presser } from './page.testkit';

/** Les gabarits du catalogue. */
const gabarits = entreesDuCodex('creatureTemplates').map((g) => entreeDe('creatureTemplates', g.id, cat)!);
/** Un profil du bestiaire qu'aucun gabarit n'exclut. */
const libre = profilsDuBestiaire().find((p) => !gabarits.some((g) => g.exclut?.some((x) => x === p.id)) && !fautesDeLEntite(personnageDuProfil(p.id, 'pnj-0'), cat).length)!;
/** Un gabarit qui exclut un profil du bestiaire, et ce profil. */
const [exclusif, exclu] = gabarits.flatMap((g) => (g.exclut ?? []).filter((x) => entreeDe('creatures', x, cat)).map((x) => [g.id, x] as const))[0];
/** Un gabarit qui fixe des quotas de sorts. */
const lanceur = gabarits.find((g) => g.spells)!;

/** Un gabarit dont une option en requiert une autre. */
const aOptions = gabarits.find((g) => g.options?.some((o) => o.requiert))!;
/** Le profil `id` pratique-t-il l'un des Domaines que chaque Talent du gabarit `g` donne à choisir (TT 11 l.25-57) ? */
const pratique = (id: string, g: (typeof gabarits)[number]): boolean => (g.talents ?? []).every((x) => !('choix' in x) || !Array.isArray(x.choix)
  || x.choix.some((d) => domaineOuvertAuxGroupes(d, groupsFor({ creature: entreeDe('creatures', id, cat)! }, cat), cat)));
/** Le profil du bestiaire auquel le gabarit `g` s'applique : le premier qu'il nomme, le premier de Taille moyenne ou moindre qui
 *  porte l'un des Traits qu'il admet (TNP 12 l.7), `libre`, sinon le premier qui pratique son Domaine. */
const profilDe = (g: (typeof gabarits)[number]): string => g.seulement?.[0]
  ?? (g.admet && profilsDuBestiaire().find((p) => {
    const { traits } = entreeDe('creatures', p.id, cat)!;
    return traits.some((x) => g.admet!.traits.some((a) => a === x.id)) && !traits.some((x) => x.id === 'taille')
      && !fautesDeLEntite(personnageDuProfil(p.id, 'pnj-0'), cat).length;
  })!.id) ?? (pratique(libre.id, g) ? libre : profilsDuBestiaire().find((p) => pratique(p.id, g) && !g.exclut?.some((x) => x === p.id)
    && !fautesDeLEntite(personnageDuProfil(p.id, 'pnj-0'), cat).length)!).id;
/** Le gabarit qu'un gabarit de type de Troll offre après lui (TT 10 l.111), et ce type. */
const [requis, requerant] = gabarits.flatMap((g) => (g.requiert ? [[g.requiert.id, g.id] as const] : []))[0];

/** La page sur le profil `profil`, les gabarits `ids` appliqués par sa liste, dans l'ordre. */
function pageAuGabarit(profil: string, ...ids: string[]): HTMLElement {
  const racine = page();
  choisir(racine, 'profil', profil);
  for (const id of ids) choisir(racine, 'ajouterGabarit', id);
  return racine;
}

beforeEach(() => localStorage.clear());

describe('gabarits de créature à l’atelier', () => {
  it('la liste offre chaque gabarit au profil qu’aucun n’exclut ni ne réserve, et retire celui qui exclut le profil (TT 03 l.324 ; TT 10 l.97)', () => {
    const racine = page();
    choisir(racine, 'profil', libre.id);
    expect(cles(racine, 'ajouterGabarit').sort()).toEqual(gabarits.filter((g) => !g.requiert && profilDe(g) === libre.id).map((g) => g.id).sort());
    choisir(racine, 'profil', exclu);
    expect(cles(racine, 'ajouterGabarit')).not.toContain(exclusif);
  });

  it('le gabarit requis ouvre celui qui le requiert, et ferme les autres de son groupe exclusif (TT 10 l.99-111)', () => {
    const def = gabarits.find((g) => g.id === requis)!;
    const racine = page();
    choisir(racine, 'profil', profilDe(def));
    expect(cles(racine, 'ajouterGabarit')).not.toContain(requerant);
    choisir(racine, 'ajouterGabarit', requis);
    expect(cles(racine, 'ajouterGabarit')).toContain(requerant);
    expect(cles(racine, 'ajouterGabarit').filter((id) => gabarits.find((g) => g.id === id)!.exclusif === def.exclusif)).toEqual([]);
  });

  it.each(gabarits.map((g) => [g.id]))('%s s’applique à la première option de chaque choix, la dotation à la première qui la tranche, sans faute', (id) => {
    const def = gabarits.find((g) => g.id === id)!;
    const ids = [...def.requiert ? [def.requiert.id] : [], id];
    const ent = ids.reduce(avecLeGabarit, personnageDuProfil(profilDe(def), 'pnj-0'));
    expect(ent.combat?.gabarits?.map((g) => g.id)).toEqual(ids);
    expect(fautesDeLEntite(ent, cat)).toEqual([]);
    const vus = new Map<string, number>();
    for (const c of gabaritsDuPersonnage(ent)[ids.length - 1].choix) {
      if (c.cle.startsWith('options:')) {
        expect(c.valeur, c.cle).toBe('sans');
        continue;
      }
      if (c.libelle === 'Dotation') {
        expect(c.valeurs.map((v) => v.id), c.cle).toContain(c.valeur);
        continue;
      }
      const memes = `${c.cle.split(':')[0]}|${JSON.stringify(c.valeurs)}`;
      const k = vus.get(memes) ?? 0;
      vus.set(memes, k + 1);
      expect(c.valeur, c.cle).toBe(c.valeurs[k].id);
    }
  });

  it('un choix changé et un gabarit retiré s’écrivent', () => {
    const avecChoix = gabarits.find((g) => gabaritsDuPersonnage({ ...personnageDuProfil(libre.id, 'pnj-0'), combat: { gabarits: [{ id: g.id }] } })[0].choix.some((c) => c.valeurs.length > 1))!;
    const racine = pageAuGabarit(libre.id, avecChoix.id);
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

  it('une option prise s’écrit au gabarit, et celle qu’elle requiert manquant, l’entité est en faute (TT 03 l.425)', () => {
    const racine = pageAuGabarit(profilDe(aOptions), aOptions.id);
    const requerante = aOptions.options!.find((o) => o.requiert)!;
    const premiere = aOptions.options!.find((o) => o.id === requerante.requiert!.id)!;
    const rang = (id: string) => [...racine.querySelectorAll<HTMLElement>('.liste-a-choisir')].filter((l) => l.dataset.attrs!.includes('data-a="choixDuGabarit"'))
      .findIndex((l) => l.dataset.attrs!.includes(`data-cle="options:${id}"`));
    choisir(racine, 'choixDuGabarit', 'avec', { rang: rang(premiere.id) });
    const ent = ecrite(racine);
    expect(ent.combat?.gabarits?.[0].choix?.options).toEqual([premiere.id]);
    expect(fautesDeLEntite(ent, cat)).toEqual([]);
    montreLaFiche(racine, ent);
    choisir(racine, 'choixDuGabarit', 'avec', { rang: rang(requerante.id) });
    const gardesAvant = gardes();
    choisir(racine, 'choixDuGabarit', 'sans', { rang: rang(premiere.id) });
    expect(gardes(), 'l’entité en faute n’est pas enregistrée').toEqual(gardesAvant);
    expect(racine.textContent).toContain('Réglage non enregistré : ');
  });

  it('une option de monture ne s’offre qu’aux créatures de base qu’elle admet (TT 03 l.537-565)', () => {
    const [g, o] = gabarits.flatMap((x) => (x.options ?? []).filter((y) => y.pour && !y.pour.some((c) => c === libre.id) && !x.seulement).map((y) => [x, y] as const))[0];
    const offertes = (profil: string) => gabaritsDuPersonnage({ ...personnageDuProfil(profil, 'pnj-0'), combat: { gabarits: [{ id: g.id }] } })[0].choix.map((c) => c.cle);
    expect(offertes(o.pour![0])).toContain(`options:${o.id}`);
    expect(offertes(libre.id)).not.toContain(`options:${o.id}`);
  });

  it('le gabarit fixe les quotas de Magie mineure et du Domaine que montre la magie (CRB 113 l.119)', () => {
    const ent = ecrite(pageAuGabarit(libre.id, lanceur.id));
    expect(sortsDuPersonnage(ent).listes.map((l) => l.quota)).toEqual([lanceur.spells!.mineure, lanceur.spells!.domain]);
  });

  it('une fiche de carrière ne les montre pas, et le passage en carrière retire les gabarits appliqués', () => {
    const racine = pageAuGabarit(libre.id, lanceur.id);
    presser(racine, 'mode', 'carriere');
    const ent: SceneEntity = ecrite(racine);
    expect(ent.combat?.gabarits).toBeUndefined();
    expect(racine.querySelector('.bloc.gabarits')).toBeNull();
  });
});
