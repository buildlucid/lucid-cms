import { defineSeed, LucidError } from "@lucidcms/core";
import type {
	Toolkit,
	ToolkitDocumentsCreateSingleInput,
} from "@lucidcms/core/types";

type FormData = ToolkitDocumentsCreateSingleInput<"forms">["data"];

/** Text in each of the site's locales, as the translated forms collection stores it. */
type Translated = { en: string; fr: string };

/** A choice field's options, from each value and its label. */
const choices = (labels: Record<string, Translated>) =>
	Object.entries(labels).map(([value, label]) => ({
		fields: { label, value },
	}));

/** Forms for trying the builder, the lab page and submissions, in English and French. Each is skipped once its key exists. */
const forms: FormData[] = [
	{
		fields: {
			name: "Newsletter",
			key: "newsletter",
			submitLabel: { en: "Subscribe", fr: "S'abonner" },
			confirmationType: "message",
			confirmationMessage: {
				en: "You're on the list.",
				fr: "Votre inscription est confirmée.",
			},
			notify: false,
		},
		bricks: {
			builder: [
				{
					key: "form-email",
					fields: {
						fieldName: "email",
						fieldLabel: { en: "Email address", fr: "Adresse e-mail" },
						fieldRequired: true,
						fieldWidth: "8",
						fieldPlaceholder: { en: "you@example.com", fr: "vous@exemple.fr" },
					},
				},
				{
					key: "form-text",
					fields: {
						fieldName: "firstName",
						fieldLabel: { en: "First name", fr: "Prénom" },
						fieldWidth: "4",
					},
				},
				{
					key: "form-checkbox",
					fields: {
						fieldName: "consent",
						fieldLabel: {
							en: "Send me the monthly newsletter",
							fr: "Envoyez-moi la newsletter mensuelle",
						},
						fieldRequired: true,
						fieldHelp: {
							en: "You can unsubscribe at any time.",
							fr: "Vous pouvez vous désabonner à tout moment.",
						},
					},
				},
				{
					key: "form-hidden",
					fields: {
						fieldName: "source",
						fieldLabel: { en: "Source", fr: "Source" },
						fieldDefaultValue: "lab-page",
					},
				},
			],
		},
	},
	{
		fields: {
			name: "Job application",
			key: "job-application",
			submitLabel: { en: "Apply", fr: "Postuler" },
			confirmationType: "message",
			confirmationMessage: {
				en: "Thanks for applying. We'll reply within a week.",
				fr: "Merci pour votre candidature. Nous vous répondrons sous une semaine.",
			},
			retentionDays: 90,
			emails: [
				{
					fields: {
						to: "jobs@example.com",
						replyTo: "{{email}}",
						subject: {
							en: "Application from {{name}} for {{role}}",
							fr: "Candidature de {{name}} pour {{role}}",
						},
						message: {
							en: "A new application came in through the website.",
							fr: "Une nouvelle candidature est arrivée par le site.",
						},
					},
				},
				{
					fields: {
						to: "{{email}}",
						subject: {
							en: "We have your application",
							fr: "Nous avons bien reçu votre candidature",
						},
						message: {
							en: "Thanks {{name}}, here is a copy of what you sent.",
							fr: "Merci {{name}}, voici une copie de ce que vous avez envoyé.",
						},
					},
				},
			],
		},
		bricks: {
			builder: [
				{
					key: "form-text",
					fields: {
						fieldName: "name",
						fieldLabel: { en: "Full name", fr: "Nom complet" },
						fieldRequired: true,
						fieldWidth: "6",
					},
				},
				{
					key: "form-email",
					fields: {
						fieldName: "email",
						fieldLabel: { en: "Email", fr: "E-mail" },
						fieldRequired: true,
						fieldWidth: "6",
					},
				},
				{
					key: "form-phone",
					fields: {
						fieldName: "phone",
						fieldLabel: { en: "Phone", fr: "Téléphone" },
						fieldWidth: "6",
					},
				},
				{
					key: "form-select",
					fields: {
						fieldName: "role",
						fieldLabel: { en: "Role", fr: "Poste" },
						fieldRequired: true,
						fieldWidth: "6",
						fieldPlaceholder: {
							en: "Choose a role",
							fr: "Choisissez un poste",
						},
						options: choices({
							engineer: { en: "Engineer", fr: "Ingénierie" },
							designer: { en: "Designer", fr: "Design" },
							writer: { en: "Technical writer", fr: "Rédaction technique" },
						}),
					},
				},
				{
					key: "form-date",
					fields: {
						fieldName: "startDate",
						fieldLabel: {
							en: "Earliest start date",
							fr: "Date de début au plus tôt",
						},
						fieldWidth: "6",
					},
				},
				{
					key: "form-url",
					fields: {
						fieldName: "portfolio",
						fieldLabel: { en: "Portfolio", fr: "Portfolio" },
						fieldWidth: "6",
						fieldPlaceholder: { en: "https://", fr: "https://" },
					},
				},
				{
					key: "form-textarea",
					fields: {
						fieldName: "coverLetter",
						fieldLabel: { en: "Cover letter", fr: "Lettre de motivation" },
						fieldRequired: true,
						fieldHelp: {
							en: "A few paragraphs is plenty.",
							fr: "Quelques paragraphes suffisent.",
						},
						rows: 6,
						maxLength: 2000,
					},
				},
				{
					key: "form-upload",
					fields: {
						fieldName: "cv",
						fieldLabel: { en: "CV", fr: "CV" },
						fieldRequired: true,
						fieldHelp: {
							en: "PDF or Word, up to 5 MB.",
							fr: "PDF ou Word, 5 Mo maximum.",
						},
						accept: "pdf, doc, docx",
						maxFiles: 1,
						maxSizeMb: 5,
					},
				},
			],
		},
	},
	{
		fields: {
			name: "Event booking",
			key: "event-booking",
			submitLabel: { en: "Book", fr: "Réserver" },
			confirmationType: "redirect",
			redirectUrl: { en: "/en/lab", fr: "/fr/lab" },
			emails: [
				{
					fields: {
						to: "events@example.com",
						replyTo: "{{email}}",
						subject: {
							en: "{{tickets}} tickets for {{name}}",
							fr: "{{tickets}} billets pour {{name}}",
						},
					},
				},
			],
		},
		bricks: {
			builder: [
				{
					key: "form-text",
					fields: {
						fieldName: "name",
						fieldLabel: { en: "Name", fr: "Nom" },
						fieldRequired: true,
						fieldWidth: "6",
					},
				},
				{
					key: "form-email",
					fields: {
						fieldName: "email",
						fieldLabel: { en: "Email", fr: "E-mail" },
						fieldRequired: true,
						fieldWidth: "6",
					},
				},
				{
					key: "form-number",
					fields: {
						fieldName: "tickets",
						fieldLabel: { en: "Tickets", fr: "Billets" },
						fieldRequired: true,
						fieldWidth: "4",
						fieldDefaultValue: "1",
						min: 1,
						max: 6,
						step: 1,
					},
				},
				{
					key: "form-radio",
					fields: {
						fieldName: "day",
						fieldLabel: { en: "Day", fr: "Jour" },
						fieldRequired: true,
						fieldWidth: "8",
						options: choices({
							friday: { en: "Friday", fr: "Vendredi" },
							saturday: { en: "Saturday", fr: "Samedi" },
						}),
					},
				},
				{
					key: "form-checkboxes",
					fields: {
						fieldName: "sessions",
						fieldLabel: { en: "Sessions", fr: "Sessions" },
						fieldHelp: {
							en: "Pick any that interest you.",
							fr: "Choisissez celles qui vous intéressent.",
						},
						options: choices({
							keynote: { en: "Keynote", fr: "Conférence d'ouverture" },
							workshop: { en: "Workshop", fr: "Atelier" },
							social: { en: "Evening social", fr: "Soirée conviviale" },
						}),
					},
				},
				{
					key: "form-textarea",
					fields: {
						fieldName: "notes",
						fieldLabel: {
							en: "Anything we should know?",
							fr: "Quelque chose à nous signaler ?",
						},
						fieldPlaceholder: {
							en: "Access needs, dietary requirements",
							fr: "Besoins d'accessibilité, régime alimentaire",
						},
					},
				},
			],
		},
	},
];

const hasForm = async (toolkit: Toolkit, key: string) => {
	const found = await toolkit.documents.getMultiple({
		collectionKey: "forms",
		version: "latest",
		filter: { fields: { key } },
		perPage: 1,
	});
	if (found.error) throw new LucidError(found.error);
	return found.data.items.length > 0;
};

const formsSeed = defineSeed({
	run: async ({ toolkit }) => {
		for (const form of forms) {
			const key = form.fields?.key;
			if (!key || (await hasForm(toolkit, key))) continue;

			const created = await toolkit.documents.createSingle({
				collectionKey: "forms",
				actor: { type: "system" },
				data: form,
			});
			if (created.error) throw new LucidError(created.error);
		}
	},
});

export default formsSeed;
