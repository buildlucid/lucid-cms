import type { UserRef } from "../../../exports/types.js";
import type { ServiceContext } from "../../../utils/services/types.js";
import mediaFormatter from "../../formatters/media.js";
import type { UserRefData, UserRefResolveInput } from "./types.js";

const formatUserRefs = (
	context: ServiceContext,
	rows: UserRefData,
	format: UserRefResolveInput["format"],
): Array<NonNullable<UserRef>> =>
	rows.flatMap((user) => {
		if (user.id === null || user.id === undefined) return [];

		return [
			{
				id: user.id,
				...(format.email ? { email: user.email } : {}),
				username: user.username,
				firstName: user.first_name,
				lastName: user.last_name,
				profilePicture: mediaFormatter.formatMediaImagePreview({
					poster: user.profile_picture?.[0],
					options: {
						host: format.host,
						context,
						defaultLocale: format.defaultLocale,
						locales: format.locales,
					},
				}),
			} satisfies NonNullable<UserRef>,
		];
	});

export default formatUserRefs;
