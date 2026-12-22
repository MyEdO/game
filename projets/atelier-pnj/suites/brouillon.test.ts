// @vitest-environment jsdom
/** Le brouillon entier d'un personnage créé façon PJ : sa naissance, l'importance que sa fiche écrit, la fiche qui suit
 *  l'écart de deux brouillons, l'identité qu'il range à l'atelier, et la page qui le garde ou en tire un neuf.
 *  MyEdO/game#7427 */
import { describe, expect, it } from 'vitest';
import {
  apresLeGeste,
  careersForSpecies,
  especesOffertes,
  etatCivilDuBrouillon,
  newDraft,
  refusDuBrouillon,
  rubriquesDeLaPage,
  toBrass,
} from '../../../src/noyau';
import {
  aLAugmentationDeCaracteristique, avecLesSorts, bourseDuPersonnage, brouillonDuPJ, divinitesOffertes, entreesDuCodex, faconPJ, physiqueEnUneLigne,
  selonLeBrouillon, suiviALaDivinite, type CharKey, type CreatorDraft, type SceneEntity,
} from '../atelier';
import { ecrireLeDocument, identiteDuBrouillon, lireLeDocument } from '../mesPnj';
import { cat, choisir, garderEnTroupe, gardes, page, POS, presser } from './page.testkit';

const ESPECES = especesOffertes(newDraft(0), cat).filter((sp) => careersForSpecies(sp, false, cat).length);
const COUPLES = ESPECES.flatMap((sp) => careersForSpecies(sp, false, cat).map((c) => [sp.id, c.id] as const));
const [ESPECE, CARRIERE] = COUPLES[0];
/** La graine des brouillons tenus, qu'aucun tirage de la page ne rend. */
const GRAINE_TENUE = 99;
const IMPORTANT = { important: true } as const;
const VIDE: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS };
const auNiveau1 = (d: CreatorDraft) => faconPJ(VIDE, { brouillon: d }, { [d.careerId]: 1 });
const D = brouillonDuPJ(ESPECE, CARRIERE, GRAINE_TENUE, IMPORTANT);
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
    presser(racine, 'garder');
    presser(racine, 'mode', 'profil');
    presser(racine, 'garder');
    expect(gardes().map((p) => p.entite.important)).toEqual([true, undefined]);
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
    const deLAuteur = { text: 'Objet de l’auteur' };
    const suivi = suivre({ ...ent, heros: { ...ent.heros!, trappings: [...ent.heros!.trappings, deLAuteur] } }, d, apres).heros!.trappings;
    expect(tries(suivi)).toEqual(tries([...attendue.heros!.trappings, deLAuteur]));
  });

  it('un sort retiré du brouillon part, celui que l’auteur ajoute reste', () => {
    const [d, [retire]] = brouillonOu((x) => (x.pettySpells.length ? x.pettySpells : undefined));
    const ent = auNiveau1(d);
    const ajoute = entreesDuCodex('spells').find((s) => !ent.heros!.spells.some((x) => x === s.id))!.id;
    const suivi = suivre(avecLesSorts(ent, [ajoute]), d, { ...d, pettySpells: d.pettySpells.filter((x) => x !== retire) });
    expect([...suivi.heros!.spells].sort()).toEqual([...ent.heros!.spells.filter((x) => x !== retire), ajoute].sort());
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
    ...D, label: 'Nom du brouillon', apparence: { ...D.apparence, sex: 'F' }, age: 31, height: 170, motivation: 'Savoir', ambitionShort: 'Manger', ambitionLong: '',
  };

  it('neuf : sexe, nom, physique, bourse tirée, motivation et ambitions, une vide n’écrit aucune ligne', () => {
    const p = identiteDuBrouillon(auNiveau1(NEUF), {}, undefined, NEUF);
    expect([p.entite.label, p.entite.appearance?.sex, p.apparence, p.apparenceDansLEncadre, p.bourseDansLEncadre]).toEqual(['Nom du brouillon', 'F', physiqueEnUneLigne(NEUF), true, true]);
    expect(p.apparence).toContain('31 ans');
    const { ecrite } = bourseDuPersonnage(p.entite);
    expect(ecrite).toEqual(etatCivilDuBrouillon(NEUF, cat).bourse);
    expect(toBrass(ecrite!)).toBeGreaterThan(0);
    expect(p.notes).toBe('Motivation : Savoir\nAmbition à court terme : Manger');
  });

  it('repris : seuls les traits changés remplacent ceux de l’atelier, le reste des notes et le nom de l’auteur intacts', () => {
    const { entite, ...enveloppe } = identiteDuBrouillon(auNiveau1(NEUF), {}, undefined, NEUF);
    const tenu = { ...entite, label: 'Nom de l’auteur' };
    const notes = `En tête\n\n${enveloppe.notes}\nEn pied`;
    const inchange = identiteDuBrouillon(tenu, { ...enveloppe, notes, apparence: 'Balafré' }, NEUF, NEUF);
    expect(inchange).toEqual({ ...enveloppe, entite: tenu, notes, apparence: 'Balafré' });
    const repris = identiteDuBrouillon(tenu, { ...enveloppe, notes, apparence: 'Balafré' }, NEUF, { ...NEUF, apparence: { ...NEUF.apparence, sex: 'M' }, motivation: 'Vengeance' });
    expect(repris).toEqual({ ...inchange, entite: { ...tenu, appearance: { ...tenu.appearance, sex: 'M' } }, notes: notes.replace('Savoir', 'Vengeance') });
  });
});

