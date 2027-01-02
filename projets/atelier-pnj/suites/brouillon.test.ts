// @vitest-environment jsdom
/** Le brouillon entier d'un personnage créé façon PJ : sa naissance, l'importance que sa fiche écrit, la fiche qui suit
 *  l'écart de deux brouillons, l'identité qu'il range à l'atelier, et la page qui le garde ou en tire un neuf.
 *  MyEdO/game#7427 */
import { careersForSpecies } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import { describe, expect, it } from 'vitest';
import { apresLeGeste, entreeDe, especesOffertes, etatCivilDuBrouillon, newDraft, refusDuBrouillon, rubriquesDeLaPage, toBrass } from '../../../src/noyau';
import { aLaBourse, bourseDuPersonnage } from '../possessions';
import {
  aLAugmentationDeCaracteristique,
  auNomFixe,
  auRangDuTalent,
  brouillonDuPJ,
  carrieresOuvertes,
  divinitesOffertes,
  entreesDuCodex,
  faconPJ,
  fautesDuPersonnage,
  ficheALaDivinite,
  libelleDe,
  physiqueEnUneLigne,
  sansLaCompetence,
  selonLeBrouillon,
  specialisationsDe,
  type CharKey,
  type CreatorDraft,
  type SceneEntity,
} from '../atelier';
import { avecLesSorts, suiviALaDivinite } from '../magie';
import { chargerLePnjEnCours, CLE_DU_STOCKAGE, ecrireLeDocument, identiteDuBrouillon, lireLeDocument, type PnjGarde } from '../mesPnj';
import { projetDeLAtelier } from '../page';
import { cat, choisir, garder, garderEnTroupe, gardes, ouvrir, page, POS, presser, recharger } from './page.testkit';

const ESPECES = especesOffertes(newDraft(0), cat).filter((sp) => careersForSpecies(sp, false, cat).length);
const COUPLES = ESPECES.flatMap((sp) => careersForSpecies(sp, false, cat).map((c) => [sp.id, c.id] as const));
const [ESPECE, CARRIERE] = COUPLES[0];
/** La graine des brouillons tenus, qu'aucun tirage de la page ne rend. */
const GRAINE_TENUE = 99;
const IMPORTANT = { important: true } as const;
const VIDE: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS };
const auNiveau1 = (d: CreatorDraft) => faconPJ(VIDE, { brouillon: d }, { [d.careerId]: 1 });
const D = brouillonDuPJ(ESPECE, CARRIERE, GRAINE_TENUE, IMPORTANT);
/** Une saisie de la page, vide. */
const SAISIE = { valeur: '', rang: 0, cochee: false, nombre: false, i: 0 };
/** `ent` suivi du brouillon `de` au brouillon `vers`, sans divinité à part. */
const suivre = (ent: SceneEntity, de: CreatorDraft, vers: CreatorDraft) => selonLeBrouillon(ent, { brouillon: de }, { brouillon: vers });
/** Le premier brouillon des couples d'espèce et de carrière qui passe `test`. */
function brouillonOu<T>(test: (d: CreatorDraft) => T | undefined): [CreatorDraft, T] {
  for (const [espece, carriere] of COUPLES) {
    const d = brouillonDuPJ(espece, carriere, GRAINE_TENUE, IMPORTANT);
    const x = test(d);
    if (x !== undefined) return [d, x];
  }
  throw new Error('aucun couple');
}

describe('la naissance du brouillon', () => {
  it('une carrière hors de celles de l’espèce lève les restrictions, et le brouillon est complet ; une carrière ouverte les garde', () => {
    const [sp, hors] = ESPECES.flatMap((s) => {
      const ouvertes = new Set(careersForSpecies(s, false, cat).map((c) => c.id));
      return careersForSpecies(s, true, cat).filter((c) => !ouvertes.has(c.id)).slice(0, 1).map((c) => [s.id, c.id]);
    })[0];
    const d = brouillonDuPJ(sp, hors, 1, IMPORTANT);
    expect([d.careerId, d.ignoreRestrictions, refusDuBrouillon(d, cat)]).toEqual([hors, true, null]);
    expect([D.ignoreRestrictions, refusDuBrouillon(D, cat)]).toEqual([false, null]);
  });
});

