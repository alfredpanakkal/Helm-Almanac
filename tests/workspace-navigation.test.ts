import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeWorkspaceTab } from '../src/utils/workspaceNavigation';

test('legacy compass and sight tabs open Navigation', () => {
  assert.equal(normalizeWorkspaceTab('compass'), 'navigation');
  assert.equal(normalizeWorkspaceTab('sight'), 'navigation');
});

test('legacy about and accuracy tabs open Help', () => {
  assert.equal(normalizeWorkspaceTab('about'), 'help');
  assert.equal(normalizeWorkspaceTab('accuracy'), 'help');
});

test('legacy stars tab opens Almanac and unknown tabs default safely', () => {
  assert.equal(normalizeWorkspaceTab('stars'), 'almanac');
  assert.equal(normalizeWorkspaceTab('unknown'), 'almanac');
  assert.equal(normalizeWorkspaceTab(null), 'almanac');
});
