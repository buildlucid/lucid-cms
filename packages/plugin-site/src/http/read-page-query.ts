import { previewParams } from "@lucidcms/client/contract";

/** Removes preview parameters so templates see the live page query. */
const readPageQuery = (search: string) => {
	const query = new URLSearchParams(search);
	for (const name of Object.values(previewParams)) query.delete(name);
	return query;
};

export default readPageQuery;
