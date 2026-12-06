import packageJson from "../package.json" with { type: "json" };

export const PLUGIN_KEY = "@lucidcms/filesystem";
export const ADAPTER_KEY = "filesystem";

export const PACKAGE_INFO = {
	name: packageJson.name,
	version: packageJson.version,
};
export const DEFAULT_UPLOAD_DIRECTORY = "uploads";
export const UPLOAD_PATH = "filesystem/upload";
export const DOWNLOAD_PATH = "filesystem/download";
export const UPLOAD_ROUTE = `/api/v1/${UPLOAD_PATH}`;
export const DOWNLOAD_ROUTE = `/api/v1/${DOWNLOAD_PATH}`;
