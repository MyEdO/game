import { equipementManquant } from '../../../../src/noyau/monde/planDuNiveau';
import { rendre } from '../../../../hotes/ancien/renduDAventure';
import { casesDuNiveau } from '../../../../src/engine/casesDeCarriere';
import { describe, expect, it } from 'vitest';
import * as J from '../jeu';
import {
  articleDuCatalogue,
  formatMoney,
  libelleDeCarac,
  maniement,
  progression,
  toBrass, humanizeRefus,
} from '../noyau';
import { createHero } from '../../../../src/engine/character';
import { testValue } from '../../../../src/noyau';
import { ecranDuHeros, progressionDuHeros } from './fiche';
import { panneauDeService } from './services';
import { refusEnBulle } from '../../../../hotes/ancien/aventure.testkit';
import { alchimiste4eAvecMetiers, heros4e, recrue5e } from '../jeu/recrue5e.testkit';
import { poserLaBourse, poserLesTrophees } from '../jeu/bourse.testkit';
import { cibleDuJetDeCombat, cibleDuTest } from '../../../../src/engine/tests';
import { frequenceDuDe } from '../../../../src/noyau/frequenceDuDe.testkit';
import { poserLeNiveau } from '../jeu/hameau.testkit';
import { duProfil } from '../jeu/groupe.testkit';

/** Une partie à la salle d'armes au palier 1, sous le cœur `coeur` (absent : celui du jeu), le Soldat du roster riche de PX. */
function salle(graine = 3, coeur?: J.Coeur) {
  const e = J.nouvellePartie(graine, coeur);
  poserLeNiveau(e, 'salle', 1);
  const h = e.roster.find(duProfil(e, 'soldat'))!;
  h.c.xp = 900;
  return { e, h };
}

/** Une partie à la salle d'armes au palier `palier`, un héros 4e de `carriere` (`heros4e`) au roster,
 *  riche de `xp` PX. */
function salle4e(carriere: string, palier: number, xp: number) {
  const e = J.nouvellePartie(3);
  poserLeNiveau(e, 'salle', palier);
  const h = heros4e(carriere, 3, xp, createHero);
  e.etat.fixerLeGroupe([...e.etat.party, h.c]);
  return { e, h: e.heros(h.c.id)! };
}

/** L'aperçu (`data-apercu`) d'une balise ouvrante. */
const apercuDe = (balise: string): { texte: string } =>
  JSON.parse(balise.match(/data-apercu="([^"]*)"/)![1].replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));

/** Le bouton de pas de la Caractéristique `k` : sa balise ouvrante et son libellé. */
function boutonDuPas(html: string, k: string): { balise: string; libelle: string } {
  const [tout, balise] = html.match(new RegExp(`(<button[^>]*data-a="pas"[^>]*data-k="${k}"[^>]*>)[\\s\\S]*?</button>`))!;
  return { balise, libelle: tout.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() };
}
const apercuDuPas = (html: string, k: string) => apercuDe(boutonDuPas(html, k).balise);

