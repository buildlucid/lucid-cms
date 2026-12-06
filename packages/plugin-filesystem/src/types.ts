import type { FilesystemStorageAdapterOptions } from "@lucidcms/core/types";

/** Local media storage settings. Omission uses the uploads directory. */
export type PluginOptions = Partial<FilesystemStorageAdapterOptions>;
