import type { Component } from "solid-js";
import Tabs from "@/components/Tabs/Tabs";
import T from "@/translations";

/**
 * Toggles the preview between full-range HDR and SDR. Use `[dynamic-range-limit:standard]` for SDR.
 */
const HdrSwitch: Component<{
	showHdr: boolean;
	onChange: (showHdr: boolean) => void;
}> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<div class="absolute right-3 bottom-3 z-30">
			<Tabs.Root
				size="xs"
				label={T()("media.hdr.switch")}
				value={props.showHdr ? "hdr" : "sdr"}
				items={[
					{ value: "hdr", label: "HDR" },
					{ value: "sdr", label: "SDR" },
				]}
				onChange={(value) => props.onChange(value === "hdr")}
				class="shadow-raised"
			/>
		</div>
	);
};

export default HdrSwitch;
