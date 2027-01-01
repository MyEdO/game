import { armeDefensiveAUneMain } from '../engine/weaponGroup';
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { defenseModifiers } from '../engine/modificateursDAttaque';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import { refDeRegle } from '../engine/reglesChiffrees';
import { hasQuality } from '../engine/qualities/dispatch';
import type { Main, ModLine, SkillInstance, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { MELEE } from './combatDeTest.testkit';
import { jetsEnVue } from './jetsEnVue';
import { poserLObservateurDesJets } from '../engine/tests';
import { openAttackCascade } from './combat/attaque';
import { initialNet } from './etat';
import { type BattleState } from './etatDeBataille';
import { fenetreDeDefense } from './fenetreDeDefense';
import { gabaritDObjet, profilDArmeDuGabarit } from './index';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

const regle = refDeRegle('main-secondaire');
const ligneDeMainSecondaire = (lignes: ModLine[]) =>
  lignes.find((ligne) => ligne.ref?.category === regle.category && ligne.ref.id === regle.id)?.value;

const cac = (spec: string, advances: number): SkillInstance => ({ id: 'corps-a-corps', spec, characteristic: 'capacite-de-combat', advances });
/** Base 12 / Parade 12 : en main secondaire, Parade l'emporte par la pénalité qu'elle évite (12 + 20 > 12). */
const competences: SkillInstance[] = [cac('base', 12), cac('parade', 12)];

function profil(id: string, cat: Catalogue): Weapon {
  const gabarit = gabaritDObjet(id, undefined, undefined, cat);
  expect(gabarit, id).not.toBeNull();
  return profilDArmeDuGabarit(gabarit!, cat);
}

function cataloguesDeParade() {
  const repli = catalogueDuBanc();
  const documents = bibliothequeDe(repli);
  const groupes = collectionDuCatalogue('weaponGroups', repli);
  const B = catalogueDeTest({ ...documents, 'weaponGroups.json': groupes });
  const defensive = { id: 'defensive' } as const;
  const A = catalogueDeTest({
    ...documents,
    'weaponGroups.json': groupes.map((groupe) =>
      groupe.id === 'base' ? { ...groupe, qualities: [...(groupe.qualities ?? []), defensive] } : groupe),
  });
  const arme = profil('arme-simple', B);
  return { A, B, documents, arme, repli };
}

function avecLeRepli<T>(repli: Catalogue, jouer: () => T, lireLeCatalogueActuel?: () => Catalogue): T {
  const avant = catalogueBranche();
  brancherLeCatalogue(() => repli);
  try {
    expect(catalogueBranche()).toBe(repli);
    return jouer();
  } finally {
    brancherLeCatalogue(lireLeCatalogueActuel ?? (avant ? () => avant : null));
  }
}

function ouvrirLaDefense(banc: Banc, arme: Weapon, skills = competences): void {
  seedBattleRng(7);
  const ennemi = combattantDeTest({
    id: 'e', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, pos: { x: 1, y: 0 },
    engagedWith: [], weapons: [{ ...MELEE, uid: 'attaque', hand: 'main' }],
  });
  const armes: Weapon[] = [
    { ...arme, uid: 'principale', hand: 'main' },
    { ...arme, uid: 'secondaire', hand: 'secondaire' },
  ];
  const heros = combattantDeTest({
    id: 'h', camp: 'groupe', pos: { x: 0, y: 0 }, engagedWith: [], weapons: armes,
    characteristics: { 'capacite-de-combat': 45 }, skills,
  });
  const battle: BattleState = {
    combatants: [ennemi, heros], order: [ennemi.id, heros.id], baseOrder: [ennemi.id, heros.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  banc.abandonner();
  banc.setState({
    battle, mode: 'battle', scene: testScene(), pendingCascade: null,
    net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} },
  });
  const g = banc.getState;
  openAttackCascade(g, banc.setState, {
    attackerId: ennemi.id, targetId: heros.id, location: null, result: null, weaponUid: 'attaque',
  }, fixtureText('Attaque'), 'action/attaquer');
  lancerLAttaque(g());
  g().jetValider('cascade');
  expect(defenseEnCours(g())?.defenderId).toBe(heros.id);
  g().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(g()));
}

