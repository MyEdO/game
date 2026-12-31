/**
 * Enseignes et statues animées (EERC 027 l.17) : les Caractéristiques que le gabarit fixe et le Trait Immunité qu'il ajoute ;
 * le Tintamarre vert (EERC 034 l.21) ; le Boulet et chaîne (EER 079 l.307). Joués sur le catalogue du jeu.
 */
import { sourceDeLaGraine } from '../rollSeam';
import { describe, it, expect } from 'vitest';
import { spawnEnemy, statblockDeLaCreature, statblockToCombatant } from './spawn';
import { type SpawnExtras } from './variantesDuProfil';
import { ouvrirLeBanc } from '../banc.testkit';
import { avanceEtapeCascade } from '../cascade.testkit';
import { fireRoundStartTriggers } from '../combat/roundHooks';
import { composerLeJeu } from '../../hote/catalogue';
import { testScene } from '../../scenes/scene.testkit';
import { bonusDeForce, caracDeProfil, effectiveChar, forceDuPorteur } from '../../engine/characteristics';
import { stacks } from '../../engine/pionsDEtat';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { effectiveWeaponDamage } from '../../engine/weaponDamage';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { schema as schemaDesGabarits } from '../../data/schemas/defs/creatures/creatureTemplates';
import type { Combatant } from '../../engine/types';

const FIXEES = ['intelligence', 'force-mentale', 'sociabilite'] as const;
const STATUE = { id: 'statue-animee-en-pierre' } as const;
const ELITE: NonNullable<SpawnExtras['gabarits']>[number] = { id: 'elite', choix: { skills: [{ id: 'corps-a-corps', spec: 'base' }, { id: 'corps-a-corps', spec: 'deux-mains' }] } };

