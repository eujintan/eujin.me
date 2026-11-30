import { test, expect } from '@playwright/test';

test.describe('HTTP security', () => {
    test('homepage returns 200', async ({ request }) => {
        const response = await request.get('/');

        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('text/html');
    });

    test('query-based URLs remain accessible', async ({ request }) => {
        const response = await request.get('/?project=wam');

        expect(response.status()).toBe(200);
    });

    const invalidPaths = [
        '/.env',
        '/.env.production',
        '/.env.staging',
        '/.env.docker',
        '/backend/.env',
        '/database/.env',
        '/nuxt/.env',
        '/laravel/.env',
        '/.git/config',
        '/wp-admin/',
        '/wp-config.php',
        '/wp-json/batch/v1',
        '/login.php',
        '/xmlrpc.php',
        '/config.json',
        '/nonexistent-test-page',
        '/nonexistent-image.png',
        '/nonexistent-script.js',
    ];

    for (const path of invalidPaths) {
        test(`${path} returns 404`, async ({ request }) => {
            const response = await request.get(path);

            expect(response.status()).toBe(404);
        });
    }

    test('custom 404 page displays correctly', async ({ page }) => {
        const response = await page.goto('/nonexistent-test-page');

        expect(response?.status()).toBe(404);

        await expect(page).toHaveTitle(
            "404 - It's not a match | eujin.me"
        );

        await expect(
            page.getByRole('heading', {
                name: "It's not a match.",
            })
        ).toBeVisible();
    });

    test('404 page allows returning to homepage', async ({ page }) => {
        await page.goto('/nonexistent-test-page');

        await page.getByRole('link', {
            name: /back to discovery/i,
        }).click();

        await expect(page).toHaveURL('http://127.0.0.1:8787/');
    });

    test('robots.txt returns plain text', async ({ request }) => {
        const response = await request.get('/robots.txt');

        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toContain('text/plain');
    });

    test('robots.txt enforces intended crawler directives', async ({ request }) => {
        const response = await request.get('/robots.txt');
        const body = await response.text();

        const policies = [
            {
                agents: [
                    'GPTBot',
                    'ClaudeBot',
                    'anthropic-ai',
                    'Google-Extended',
                    'Applebot-Extended',
                    'CCBot',
                    'Bytespider',
                    'Amazonbot',
                    'Meta-ExternalAgent',
                    'Diffbot',
                ],
                directive: 'Disallow: /',
            },
            {
                agents: [
                    'AhrefsBot',
                    'AhrefsSiteAudit',
                    'SemrushBot',
                    'SiteAuditBot',
                    'MJ12bot',
                    'DotBot',
                    'DataForSeoBot',
                    'BLEXBot',
                    'Rogerbot',
                ],
                directive: 'Disallow: /',
            },
            {
                agents: ['*'],
                directive: 'Allow: /',
            },
        ];

        const groups = body
            .replace(/\r\n/g, '\n')
            .split(/\n\s*\n/)
            .map(group =>
                group
                    .split('\n')
                    .map(line => line.trim())
                    .filter(line => line && !line.startsWith('#'))
            );

        for (const policy of policies) {
            for (const agent of policy.agents) {
                const group = groups.find(lines =>
                    lines.includes(`User-agent: ${agent}`)
                );

                expect(group, `Missing policy for ${agent}`)
                    .toBeDefined();

                expect(group).toContain(policy.directive);
            }
        }
    });

    test('homepage includes security headers', async ({ request }) => {
        const response = await request.get('/');
        const headers = response.headers();

        expect(headers['x-content-type-options']).toBe('nosniff');

        expect(headers['x-frame-options']).toBe('DENY');

        expect(headers['referrer-policy'])
            .toBe('strict-origin-when-cross-origin');

        expect(headers['permissions-policy'])
            .toBe('camera=(), microphone=(), geolocation=(), payment=()');

        expect(headers['x-xss-protection']).toBe('0');
    });

    test('internal headers configuration is not publicly accessible', async ({ request }) => {
        const response = await request.get('/_headers');

        expect(response.status()).toBe(404);
    });

    test('404 page discourages search engine indexing', async ({ page }) => {
        await page.goto('/nonexistent-test-page');

        await expect(
            page.locator('meta[name="robots"]')
        ).toHaveAttribute('content', 'noindex');
    });
});
