/** Matches a catalog model's current or retired ID. */
const namesModel = (
	model: { id: string; replaces?: readonly string[] },
	id: string | null | undefined,
) => !!id && (model.id === id || (model.replaces?.includes(id) ?? false));

export default namesModel;
