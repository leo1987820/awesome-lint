import {lintRule} from 'unified-lint-rule';

const badgeSourceUrlAllowList = new Set([
	'https://awesome.re/badge.svg',
	'https://awesome.re/badge-flat.svg',
	'https://awesome.re/badge-flat2.svg',
]);

const isBadge = url => badgeSourceUrlAllowList.has(url);
const isSvg = url => url.toLowerCase().split(/[?#]/)[0].endsWith('.svg');
const isHiDpi = url => /[-.@_](?:2x|3x)(?:[._-]|$)/i.test(url.toLowerCase().split(/[?#]/)[0]);
const isValidHeaderImage = url => isBadge(url) || isSvg(url) || isHiDpi(url);

const imageTagSourceRegex = /<img\s+[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')[^>]*>/gi;

const getHeadingImages = heading => {
	const images = [];

	for (const child of heading.children ?? []) {
		if (child.type === 'image') {
			images.push({url: child.url, node: child});
			continue;
		}

		if (child.type !== 'link') {
			continue;
		}

		for (const linkedChild of child.children ?? []) {
			if (linkedChild.type === 'image') {
				images.push({url: linkedChild.url, node: linkedChild});
			}
		}
	}

	return images;
};

const getHtmlImages = node => {
	if (!node || node.type !== 'html') {
		return [];
	}

	return [...node.value.matchAll(imageTagSourceRegex)]
		.map(match => ({url: match[1] ?? match[2], node}));
};

const reportInvalidHeaderImage = (file, image) => {
	if (!image.url || isValidHeaderImage(image.url)) {
		return false;
	}

	file.message('Header image must be SVG or high-DPI', image.node);
	return true;
};

const headerImageRule = lintRule('remark-lint:awesome-header-image', (ast, file) => {
	const children = ast.children ?? [];

	for (const [index, node] of children.entries()) {
		if (node.type !== 'heading' || node.depth !== 1) {
			continue;
		}

		for (const sibling of children.slice(0, index)) {
			if (sibling.type !== 'html') {
				continue;
			}

			for (const image of getHtmlImages(sibling)) {
				if (reportInvalidHeaderImage(file, image)) {
					return;
				}
			}
		}

		for (const image of getHeadingImages(node)) {
			if (reportInvalidHeaderImage(file, image)) {
				return;
			}
		}

		for (const image of getHtmlImages(children[index + 1])) {
			if (reportInvalidHeaderImage(file, image)) {
				return;
			}
		}

		return;
	}
});

export default headerImageRule;
