// @vitest-environment jsdom
// MyEdO/game#8108
import { expect, it } from 'vitest';
import './selecteursDeJsdom.testkit';

it('une classe cherchée suit chaque mutation : enfant entré, sorti ou déplacé, classe ajoutée ou ôtée, balisage refait ; un style n’y change rien', () => {
  document.body.innerHTML = '<main class="a b"><p id="1" class="b  c"><i class="c"></i></p><p id="2" class="c"></p></main>';
  const racine = document.body.firstElementChild!, [un, deux] = racine.children;
  const ids = (sel: string, sous: ParentNode = document) => [...sous.querySelectorAll(sel)].map((e) => e.id || e.localName);
  expect([ids('.b'), ids('.c'), ids('.c', un), ids('.a .c'), ids('p.c'), ids('.aucune')]).toEqual([['main', '1'], ['1', 'i', '2'], ['i'], ['1', 'i', '2'], ['1', '2'], []]);
  deux.classList.add('b');
  expect([ids('.b'), ids('.b.c')]).toEqual([['main', '1', '2'], ['1', '2']]);
  (un as HTMLElement).style.left = '3px';
  expect(ids('.c')).toEqual(['1', 'i', '2']);
  racine.prepend(deux);
  expect(ids('.c')).toEqual(['2', '1', 'i']);
  un.className = '';
  expect([ids('.c'), ids('.b')]).toEqual([['2', 'i'], ['main', '2']]);
  un.remove();
  expect([ids('.c'), ids('.c', un)]).toEqual([['2'], ['i']]);
  deux.innerHTML = '<b class="c d"></b>';
  expect([ids('.c'), ids('.d'), ids('.d', deux), document.querySelector('.d')!.closest('.a') === racine]).toEqual([['2', 'b'], ['b'], ['b'], true]);
  deux.insertAdjacentHTML('beforebegin', '<svg id="s" class="c"><g id="g" class="c"><svg id="t"><use id="u" class="d"/></svg></g></svg>');
  expect([ids('.c'), ids('.d'), ids('.d', document.getElementById('g')!)]).toEqual([['s', 'g', '2', 'b'], ['u', 'b'], ['u']]);
  document.getElementById('u')!.setAttribute('class', 'c');
  expect([ids('.c'), ids('.d')]).toEqual([['s', 'g', 'u', '2', 'b'], ['b']]);
  document.getElementById('t')!.remove();
  expect(ids('.c')).toEqual(['s', 'g', '2', 'b']);
});
