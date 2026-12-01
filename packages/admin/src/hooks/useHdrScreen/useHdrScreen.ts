import type { Accessor } from "solid-js";
import { useMediaQuery } from "@/hooks/useMediaQuery/useMediaQuery";

/**
 * Tracks whether the current display supports HDR previews with an SDR toggle.
 */
export const useHdrScreen = (): Accessor<boolean> => {
	const highRange = useMediaQuery("(dynamic-range: high)");
	const limitable = CSS.supports("dynamic-range-limit", "standard");

	return () => limitable && highRange();
};
