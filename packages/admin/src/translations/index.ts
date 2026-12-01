import type { ResolvedAdminCopy } from "@types";
import i18next from "i18next";
import {
	createMemo,
	createRoot,
	createSignal,
	createStore,
	reconcile,
	runWithOwner,
} from "solid-js";
// locales
import en from "./en";

const FALLBACK_LOCALE = "en";
const INTERFACE_LOCALE_KEY = "lucid_interface_locale";
export const interfaceLocaleHeader = "Lucid-Locale";

export type SupportedLocales = string;
export type TranslationKeys = keyof typeof en | (string & {});
export type InterfaceDirection = "ltr" | "rtl";
export type InterfaceLocaleConfig = {
	code: string;
	label: string;
	name: string;
	direction: InterfaceDirection;
	default?: boolean;
	isDefault: boolean;
};

type AdminTranslationsPayload = {
	locale: string;
	defaultLocale: string;
	direction: InterfaceDirection;
	locales: Array<{
		code: string;
		label: string;
		direction: InterfaceDirection;
		isDefault: boolean;
	}>;
	translations: Record<string, string>;
};

type AdminTranslationsResponse = {
	data: AdminTranslationsPayload;
};

const fallbackLocaleConfig: InterfaceLocaleConfig = {
	code: FALLBACK_LOCALE,
	label: "English",
	name: "English",
	direction: "ltr",
	default: true,
	isDefault: true,
};

const getStoredLocale = () => {
	try {
		return localStorage.getItem(INTERFACE_LOCALE_KEY);
	} catch (_err) {
		return null;
	}
};

const persistLocale = (locale: string) => {
	try {
		localStorage.setItem(INTERFACE_LOCALE_KEY, locale);
	} catch (_err) {
		// Ignore storage errors; the active session can still use the locale.
	}
};

const storedLocale = getStoredLocale();
const [getLocale, setLocaleSignal] = createSignal<SupportedLocales>(
	storedLocale ?? FALLBACK_LOCALE,
);
const [getHasResolvedLocale, setHasResolvedLocale] = createSignal(
	Boolean(storedLocale),
);
const [getReady, setReady] = createSignal(false);
const [getLoading, setLoading] = createSignal(false);
const [getTranslationVersion, setTranslationVersion] = createSignal(0);
const [localesConfig, setLocalesConfig] = createStore<InterfaceLocaleConfig[]>([
	fallbackLocaleConfig,
]);

i18next.init({
	lng: getLocale(),
	debug: false,
	resources: {
		en: {
			translation: en,
		},
	},
	fallbackLng: FALLBACK_LOCALE,
	keySeparator: false,
	nsSeparator: false,
	//* Solid escapes rendered text, so escaping here would show entities like &#x2F;
	interpolation: { escapeValue: false },
});

let latestLoadId = 0;

const syncDocumentLocale = (locale: string, direction: InterfaceDirection) => {
	if (typeof document === "undefined") return;
	document.documentElement.lang = locale;
	document.documentElement.dir = direction;
};

//* unowned, so the memos last as long as the module, whatever evaluates it
const { getDirection, T } = runWithOwner(null, () =>
	createRoot(() => {
		const getDirection = createMemo<InterfaceDirection>(() => {
			return (
				localesConfig.find((locale) => locale.code === getLocale())
					?.direction ?? "ltr"
			);
		});

		const T = createMemo(() => {
			getTranslationVersion();
			i18next.changeLanguage(getLocale());
			syncDocumentLocale(getLocale(), getDirection());

			return i18next.t.bind(i18next) as (
				key: TranslationKeys,
				data?: Record<string, string | number | undefined>,
			) => string;
		});

		return { getDirection, T };
	}),
);

const syncTranslations = (
	payload: AdminTranslationsPayload,
	options?: {
		persist?: boolean;
	},
) => {
	const resources = {
		...en,
		...payload.translations,
	};

	i18next.addResourceBundle(
		payload.locale,
		"translation",
		resources,
		true,
		true,
	);

	setLocalesConfig(
		reconcile(
			payload.locales.map((locale) => ({
				code: locale.code,
				label: locale.label,
				name: locale.label,
				direction: locale.direction,
				default: locale.isDefault,
				isDefault: locale.isDefault,
			})),
			"code",
		),
	);
	setLocaleSignal(payload.locale);
	setHasResolvedLocale(true);
	syncDocumentLocale(payload.locale, payload.direction);
	i18next.changeLanguage(payload.locale);
	setTranslationVersion((version) => version + 1);

	if (options?.persist) {
		persistLocale(payload.locale);
	}

	setReady(true);
};

export const loadAdminTranslations = async (
	locale?: string,
	options?: {
		persist?: boolean;
	},
) => {
	const loadId = ++latestLoadId;
	setLoading(true);

	try {
		const target = locale
			? `/api/v1/i18n/admin/${encodeURIComponent(locale)}`
			: "/api/v1/i18n/admin";
		const response = await fetch(target, {
			method: "GET",
			credentials: "include",
			headers: locale ? { [interfaceLocaleHeader]: locale } : undefined,
		});

		if (!response.ok) {
			return false;
		}

		const body = (await response.json()) as AdminTranslationsResponse;
		if (loadId !== latestLoadId) return true;

		syncTranslations(body.data, options);
		return true;
	} catch (_err) {
		return false;
	} finally {
		if (loadId === latestLoadId) setLoading(false);
	}
};

/** Loads translations if not ready, preferring the supplied locale over local storage. */
export const initAdminTranslations = async (locale?: string) => {
	if (getReady()) return true;
	const preferredLocale = locale ?? getStoredLocale();
	return loadAdminTranslations(preferredLocale ?? undefined, {
		persist: preferredLocale !== null,
	});
};

export const setLocale = (locale: SupportedLocales) => {
	setLocaleSignal(locale);
	setHasResolvedLocale(true);
	void loadAdminTranslations(locale, { persist: true });
};

export const getRequestInterfaceLocale = () =>
	getHasResolvedLocale() ? getLocale() : undefined;

export const translateAdminCopy = (
	copy: ResolvedAdminCopy,
	options?: {
		defaultMessage?: string;
		values?: Record<string, string | number | undefined>;
	},
) => {
	getTranslationVersion();

	// Literal copy is already written text (a string authored in config), so it
	// is interpolated directly rather than looked up as a translation key.
	// Braces without a value stay as written.
	if (copy.type === "lucid.literal") {
		const values = { ...(copy.values ?? {}), ...(options?.values ?? {}) };
		return copy.value.replace(
			/\{\{(\w+)\}\}/g,
			(match, key) => values[key]?.toString() ?? match,
		);
	}

	return i18next.t(copy.key, {
		...(copy.values ?? {}),
		...(options?.values ?? {}),
		defaultValue: copy.defaultMessage ?? options?.defaultMessage ?? copy.key,
	});
};

export { getDirection, getLoading, getLocale, getReady, localesConfig };
export default T;