describe('l’importance', () => {
  it('un Personnage Joueur et un PNJ important la portent ; un PNJ ordinaire non, sans Destin ni Résilience (LDB 17 l.9 ; LDB 18 l.46)', () => {
    const [pj, important, ordinaire] = [undefined, IMPORTANT, {}].map((pnj) => auNiveau1(brouillonDuPJ(ESPECE, CARRIERE, GRAINE_TENUE, pnj)));
    expect([pj.important, important.important, 'important' in ordinaire]).toEqual([true, true, false]);
    expect(important.heros!.fate + important.heros!.resilience).toBeGreaterThan(0);
    expect([ordinaire.heros!.fate, ordinaire.heros!.resilience]).toEqual([0, 0]);
  });

  it('la fiche suivie la perd et la reprend avec le brouillon, son Destin et sa Résilience avec elle', () => {
    const important = auNiveau1(D);
    const sans = brouillonDuPJ(ESPECE, CARRIERE, GRAINE_TENUE, {});
    const ordinaire = suivre(important, D, sans);
    expect(['important' in ordinaire, ordinaire.heros!.fate, ordinaire.heros!.resilience]).toEqual([false, 0, 0]);
    expect(suivre(ordinaire, sans, D)).toEqual(important);
  });

  it('elle part avec la fiche quand le PNJ quitte la façon PJ', () => {
    const racine = page();
    presser(racine, 'mode', 'heros');
    garder(racine);
    const importance = () => gardes().map((p) => p.entite.important);
    const avant = importance();
    presser(racine, 'mode', 'profil');
    expect([avant, importance()]).toEqual([[true], [undefined]]);
  });
});

