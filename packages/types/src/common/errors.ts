/**
 * The machine-readable reason an API error gives in `code`, in snake_case, so clients can tell
 * failures apart without reading messages.
 *
 * - `validation`: the request's input is invalid, too large or an unsupported type; `errors` says which parts when it can
 * - `authorization`: the request needs a login or credential, or its session ran out
 * - `invalid_credentials`: a password, code, signature or link token the request gave was rejected, and a new session won't help
 * - `forbidden`: the caller can't do this
 * - `csrf`: the CSRF token header is missing or doesn't match
 * - `login`: the email, username or password is wrong
 * - `captcha_required`, `captcha_invalid`, `captcha_unavailable`: the captcha token is missing, failed or couldn't be checked
 * - `rate_limit`: too many requests; try again after `Retry-After` seconds
 * - `not_found`: no route or resource matches the request, or it no longer exists
 * - `conflict`: the request clashes with the current state, such as a key already in use or a run already in progress
 * - `document_not_found`: a document read matched nothing, which the client and toolkit return as null
 * - `media_not_found`: no media has the ID, or the caller can't see it
 * - `preview_invalid`, `preview_expired`, `preview_scope`: a preview token is unknown, has expired or doesn't cover the read
 * - `invalid_token`: a content API key or OAuth access token is malformed, unknown, revoked or expired
 * - `insufficient_scope`: the content API key or OAuth access token lacks a scope the route needs
 * - `invalid_request`, `invalid_client`, `invalid_grant`, `invalid_scope`, `access_denied`,
 *   `unsupported_response_type`, `unsupported_grant_type`: OAuth 2.0 authorization and token errors
 * - `server_error`: something went wrong on the server
 * - `document_held`: a save came from a tab that no longer holds the document
 * - `two_factor_expired`: a login's two-factor step timed out or ran out of tries, so the login has to start again
 * - `passkey_expired`: a passkey prompt's challenge was used or timed out, so it has to start again
 * - `passkey_unknown`: the passkey used isn't on any account, so the browser should stop offering it
 * - `reauthentication_required`: the change needs a recent login, so the user has to confirm it's them first
 */
export type ErrorCode =
	| "validation"
	| "authorization"
	| "invalid_credentials"
	| "forbidden"
	| "csrf"
	| "login"
	| "captcha_required"
	| "captcha_invalid"
	| "captcha_unavailable"
	| "rate_limit"
	| "not_found"
	| "conflict"
	| "document_not_found"
	| "media_not_found"
	| "preview_invalid"
	| "preview_expired"
	| "preview_scope"
	| "invalid_token"
	| "insufficient_scope"
	| "invalid_request"
	| "invalid_client"
	| "invalid_grant"
	| "invalid_scope"
	| "access_denied"
	| "unsupported_response_type"
	| "unsupported_grant_type"
	| "server_error"
	| "document_held"
	| "two_factor_expired"
	| "passkey_expired"
	| "passkey_unknown"
	| "reauthentication_required";

/** An error as the API sends it. */
export interface PublicErrorData {
	name?: string;
	message?: string;
	status?: number;
	code?: ErrorCode;
	key?: string;
	errors?: ErrorResult;
}

export type ErrorResultValue =
	| ErrorResultObj
	| ErrorResultObj[]
	| FieldError[]
	| GroupError[]
	| BrickError[]
	| string
	| undefined;

export interface ErrorResultObj {
	code?: string;
	message?: string;
	children?: ErrorResultObj[];
	[key: string]: ErrorResultValue;
}

export type ErrorResult = Record<string, ErrorResultValue>;

export type RichTextFieldErrorReference =
	| {
			type: "rich-text-document";
			collectionKey: string;
			documentId: number;
	  }
	| {
			type: "rich-text-media";
			mediaId: number;
	  }
	| {
			type: "rich-text-variable";
			source: "document";
			collectionKey: string;
			documentId: number;
			fieldKey: string;
	  }
	| {
			type: "rich-text-variable";
			source: "user";
			userId: number;
			fieldKey: string;
	  }
	| {
			type: "rich-text-document-link";
			collectionKey: string;
			documentId: number;
	  }
	| {
			type: "rich-text-embedded-brick";
			ref: string;
	  };

export interface FieldErrorMeta {
	reference?: RichTextFieldErrorReference;
}

export interface FieldError {
	key: string;
	localeCode: string | null;
	message: string;
	itemIndex?: number;
	meta?: FieldErrorMeta;
	groupErrors?: Array<GroupError>;
}

export interface GroupError {
	ref: string;
	order: number;
	fields: FieldError[];
}

export interface BrickError {
	ref: string;
	key: string;
	order: number;
	fields: FieldError[];
}