describe.each(['4e', '5e'] as const)('Les signes des temps, %s', (coeur) => {
  const cat = composerLeJeu({ coeur, regles: {} });
  const naitre = (quoi: string, extras: SpawnExtras = {}, id = 'e'): Combatant =>
    spawnEnemy({ presetCreature: entreeDe('creatures', quoi, cat)!, presetId: quoi, gabarits: extras.gabarits }, id, undefined, sourceDeLaGraine, extras, cat);
  const naitreEnStatbloc = (quoi: string, extras: SpawnExtras = {}, id = 'e'): Combatant =>
    spawnEnemy({ statblock: statblockDeLaCreature(entreeDe('creatures', quoi, cat)!, id, sourceDeLaGraine, cat), gabarits: extras.gabarits }, id, undefined, sourceDeLaGraine, extras, cat);
  const fixees = (c: Combatant) => FIXEES.map((k) => effectiveChar(c, k, cat));
  const NULLES = [0, 0, 0];
  const immunites = (c: Combatant) => c.traits!.filter((t) => t.id === 'immunite').map((t) => t.arg).sort();
  const taille = (c: Combatant) => c.traits!.filter((t) => t.id === 'taille').map((t) => t.arg);

  it.each([['élite puis statue', [ELITE, STATUE]], ['statue puis élite', [STATUE, ELITE]]])('Caractéristiques aléatoires, %s : Int, FM et Soc 0 (EERC 027 l.17)', (_nom, gabarits) => {
    const extras = { gabarits: gabarits as SpawnExtras['gabarits'], randomChars: true, charAdvances: { 'force-mentale': 5 } };
    for (const id of ['a', 'b', 'c']) expect(fixees(naitre('orc', extras, id)), id).toEqual(NULLES);
  });

  it('le Trait facultatif Élite ne relève pas la valeur fixée (LDB 76 l.45 ; CRB 116 l.11)', () => {
    const c = naitre('orc', { gabarits: [STATUE], optionals: [{ id: 'elite' }, { id: 'intelligent' }] });
    expect(fixees(c)).toEqual(NULLES);
    expect(caracDeProfil(c, 'capacite-de-combat', cat)).toBe(entreeDe('creatures', 'orc', cat)!.char['capacite-de-combat']! + (coeur === '4e' ? 20 : 0));
  });

  it('un statbloc qui imprime Élite : Int, FM et Soc 0', () => {
    const c = statblockToCombatant({ type: 'statblock', label: 'S', char: { 'force-mentale': 40, intelligence: 25 }, traits: [{ id: 'elite' }] }, 's', sourceDeLaGraine, undefined, undefined, { gabarits: [STATUE] }, cat);
    expect(fixees(c)).toEqual(NULLES);
  });

  it.each([
    ['imperturbable', 'repurgateur'], ['perspicace', 'erudit'], ['affable', 'avocat'],
  ])('un profil qui imprime %s (%s), Caractéristiques aléatoires, élite puis statue : Int, FM et Soc 0 par les deux naissances (LDB 10 l.18)', (talent, quoi) => {
    expect(entreeDe('creatures', quoi, cat)!.talents.map((t) => t.id)).toContain(talent);
    const DE_L_AUTEUR = [[], [{ id: 'affable' }, { id: 'imperturbable' }, { id: 'perspicace' }]] satisfies SpawnExtras['talents'][];
    for (const talents of DE_L_AUTEUR) for (const nait of [naitre, naitreEnStatbloc]) {
      expect(fixees(nait(quoi, { gabarits: [ELITE, STATUE], randomChars: true, talents })), `${nait.name}, ${talents.length} Talents d'auteur`).toEqual(NULLES);
    }
  });

  it.each(['orc', 'repurgateur'])('%s : ses Blessures partent de celles du livre, par les deux naissances ; seul Fabriqué y met la Force au lieu de la Force Mentale (LDB 85 l.142)', (quoi) => {
    const { B, force, 'force-mentale': fm } = entreeDe('creatures', quoi, cat)!.char;
    const attendues = B! + Math.floor(force! / 10) - Math.floor(fm! / 10);
    for (const nait of [naitre, naitreEnStatbloc]) {
      const c = nait(quoi, { gabarits: [STATUE] });
      expect([c.wounds.max, c.wounds.current], nait.name).toEqual([attendues, attendues]);
    }
  });

  it('le basilic-enseigne garde Immunité (Poison) et gagne Immunité (Critiques), une fois chacune', () => {
    const c = naitre('basilic', { gabarits: [{ id: 'enseigne-animee' }] });
    expect(immunites(c)).toEqual(['critiques', 'poison']);
    const deja = naitre('carcasse-de-vache', { gabarits: [{ id: 'enseigne-animee' }] });
    expect(immunites(deja)).toEqual(['armes-contondantes', 'critiques', 'empaleuse', 'fleches-carreaux']);
  });

  it('la Taille d’un gabarit remplace toujours celle de la créature (TT 10 l.193)', () => {
    expect(taille(naitre('troll'))).toEqual(['grande']);
    const vieux = naitre('troll', { gabarits: [{ id: 'vieux-troll', choix: { talents: [{ id: 'bon-marcheur', spec: 'rocailleux' }] } }] });
    expect([taille(vieux), vieux.size]).toEqual([['enorme'], 'enorme']);
  });

  it('le schéma refuse une Caractéristique fixée et augmentée', () => {
    const gabarit = (caracteristiques: object) => parserSousCatalogue(schemaDesGabarits, [{ id: 'g', type: 'creatureTemplates', label: 'G', source: { book: 'empire-en-ruine-compagnon', page: 23 }, characteristics: caracteristiques, caracteristiquesFixees: { intelligence: 0 } }], cat);
    expect(gabarit({ force: 5 }).success).toBe(true);
    expect(gabarit({ intelligence: 5 }).error?.issues.map((i) => i.path.join('.'))).toEqual(['0.caracteristiquesFixees.intelligence']);
  });

  it('le Tintamarre assourdit à 10 m ou moins, allié compris, qui rate un Test d’Endurance Complexe, au début du Round, d’un seul État pour plusieurs musiciens (EERC 034 l.21)', () => {
    /** `de` : le dé que posent les joueurs ; l'allié, tenu par la machine, tire le sien. */
    const jouer = (de: number, enduranceDeLAllie: number, second = false) => {
      const banc = ouvrirLeBanc({ catalogue: cat });
      const personnage = (id: string, x: number, camp: Combatant['camp'], endurance = 45) => {
        const c = combattantDeTest({ id, label: id, camp, pos: { x, y: 0 } });
        c.characteristics.endurance = endurance;
        return c;
      };
      const musicien = { ...naitre('tintamarre-vert'), id: 'musicien', pos: { x: 0, y: 0 } };
      const autres = [...(second ? [{ ...naitre('tintamarre-vert'), id: 'second', pos: { x: 0, y: 0 } }] : []), personnage('heros', 10, 'groupe'), personnage('loin', 11, 'groupe'), personnage('allie', 5, 'ennemis', enduranceDeLAllie)];
      banc.setState({ party: autres.filter((c) => c.camp === 'groupe') });
      banc.getState().lancerLaScene(testScene());
      banc.getState().lancerLeCombat('enc-mutants');
      banc.getState().fenetreValider('debutDuRound');
      banc.abandonner();
      const { battle, scene } = banc.getState();
      banc.setState({ scene: { ...scene!, metresPerTile: 1 }, battle: { ...battle!, combatants: [musicien, ...autres], log: [] }, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [] });
      banc.getState().ensemencerLeTirage(2);
      fireRoundStartTriggers(banc.getState, banc.setState, () => {}, 1);
      for (let n = 0; n < 20 && banc.getState().pendingCascade?.participants.length; n++) avanceEtapeCascade(banc.getState, () => de);
      return banc.getState().battle!.combatants.map((c) => [c.id, stacks(c, 'assourdi', cat)]);
    };
    expect(entreeDe('traits', 'tintamarre', cat)!.effects).toMatchObject([{ on: { radiusM: 10 }, flow: { test: { difficulty: 'complexe' } } }]);
    expect(jouer(40, 1)).toEqual([['musicien', 0], ['heros', 1], ['loin', 0], ['allie', 1]]);
    expect(jouer(99, 1, true).filter(([id]) => id === 'heros' || id === 'allie')).toEqual([['heros', 1], ['allie', 1]]);
    expect(jouer(30, 99)).toEqual([['musicien', 0], ['heros', 0], ['loin', 0], ['allie', 0]]);
  });

  it('le Fanatique du clan Jabo’fou frappe au Boulet et chaîne : Longue, BF+6 et ses quatre Atouts (EER 079 l.307, l.325)', () => {
    const cat = composerLeJeu({ coeur, regles: { 'profils-empire-en-ruine': true } });
    const c = spawnEnemy({ presetCreature: entreeDe('creatures', 'fanatique-du-clan-jabo-fou', cat)!, presetId: 'fanatique-du-clan-jabo-fou' }, 'e', undefined, sourceDeLaGraine, {}, cat);
    const arme = c.weapons.find((w) => w.trappingId === 'boulet')!;
    expect(arme.reach).toBe('Longue');
    expect(arme.qualities.map((q) => q.id).sort()).toEqual(['a-enroulement', 'assommante', 'devastatrice', 'percutante']);
    expect(effectiveWeaponDamage(arme, forceDuPorteur(c, cat), cat)).toBe(bonusDeForce(c, cat) + 6);
  });
});
