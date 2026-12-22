import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { getJournalArticle, journalArticles, journalSeo, SITE_ORIGIN } from '../shared/journal';
import { entrepreneurModules, experienceFeatures } from '../shared/workshopContent';
import vercel from '../vercel.json';
import { journalNotes } from '../shared/journalNotes';

describe('static journal publishing contract', () => {
  it('preserves the legacy knowledge URL as a permanent redirect to the merged journal notes', () => {
    expect(vercel.redirects).toContainEqual({ source: '/knowledge', destination: '/journal#journal-notes', permanent: true });
    expect(journalNotes).toHaveLength(8);
    for (const note of journalNotes) {
      expect(note.content).not.toContain('日日好日');
      if (note.href?.startsWith('/journal/')) {
        expect(getJournalArticle(note.href.slice('/journal/'.length))).toBeDefined();
      }
    }
  });
  it('has five unique complete articles with local images and working production rewrites', () => {
    expect(journalArticles).toHaveLength(5);
    expect(new Set(journalArticles.map(a => a.slug)).size).toBe(5);
    for (const article of journalArticles) {
      expect(getJournalArticle(article.slug)).toBe(article);
      expect(existsSync(`client/public${article.image}`)).toBe(true);
      expect(article.sections.length).toBeGreaterThanOrEqual(3);
      expect(vercel.rewrites).toContainEqual({ source: `/journal/${article.slug}`, destination: `/journal/${article.slug}/index.html` });
      for (const section of article.sections) {
        if (section.figure) expect(existsSync(`client/public${section.figure.src}`)).toBe(true);
        for (const row of section.comparison?.rows ?? []) {
          expect(row).toHaveLength(section.comparison!.columns.length);
        }
      }
      for (const product of article.recommendations) expect(existsSync(`client/public${product.image}`)).toBe(true);
      const seo = journalSeo(article);
      expect(seo.image.startsWith(SITE_ORIGIN)).toBe(true);
      expect(seo.jsonLd.find(item => item['@type'] === 'Article')).toMatchObject({ headline: article.title, mainEntityOfPage: SITE_ORIGIN + seo.path });
    }
    expect(getJournalArticle('missing-article')).toBeUndefined();
  });
  it('keeps the homepage and course page content assets available', () => {
    expect(experienceFeatures).toHaveLength(3);
    expect(entrepreneurModules).toHaveLength(4);
    for (const module of entrepreneurModules) {
      expect(existsSync(`client/public${module.image}`)).toBe(true);
      expect(module.paragraphs.length).toBeGreaterThan(0);
    }
  });
});
