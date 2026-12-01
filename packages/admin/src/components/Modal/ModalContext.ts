import { type Accessor, createContext } from "solid-js";

interface ModalContextValue {
	dismissible: Accessor<boolean>;
}

/** The state Modal.Root shares with its parts. Reading it outside Modal.Root throws. */
export const ModalContext = createContext<ModalContextValue>();
