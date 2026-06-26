import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import remarkLint from 'remark-lint';
import lint from '../_lint.js';
import headerImageRule from '../../rules/header-image.js';

describe('rules › header-image', () => {
	const config = {
		plugins: [
			remarkLint,
			headerImageRule,
		],
	};

	it('header-image - ignores Awesome badge in heading', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success-badge.md'});
		assert.deepEqual(messages, []);
	});

	it('header-image - accepts SVG image after heading', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success-svg-after-heading.md'});
		assert.deepEqual(messages, []);
	});

	it('header-image - accepts @2x image after heading', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success-2x-after-heading.md'});
		assert.deepEqual(messages, []);
	});

	it('header-image - reports raster image after heading without HiDPI signal', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/error-png-after-heading.md'});
		assert.deepEqual(messages, [
			{
				line: 3,
				ruleId: 'awesome-header-image',
				message: 'Header image must be SVG or high-DPI',
			},
		]);
	});
});
