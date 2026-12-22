import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AboutTab } from '../src/components/AboutTab';

const observer = {
  lat: 10.07,
  lon: 76.36,
  date: '2026-12-22',
  time: '12:00:00',
  timezone: 5.5,
};

function renderAbout() {
  return renderToStaticMarkup(
    React.createElement(AboutTab, {
      observer,
      onChangeObserver: () => undefined,
    }),
  );
}

test('About groups introductory guidance into a responsive two-column layout', () => {
  const markup = renderAbout();

  assert.match(markup, /data-about-group="getting-started"/);
  assert.match(markup, /data-about-group="offline-safety"/);
  assert.match(markup, /grid-cols-1[^"]*lg:grid-cols-2/);
});

test('About keeps the safety disclaimer visible and outside expandable content', () => {
  const markup = renderAbout();
  const safetyStart = markup.indexOf('id="safety-heading"');
  const accuracyStart = markup.indexOf('id="accuracy-verification"');

  assert.notEqual(safetyStart, -1);
  assert.notEqual(accuracyStart, -1);
  assert.ok(safetyStart < accuracyStart);
  assert.match(markup.slice(safetyStart, accuracyStart), /not a certified replacement/);
});

test('Accuracy comparison tools remain collapsed and keyboard discoverable', () => {
  const markup = renderAbout();

  assert.match(markup, /<details[^>]*id="accuracy-verification"/);
  assert.match(markup, /<summary[^>]*class="[^"]*min-h-11[^"]*"/);
  assert.match(markup, /Open comparison tools/);
  assert.match(markup, /Close comparison tools/);
});

test('About retains the maritime library and feedback destinations', () => {
  const markup = renderAbout();

  assert.match(markup, /https:\/\/almanac\.helmology\.com\/guides\//);
  assert.match(markup, /https:\/\/github\.com\/alfredpanakkal\/Helm-Almanac\/issues\/new\/choose/);
});