// LDB 62 l.149 ; LDB 10 l.50
describe('Parade sous le catalogue de sa partie', () => {
  it.each([
    ['griffes-de-poing', 1, true],
    ['poing-de-fer', 1, true],
    ['hallebarde', 2, false],
    ['epee-batarde', 2, false],
  ] as const)('le profil public de %s est Défensif et porte %s main(s)', (id, mains, attendu) => {
    const cat = catalogueDuBanc();
    const arme = profil(id, cat);
    expect(arme.hands).toBe(mains);
    expect(groupeDeLArme(arme, cat)).not.toBe('parade');
    expect(hasQuality(arme, 'defensive', cat)).toBe(true);
    expect(armeDefensiveAUneMain(arme, cat)).toBe(attendu);
  });

  it('applique et retire la qualité héritée du même profil dans la fenêtre, au dé et dans la ligne du résultat', () => {
    const { A, B, arme, repli } = cataloguesDeParade();
    const banc = ouvrirLeBanc({ catalogue: A });
    expect(arme.hands).toBe(1);
    expect(groupeDeLArme(arme, A)).toBe('base');
    expect(arme.qualities?.some((q) => q.id === 'defensive') ?? false).toBe(false);
    expect(hasQuality(arme, 'defensive', repli)).toBe(false);

    const cibles = avecLeRepli(repli, () => {
      const parcours: { cat: Catalogue; main: Main; malus?: number }[] = [
        { cat: A, main: 'secondaire' },
        { cat: B, main: 'secondaire', malus: -20 },
        { cat: A, main: 'secondaire' },
        { cat: B, main: 'main' },
      ];
      return parcours.map(({ cat, main, malus }) => {
        banc.recomposer(cat);
        ouvrirLaDefense(banc, arme);
        const g = banc.getState;
        expect(g().catalogue).toBe(cat);
        expect(catalogueBranche()).toBe(repli);
        expect(catalogueBranche()).not.toBe(g().catalogue);
        expect(armeDefensiveAUneMain(arme, cat)).toBe(cat === A);

        const uid = main === 'main' ? 'principale' : 'secondaire';
        g().jetRegler('cascade', 'armeDeParade', uid, idDeLaDefense(g()));
        expect(defenseEnCours(g())).toMatchObject({ mode: 'parade', parryWeaponUid: uid });
        const fenetre = fenetreDeDefense(g())!;
        expect(fenetre.parade).toMatchObject({ uid, hand: main });
        const avant = fenetre.jet!;
        expect(ligneDeMainSecondaire([...avant.mods, ...(avant.difficultyParts ?? [])]), 'ligne avant le dé').toBe(malus);
        expect(fenetre.reaction?.options.find((option) => option.valeur === 'parade')?.cible).toBe(avant.target);

        g().jetLancer('cascade', idDeLaDefense(g()));
        const pd = defenseEnCours(g())!;
        expect(pd.def?.target, 'cible du dé').toBe(avant.target);
        const resultat = pd.result!.defenderDetail!;
        expect(resultat.target).toBe(avant.target);
        expect(ligneDeMainSecondaire([...(resultat.mods ?? []), ...(resultat.difficultyParts ?? [])]), 'ligne après le dé').toBe(malus);
        expect(catalogueBranche()).toBe(repli);
        return avant.target;
      });
    }, () => banc.getState().catalogue);
    const [exemptee, penalisee, deNouveauExemptee] = cibles;
    expect(penalisee).toBe(exemptee - 20);
    expect(deNouveauExemptee).toBe(exemptee);
  });

  it('évite de lire la rangée sous un catalogue partiel pour la main principale ou sans arme', () => {
    const { A, arme } = cataloguesDeParade();
    const cat = catalogueDeTest({ ...bibliothequeDe(A), 'regles.json': [] });
    const porteur = combattantDeTest({ skills: competences });
    avecLeRepli(cat, () => {
      expect(entreeDe('regles', 'main-secondaire', cat)).toBeUndefined();
      expect(ligneDeMainSecondaire(defenseModifiers(porteur, 'parade', undefined, { ...arme, hand: 'main' }, cat).mods)).toBeUndefined();
      expect(ligneDeMainSecondaire(defenseModifiers(porteur, 'parade', undefined, undefined, cat).mods)).toBeUndefined();
    });
  });

  it('maintient la ligne sans Parade ou avec une arme Défensive à deux mains', () => {
    const { A, B, arme } = cataloguesDeParade();
    const secondaire = { ...arme, hand: 'secondaire' } as const;
    const hallebarde = { ...profil('hallebarde', A), hand: 'secondaire' } as const;
    const sansParade = combattantDeTest({ skills: competences.filter((skill) => skill.spec !== 'parade') });
    const avecParade = combattantDeTest({ skills: competences });
    avecLeRepli(B, () => {
      expect(ligneDeMainSecondaire(defenseModifiers(sansParade, 'parade', undefined, secondaire, A).mods)).toBe(-20);
      expect(ligneDeMainSecondaire(defenseModifiers(avecParade, 'parade', undefined, hallebarde, A).mods)).toBe(-20);
    });
  });

  it('lit la spécialisation du porteur dans le document des compétences de son catalogue', () => {
    const { A, arme } = cataloguesDeParade();
    const cat = catalogueDeTest({
      ...bibliothequeDe(A),
      'skills.json': collectionDuCatalogue('skills', A).map((skill) =>
        skill.id === 'corps-a-corps' ? { ...skill, specsSource: undefined } : skill),
    });
    const porteur = combattantDeTest({ skills: competences });
    const secondaire = { ...arme, hand: 'secondaire' } as const;
    avecLeRepli(A, () => {
      expect(ligneDeMainSecondaire(defenseModifiers(porteur, 'parade', undefined, secondaire, A).mods)).toBeUndefined();
      expect(ligneDeMainSecondaire(defenseModifiers(porteur, 'parade', undefined, secondaire, cat).mods)).toBe(-20);
    });
  });

  it('lit la rangée chiffrée et la capacité du talent Ambidextre dans le catalogue passé', () => {
    const { B, documents, arme } = cataloguesDeParade();
    const fiche = entreeDe('regles', 'main-secondaire', B)!;
    const catChiffre = catalogueDeTest({
      ...documents,
      'regles.json': collectionDuCatalogue('regles', B).map((def) =>
        def.id === fiche.id
          ? { ...fiche, rangees: fiche.rangees!.map((r) => r.id === 'parade-main-secondaire' ? { id: r.id, label: r.label, famille: r.famille, value: -15 } : r) }
          : def),
    });
    const repli = catalogueDeTest({
      ...documents,
      'talents.json': collectionDuCatalogue('talents', B).map((talent) =>
        talent.id === 'ambidextre' ? { ...talent, combat: undefined } : talent),
    });
    const secondaire = { ...arme, hand: 'secondaire' } as const;
    const porteur = combattantDeTest();
    const ambidextre = (times: number) => combattantDeTest({ talents: [{ talentId: 'ambidextre', times }] });
    avecLeRepli(repli, () => {
      expect(ligneDeMainSecondaire(defenseModifiers(porteur, 'parade', undefined, secondaire, B).mods)).toBe(-20);
      expect(ligneDeMainSecondaire(defenseModifiers(porteur, 'parade', undefined, secondaire, catChiffre).mods)).toBe(-15);
      expect(ligneDeMainSecondaire(defenseModifiers(ambidextre(1), 'parade', undefined, secondaire, B).mods)).toBe(-10);
      expect(ligneDeMainSecondaire(defenseModifiers(ambidextre(2), 'parade', undefined, secondaire, B).mods)).toBeUndefined();
      expect(ligneDeMainSecondaire(defenseModifiers(ambidextre(1), 'parade', undefined, secondaire, repli).mods)).toBe(-20);
    });
  });

  it.each([
    ['Base 15 / Parade 5 : Parade par la pénalité évitée', [cac('base', 15), cac('parade', 5)], 'parade', 50, undefined],
    ['Base 30 / Parade 5 : Base et sa pénalité', [cac('base', 30), cac('parade', 5)], 'base', 75, -20],
  ] as const)('annonce, jette et pénalise la même Spé en main secondaire — %s', (_cas, skills, spe, valeur, malus) => {
    const { A, arme } = cataloguesDeParade();
    const banc = ouvrirLeBanc({ catalogue: A });
    ouvrirLaDefense(banc, arme, [...skills]);
    const g = banc.getState;
    g().jetRegler('cascade', 'armeDeParade', 'secondaire', idDeLaDefense(g()));
    const annonce = jetsEnVue(g()).find((v) => v.flux === 'cascade')?.lignes.find((l) => l.genre === 'test' && l.id === 'defenseur');
    expect(annonce && 'reference' in annonce ? annonce.reference : undefined).toEqual({ genre: 'competence', id: 'corps-a-corps', spec: spe });
    const avant = fenetreDeDefense(g())!.jet!;
    expect(ligneDeMainSecondaire([...avant.mods, ...(avant.difficultyParts ?? [])]), 'ligne avant le dé').toBe(malus);

    const jetes: unknown[] = [];
    const precedent = poserLObservateurDesJets((jet, r, o) => {
      if (jet.porteur === 'h') jetes.push(jet.teste);
      precedent?.(jet, r, o);
    });
    try {
      g().jetLancer('cascade', idDeLaDefense(g()));
    } finally {
      poserLObservateurDesJets(precedent);
    }
    expect(jetes).toEqual([{ skill: { id: 'corps-a-corps', spec: spe } }]);
    const resultat = defenseEnCours(g())!.result!.defenderDetail!;
    expect(resultat.base, 'valeur nue').toBe(valeur);
    expect(ligneDeMainSecondaire([...(resultat.mods ?? []), ...(resultat.difficultyParts ?? [])]), 'ligne après le dé').toBe(malus);
  });
});