describe('un seul écran de progression', () => {
  it('la salle d’armes et l’onglet Progression de la fiche posent le même bloc', () => {
    const { e, h } = salle();
    const bloc = rendre(progressionDuHeros(e, h));
    const cadre = rendre(panneauDeService({ e, client: h.c.id, emplacement: 'main', dest: null, choix: new Set(), congediement: null }, 'salle').cadre);
    expect(cadre).toContain(bloc);
    expect(rendre(ecranDuHeros({ e, congediement: null }, h.c.id, null))).toContain(bloc);
    expect(rendre(ecranDuHeros({ e, congediement: null }, h.c.id, 'progression'))).toContain(bloc);
  });

  it('l’aperçu du pas de CC dit le Test d’attaque de l’arme tenue et l’écart de ses chances, tels que le noyau les joue', () => {
    const { e, h } = salle();
    const arme = J.panoplie(h).main!.id!;
    const chances = (m: ReturnType<typeof maniement>, c: typeof h.c) => frequenceDuDe(c, m.designe, cibleDuJetDeCombat(m.attaque), e.etat.catalogue);
    const avant = maniement(h.c, arme, e.etat.catalogue);
    const chancesAvant = chances(avant, h.c);
    const { texte } = apercuDuPas(rendre(progressionDuHeros(e, h)), 'capacite-de-combat');
    expect(J.acheterUnPas(e, h.c.id, { genre: 'carac', id: 'capacite-de-combat' }).refus).toBeNull();
    const apres = maniement(e.heros(h.c.id)!.c, arme, e.etat.catalogue);
    const ecart = chances(apres, e.heros(h.c.id)!.c) - chancesAvant;
    expect(ecart).toBeGreaterThan(0);
    expect(texte.split('\n')).toContain(`${articleDuCatalogue(arme).label} · ${avant.test} de ${avant.attaque} à ${apres.attaque} : +${ecart} % de chances de toucher`);
  });

  it('l’aperçu d’un Talent dit l’écart de chances du Test qu’il change, tel que le noyau le joue (Imperturbable, Calme)', () => {
    const { e, h } = salle4e('joueur-d-epee', 1, 900);
    const i = J.offresDeCarriere(e, h).talents.findIndex((t) => t.ref.id === 'imperturbable');
    expect(i).toBeGreaterThanOrEqual(0);
    const bouton = rendre(progressionDuHeros(e, h)).match(new RegExp(`<button[^>]*data-a="talent"[^>]*data-i="${i}"[^>]*>`))![0];
    const calme = { skill: { id: 'calme' } };
    const avant = testValue(h.c, calme);
    const chancesAvant = frequenceDuDe(h.c, calme, cibleDuTest(avant), e.etat.catalogue);
    expect(J.acheter(e, h.c.id, { genre: 'talent', ref: { id: 'imperturbable' } })).toBeNull();
    const apres = testValue(e.heros(h.c.id)!.c, calme);
    const ecart = frequenceDuDe(e.heros(h.c.id)!.c, calme, cibleDuTest(apres), e.etat.catalogue) - chancesAvant;
    expect(ecart).toBeGreaterThan(0);
    expect(apercuDe(bouton).texte.split('\n')).toContain(`Calme de ${avant} à ${apres} : +${ecart} % de chances`);
  });

  it('l’aperçu d’un Talent qui donne l’Avantage sans bouger la valeur dit l’écart de chances seul (Menaçant 5e, Intimidation)', () => {
    const { e, h } = salle();
    h.c.career = 'hors-la-loi-5e';
    h.c.careerLevel = 1;
    const i = J.offresDeCarriere(e, h).talents.findIndex((t) => t.ref.id === 'menacant');
    expect(i).toBeGreaterThanOrEqual(0);
    const bouton = rendre(progressionDuHeros(e, h)).match(new RegExp(`<button[^>]*data-a="talent"[^>]*data-i="${i}"[^>]*>`))![0];
    expect(apercuDe(bouton).texte).toMatch(/^Intimidation : \+\d+ % de chances$/m);
  });

  it('sous la 4e, un Talent qui ne change aucune valeur de combat n’a pas d’aperçu sur sa plaque (Tireur de précision sans arme à distance)', () => {
    /** La plaque du Tireur de précision d'un Soldat qui ne l'a pas pris, à la première graine qui en tire un. */
    const plaque = (graine: number): { e: J.PartieDuRoguelite; h: J.Heros; bouton: string } => {
      const { e, h } = salle(graine, '4e');
      const i = J.offresDeCarriere(e, h).talents.findIndex((t) => t.ref.id === 'tireur-de-precision');
      const bouton = rendre(progressionDuHeros(e, h)).match(new RegExp(`<button[^>]*data-a="talent"[^>]*data-i="${i}"[^>]*>`))?.[0];
      if (bouton) return { e, h, bouton };
      expect(graine, 'une graine sous 40 tire un Soldat sans le Talent').toBeLessThan(40);
      return plaque(graine + 1);
    };
    const { h, bouton } = plaque(3);
    expect(J.panoplie(h).tir).toBeUndefined();
    expect(bouton).not.toContain('data-apercu');
  });

  it('ferme le Talent Métal si l’Alchimiste humain possède déjà le Domaine du Feu. LDB 46 l.180', () => {
    const { e, h } = salle4e('alchimiste', 2, 900);
    h.c.careerLevel = 2;
    h.c.talents.push({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 });
    const offres = J.offresDeCarriere(e, h).talents;
    const i = offres.findIndex((t) => t.ref.id === 'magie-des-arcanes' && t.ref.spec === 'metal');
    const talent = offres[i];
    if (!talent?.refus) throw new Error('Le noyau doit offrir Métal avec un refus.');
    expect(talent.auMaxi).toBe(false);
    expect(h.c.xp).toBeGreaterThanOrEqual(talent.cout);
    const boutonDuTalent = () => rendre(progressionDuHeros(e, h)).match(new RegExp(`<button[^>]*data-a="talent"[^>]*data-i="${i}"[^>]*>`))![0];

    for (const xp of [900, 0]) {
      h.c.xp = xp;
      const bouton = boutonDuTalent();
      expect(bouton).toContain(' disabled');
      expect(bouton).toContain(refusEnBulle(humanizeRefus(talent.refus)));
    }
  });

  it('4e : le bouton du pas et les étapes du plan disent le gain réel du pas, au prix de `pasDe`', () => {
    const { e, h } = salle4e('soldat', 1, 900);
    const cible = J.offresDeCarriere(e, h).caracs[0].id;
    const K = { genre: 'carac', id: cible } as const;
    const membre = () => e.heros(h.c.id)!;
    const augs = () => membre().c.charAdvances?.[cible] ?? 0;
    while (augs() % 5 !== 2) expect(J.acheter(e, h.c.id, K)).toBeNull();
    const entame = J.pasDe(e, membre(), K)!;
    expect(entame.fois).toBe(3);
    const html = rendre(progressionDuHeros(e, membre()));
    expect(boutonDuPas(html, cible).libelle).toBe(`+3 · ${entame.prix} PX`);
    expect(apercuDe(html.match(/<div class="plan"[^>]*>/)![0]).texte.split('\n')).toContain(`${libelleDeCarac(cible, e.etat.catalogue).abr} +3 · ${entame.prix} PX`);
    expect(J.acheterUnPas(e, h.c.id, K).refus).toBeNull();
    const plein = J.pasDe(e, membre(), K)!;
    expect(plein.fois).toBe(5);
    expect(boutonDuPas(rendre(progressionDuHeros(e, membre())), cible).libelle).toBe(`+5 · ${plein.prix} PX`);
  });
});

