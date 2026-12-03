// @vitest-environment jsdom
/** La page de l'atelier montre la fiche que rend le noyau (`ficheEditee` puis `ficheDuCombattant`) pour le personnage
 *  d'un profil du bestiaire, section par section ; un personnage refusé montre ses fautes (`fautesDeLEntite`).
 *  MyEdO/game#5705 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { cheminLisible, emptyNarratif, fautesDeLEntite, ficheDuCombattant, ficheEditee, type FicheDuPorteur } from '../../../src/noyau';
import { personnageDuProfil, profilsDuBestiaire } from '../atelier';
import { demarrer } from '../page';

const cat = composerLeJeu({ regles: {} });

/** La page démarrée, le profil `id` choisi comme au clic. */
function pageSur(id: string): HTMLElement {
  const racine = document.createElement('main');
  document.body.replaceChildren(racine);
  demarrer(racine);
  const choix = racine.querySelector<HTMLSelectElement>('[data-a="profil"]')!;
  if (![...choix.options].some((o) => o.value === id)) choix.add(new Option(id, id));
  choix.value = id;
  choix.dispatchEvent(new Event('change'));
  return racine;
}

/** Ce que chaque section de la fiche `f` nomme, et la valeur chiffrée de ses entrées qui en ont une. */
const attendu = (f: FicheDuPorteur): Record<string, { noms: string[]; valeurs?: string[] }> => ({
  attaques: { noms: f.armes.map((a) => a.libelle), valeurs: f.armes.map((a) => String(a.valeur)) },
  armure: { noms: f.armure.map((a) => a.localisation.nom), valeurs: f.armure.map((a) => String(a.pa)) },
  traits: { noms: f.traits.map((x) => x.libelle) },
  mutations: { noms: f.mutations.map((x) => x.libelle) },
  competences: { noms: f.competences.map((c) => c.libelle), valeurs: f.competences.map((c) => String(c.valeur)) },
  talents: { noms: f.talents.map((x) => x.libelle) },
  sorts: { noms: f.sorts.map((x) => x.libelle) },
  prieres: { noms: f.prieres.map((x) => x.libelle) },
  possessions: { noms: [...f.possessions.map((p) => p.libelle), ...f.mentions.map((m) => m.titre)] },
});

describe('la page de l’atelier des PNJ', () => {
  const profils = profilsDuBestiaire();
  const echantillon = [profils[0], profils[Math.floor(profils.length / 2)], profils[profils.length - 1]];

  it.each(echantillon.map((p) => [p.id]))('montre la fiche du noyau du personnage du profil %s, section par section', (id) => {
    const ent = personnageDuProfil(id);
    const c = ficheEditee(ent, emptyNarratif(), cat);
    expect(c, `fiche du profil ${id}`).toBeDefined();
    const f = ficheDuCombattant(c!, () => undefined)!;
    const racine = pageSur(id);
    const fiche = racine.querySelector('.fiche')!;
    expect(fiche.querySelector('[data-primitive="nom"]')!.textContent).toBe(f.nom);
    expect([...fiche.querySelectorAll('.profil td')].map((td) => td.textContent))
      .toEqual([f.mouvement, ...f.caracteristiques.map((x) => x.valeur), f.blessures[1]].map(String));
    const montrees = [...fiche.querySelectorAll<HTMLElement>('[data-section]')].map((s) => s.dataset.section);
    const sections = attendu(f);
    expect(montrees).toEqual(Object.keys(sections).filter((k) => sections[k].noms.length));
    for (const [cle, { noms, valeurs }] of Object.entries(sections)) {
      const lignes = [...fiche.querySelectorAll(`[data-section="${cle}"] [data-primitive="ligneDeListe"]`)];
      const nomDe = (l: Element) => (l.querySelector('.n > span') ?? l.querySelector('.n'))!.textContent;
      expect(lignes.map(nomDe), cle).toEqual(noms);
      if (valeurs) expect(lignes.slice(0, valeurs.length).map((l) => l.querySelector('[data-primitive="etiquette"]')?.textContent), cle).toEqual(valeurs);
    }
    expect(fiche.querySelector('.fautes')).toBeNull();
  });

  it('montre les fautes d’un personnage hors schéma, et aucune fiche', () => {
    const id = `${profils[0].id}-hors-du-bestiaire`;
    const fautes = fautesDeLEntite(personnageDuProfil(id), cat);
    expect(fautes.length).toBeGreaterThan(0);
    const fiche = pageSur(id).querySelector('.fiche')!;
    expect([...fiche.querySelectorAll('.fautes li')].map((li) => li.textContent)).toEqual(fautes.map((x) => `${cheminLisible(x.lieu)} : ${x.message}`));
    expect(fiche.querySelector('[data-section]')).toBeNull();
  });
});