describe('la fiche qui suit l’écart de deux brouillons', () => {
  const tries = (l: readonly unknown[]) => l.map((x) => JSON.stringify(x)).sort();

  it('sans rien de l’auteur, elle est la fiche du second brouillon', () => {
    const apres = brouillonDuPJ(ESPECE, CARRIERE, GRAINE_TENUE + 1, {});
    const contenu = ({ heros, ...ent }: SceneEntity) => {
      const { skills, talents, trappings, spells, ...reste } = heros!;
      return { ...ent, ...reste, listes: [skills, talents, trappings, spells].map(tries) };
    };
    const attendue = contenu(auNiveau1(apres));
    expect(attendue.listes.slice(0, 2)).not.toEqual(contenu(auNiveau1(D)).listes.slice(0, 2));
    expect(contenu(suivre(auNiveau1(D), D, apres))).toEqual(attendue);
  });

  it('une Augmentation de Caractéristique déplacée se déplace, celles que l’auteur ajoute restent', () => {
    const [[de, n]] = Object.entries(D.charAdvancesAlloc).filter(([, v]) => v) as [CharKey, number][];
    const vers = (Object.keys(D.charAdvancesAlloc) as CharKey[]).find((k) => k !== de)!;
    const apres: CreatorDraft = { ...D, charAdvancesAlloc: { ...D.charAdvancesAlloc, [de]: n - 1, [vers]: (D.charAdvancesAlloc[vers] ?? 0) + 1 } };
    const ent = auNiveau1(D);
    const avances = ent.heros!.charAdvances;
    const ecrit = aLAugmentationDeCaracteristique(ent, de, (avances[de] ?? 0) + 7);
    const suivi = suivre(ecrit, D, apres).heros!;
    expect([suivi.charAdvances[de], suivi.charAdvances[vers]]).toEqual([(avances[de] ?? 0) + 6, (avances[vers] ?? 0) + 1]);
  });

  it('les Initiales suivent les jets du brouillon', () => {
    const apres: CreatorDraft = { ...D, charFaces: D.charFaces.map((f, i) => (i === 0 ? (f % 10) + 1 : f)) };
    const attendue = auNiveau1(apres);
    expect(attendue.heros!.initiales).not.toEqual(auNiveau1(D).heros!.initiales);
    expect(suivre(auNiveau1(D), D, apres)).toEqual(attendue);
  });

  it('une possession changée au choix de la création change, celle que l’auteur ajoute reste', () => {
    const possessions = (d: CreatorDraft) => JSON.stringify(auNiveau1(d).heros!.trappings);
    const [d, apres] = brouillonOu((x) => rubriquesDeLaPage(x, 'trappings', {}, cat)
      .flatMap((r) => (r.genre === 'choix' ? r.options.filter((o) => !o.choisie && !o.refus).map((o) => apresLeGeste(x, o.geste, cat)) : []))
      .find((y) => refusDuBrouillon(y, cat) === null && possessions(y) !== possessions(x)));
    const [ent, attendue] = [auNiveau1(d), auNiveau1(apres)];
    const deLAuteur = { texte: 'Objet de l’auteur' };
    const suivi = suivre({ ...ent, heros: { ...ent.heros!, trappings: [...ent.heros!.trappings, deLAuteur] } }, d, apres).heros!.trappings;
    expect(tries(suivi)).toEqual(tries([...attendue.heros!.trappings, deLAuteur]));
  });

  it('un sort retiré du brouillon part, celui que l’auteur ajoute reste', () => {
    const [d, [retire]] = brouillonOu((x) => (x.sortsChoisis.length ? x.sortsChoisis : undefined));
    const ent = auNiveau1(d);
    const ajoute = entreesDuCodex('spells').find((s) => !ent.heros!.spells.some((x) => x === s.id))!.id;
    const suivi = suivre(avecLesSorts(ent, [ajoute]), d, { ...d, sortsChoisis: d.sortsChoisis.filter((x) => x !== retire) });
    expect([...suivi.heros!.spells].sort()).toEqual([...ent.heros!.spells.filter((x) => x !== retire), ajoute].sort());
  });

  it('une Compétence retirée par l’auteur ne revient pas d’une reprise sans changement', () => {
    const ent = auNiveau1(D);
    const retiree = sansLaCompetence(ent, ent.heros!.skills.find((s) => s.advances > 0)!);
    expect(retiree.heros!.skills).toHaveLength(ent.heros!.skills.length - 1);
    expect(suivre(retiree, D, D)).toEqual(retiree);
  });

  it('un Talent au Maxi de l’auteur redescend quand les Initiales du brouillon baissent (LDB 10 l.18)', () => {
    const aux = (face: number): CreatorDraft => ({ ...D, charFaces: D.charFaces.map(() => face) });
    const tenu = auRangDuTalent(auNiveau1(aux(10)), { id: 'robuste' }, 99);
    const suivi = suivre(tenu, aux(10), aux(1));
    const rang = (ent: SceneEntity) => ent.heros!.talents.find((t) => t.id === 'robuste')!.times ?? 1;
    expect([fautesDuPersonnage(tenu), fautesDuPersonnage(suivi)]).toEqual([[], []]);
    expect(rang(suivi)).toBe(rang(auRangDuTalent(auNiveau1(aux(1)), { id: 'robuste' }, 99)));
    expect(rang(suivi)).toBeLessThan(rang(tenu));
  });

  it('les spécialisations d’un Talent partagent son Maxi, celles d’un Domaine non (LDB 10 l.18 ; LDB 46 l.180)', () => {
    const ent = auNiveau1(D);
    const deux = (id: string) => specialisationsDe('talents', id)!.slice(0, 2)
      .reduce<SceneEntity>((x, { id: spec }) => auRangDuTalent(x, { id, spec }, 99), { ...ent, heros: { ...ent.heros!, talents: [] } });
    for (const [id, n] of [['sens-aiguise', 1], ['magie-des-arcanes', 2]] as const) {
      const pris = deux(id);
      expect([pris.heros!.talents.length, fautesDuPersonnage(pris)], id).toEqual([n, []]);
    }
  });

  it('d’une autre espèce, seules ses carrières suivantes ouvertes restent, à leur Niveau', () => {
    const [espece, ouvertes] = ESPECES.map((sp) => [sp.id, carrieresOuvertes(sp.id, false).map((c) => c.id)] as const)
      .find(([, o]) => COUPLES.some(([sp, c]) => sp === ESPECE && c !== CARRIERE && !o.includes(c)) && COUPLES.some(([sp, c]) => sp === ESPECE && c !== CARRIERE && o.includes(c)))!;
    const deLEspece = COUPLES.filter(([sp, c]) => sp === ESPECE && c !== CARRIERE).map(([, c]) => c);
    const [gardee, fermee] = [deLEspece.find((c) => ouvertes.includes(c))!, deLEspece.find((c) => !ouvertes.includes(c))!];
    const premiere = ouvertes.find((c) => c !== CARRIERE && c !== gardee)!;
    const ent = faconPJ(VIDE, { brouillon: D }, { [CARRIERE]: 1, [fermee]: 1, [gardee]: 2 });
    expect(suivre(ent, D, brouillonDuPJ(espece, premiere, 1, IMPORTANT)).heros!.carrieres).toEqual({ [premiere]: 1, [gardee]: 2 });
  });

  it('la seconde carrière devenue la première garde le Niveau que le parcours lui tenait', () => {
    const autre = COUPLES.find(([sp, c]) => sp === ESPECE && c !== CARRIERE)![1];
    const ent = faconPJ(VIDE, { brouillon: D }, { [CARRIERE]: 1, [autre]: 3 });
    expect(suivre(ent, D, brouillonDuPJ(ESPECE, autre, GRAINE_TENUE, IMPORTANT)).heros!.carrieres).toEqual({ [autre]: 3 });
  });

  it('d’une autre première carrière, la fiche est refaite, la carrière neuve au Niveau 1', () => {
    const autre = COUPLES.find(([sp, c]) => sp === ESPECE && c !== CARRIERE)![1];
    const apres = brouillonDuPJ(ESPECE, autre, GRAINE_TENUE, IMPORTANT);
    const ent = faconPJ(VIDE, { brouillon: D }, { [CARRIERE]: 2 });
    expect(suivre(ent, D, apres)).toEqual(auNiveau1(apres));
  });
});

