import { createSignal, onCleanup } from "solid-js";

type Point = { x: number; y: number };

type ActiveDrag<Item> = {
	item: Item;
	element: HTMLElement;
	pointerId: number;
	origin: Point;
	pointer: Point;
	frame: number | undefined;
	dragging: boolean;
	/** A touch press only becomes a drag once it's held, so a swipe still scrolls the page. */
	hold: ReturnType<typeof setTimeout> | undefined;
};

//* how far the pointer travels before a press becomes a drag, so clicks still click
const DRAG_DISTANCE = 6;
//* how long a touch is held, and how far it may wander meanwhile, before it picks the element up
const TOUCH_HOLD_MS = 300;
const TOUCH_TOLERANCE = 8;
//* presses on controls inside a card, such as its action menu, stay with the control
const INTERACTIVE_SELECTOR =
	"button, a, input, select, textarea, [contenteditable], [data-no-drag]";
const DROPPABLE_ATTRIBUTE = "data-droppable";

/**
 * Drags elements onto targets sampled under the pointer each frame. Movement starts a mouse drag and
 * a hold starts a touch drag. Escape cancels.
 */
export const useDragToTarget = <Item, Target>(options: {
	onDrop: (drop: { item: Item; target: Target }) => void;
}) => {
	// ----------------------------------------
	// State & Hooks
	const targets = new WeakMap<Element, Target>();
	const [over, setOver] = createSignal<Target | undefined>(undefined);
	const [dragging, setDragging] = createSignal(false);
	let active: ActiveDrag<Item> | undefined;

	// ----------------------------------------
	// Functions
	const targetAt = (point: Point) => {
		const element = document
			.elementFromPoint(point.x, point.y)
			?.closest(`[${DROPPABLE_ATTRIBUTE}]`);
		return element ? targets.get(element) : undefined;
	};
	const paint = () => {
		if (!active) return;
		active.frame = undefined;
		const { element, origin, pointer } = active;
		element.style.transform = `translate3d(${pointer.x - origin.x}px, ${pointer.y - origin.y}px, 0)`;
		setOver(() => targetAt(pointer));
	};
	const start = (drag: ActiveDrag<Item>) => {
		drag.dragging = true;
		drag.element.setPointerCapture(drag.pointerId);
		drag.element.dataset.dragging = "";
		//* the element follows the pointer, so hit tests look through it to the targets below
		Object.assign(drag.element.style, {
			pointerEvents: "none",
			zIndex: "50",
			willChange: "transform",
		});
		document.body.style.cursor = "grabbing";
		setDragging(true);
	};
	/** Undoes the listeners and styles a press added, without touching state, so disposal can call it. */
	const release = () => {
		const drag = active;
		if (!drag) return;
		active = undefined;
		window.removeEventListener("pointermove", onPointerMove);
		window.removeEventListener("pointerup", onPointerUp);
		window.removeEventListener("pointercancel", onPointerCancel);
		window.removeEventListener("keydown", onKeyDown);
		window.removeEventListener("touchmove", onTouchMove);
		window.removeEventListener("contextmenu", onContextMenu);
		clearTimeout(drag.hold);
		if (drag.frame !== undefined) cancelAnimationFrame(drag.frame);
		if (!drag.dragging) return drag;

		if (drag.element.hasPointerCapture(drag.pointerId)) {
			drag.element.releasePointerCapture(drag.pointerId);
		}
		delete drag.element.dataset.dragging;
		Object.assign(drag.element.style, {
			transform: "",
			pointerEvents: "",
			zIndex: "",
			willChange: "",
		});
		document.body.style.cursor = "";
		return drag;
	};
	/**
	 * Ends the drag and optionally drops it. `pressed` keeps click suppression active until pointer
	 * release.
	 */
	const end = (drop: boolean, pressed = false) => {
		//* Hit-test at release before restoring pointer events.
		const target =
			drop && active?.dragging ? targetAt(active.pointer) : undefined;
		const drag = release();
		if (!drag?.dragging) return;

		setOver(undefined);
		setDragging(false);
		swallowClick(pressed);
		if (target !== undefined) {
			options.onDrop({ item: drag.item, target });
		}
	};
	/** Suppresses the click after a drag, including one cancelled before pointer release. */
	const swallowClick = (pressed: boolean) => {
		if (pressed) {
			window.addEventListener(
				"pointerup",
				() => {
					swallowClick(false);
				},
				{ capture: true, once: true },
			);
			return;
		}
		const swallow = (event: MouseEvent) => {
			event.preventDefault();
			event.stopPropagation();
		};
		window.addEventListener("click", swallow, { capture: true, once: true });
		setTimeout(() => window.removeEventListener("click", swallow, true));
	};
	const onPointerMove = (event: PointerEvent) => {
		if (!active || event.pointerId !== active.pointerId) return;
		active.pointer = { x: event.clientX, y: event.clientY };
		if (!active.dragging) {
			const distance = Math.hypot(
				active.pointer.x - active.origin.x,
				active.pointer.y - active.origin.y,
			);
			//* a touch that moves before it's held is a scroll, so the press lets go
			if (active.hold !== undefined) {
				if (distance > TOUCH_TOLERANCE) release();
				return;
			}
			if (distance < DRAG_DISTANCE) return;
			start(active);
		}
		active.frame ??= requestAnimationFrame(paint);
	};
	const onPointerUp = (event: PointerEvent) => {
		if (!active || event.pointerId !== active.pointerId) return;
		active.pointer = { x: event.clientX, y: event.clientY };
		end(true);
	};
	const onPointerCancel = (event: PointerEvent) => {
		if (event.pointerId === active?.pointerId) end(false);
	};
	//* once a touch drag has started, its moves drag rather than scroll the page
	const onTouchMove = (event: TouchEvent) => {
		if (active?.dragging) event.preventDefault();
	};
	//* a held touch would otherwise open the browser's context menu
	const onContextMenu = (event: Event) => {
		if (active) event.preventDefault();
	};
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || !active?.dragging) return;
		event.preventDefault();
		end(false, true);
	};
	const press = (item: Item, element: HTMLElement, event: PointerEvent) => {
		if (active || event.button !== 0 || !event.isPrimary) return;
		if (
			event.target instanceof Element &&
			event.target !== element &&
			event.target.closest(INTERACTIVE_SELECTOR)
		) {
			return;
		}
		const point = { x: event.clientX, y: event.clientY };
		const drag: ActiveDrag<Item> = {
			item,
			element,
			pointerId: event.pointerId,
			origin: point,
			pointer: point,
			frame: undefined,
			dragging: false,
			hold: undefined,
		};
		if (event.pointerType === "touch") {
			drag.hold = setTimeout(() => {
				if (active !== drag) return;
				drag.hold = undefined;
				start(drag);
			}, TOUCH_HOLD_MS);
			window.addEventListener("touchmove", onTouchMove, { passive: false });
			window.addEventListener("contextmenu", onContextMenu);
		}
		active = drag;
		window.addEventListener("pointermove", onPointerMove);
		window.addEventListener("pointerup", onPointerUp);
		window.addEventListener("pointercancel", onPointerCancel);
		window.addEventListener("keydown", onKeyDown);
	};

	// ----------------------------------------
	// Effects
	onCleanup(() => {
		release();
	});

	return {
		/** True while something is being dragged. */
		dragging,
		/** Whether a drag is over the given target. */
		isOver: (target: Target) => over() === target,
		/** A ref that lets an element be dragged as `item`. */
		draggable: (item: Item) => {
			let element: HTMLElement | undefined;
			const onPointerDown = (event: PointerEvent) => {
				if (element) press(item, element, event);
			};
			onCleanup(() =>
				element?.removeEventListener("pointerdown", onPointerDown),
			);
			return (next: HTMLElement) => {
				element = next;
				next.addEventListener("pointerdown", onPointerDown);
			};
		},
		/** A ref that makes an element a drop target for `target`. */
		droppable: (target: Target) => (element: HTMLElement) => {
			element.setAttribute(DROPPABLE_ATTRIBUTE, "");
			targets.set(element, target);
		},
	};
};

export type DragToTarget<Item, Target> = ReturnType<
	typeof useDragToTarget<Item, Target>
>;
