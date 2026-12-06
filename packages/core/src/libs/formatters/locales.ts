import type { ResolvedLucidConfig } from "../../exports/types.js";
import type { Locale } from "../../types/response.js";
import type { LucidLocales } from "../db/tables/index.js";
import type { Select } from "../db/types.js";
import formatter from "./helpers.js";

const formatMultiple = (props: {
	locales: Select<LucidLocales>[];
	localization: ResolvedLucidConfig["localization"];
}): Locale[] => {
	return props.locales
		.map((l) => {
			const configLocale = props.localization.locales.find(
				(locale) => locale.code === l.code,
			);
			if (!configLocale) {
				return null;
			}
			return formatSingle({
				locale: l,
				configLocale: configLocale,
				defaultLocale: props.localization.defaultLocale,
			});
		})
		.filter((l) => l !== null);
};

const formatSingle = (props: {
	locale: Select<LucidLocales>;
	configLocale: ResolvedLucidConfig["localization"]["locales"][0];
	defaultLocale: ResolvedLucidConfig["localization"]["defaultLocale"];
}): Locale => {
	return {
		code: props.locale.code,
		label: props.configLocale.label,
		direction: props.configLocale.direction ?? "ltr",
		isDefault: props.locale.code === props.defaultLocale,
		createdAt: formatter.formatDate(props.locale.created_at),
		updatedAt: formatter.formatDate(props.locale.updated_at),
	};
};

export default {
	formatMultiple,
	formatSingle,
};
