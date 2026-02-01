/**
 * Property-Based Tests for NavBar navigation
 *
 * Feature: clawsino
 *
 * Tests the navigation active-item logic using fast-check:
 * - Property 17: Активный элемент навигации соответствует текущему маршруту
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { isNavItemActive, NAV_ITEMS } from './NavBar';

// ============================================================================
// Generators
// ============================================================================

/** Known route paths that correspond to NAV_ITEMS hrefs */
const knownRouteArb = fc.constantFrom('/', '/docs', '/casino', '/logs');

/** Sub-path segment generator (e.g. "/something") */
const subPathSegmentArb = fc.stringMatching(/^\/[a-z0-9_-]{1,20}$/).filter((s) => s.length > 1);

/** Generate a known route with optional sub-path (e.g. "/casino/blackjack/table-1") */
const routeWithSubPathArb = fc.tuple(
  fc.constantFrom('/docs', '/casino', '/logs'),
  fc.array(subPathSegmentArb, { minLength: 1, maxLength: 3 }),
).map(([base, segments]) => base + segments.join(''));

/** Generate any valid route: either a known route or a known route with sub-paths */
const anyValidRouteArb = fc.oneof(knownRouteArb, routeWithSubPathArb);

/** Generate a route that doesn't match any NAV_ITEMS href */
const unknownRouteArb = fc.constantFrom(
  '/settings',
  '/profile',
  '/about',
  '/admin',
  '/unknown',
);

// ============================================================================
// Property 17: Активный элемент навигации соответствует текущему маршруту
// Feature: clawsino, Property 17: Активный элемент навигации соответствует текущему маршруту
// **Validates: Requirements 8.3**
// ============================================================================

describe('Property 17: Активный элемент навигации соответствует текущему маршруту', () => {
  it('exactly one nav item is active for any known route', () => {
    fc.assert(
      fc.property(knownRouteArb, (route) => {
        const activeItems = NAV_ITEMS.filter((item) => isNavItemActive(item.href, route));
        expect(activeItems).toHaveLength(1);
      }),
      { numRuns: 100 },
    );
  });

  it('the active item href matches the route for exact known routes', () => {
    fc.assert(
      fc.property(knownRouteArb, (route) => {
        const activeItem = NAV_ITEMS.find((item) => isNavItemActive(item.href, route));
        expect(activeItem).toBeDefined();
        expect(activeItem!.href).toBe(route);
      }),
      { numRuns: 100 },
    );
  });

  it('root "/" is only active for exact "/"', () => {
    fc.assert(
      fc.property(
        routeWithSubPathArb,
        (route) => {
          // For any non-root route with sub-paths, root should NOT be active
          const rootActive = isNavItemActive('/', route);
          expect(rootActive).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('non-root items are active for their path and any sub-paths', () => {
    fc.assert(
      fc.property(routeWithSubPathArb, (route) => {
        // Find which base path this route starts with
        const nonRootItems = NAV_ITEMS.filter((item) => item.href !== '/');
        const matchingItem = nonRootItems.find(
          (item) => route === item.href || route.startsWith(item.href + '/'),
        );

        if (matchingItem) {
          expect(isNavItemActive(matchingItem.href, route)).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('at most one nav item is active for any route with sub-paths', () => {
    fc.assert(
      fc.property(routeWithSubPathArb, (route) => {
        const activeItems = NAV_ITEMS.filter((item) => isNavItemActive(item.href, route));
        expect(activeItems.length).toBeLessThanOrEqual(1);
      }),
      { numRuns: 100 },
    );
  });

  it('for unknown routes, no nav item is active', () => {
    fc.assert(
      fc.property(unknownRouteArb, (route) => {
        const activeItems = NAV_ITEMS.filter((item) => isNavItemActive(item.href, route));
        expect(activeItems).toHaveLength(0);
      }),
      { numRuns: 100 },
    );
  });

  it('for any valid route, the active item href is a prefix of the route', () => {
    fc.assert(
      fc.property(anyValidRouteArb, (route) => {
        const activeItem = NAV_ITEMS.find((item) => isNavItemActive(item.href, route));
        if (activeItem) {
          if (activeItem.href === '/') {
            expect(route).toBe('/');
          } else {
            expect(
              route === activeItem.href || route.startsWith(activeItem.href + '/'),
            ).toBe(true);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});