describe('l’identité du brouillon', () => {
  const NEUF: CreatorDraft = {
    ...D, label: 'Nom du brouillon', apparence: { ...D.apparence, sex: 'F' }, age: 31, height: 170, motivation: 'connaissance',
  };

  it('neuf : sexe, nom, physique, bourse tirée, motivation', () => {
    const p = identiteDuBrouillon(auNiveau1(NEUF), {}, undefined, NEUF);
    expect([p.entite.label, p.entite.appearance?.sex, p.apparence, p.apparenceDansLEncadre, p.bourseDansLEncadre]).toEqual(['Nom du brouillon', 'F', physiqueEnUneLigne(NEUF), true, true]);
    expect(p.apparence).toContain('31 ans');
    const { ecrite } = bourseDuPersonnage(p.entite);
    expect(ecrite).toEqual(etatCivilDuBrouillon(NEUF, cat).bourse);
    expect(toBrass(ecrite!)).toBeGreaterThan(0);
    expect(p.notes).toBe('Motivation : Connaissance');
  });

  it('repris : seuls les traits changés remplacent ceux de l’atelier, le reste des notes et le nom de l’auteur intacts', () => {
    const { entite, ...enveloppe } = identiteDuBrouillon(auNiveau1(NEUF), {}, undefined, NEUF);
    const tenu = { ...entite, label: 'Nom de l’auteur' };
    const notes = `En tête\n\n${enveloppe.notes}\nEn pied`;
    const inchange = identiteDuBrouillon(tenu, { ...enveloppe, notes, apparence: 'Balafré' }, NEUF, NEUF);
    expect(inchange).toEqual({ ...enveloppe, entite: tenu, notes, apparence: 'Balafré' });
    const repris = identiteDuBrouillon(tenu, { ...enveloppe, notes, apparence: 'Balafré' }, NEUF, { ...NEUF, apparence: { ...NEUF.apparence, sex: 'M' }, motivation: 'vengeance' });
    expect(repris).toEqual({ ...inchange, entite: { ...tenu, appearance: { ...tenu.appearance, sex: 'M' } }, notes: notes.replace('Connaissance', 'Vengeance') });
  });

  it('repris : le nom montré est le nom gardé, le sexe seul changé', () => {
    const anonyme = auNiveau1(NEUF);
    expect(anonyme.label).toBeUndefined();
    const avant = { ...NEUF, label: auNomFixe(anonyme).label! };
    const nomRepris = (apres: CreatorDraft) => identiteDuBrouillon(anonyme, {}, avant, apres).entite.label;
    expect(nomRepris(avant)).toBe(avant.label);
    expect(nomRepris({ ...avant, apparence: { ...avant.apparence, sex: 'M' } })).toBe(avant.label);
    expect(nomRepris({ ...avant, label: 'Nom neuf' })).toBe('Nom neuf');
  });

  it.each<[string, string | undefined, true | undefined, (neuve: string) => PnjGarde['apparence'], true | undefined]>([
    ['le physique tenu parmi le texte de l’auteur se remplace, l’encadré tel quel', `Balafré. ${physiqueEnUneLigne(NEUF)}, voûté`, undefined, (neuve) => `Balafré. ${neuve}, voûté`, undefined],
    ['un texte de l’auteur seul reçoit la ligne neuve à sa suite', 'Balafré', true, (neuve) => `Balafré, ${neuve}`, true],
    ['une apparence vide naît, à l’encadré', undefined, undefined, (neuve) => neuve, true],
  ])('repris : %s', (_, apparence, encadre, attendue, encadree) => {
    const apres = { ...NEUF, age: 32 };
    const p = identiteDuBrouillon(auNiveau1(NEUF), { ...(apparence ? { apparence } : {}), ...(encadre ? { apparenceDansLEncadre: encadre } : {}) }, NEUF, apres);
    expect([p.apparence, p.apparenceDansLEncadre]).toEqual([attendue(physiqueEnUneLigne(apres)), encadree]);
  });

  it('repris : la bourse tirée suit le brouillon, celle de l’auteur reste, une qui naît va à l’encadré', () => {
    const [avant, apres] = [NEUF, brouillonDuPJ(ESPECE, CARRIERE, GRAINE_TENUE + 1, IMPORTANT)];
    const [tiree, neuve] = [avant, apres].map((d) => etatCivilDuBrouillon(d, cat).bourse!);
    expect(toBrass(neuve)).not.toBe(toBrass(tiree));
    const deLAuteur = { gold: 50, silver: 0, brass: 0 };
    const reprise = (somme: typeof tiree | undefined) => {
      const p = identiteDuBrouillon(aLaBourse(auNiveau1(avant), somme), {}, avant, apres);
      return [bourseDuPersonnage(p.entite).ecrite, p.bourseDansLEncadre];
    };
    expect([reprise(tiree), reprise(deLAuteur), reprise(undefined)]).toEqual([[neuve, undefined], [deLAuteur, undefined], [neuve, true]]);
  });
});

