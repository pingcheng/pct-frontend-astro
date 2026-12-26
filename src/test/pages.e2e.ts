import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { Portfolios } from '../data/portfolios';

const DIST_DIR = path.resolve(__dirname, '../../dist');
const ALLOWED_GOOGLE_FONT_URLS = [
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com',
    'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400&display=swap',
];
const configuredGaMeasurementId = process.env.PUBLIC_GA_MEASUREMENT_ID;
const gaTest = configuredGaMeasurementId ? it : it.skip;

function loadHtml(filePath: string) {
    const fullPath = path.join(DIST_DIR, filePath);
    if (!fs.existsSync(fullPath)) {
        throw new Error(`File not found: ${fullPath}. Did you run 'npm run build'?`);
    }
    const html = fs.readFileSync(fullPath, 'utf-8');
    document.documentElement.innerHTML = html;
}

function expectTextContent(text: string) {
    expect(document.documentElement.textContent?.includes(text)).toBe(true);
}

function getMetaContent(selector: string) {
    return document.querySelector(selector)?.getAttribute('content');
}

function getStructuredData() {
    return Array.from(
        document.querySelectorAll('script[type="application/ld+json"]'),
    ).map((script) => JSON.parse(script.textContent ?? 'null'));
}

describe('Static Pages Content', () => {
    it('should render the Home page content correctly', () => {
        loadHtml('index.html');
        expectTextContent('Ping Cheng');
        expectTextContent('Principal Engineer');

        expect(document.querySelector('nav')).toBeDefined();
        expect(document.querySelector('footer')).toBeDefined();
    });

    it('should list the three most recent posts on the Home page, newest first', () => {
        loadHtml('index.html');
        const dates = Array.from(document.querySelectorAll('.recent-posts time')).map(
            (time) => time.getAttribute('datetime') ?? '',
        );
        expect(dates).toHaveLength(3);
        expect(dates).toEqual([...dates].sort().reverse());

        for (const link of document.querySelectorAll('.recent-posts a')) {
            const href = link.getAttribute('href') ?? '';
            expect(href).toMatch(/^\/blog\/[^/]+\/$/);
            expect(fs.existsSync(path.join(DIST_DIR, href, 'index.html'))).toBe(true);
        }
    });

    it('should introduce Wickhollow on the Home page with one plain, crawlable link', () => {
        loadHtml('index.html');
        const url = 'https://wickhollow.pingchengtech.com/';

        const links = document.querySelectorAll('a[href*="wickhollow"]');
        expect(links).toHaveLength(1);
        expect(links[0].getAttribute('href')).toBe(url);
        expect(links[0].getAttribute('rel')).toBeNull();
        // Another game has the same name, so the genre stays next to it.
        expect(document.querySelector('.game h3')?.textContent).toMatch(
            /^Wickhollow, a\sfree 3D roguelite$/,
        );
        const shots = Array.from(document.querySelectorAll('.game-shots img'));
        expect(shots.length).toBeGreaterThan(1);
        expect(shots.every((shot) => shot.getAttribute('alt'))).toBe(true);
        expect(document.querySelectorAll('.game-dots button')).toHaveLength(shots.length);

        expect(
            getStructuredData().find((item) => item?.['@type'] === 'VideoGame'),
        ).toMatchObject({
            '@id': `${url}#game`,
            url,
            creator: { '@type': 'Person', name: 'Ping Cheng' },
        });
    });

    it('should include homepage SEO metadata and structured data', () => {
        loadHtml('index.html');

        expect(document.title).toBe('Ping Cheng');
        expect(getMetaContent('meta[name="description"]')).toContain(
            'Principal Engineer at REA Group',
        );
        expect(getMetaContent('meta[property="og:type"]')).toBe('profile');
        expect(getMetaContent('meta[property="og:url"]')).toBe(
            'https://www.pingchengtech.com/',
        );
        expect(getMetaContent('meta[name="twitter:title"]')).toBe('Ping Cheng');

        const canonical = document.querySelector('link[rel="canonical"]');
        expect(canonical).not.toBeNull();
        expect(canonical?.getAttribute('href')).toBe('https://www.pingchengtech.com/');
        const sitemap = new DOMParser().parseFromString(
            fs.readFileSync(path.join(DIST_DIR, 'sitemap-0.xml'), 'utf8'),
            'application/xml',
        );
        const locations = Array.from(
            sitemap.querySelectorAll('url > loc'),
        ).map((loc) => loc.textContent);
        expect(locations).toContain('https://www.pingchengtech.com/');
        expect(locations).not.toContain('https://www.pingchengtech.com');

        const ogImage = getMetaContent('meta[property="og:image"]');
        expect(ogImage).toMatch(/^https?:\/\//);

        const structuredData = getStructuredData();
        const personData = structuredData.find((item) => item?.['@type'] === 'Person');
        const websiteData = structuredData.find((item) => item?.['@type'] === 'WebSite');

        expect(personData).toMatchObject({
            '@context': 'https://schema.org',
            '@type': 'Person',
            name: 'Ping Cheng',
            jobTitle: 'Principal Engineer',
            url: 'https://www.pingchengtech.com',
        });
        expect(personData.sameAs).toEqual(
            expect.arrayContaining([
                'https://github.com/pingcheng',
                'https://www.linkedin.com/in/ping-cheng-5a47b484',
                'https://x.com/_pingcheng',
            ]),
        );

        expect(websiteData).toMatchObject({
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'Ping Cheng Tech',
            url: 'https://www.pingchengtech.com',
        });
    });

    gaTest('should expose the configured Google Analytics tag globally', () => {
        loadHtml('index.html');

        const measurementId = configuredGaMeasurementId as string;
        const staticGaLoader = document.querySelector('script[src*="googletagmanager.com/gtag/js"]');
        const gaConfig = Array.from(document.querySelectorAll('script:not([src])')).find(
            (script) => script.textContent?.includes(measurementId),
        );

        expect(staticGaLoader).toBeNull();
        expect(gaConfig?.textContent).toContain('https://www.googletagmanager.com/gtag/js?id=');
        expect(gaConfig?.textContent).toContain('requestIdleCallback');
        expect(gaConfig?.textContent).toContain('window.gtag');
        expect(gaConfig?.textContent).toContain(
            `gtag('config', ${JSON.stringify(measurementId)})`,
        );
    });

    it('should render the About page content correctly', () => {
        loadHtml('about/index.html');
        expectTextContent('Ping Cheng');
        expectTextContent('Focus & Interests');
        expectTextContent('Professional Experience');

        expect(document.querySelector('nav')).toBeDefined();

        const activeNav = document.querySelector('nav a[class*="active"]');
        expect(activeNav?.textContent?.trim()).toBe('About me');
    });

    it('should include about page SEO metadata and structured data', () => {
        loadHtml('about/index.html');

        expect(document.title).toBe('About Ping Cheng');
        expect(getMetaContent('meta[property="og:url"]')).toBe(
            'https://www.pingchengtech.com/about/',
        );
        expect(getMetaContent('meta[property="og:type"]')).toBe('profile');

        const canonical = document.querySelector('link[rel="canonical"]');
        expect(canonical).not.toBeNull();
        expect(canonical?.getAttribute('href')).toBe('https://www.pingchengtech.com/about/');

        const structuredData = getStructuredData();
        const personData = structuredData.find((item) => item?.['@type'] === 'Person');
        const breadcrumbData = structuredData.find(
            (item) => item?.['@type'] === 'BreadcrumbList',
        );

        expect(personData).toMatchObject({
            '@type': 'Person',
            name: 'Ping Cheng',
            email: 'info@pingchengtech.com',
        });

        expect(breadcrumbData.itemListElement).toEqual([
            expect.objectContaining({
                position: 1,
                name: 'Home',
                item: 'https://www.pingchengtech.com',
            }),
            expect.objectContaining({
                position: 2,
                name: 'About',
                item: 'https://www.pingchengtech.com/about/',
            }),
        ]);

        expect(
            structuredData.some((item) => item?.['@type'] === 'ProfessionalService'),
        ).toBe(false);
    });

    it('should render the Portfolio list page correctly', () => {
        loadHtml('portfolio/index.html');

        expectTextContent('Portfolio');

        expect(document.querySelectorAll('a[href^="/portfolio/"]').length).toBeGreaterThan(0);

        expect(document.querySelector('.archive-note')?.textContent?.trim()).toBe(
            'An archive of older work. For what I’m up to now, read the blog.',
        );
        expect(document.querySelector('.archive-note a[href="/blog/"]')).not.toBeNull();

        expect(document.querySelector('nav[aria-label="Main navigation"] a[href^="/portfolio"]')).toBeNull();
        expect(getMetaContent('meta[name="robots"]')).toBe('noindex');
    });

    it('should render the Friends page correctly', () => {
        loadHtml('friends/index.html');

        expectTextContent('Friends');
        expectTextContent('Ken Chen');

        const friendLinks = document.querySelectorAll(
            'a[href^="https://kenchen.info"]',
        );
        expect(friendLinks.length).toBeGreaterThan(0);

        const externalLinks = document.querySelectorAll('a[target="_blank"]');
        expect(externalLinks.length).toBeGreaterThan(0);
        for (const link of externalLinks) {
            const rel = link.getAttribute('rel');
            expect(rel).toContain('noopener');
            expect(rel).toContain('noreferrer');
        }

        const footerLink = document.querySelector('footer a[href="/friends/"]');
        expect(footerLink).not.toBeNull();
        expect(document.querySelector('nav a[href="/friends/"]')).toBeNull();
    });

    it('should include friends page SEO metadata and structured data', () => {
        loadHtml('friends/index.html');

        expect(document.title).toBe('Friends | Ping Cheng');
        expect(getMetaContent('meta[property="og:url"]')).toBe(
            'https://www.pingchengtech.com/friends/',
        );

        const canonical = document.querySelector('link[rel="canonical"]');
        expect(canonical).not.toBeNull();
        expect(canonical?.getAttribute('href')).toBe(
            'https://www.pingchengtech.com/friends/',
        );

        const structuredData = getStructuredData();
        const breadcrumbData = structuredData.find(
            (item) => item?.['@type'] === 'BreadcrumbList',
        );

        expect(breadcrumbData.itemListElement).toEqual([
            expect.objectContaining({
                position: 1,
                name: 'Home',
                item: 'https://www.pingchengtech.com',
            }),
            expect.objectContaining({
                position: 2,
                name: 'Friends',
                item: 'https://www.pingchengtech.com/friends/',
            }),
        ]);
    });

    it('should render a typical Portfolio detail page correctly (e.g. empire-cbs)', () => {
        loadHtml('portfolio/empire-cbs/index.html');
        expectTextContent('Empire CBS');
        expect(document.querySelector('h1')?.textContent).toContain('Empire CBS');

        expectTextContent('Backend & DevOps Developer');
        expectTextContent('Private project');

        expect(document.querySelector('nav[aria-label="Main navigation"] a[href^="/portfolio"]')).toBeNull();

        const externalLinks = document.querySelectorAll('a[target="_blank"]');
        for (const link of externalLinks) {
            const rel = link.getAttribute('rel');
            expect(rel).toContain('noopener');
            expect(rel).toContain('noreferrer');
        }

        const ogImage = getMetaContent('meta[property="og:image"]');
        expect(ogImage).toBeDefined();
        expect(ogImage).not.toBe('https://www.pingchengtech.com/apple-icon.png');
    });
});

describe('Self-hosted static deployment', () => {
    const pages = ['index.html', 'about/index.html', 'friends/index.html', 'portfolio/index.html',
        ...Portfolios.map((portfolio) => `portfolio/${portfolio.slug}/index.html`)];

    it.each(pages)('%s uses local images and absolute social previews', (file) => {
        loadHtml(file);
        for (const image of document.querySelectorAll('img')) {
            const src = image.getAttribute('src') ?? '';
            expect(src).toMatch(/^\/images\//);
            expect(fs.existsSync(path.join(DIST_DIR, src))).toBe(true);
        }
        for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
            const image = new URL(getMetaContent(selector) ?? '');
            expect(image.origin).toBe('https://www.pingchengtech.com');
            expect(fs.existsSync(path.join(DIST_DIR, image.pathname))).toBe(true);
            if (image.pathname === '/apple-icon.png') {
                expect(getMetaContent('meta[name="twitter:card"]')).toBe('summary');
            }
        }
        const googleFontUrls = (document.documentElement.innerHTML.match(/https?:\/\/fonts\.(googleapis|gstatic)\.com[^"'\s)<]*/g) ?? []).map((url) =>
            url.replaceAll('&amp;', '&'),
        );
        expect(new Set(googleFontUrls)).toEqual(new Set(ALLOWED_GOOGLE_FONT_URLS));
        expect(document.documentElement.innerHTML).not.toMatch(/_vercel\/|vercel-insights/);
    });

    it.each(Portfolios)('$slug keeps its canonical URL and screenshot dimensions', (portfolio) => {
        loadHtml(`portfolio/${portfolio.slug}/index.html`);
        expect(getMetaContent('meta[name="robots"]')).toBe('noindex');
        expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
            `https://www.pingchengtech.com/portfolio/${portfolio.slug}/`,
        );
        for (const screenshot of document.querySelectorAll('img[loading="lazy"]')) {
            expect(Number(screenshot.getAttribute('width'))).toBeGreaterThan(0);
            expect(Number(screenshot.getAttribute('height'))).toBeGreaterThan(0);
        }
    });

    it.each(['index.html', 'about/index.html', 'friends/index.html', 'blog/index.html', '404.html'])(
        '%s has no portfolio entry point and stays indexable',
        (file) => {
            loadHtml(file);
            expect(document.querySelector('a[href^="/portfolio"]')).toBeNull();
            expect(document.querySelector('meta[name="robots"]')).toBeNull();
        },
    );

    it('includes Pages redirect rules, sitemaps, robots and a static 404', () => {
        expect(fs.readFileSync(path.join(DIST_DIR, '_redirects'), 'utf8')).toContain(
            '/sitemap.xml /sitemap-index.xml 301',
        );
        expect(fs.readFileSync(path.join(DIST_DIR, 'robots.txt'), 'utf8')).toContain(
            'Sitemap: https://www.pingchengtech.com/sitemap-index.xml',
        );
        expect(fs.readFileSync(path.join(DIST_DIR, 'sitemap-index.xml'), 'utf8')).toContain('sitemap-0.xml');
        const sitemap = fs.readFileSync(path.join(DIST_DIR, 'sitemap-0.xml'), 'utf8');
        expect(sitemap).not.toContain('/portfolio');
        for (const page of ['', 'about/', 'blog/', 'friends/']) {
            expect(sitemap).toContain(`<loc>https://www.pingchengtech.com/${page}</loc>`);
        }
        expect(sitemap).not.toContain('/404');
        loadHtml('404.html');
        expectTextContent('Page not found');
    });
});