describe('la page et le brouillon tenu', () => {
  /** La page rouverte sur un PNJ gardé du brouillon `d`, de graine tenue. */
  function rouverte(d: CreatorDraft): HTMLElement {
    const suivi = suiviALaDivinite(d, undefined);
    const racine = page(ecrireLeDocument([{ entite: { ...faconPJ(VIDE, suivi, { [d.careerId]: 1 }), id: 'pnj-tenu', label: 'Tenu' }, ...suivi }], []));
    presser(racine, 'ouvrir');
    return racine;
  }
  const dernier = (racine: HTMLElement) => {
    presser(racine, 'garder');
    const tous = gardes();
    return tous[tous.length - 1];
  };
  const ORDINAIRE = brouillonDuPJ(ESPECE, CARRIERE, GRAINE_TENUE, {});

  it('monter de Niveau garde le brouillon et refait la fiche', () => {
    const racine = rouverte(ORDINAIRE);
    const [avant] = gardes();
    choisir(racine, 'niveau', '2');
    const p = dernier(racine);
    expect([p.brouillon, p.entite.heros!.carrieres]).toEqual([avant.brouillon, { [CARRIERE]: 2 }]);
    expect(p.entite.heros).toEqual(faconPJ(VIDE, { ...p, brouillon: p.brouillon! }, { [CARRIERE]: 2 }).heros);
  });

  it('changer de dieu garde le brouillon', () => {
    const [d] = brouillonOu((x) => (divinitesOffertes(x.careerId).length > 1 ? true : undefined));
    const racine = rouverte(d);
    const dieux = divinitesOffertes(d.careerId).map((x) => x.id);
    for (const dieu of dieux.slice(0, 2)) {
      choisir(racine, 'dieu', dieu);
      const p = dernier(racine);
      expect(p.brouillon!.seed).toBe(GRAINE_TENUE);
      expect(p.divinite ?? p.brouillon!.careerTalent!.spec).toBe(dieu);
    }
  });

  it('changer d’espèce ou retirer tire un brouillon neuf, au même genre de personnage', () => {
    const autre = ESPECES.find((sp) => sp.id !== ESPECE)!.id;
    for (const geste of [(r: HTMLElement) => choisir(r, 'espece', autre), (r: HTMLElement) => presser(r, 'retirer'), (r: HTMLElement) => presser(r, 'auHasard')]) {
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

describe('un brouillon abîmé au document', () => {
  const entite = { ...auNiveau1(D), label: 'Abîmé' };
  const autre = COUPLES.find(([sp]) => sp !== ESPECE)!;
  it.each<[string, unknown]>([
    ['null', null],
    ['une clé de trop', { ...D, inconnue: 1 }],
    ['un Talent inconnu', { ...D, careerTalent: { id: 'inconnu' } }],
    ['un brouillon incomplet', { ...D, label: '' }],
    ['un brouillon d’une autre espèce', brouillonDuPJ(autre[0], CARRIERE, 1, IMPORTANT)],
  ])('%s : le PNJ gardé sans lui, sa fiche intacte, et c’est dit', (_, brouillon) => {
    const document = JSON.stringify({ ...JSON.parse(ecrireLeDocument([], [])), pnj: [{ entite, notes: 'Notes', brouillon }] });
    expect(lireLeDocument(document)).toEqual({ pnj: [{ entite, notes: 'Notes' }], rencontres: [], refus: [expect.stringMatching(/^Abîmé : sa création pas à pas ne se reprend pas \([^.:]+\)\.$/)] });
  });
});
