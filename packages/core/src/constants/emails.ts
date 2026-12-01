const emailConstants = Object.freeze({
	assets: {
		/** The light logo's built-in white padding keeps it readable when clients invert colours. */
		logo: "/admin/_assets/email-logo-light.png",
		/** Keeps the original logo URL working for previously sent emails. */
		logoDark: "/admin/_assets/email-logo.png",
	},
	locations: {
		resetPassword: "/admin/reset-password",
		acceptInvitation: "/admin/accept-invitation",
		emailChangeConfirm: "/admin/email-change/confirm",
		emailChangeRevert: "/admin/email-change/revert",
		magicLink: "/admin/magic-link/verify",
		account: "/admin/account",
	},
	headers: {
		/** Where an email's reply address is kept among its stored headers. */
		replyTo: "Reply-To",
	},
	storage: {
		defaultPreviewFallback: "[REDACTED]",
		encryptedValueMarker: "__lucid_email_encrypted",
		encryptedValueVersion: 1,
		millisecondsInDay: 24 * 60 * 60 * 1000,
	},
	templates: {
		resetPassword: {
			key: "reset-password",
			external: false,
			storage: {
				resetLink: {
					neverStore: true,
				},
			},
		},
		userInvite: {
			key: "user-invite",
			external: false,
			storage: {
				inviteLink: {
					neverStore: true,
				},
			},
		},
		magicLink: {
			key: "magic-link",
			external: false,
			storage: {
				loginLink: {
					neverStore: true,
				},
				code: {
					neverStore: true,
				},
			},
		},
		passwordResetSuccess: {
			key: "password-reset-success",
			external: false,
			storage: null,
		},
		emailChanged: {
			key: "email-changed",
			external: false,
			storage: null,
		},
		passkeyAdded: {
			key: "passkey-added",
			external: false,
			storage: null,
		},
		twoFactorEnabled: {
			key: "two-factor-enabled",
			external: false,
			storage: null,
		},
		emailChangeConfirm: {
			key: "email-change-confirm",
			external: false,
			storage: {
				confirmLink: {
					neverStore: true,
				},
			},
		},
		emailChangeRevert: {
			key: "email-change-revert",
			external: false,
			storage: {
				revertLink: {
					neverStore: true,
				},
			},
		},
		notification: {
			key: "notification",
			external: false,
			storage: null,
		},
		test: {
			key: "test",
			external: false,
			storage: null,
		},
	},
} as const);

export default emailConstants;
