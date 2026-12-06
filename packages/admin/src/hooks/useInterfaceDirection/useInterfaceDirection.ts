import { createMemo } from "solid-js";
import { getDirection } from "@/translations";

export const useInterfaceDirection = () => {
	const direction = createMemo(() => getDirection());
	const isLtr = createMemo(() => direction() === "ltr");
	const isRtl = createMemo(() => direction() === "rtl");

	return {
		direction,
		isLtr,
		isRtl,
	};
};

export type UseInterfaceDirection = ReturnType<typeof useInterfaceDirection>;
