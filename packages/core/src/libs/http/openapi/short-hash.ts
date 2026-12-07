/** A short FNV-1a hash, so the same definitions get the same names in every operation. */
const shortHash = (value: string) => {
	let result = 0x811c9dc5;
	for (let index = 0; index < value.length; index++) {
		result = Math.imul(result ^ value.charCodeAt(index), 0x01000193);
	}
	return (result >>> 0).toString(16).padStart(8, "0");
};

export default shortHash;
