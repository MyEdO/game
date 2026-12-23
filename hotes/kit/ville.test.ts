// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { planDeVille } from './ville';

it('le bourg se dessine à la même place dans plusieurs cadres, sans nom ni épingle de scénario', () => {
  const page = document.createElement('div');
  page.innerHTML = planDeVille() + planDeVille();
  const plans = page.querySelectorAll('svg[data-primitive="planDeVille"]');
  expect(plans).toHaveLength(2);
  expect(plans[0].isEqualNode(plans[1])).toBe(true);
  expect(plans[0].getAttribute('viewBox')).toBe('0 0 844 572');
  expect(plans[0].getAttribute('preserveAspectRatio')).toBe('none');
  expect(page.querySelector('text, [id], [href], [data-cle]')).toBeNull();
  expect(plans[0].querySelectorAll('circle')).toHaveLength(1);
});

it('la géométrie forme un SVG autonome, avec maisons, tours et rose des vents', () => {
  const plan = new DOMParser().parseFromString(planDeVille(), 'image/svg+xml');
  expect(plan.querySelector('parsererror')).toBeNull();
  expect(plan.querySelectorAll('g > rect')).toHaveLength(352);
  expect(plan.querySelectorAll('svg > rect')).toHaveLength(10);
  expect(plan.querySelector('.epingles')?.previousElementSibling?.getAttribute('transform')).toBe('translate(70,500)');
});
