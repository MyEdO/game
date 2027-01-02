import { expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Flow, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import { CHUTE_DE_TEST } from '../engine/chute.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { faitsDe } from '../engine/faits';
import { grantTrait } from '../engine/grantedTraits';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import { LIVRE_DE_LA_PSYCHOLOGIE } from '../engine/psychologieDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { applyEffects, refusDOuvrirLeFlow, relireLesConditionsDEtat, runFlow } from './effets/effets';
import { checkTriggers } from './effets/declencheurs';
import { MAIN_RENDUE } from './effets/marche';
import { ouvrirChute } from './effets/ops';
import { detailDeBranche, previsualiserLeTest } from './effets/branches';
import { flowFromEffects } from './monde/flow';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { emptyScene } from './monde/sceneNeuve';

const source = { book: 'livre-de-base', page: 1 };
const vide = catalogueDeTest({});
const classeVisee = idDeFixtureSousCatalogue('classe', 'classe-visee-du-test', undefined, vide);
const autreClasse = idDeFixtureSousCatalogue('classe', 'autre-classe-du-test', undefined, vide);
const carriere = 'carriere-du-test';
const trait = 'trait-du-test';
const immunite = 'assurance-du-test';
const classe = { kind: 'classeDeCarriere', classes: [classeVisee] } satisfies ConditionCondCtx;
const poser = (flag: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag } });

function cataloguePrive(classeDeLaCarriere: typeof classeVisee, prive: boolean): Catalogue {
  return catalogueDeTest({
    ...LIVRE_DE_SCENE,
    ...LIVRE_DE_LA_PSYCHOLOGIE,
    'classes.json': [classeVisee, autreClasse].map((id) => ({ id, type: 'classes', label: id, desc: '', source, trappings: [] })),
    'careers.json': [{ id: carriere, type: 'careers', label: 'Carrière du test', desc: '', source, class: { id: classeDeLaCarriere } }],
    'regles.json': [...LIVRE_DES_COMPETENCES['regles.json'], CHUTE_DE_TEST],
    'stakes.json': [{
      id: 'rencontre-psychologie', type: 'stakes', cascade: 'combat', form: 'descripteur',
      label: 'Rencontre du test', template: 'Surmonter la vision.', source,
    }],
    'traits.json': [{
      id: trait, type: 'traits', label: 'Trait du test', source,
      passive: prive ? [{ op: 'attrMod', attr: 'fortune', mod: 2 }, { op: 'charMod', characteristic: 'endurance', mod: 20 }] : [],
    }],
    'psychology.json': [...LIVRE_DE_LA_PSYCHOLOGIE['psychology.json'], {
      id: immunite, type: 'psychology', label: 'Assurance du test', source, marqueCouleur: '#808080', rendu: null, psychImmune: prive,
    }],
    'etats.json': [...LIVRE_DE_LA_PSYCHOLOGIE['etats.json'], { id: 'a-terre', type: 'etats', label: 'À Terre', source, marqueCouleur: '#808080' }],
    regles: { 'test-bandes-auto': prive ? 'normal' : 'off' },
  });
}

const a = cataloguePrive(classeVisee, true);
const b = cataloguePrive(autreClasse, false);
const c = cataloguePrive(autreClasse, false);

function sousCatalogue<T>(jouer: (banc: Banc, cat: Catalogue) => T): T[] {
  const banc = ouvrirLeBanc({ catalogue: a });
  brancherLeCatalogue(() => c);
  try {
    return [a, b, a].map((cat) => {
      banc.recomposer(cat);
      const porteur = combattantDeTest({
        id: 'h', camp: 'groupe', career: carriere, fate: 2, fortune: 0,
        characteristics: { force: 2, endurance: 31 }, wounds: blessuresDeBase(200),
        psychState: [{ type: immunite }],
      });
      grantTrait(porteur, { id: trait }, undefined, cat);
      banc.setState({
        scene: null, battle: null, pendingCascade: null, suspendedCascades: [], journal: [], flags: {},
        objectives: [], objectifsSoldes: [], party: [porteur],
      });
      expect(banc.getState().catalogue).toBe(cat);
      expect(catalogueBranche()).toBe(c);
      const resultat = jouer(banc, cat);
      expect(catalogueBranche()).toBe(c);
      return resultat;
    });
  } finally {
    brancherLeCatalogue(() => banc.getState().catalogue);
  }
}

it('la garde du déclencheur de zone lit la classe du groupe dans la partie', () => {
  expect(sousCatalogue((banc, cat) => {
    const scene = emptyScene('zone-du-test', 5, 5, cat);
    scene.triggers.push({ id: 'porte', rect: { x: 0, y: 0, w: 5, h: 5 }, once: true, when: classe, flow: poser('dans-la-zone') });
    banc.setState({ scene, partyPos: { x: 2, y: 2 } });
    checkTriggers(banc.getState, banc.setState);
    const { flags } = banc.getState();
    return [flags['dans-la-zone'], flags.__trigger_porte];
  })).toEqual([[true, true], [undefined, undefined], [true, true]]);
});

