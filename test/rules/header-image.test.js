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

	it('header-image - error (H1 followed by low-DPI raster image)', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/error-h1-followed-by-img.md'});

		assert.deepEqual(messages, [
			{
				line: 3,
				ruleId: 'awesome-header-image',
				message: 'Header image must be SVG or high-DPI',
			},
		]);
	});

	it('header-image - error (leading low-DPI raster image)', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/error-leading-html-img.md'});

		assert.deepEqual(messages, [
			{
				line: 1,
				ruleId: 'awesome-header-image',
				message: 'Header image must be SVG or high-DPI',
			},
		]);
	});

	it('header-image - success (H1 followed by SVG image)', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success-h1-followed-by-svg.md'});

		assert.deepEqual(messages, []);
	});

	it('header-image - success (H1 followed by high-DPI image)', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success-h1-followed-by-2x.md'});

		assert.deepEqual(messages, []);
	});

	it('header-image - success (Awesome badge only)', async () => {
		const messages = await lint({config, filename: 'test/fixtures/header-image/success-awesome-badge-only.md'});

		assert.deepEqual(messages, []);
	});
});
