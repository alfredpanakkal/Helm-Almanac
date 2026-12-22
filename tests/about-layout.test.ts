import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AboutTab } from '../src/components/AboutTab';
import { FeedbackSection } from '../src/components/FeedbackSection';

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

function headingTexts(markup: string) {
  return [...markup.matchAll(/<h[2-4]\b[^>]*\bid="[^"]+"[^>]*>([\s\S]*?)<\/h[2-4]>/g)].map(([, content]) =>
    content.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim(),
  );
}

test('About presents the approved sections in reading order', () => {
  assert.deepEqual(headingTexts(renderAbout()), [
    'About Helm Almanac',
    'Getting started',
    'Use at sea',
    'Offline use and saved data',
    'Accuracy & verification',
    'Maritime reading library',
    'Feedback',
    'Credits and licence',
  ]);
});

test('About keeps the full safety disclaimer visible without interaction', () => {
  const markup = renderAbout();
  const safety = markup.match(/<section[^>]*aria-labelledby="safety-heading"[\s\S]*?<\/section>/)?.[0];

  assert.ok(safety, 'Use at sea must be a visible section, not a disclosure');
  assert.match(safety, /not a certified replacement/);
  assert.match(safety, /Never use its output as the sole basis for a navigational decision/);
  assert.doesNotMatch(safety, /<details|<button/);
});

test('About uses one reading column and only the safety and accuracy surfaces', () => {
  const markup = renderAbout();

  assert.match(markup, /max-w-\[70ch\]/);
  assert.equal([...markup.matchAll(/class="instrument-panel p-4 sm:p-5"/g)].length, 2);
  const aboutLayout = markup.slice(0, markup.indexOf('id="accuracy-verification-content"'));
  assert.doesNotMatch(aboutLayout, /grid-cols-|lucide-(anchor|book-open|compass|shield-alert|heart|clock|message-square-plus)|Celestial navigation tools/);
  assert.doesNotMatch(aboutLayout, /<div[^>]*opacity-5/);
});

test('About explanatory copy uses the readable body type scale', () => {
  const markup = renderAbout();

  assert.match(markup, /<p class="[^"]*text-base[^"]*">/);
  assert.match(markup, /<ol class="[^"]*text-base[^"]*">/);
});

test('Accuracy disclosure exposes its initial state and controlled region accessibly', () => {
  const markup = renderAbout();

  const button = markup.match(/<button(?=[^>]*aria-expanded="false")(?=[^>]*aria-controls="accuracy-verification-content")[^>]*>/)?.[0];
  assert.ok(button, 'Accuracy must be a button with a collapsed initial state and controlled region');
  assert.match(button, /min-h-11/);
  assert.match(markup, /id="accuracy-verification-content"[^>]*role="region"/);
});

test('About retains the reading library, feedback destination and exact credits/licence copy', () => {
  const markup = renderAbout();

  assert.match(markup, /https:\/\/almanac\.helmology\.com\/guides\//);
  assert.match(markup, /Built by Alfred Panakkal, a merchant navy officer\. Helm Almanac uses the Astronomy Engine library by Don Cross and is released under the PolyForm Noncommercial License 1\.0\.0\./);
  assert.match(markup, /https:\/\/github\.com\/alfredpanakkal\/Helm-Almanac\/issues\/new\/choose/);
});

test('Feedback and guide links share the same sans-serif action style', () => {
  const aboutMarkup = renderAbout();
  const feedbackMarkup = renderToStaticMarkup(React.createElement(FeedbackSection));
  const guideClass = aboutMarkup.match(/href="https:\/\/almanac\.helmology\.com\/guides\/"[^>]*class="([^"]+)"/)?.[1];
  const feedbackClass = feedbackMarkup.match(/href="https:\/\/github\.com\/alfredpanakkal\/Helm-Almanac\/issues\/new\/choose"[^>]*class="([^"]+)"/)?.[1];

  assert.ok(guideClass);
  assert.equal(feedbackClass, guideClass);
  assert.doesNotMatch(feedbackMarkup, /instrument-panel|font-mono|MessageSquarePlus/);
  assert.match(feedbackMarkup, /min-h-11/);
  assert.match(feedbackMarkup, /font-sans/);
  assert.match(feedbackMarkup, /text-base/);
});
