import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";

const PRECOMPRESSED_FILE = /\.(?:br|gz)$/;

/** Measures output and gzipped script sizes, skipping maps, compressed copies and excluded paths. */
const measureOutput = async (directory: string, exclude?: string) => {
	let size = 0;
	let gzipSize = 0;
	const entries = await readdir(directory, {
		recursive: true,
		withFileTypes: true,
	});
	const files = new Set(
		entries
			.filter((entry) => entry.isFile())
			.map((entry) => path.join(entry.parentPath, entry.name)),
	);
	for (const entry of entries) {
		if (!entry.isFile() || entry.name.endsWith(".map")) continue;
		const file = path.join(entry.parentPath, entry.name);
		if (exclude && file.startsWith(`${exclude}${path.sep}`)) continue;
		if (
			PRECOMPRESSED_FILE.test(file) &&
			files.has(file.replace(PRECOMPRESSED_FILE, ""))
		) {
			continue;
		}

		const content = await readFile(file);
		size += content.byteLength;
		if (/\.m?js$/.test(entry.name)) gzipSize += gzipSync(content).byteLength;
	}
	return { size, gzipSize };
};

export default measureOutput;