describe('la page et le brouillon tenu', () => {
  /** La page rouverte sur un PNJ gardé du brouillon `d`, de graine tenue. */
  function rouverte(d: CreatorDraft): HTMLElement {
    const suivi = suiviALaDivinite(d, undefined);
    const racine = page(ecrireLeDocument([{ entite: { ...faconPJ(VIDE, suivi, { [d.careerId]: 1 }), id: 'pnj-tenu', label: 'Tenu' }, ...suivi }], []));
    ouvrir(racine);
    return racine;
  }
  const dernier = (racine: HTMLElement) => {
    garder(racine);
    const tous = gardes();
    return tous[tous.length - 1];
  };
  const ORDINAIRE = brouillonDuPJ(ESPECE, CARRIERE, GRAINE_TENUE, {});

  it('un PNJ façon PJ gardé, rechargé puis rouvert de sa ligne, retrouve le brouillon que sa fiche suit', () => {
    presser(page(), 'mode', 'heros');
    garder(document.querySelector('main')!);
    const [garde] = gardes();
    const racine = recharger();
    ouvrir(racine);
    expect([garde.brouillon === undefined, dernier(racine), gardes().length]).toEqual([false, garde, 1]);
  });

  it('monter de Niveau garde le brouillon et refait la fiche', () => {
    const racine = rouverte(ORDINAIRE);
    const [avant] = gardes();
    choisir(racine, 'niveau', '2');
    const p = dernier(racine);
    expect([p.brouillon, p.entite.heros!.carrieres]).toEqual([avant.brouillon, { [CARRIERE]: 2 }]);
    expect(p.entite.heros).toEqual(faconPJ(VIDE, { ...p, brouillon: p.brouillon! }, { [CARRIERE]: 2 }).heros);
  });

  it('changer de dieu garde le brouillon', () => {
    const [d] = brouillonOu((x) => (divinitesOffertes(x.careerId, x.speciesId).length > 1 ? true : undefined));
    const racine = rouverte(d);
    const dieux = divinitesOffertes(d.careerId, d.speciesId).map((x) => x.id);
    for (const dieu of dieux.slice(0, 2)) {
      choisir(racine, 'dieu', dieu);
      const p = dernier(racine);
      expect(p.brouillon!.seed).toBe(GRAINE_TENUE);
      expect(p.divinite ?? p.brouillon!.careerTalent!.spec).toBe(dieu);
    }
  });

  it('changer d’espèce ou retirer tire un brouillon neuf, au même genre de personnage', () => {
    const autre = ESPECES.find((sp) => sp.id !== ESPECE)!.id;
    for (const geste of [(r: HTMLElement) => choisir(r, 'espece', autre), (r: HTMLElement) => presser(r, 'retirer')]) {
      const racine = rouverte(ORDINAIRE);
      geste(racine);
      const p = dernier(racine);
      expect(p.brouillon!.seed).not.toBe(GRAINE_TENUE);
      expect([p.brouillon!.pnj, 'important' in p.entite]).toEqual([{}, false]);
    }
  });

  it('chaque membre d’une troupe tire son brouillon, au même genre de personnage', () => {
    const racine = rouverte(ORDINAIRE);
    garderEnTroupe(racine, 2);
    expect(gardes().slice(1).map((p) => [p.brouillon!.seed === GRAINE_TENUE, p.brouillon!.pnj])).toEqual([[false, {}], [false, {}]]);
  });
});