it('la probabilité de l’aperçu lit les bandes du Test de la partie', () => {
  expect(sousCatalogue((banc) => {
    const apercu = previsualiserLeTest(banc.getState(), ['h'], { test: { characteristic: 'force', difficulty: 'intermediaire' } });
    return [apercu?.ligne.target, apercu?.chances];
  })).toEqual([[2, 0.05], [2, 0.02], [2, 0.05]]);
});

it('le détail d’une branche ne dit que ce que les règles de la table laissent possible', () => {
  const siLaRegle = { kind: 'regle', rule: { id: 'test-bandes-auto' }, value: 'normal' } satisfies ConditionCondCtx;
  const effet = (id: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id }, value: 1 }] } });
  const flow: Flow = { kind: 'si', condition: siLaRegle, alors: effet('a-terre'), sinon: { kind: 'si', condition: { kind: 'all', of: [siLaRegle, classe] }, alors: effet('a-terre') } };
  const seul = (id: string) => detailDeBranche(effet(id), a).detail;
  expect(seul('a-terre')).toBeTruthy();
  expect([a, b].map((cat) => detailDeBranche(flow, cat).detail)).toEqual([seul('a-terre'), undefined]);
  expect(detailDeBranche({ kind: 'si', condition: { kind: 'all', of: [siLaRegle, classe] }, alors: effet('a-terre') }, a).detail).not.toBe(seul('a-terre'));
});

it('le si du Flow lit la classe et la vidange du contexte vivant avant de trancher', () => {
  const flow: Flow = {
    kind: 'sequence',
    etapes: [
      poser('vantail'),
      { kind: 'si', condition: { kind: 'all', of: [{ kind: 'flag', expr: 'vantail' }, classe] }, alors: poser('alors'), sinon: poser('sinon') },
      poser('apres'),
    ],
  };
  expect(sousCatalogue((banc) => {
    runFlow(banc.getState, banc.setState, flow);
    const { flags } = banc.getState();
    return [flags.vantail, flags.alors, flags.sinon, flags.apres];
  })).toEqual([[true, true, undefined, true], [true, undefined, true, true], [true, true, undefined, true]]);
});

it('chaque reprise du si relit le catalogue de la partie après le dé', () => {
  const flow: Flow = {
    kind: 'sequence',
    etapes: [
      flowFromEffects([{ type: 'fall', metres: 1, target: 'heros', heroId: 'h' }]),
      { kind: 'si', condition: classe, alors: poser('alors'), sinon: poser('sinon') },
    ],
  };
  expect(sousCatalogue((banc, cat) => {
    banc.recomposer(cat === a ? b : a);
    expect(runFlow(banc.getState, banc.setState, flow)).toBe(MAIN_RENDUE);
    expect(banc.getState().flags).toEqual({});
    banc.recomposer(cat);
    avanceEtapeCascade(banc.getState, () => 5);
    const { flags } = banc.getState();
    return [flags.alors, flags.sinon];
  })).toEqual([[true, undefined], [undefined, true], [true, undefined]]);
});

it('la restauration par Effet lit le plafond de Chance du Trait privé', () => {
  expect(sousCatalogue((banc) => {
    applyEffects(banc.getState, banc.setState, [{ type: 'restoreFortune' }]);
    return banc.getState().party[0].fortune;
  })).toEqual([4, 2, 4]);
});

it.each(['peur', 'terreur'] as const)('le filtre d’ouverture et la rangée de %s lisent la même immunité', (kind) => {
  const effet = { type: 'inflictPsychology', kind, indice: 2, label: 'Une apparition', target: 'heros', heroId: 'h' } as const;
  const flow = flowFromEffects([effet]);
  expect(sousCatalogue((banc) => {
    const refus = refusDOuvrirLeFlow(banc.getState(), flow);
    applyEffects(banc.getState, banc.setState, [effet]);
    const step = banc.getState().pendingCascade?.participants[0];
    return [refus, step?.psychologieDeRencontre?.kind, step?.participants?.map((rang) => rang.id)];
  })).toEqual([[{ motif: 'aucuneCible' }, undefined, undefined], [null, kind, ['h']], [{ motif: 'aucuneCible' }, undefined, undefined]]);
});

it('le solde de l’objectif lit la classe du groupe et archive le même objectif', () => {
  expect(sousCatalogue((banc) => {
    applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id: 'passage', titre: 'Ouvrir le passage', desc: 'Ouvrir le passage', when: classe }]);
    relireLesConditionsDEtat(banc.getState, banc.setState);
    const s = banc.getState();
    return [s.objectives.map((o) => o.id), s.objectifsSoldes.map((o) => o.id)];
  })).toEqual([[[], ['passage']], [['passage'], []], [[], ['passage']]]);
});

it('la chute à la porte lit le Bonus d’Endurance du Trait privé et publie la perte', () => {
  expect(sousCatalogue((banc, cat) => {
    ouvrirChute(banc.getState, banc.setState, banc.getState().party[0], 1);
    avanceEtapeCascade(banc.getState, () => 5);
    const s = banc.getState();
    const perte = faitsDe(s.journal).filter((f) => f.genre === 'blessures').find((f) => f.cible === 'h');
    return [perte?.valeur, hasCondition(s.party[0], 'a-terre', cat)];
  })).toEqual([[-3, false], [-5, true], [-3, false]]);
});
