import type { MediaHdr } from "../../types/response.js";

/** ITU-T H.273 transfer characteristics, which PNG `cICP` chunks and HEIF `nclx` colour boxes use. */
const PQ_TRANSFER = 16;
const HLG_TRANSFER = 18;

/** The HDR kind of an H.273 transfer characteristic, or null for SDR ones. */
const hdrFromTransfer = (transfer: number): MediaHdr | null => {
	if (transfer === PQ_TRANSFER) return "pq";
	if (transfer === HLG_TRANSFER) return "hlg";
	return null;
};

export default hdrFromTransfer;
