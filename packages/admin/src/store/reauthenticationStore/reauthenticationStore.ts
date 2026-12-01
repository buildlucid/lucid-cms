import { createSignal } from "solid-js";

const [open, setOpen] = createSignal(false);
//* kept outside the signal, whose reads show a write only after the next flush, so requests in the same tick share it
let pending: Promise<boolean> | undefined;
let resolvePending: ((_confirmed: boolean) => void) | undefined;

/**
 * Shares one modal across concurrent requests. Resolves true after confirmation, false on
 * dismissal.
 */
function request(): Promise<boolean> {
	if (pending) return pending;

	pending = new Promise<boolean>((resolve) => {
		resolvePending = resolve;
	});
	setOpen(true);
	return pending;
}

function isOpen(): boolean {
	return open();
}

/** Closes the modal and resolves waiting requests with the result. */
function finish(confirmed: boolean): void {
	resolvePending?.(confirmed);
	resolvePending = undefined;
	pending = undefined;
	setOpen(false);
}

const reauthenticationStore = {
	request,
	isOpen,
	finish,
};

export default reauthenticationStore;
