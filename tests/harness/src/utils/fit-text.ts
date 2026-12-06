import cliTruncate from "cli-truncate";
import stringWidth from "string-width";

/**
 * Pads or truncates colored terminal text to `width`. `position` controls where truncation starts.
 */
const fitText = (
	text: string,
	width: number,
	position: "end" | "middle" | "start" = "end",
): string => {
	if (width <= 0) {
		return "";
	}
	const cut = cliTruncate(text, width, { position });
	return cut + " ".repeat(Math.max(0, width - stringWidth(cut)));
};

export default fitText;