describe('« Suivre le plan » et l’équipement du plan (MyEdO/game#5601)', () => {
  it('sans PX, le plan nomme d’abord les objets que le hameau remet, à leur prix, s’ouvre tant que le premier se paie, et le clic les achète tels quels', () => {
    const e = J.nouvellePartie(7);
    poserLaBourse(e, 10_000);
    poserLesTrophees(e, 10);
    J.ameliorer(e, 'salle');
    const { id } = J.recrue(e, J.PROFILS.find((p) => p.id === 'soldat')!).c;
    const membre = () => e.heros(id)!;
    const suivre = () => J.suivreLePlanDuHeros(e, id);
    membre().c.characteristics.force += 20;
    membre().c.xp = 5000;
    suivre();
    J.ameliorer(e, 'forge');
    J.ameliorer(e, 'forge');
    membre().c.xp = 0;
    expect(equipementManquant(membre().c).map((o) => o.ref.id)).toEqual(['plastron', 'heaume']);
    const objets = J.objetsDuPlanAuHameau(e, membre());
    expect(objets.map((o) => o.id)).toEqual(['plastron']);
    const plan = () => rendre(progressionDuHeros(e, membre())).match(/<div class="plan"[^>]*>[\s\S]*?<\/button>/)![0];
    const lignes = apercuDe(plan()).texte.split('\n');
    expect(lignes.slice(0, objets.length)).toEqual(objets.map((o) => `${o.label} · ${formatMoney(o.prix)}`));
    expect(lignes.slice(objets.length)).toEqual(lignes.slice(objets.length).map(() => expect.stringMatching(/ · \d+ PX$/)));
    expect(plan()).toMatch(/<button[^>]*class="[^"]*armee[^"]*"[^>]*data-a="plan"/);

    const bourse = toBrass(J.bourseDe(e.roster));
    const pris = suivre().achats.flatMap((a) => (a.genre === 'objet' ? [a.label] : []));
    expect(pris).toEqual(objets.map((o) => o.label));
    expect(bourse - toBrass(J.bourseDe(e.roster))).toBe(objets.reduce((s, o) => s + toBrass(o.prix), 0));
    expect(equipementManquant(membre().c)).toEqual([]);
  });
});

describe('le panneau d’exigences suit le modèle de progression du héros', () => {
  it('4e : Caractéristiques de carrière, huit Compétences et un Talent, à 5 × niveau points (LDB 07 l.124-131)', () => {
    const { e, h } = salle4e('soldat', 1, 900);
    const html = rendre(progressionDuHeros(e, h));
    const n = J.offresDeCarriere(e, h).caracs.length;
    expect(html).toMatch(new RegExp(`: \\+5 chacune</span><span class="cpt chiffres">\\d+ / ${n}</span>`));
    expect(html).toMatch(/>8 Compétences à \+5<\/span><span class="cpt chiffres">\d+ \/ 8<\/span>/);
    expect(html).toContain('<span>Un Talent de ce niveau</span>');
  });

  it('4e : le panneau compte six emplacements tenus malgré deux options de Métier à +10. VDM 30 l.36', () => {
    const e = J.nouvellePartie(3);
    poserLeNiveau(e, 'salle', 2);
    e.etat.fixerLeGroupe([...e.etat.party, alchimiste4eAvecMetiers(10, createHero).c]);
    const h = e.heros(e.etat.party[e.etat.party.length - 1].id)!;
    const html = rendre(progressionDuHeros(e, h));
    expect(progression(h.c, e.etat.catalogue).conditions).toContainEqual(expect.objectContaining({ genre: 'competences', n: 6, sur: 8 }));
    expect(html).toContain('8 Compétences à +10</span><span class="cpt chiffres">6 / 8</span>');
    expect(html.match(/<button[^>]*data-a="niveau"[^>]*>/)![0]).toContain(' disabled');
  });

  it('5e : les cases cochées au niveau sur leur seuil, les points de chaque valeur, un pas de +5 (CRB 048 l.45)', () => {
    const { e, h } = recrue5e(5000);
    const html = rendre(progressionDuHeros(e, h));
    expect(html).toContain(`<span>Cases de carrière cochées</span><span class="cpt chiffres">${casesDuNiveau(h.c, h.c.career!, 1)} / 10</span>`);
    expect(html).toContain(`<span class="points chiffres">+${h.c.charAdvances?.['capacite-de-combat'] ?? 0}</span>`);
    const pas = J.pasDe(e, h, { genre: 'carac', id: 'capacite-de-combat' })!;
    expect(pas).toMatchObject({ fois: 1, points: 5 });
    expect(boutonDuPas(html, 'capacite-de-combat').libelle).toBe(`+5 · ${pas.prix} PX`);
  });
});
