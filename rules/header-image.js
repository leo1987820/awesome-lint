import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {lintRule} from 'unified-lint-rule';

const awesomeBadgeUrls = new Set([
	'https://awesome.re/badge.svg',
	'https://awesome.re/badge-flat.svg',
	'https://awesome.re/badge-flat2.svg',
]);

const cleanUrl = url => url.split(/[?#]/)[0].toLowerCase();

const isAwesomeBadge = url => awesomeBadgeUrls.has(url);

const isSvg = url => cleanUrl(url).endsWith('.svg');

const hasHiDpiHint = url => {
	const url_ = cleanUrl(url);
	return url_.includes('@2x') || /(?:^|[/_.-])2x(?:[/_.-]|$)/.test(url_);
};

const getFileDirectory = file => file.dirname ?? (file.path ? path.dirname(file.path) : process.cwd());

const parseNumber = value => {
	const number = Number.parseInt(value, 10);
	return Number.isFinite(number) ? number : undefined;
};

const extractHtmlImages = node => {
	const images = [];

	for (const match of node.value.matchAll(/<img\b[^>]*>/gi)) {
		const tag = match[0];
		const url = /src\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];

		if (!url) {
			continue;
		}

		images.push({
			node,
			url,
			width: parseNumber(/width\s*=\s*["']?(\d+)/i.exec(tag)?.[1]),
			height: parseNumber(/height\s*=\s*["']?(\d+)/i.exec(tag)?.[1]),
		});
	}

	return images;
};

const extractImages = node => {
	if (node.type === 'image') {
		return [{node, url: node.url}];
	}

	if (node.type === 'html') {
		return extractHtmlImages(node);
	}

	const images = [];

	for (const child of node.children ?? []) {
		if (child.type === 'image') {
			images.push({node: child, url: child.url});
			continue;
		}

		if (child.type === 'html') {
			images.push(...extractHtmlImages(child));
			continue;
		}

		if (child.type === 'link') {
			images.push(...extractImages(child));
		}
	}

	return images;
};

const isImageOnlyNode = node => {
	if (node.type === 'image') {
		return true;
	}

	if (node.type === 'html') {
		return extractHtmlImages(node).length > 0;
	}

	if (node.type !== 'paragraph') {
		return false;
	}

	let hasImage = false;

	for (const child of node.children) {
		if (child.type === 'image') {
			hasImage = true;
			continue;
		}

		if (child.type === 'html') {
			if (extractHtmlImages(child).length === 0) {
				return false;
			}

			hasImage = true;
			continue;
		}

		if (child.type === 'link' && child.children?.some(linkChild => linkChild.type === 'image')) {
			hasImage = true;
			continue;
		}

		if (child.type === 'text' && child.value.trim() === '') {
			continue;
		}

		return false;
	}

	return hasImage;
};

const readLocalImageDimensions = filePath => {
	if (!fs.existsSync(filePath)) {
		return;
	}

	const buffer = fs.readFileSync(filePath);

	if (buffer.length >= 24 && buffer.toString('ascii', 1, 4) === 'PNG') {
		return {
			width: buffer.readUInt32BE(16),
			height: buffer.readUInt32BE(20),
		};
	}

	if (buffer.length >= 4 && buffer[0] === 0xFF && buffer[1] === 0xD8) {
		let offset = 2;

		while (offset + 8 < buffer.length) {
			if (buffer[offset] !== 0xFF) {
				offset++;
				continue;
			}

			const marker = buffer[offset + 1];
			offset += 2;

			if (marker === 0xD9 || marker === 0xDA) {
				break;
			}

			const size = buffer.readUInt16BE(offset);

			if (size < 2) {
				break;
			}

			if (marker >= 0xC0 && marker <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(marker)) {
				return {
					width: buffer.readUInt16BE(offset + 5),
					height: buffer.readUInt16BE(offset + 3),
				};
			}

			offset += size;
		}
	}
};

const hasDoublePixelDimensions = (image, fileDirectory) => {
	if (image.width === undefined && image.height === undefined) {
		return false;
	}

	if (/^[a-z][a-z\d+.-]*:/i.test(image.url)) {
		return false;
	}

	const dimensions = readLocalImageDimensions(path.resolve(fileDirectory, image.url));

	if (!dimensions) {
		return false;
	}

	return (
		(image.width === undefined || dimensions.width >= image.width * 2)
		&& (image.height === undefined || dimensions.height >= image.height * 2)
	);
};

const isValidHeaderImage = (image, fileDirectory) => (
	isAwesomeBadge(image.url)
	|| isSvg(image.url)
	|| hasHiDpiHint(image.url)
	|| hasDoublePixelDimensions(image, fileDirectory)
);

const findFirstHeadingIndex = children => children.findIndex(node => node.type === 'heading' && node.depth === 1);

const findHeaderImages = ast => {
	const children = ast.children ?? [];
	const headingIndex = findFirstHeadingIndex(children);
	const images = [];

	if (headingIndex === -1) {
		return images;
	}

	for (const [index, child] of children.entries()) {
		if (index < headingIndex && isImageOnlyNode(child)) {
			images.push(...extractImages(child));
			continue;
		}

		if (index === headingIndex) {
			images.push(...extractImages(child));
			continue;
		}

		if (index > headingIndex && isImageOnlyNode(child)) {
			images.push(...extractImages(child));
			continue;
		}

		if (index > headingIndex) {
			break;
		}
	}

	return images.filter(image => !isAwesomeBadge(image.url));
};

const headerImageRule = lintRule('remark-lint:awesome-header-image', (ast, file) => {
	const fileDirectory = getFileDirectory(file);

	for (const image of findHeaderImages(ast)) {
		if (!isValidHeaderImage(image, fileDirectory)) {
			file.message('Header image must be SVG or high-DPI', image.node);
		}
	}
});

export default headerImageRule;