describe('la reprise engagée à la page', () => {
  /** L'atelier rouvert sur le PNJ gardé du brouillon `d` au parcours `carrieres`. */
  function atelier(d: CreatorDraft, carrieres = { [d.careerId]: 1 }) {
    localStorage.clear();
    localStorage.setItem(CLE_DU_STOCKAGE, ecrireLeDocument([{ entite: { ...faconPJ(VIDE, { brouillon: d }, carrieres), id: 'pnj-tenu', label: 'Tenu' }, brouillon: d }], []));
    const p = projetDeLAtelier(() => 1);
    p.saisir('ouvrir', SAISIE);
    return p;
  }
  /** La reprise engagée au brouillon que rend `changer` : ce que l'atelier dit. */
  function reprendre(p: ReturnType<typeof atelier>, changer: (d: CreatorDraft) => CreatorDraft): string {
    const c = p.creation('reprise');
    c.partie.partie.fermer();
    c.garder(changer(c.brouillon));
    p.memoriser();
    return p.donnees().message;
  }

  it('un Talent que l’auteur ajoute, puis que le brouillon choisit, tient à son Maxi : le PNJ gardé se relit', () => {
    const [d, [apres, talent]] = brouillonOu((x) => rubriquesDeLaPage(x, 'skills.talents', {}, cat)
      .flatMap((r) => (r.genre === 'choix' && r.id.startsWith('option/') ? r.options.filter((o) => !o.choisie && !o.refus).map((o) => apresLeGeste(x, o.geste, cat)) : []))
      .filter((y) => refusDuBrouillon(y, cat) === null)
      .map((y) => [y, auNiveau1(y).heros!.talents.find((t) => entreeDe('talents', t.id, cat)?.max === 1 && !t.spec && !auNiveau1(x).heros!.talents.some((u) => u.id === t.id))] as const)
      .find((y): y is readonly [CreatorDraft, NonNullable<(typeof y)[1]>] => y[1] !== undefined));
    const p = atelier(d);
    p.saisir('ajouterTalent', { ...SAISIE, valeur: talent.id });
    p.saisir('garder', SAISIE);
    expect(gardes()[0].entite.heros!.talents.some((t) => t.id === talent.id)).toBe(true);
    reprendre(p, (rouvert) => ({ ...apres, label: rouvert.label }));
    const relu = projetDeLAtelier(() => 1).donnees();
    expect([relu.personnages, relu.message]).toEqual([1, '']);
    expect(gardes()[0].entite.heros!.talents.filter((t) => t.id === talent.id).map((t) => t.times ?? 1)).toEqual([1]);
  });

  it('une espèce qui ferme une carrière suivante la retire, et l’atelier le dit', () => {
    const [espece, premiere, fermee] = ESPECES.flatMap((sp) => {
      const ouvertes = carrieresOuvertes(sp.id, false).map((c) => c.id);
      const hors = COUPLES.find(([e, c]) => e === ESPECE && c !== CARRIERE && !ouvertes.includes(c));
      const autre = ouvertes.find((c) => c !== CARRIERE);
      return hors && autre ? [[sp.id, autre, hors[1]]] : [];
    })[0];
    const p = atelier(D, { [CARRIERE]: 1, [fermee]: 1 });
    const dit = reprendre(p, (d) => ({ ...brouillonDuPJ(espece, premiere, 1, IMPORTANT), label: d.label }));
    expect(dit).toBe(`Tenu est gardé. Sa fiche est refaite pour sa nouvelle espèce et sa nouvelle carrière. ${libelleDe('careers', fermee)} retirée : carrière fermée à son Espèce.`);
    const { heros } = chargerLePnjEnCours().pnj!.entite;
    expect([heros!.species.id, heros!.carrieres, gardes().length]).toEqual([espece, { [premiere]: 1 }, 1]);
  });

  it('une première carrière changée se dit seule ; une fiche refusée se dit en français de jeu et ne change rien', () => {
    const autre = COUPLES.find(([sp, c]) => sp === ESPECE && c !== CARRIERE)![1];
    const p = atelier(D);
    const avant = JSON.stringify(gardes());
    expect(reprendre(p, (d) => ({ ...d, careerId: 'inconnue' }))).toBe('Fiche refusée : ces choix ne font pas un personnage complet.');
    expect(JSON.stringify(gardes())).toBe(avant);
    expect(reprendre(p, (d) => ({ ...brouillonDuPJ(ESPECE, autre, 1, IMPORTANT), label: d.label }))).toBe('Tenu est gardé. Sa fiche est refaite pour sa nouvelle carrière.');
  });

  it('une carrière suivante fermée à l’espèce, ajoutée malgré les restrictions, se refuse en français de jeu', () => {
    const p = atelier(D);
    p.saisir('ignorer', { ...SAISIE, cochee: true });
    const fermee = carrieresOuvertes(ESPECE, true).find((c) => !carrieresOuvertes(ESPECE, false).some((o) => o.id === c.id))!;
    p.saisir('carriere', { ...SAISIE, valeur: fermee.id, rang: 1 });
    expect(p.donnees().message).toBe(`Fiche refusée : ${fermee.label}, carrière fermée à son Espèce.`);
  });
});

