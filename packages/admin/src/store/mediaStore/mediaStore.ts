import { createStore } from "solid-js";

const [get, set] = createStore<{
	selectedFolders: Array<number>;
	selectedMedia: Array<number>;
	/** Reset the selected folders and media */
	reset: () => void;
	/** Add a selected folder */
	addSelectedFolder: (folder: number) => void;
	/** Add a selected media */
	addSelectedMedia: (media: number) => void;
	/** Remove a selected folder */
	removeSelectedFolder: (folder: number) => void;
	/** Remove a selected media */
	removeSelectedMedia: (media: number) => void;
	/** Reset the selected folders */
	resetSelectedFolders: () => void;
	/** Reset the selected media */
	resetSelectedMedia: () => void;
}>({
	selectedFolders: [],
	selectedMedia: [],
	reset() {
		set((state) => {
			state.selectedFolders = [];
			state.selectedMedia = [];
		});
	},
	addSelectedFolder(folder) {
		set((state) => {
			state.selectedFolders.push(folder);
		});
	},
	addSelectedMedia(media) {
		set((state) => {
			state.selectedMedia.push(media);
		});
	},
	removeSelectedFolder(folder) {
		set((state) => {
			state.selectedFolders.splice(state.selectedFolders.indexOf(folder), 1);
		});
	},
	removeSelectedMedia(media) {
		set((state) => {
			state.selectedMedia.splice(state.selectedMedia.indexOf(media), 1);
		});
	},
	resetSelectedFolders() {
		set((state) => {
			state.selectedFolders = [];
		});
	},
	resetSelectedMedia() {
		set((state) => {
			state.selectedMedia = [];
		});
	},
});

const mediaStore = {
	get,
	set,
};

export default mediaStore;
