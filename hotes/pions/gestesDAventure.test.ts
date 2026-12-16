import { expect, it, vi } from 'vitest';
import { gestesDAventure, type Gestes } from './gestesDAventure';

const catalogue = {
  batiments: ['relais'], onglets: ['progression'], emplacements: ['main'], caracteristiques: ['force'],
  soins: { repos: true }, rangs: { devant: true }, actions: { chercher: true },
} as const;

function page() {
  const jouer = vi.fn();
  const gestes: Gestes<typeof catalogue> = {
    batiment: jouer, heros: jouer, onglet: jouer, emplacement: jouer, hospice: jouer, rang: jouer, action: jouer,
    ameliorer: jouer, pas: jouer, recruter: jouer, talent: jouer, voie: jouer, consigne: jouer, arme: jouer, armure: jouer,
    provision: jouer, sort: jouer, utiliser: jouer, prier: jouer, larmes: jouer, client: jouer, plan: jouer, niveau: jouer,
    relever: jouer, congedier: jouer, 'congedier-ok': jouer, preparer: jouer, choisir: jouer, soigneur: jouer, tenter: jouer,
    chronique: jouer, 'ouvrir-depart': jouer, 'fermer-panneau': jouer, 'congedier-non': jouer, partir: jouer, avancer: jouer,
    revoir: jouer, rentrer: jouer, attendre: jouer, fermer: jouer, relire: jouer, reset: jouer, reglages: jouer,
    'passer-tutoriel': jouer, 'reset-ok': jouer,
  };
  return { agir: gestesDAventure(catalogue, gestes), jouer };
}

it('le projet reçoit les paramètres métier, y compris les indices zéro et une spécialisation de compétence', () => {
  const { agir, jouer } = page();
  agir({ a: 'batiment', id: 'relais', client: 'mira' });
  agir({ a: 'heros', id: 'mira' });
  agir({ a: 'voie', id: 'mira', k: '0' });
  agir({ a: 'talent', id: 'mira', i: '0' });
  agir({ a: 'pas', id: 'mira', g: 'competence', k: 'savoir', s: 'Magie' });
  agir({ a: 'pas', id: 'mira', g: 'carac', k: 'force' });
  agir({ a: 'consigne', id: 'mira', k: '' });
  agir({ a: 'avancer' });
  expect(jouer.mock.calls).toEqual([
    ['relais', 'mira'], ['mira', null], ['mira', 0], ['mira', 0],
    ['mira', { genre: 'competence', ref: { id: 'savoir', spec: 'Magie' } }],
    ['mira', { genre: 'carac', id: 'force' }], ['mira', null], [],
  ]);
});

it('une clé hors catalogue, un ordre incomplet ou un indice invalide ne déclenchent rien', () => {
  const { agir, jouer } = page();
  for (const a of ['batiment', 'heros', 'onglet', 'emplacement', 'hospice', 'rang', 'action', 'pas', 'toString']) {
    agir({ a, id: 'inconnu', k: 'constructor', g: 'carac' });
  }
  agir({ a: 'tenter' });
  agir({ a: 'utiliser', id: 'mira' });
  for (const i of ['', 'NaN', '-1', '1.5', '99999999999999999999']) agir({ a: 'recruter', i });
  expect(jouer).not.toHaveBeenCalled();
});

it('« reset » reçoit le cœur de règles pressé, s’il est l’un de ceux que le schéma admet ; sans cœur ou hors du schéma, aucun (MyEdO/game#7000)', () => {
  const { agir, jouer } = page();
  for (const k of ['4e', '5e', undefined, '6e']) agir({ a: 'reset', k });
  expect(jouer.mock.calls).toEqual([['4e'], ['5e'], [undefined], [undefined]]);
});
