import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {createRules} from '../../rules/index.js';

describe('rules index', () => {
	it('includes the header image rule', () => {
		const ruleIds = createRules().map(([rule]) => rule.name);

		assert.ok(ruleIds.includes('remark-lint:awesome-header-image'));
	});
});
