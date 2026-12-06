const serializeKvValue = (value: unknown) =>
	typeof value === "string" ? value : JSON.stringify(value);

export default serializeKvValue;
