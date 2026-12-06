import { type Component, createMemo } from "solid-js";
import { createQrCodeSvg } from "@/utils/qr-code";

interface QrCodeProps {
	value: string;
	/** Accessible description of what the code links to. */
	label: string;
}

/** A QR code with the Lucid logo, generated locally so secrets in the value stay private. */
const QrCode: Component<QrCodeProps> = (props) => {
	// ----------------------------------------
	// Memos
	const svg = createMemo(() => createQrCodeSvg(props.value));

	// ----------------------------------------
	// Render
	return (
		<div
			role="img"
			aria-label={props.label}
			class="size-full rounded-md bg-white p-2.5 shadow-raised ring-1 ring-black/5 [&>svg]:block [&>svg]:size-full"
			innerHTML={svg()}
		/>
	);
};

export default QrCode;