describe('un brouillon relu du document', () => {
  it('l’espèce et la carrière de la fiche bâtie sont celles du brouillon, pour chaque espèce', () => {
    for (const [espece, carriere] of ESPECES.map((sp) => COUPLES.find(([e]) => e === sp.id)!)) {
      const { species, carrieres } = ficheALaDivinite(brouillonDuPJ(espece, carriere, 1, IMPORTANT), { [carriere]: 1 }, undefined);
      expect([species.id, Object.keys(carrieres)]).toEqual([espece, [carriere]]);
    }
  });
});

describe('un brouillon abîmé au document', () => {
  const entite = { ...auNiveau1(D), label: 'Abîmé' };
  const autre = COUPLES.find(([sp]) => sp !== ESPECE)!;
  const [HORS] = carrieresOuvertes(ESPECE, true).filter((c) => !carrieresOuvertes(ESPECE, false).some((o) => o.id === c.id));
  const seconde = COUPLES.find(([sp, c]) => sp === ESPECE && c !== CARRIERE)![1];
  it.each<[string, unknown, string, Record<string, number>?]>([
    ['null', null, 'ses choix ne se lisent pas'],
    ['une clé de trop', { ...D, inconnue: 1 }, 'ses choix ne se lisent pas'],
    ['un Talent inconnu', { ...D, careerTalent: { id: 'inconnu' } }, 'Un Talent de ce personnage n’existe plus : choisissez-en un autre'],
    ['un brouillon incomplet', { ...D, label: '' }, 'Donnez un nom à votre personnage'],
    ['un brouillon d’une autre espèce', brouillonDuPJ(autre[0], CARRIERE, 1, IMPORTANT), 'son brouillon est d’une autre espèce que sa fiche'],
    ['un brouillon d’une autre carrière', brouillonDuPJ(ESPECE, seconde, 1, IMPORTANT), 'son brouillon est d’une autre carrière que sa fiche'],
    ['une carrière suivante fermée à son espèce', D, `${HORS.label} : carrière fermée à son Espèce`, { [CARRIERE]: 1, [HORS.id]: 1 }],
  ])('%s : le PNJ gardé sans lui, sa fiche intacte, et c’est dit', (_, brouillon, raison, carrieres = entite.heros!.carrieres) => {
    const tenue = { ...entite, heros: { ...entite.heros!, carrieres } };
    const document = JSON.stringify({ ...JSON.parse(ecrireLeDocument([], [])), pnj: [{ entite: tenue, notes: 'Notes', brouillon }] });
    expect(lireLeDocument(document)).toEqual({ pnj: [{ entite: tenue, notes: 'Notes' }], rencontres: [], refus: [`Abîmé : sa création pas à pas ne se reprend pas (${raison}).`], ecartes: { pnj: [], rencontres: [] } });
  });
});
