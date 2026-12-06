import { copy, defineBrick, field } from "@lucidcms/core";

const TestingBrick = defineBrick({
	key: "testing",
	thumbnail:
		"https://usersnap.com/blog/wp-content/uploads/2021/03/7-Common-Types-of-Software-Testing@1x-1280x720.png",
	permissions: { update: true },
	fields: [
		field.tab("content_tab", {
			details: {
				label: copy("admin:bricks.testing.tabs.content_tab.label"),
			},
			fields: [
				field.text("text_key", {
					details: {
						label: copy("admin:bricks.testing.fields.text_key.label"),
						description: copy("admin:bricks.testing.fields.text_key.summary"),
						placeholder: copy(
							"admin:bricks.testing.fields.text_key.placeholder",
						),
					},
				}),
				field.richText("rich_text_key"),
				field.media("media_key", {
					validation: {
						extensions: ["png"],
						type: "image",
					},
				}),
				field.repeater("repeater_key", {
					fields: [
						field.text("repeater_title"),
						field.repeater("repeater_key_nested", {
							fields: [field.text("repeater_title_nested")],
						}),
					],
				}),
				field.number("number_key"),
				field.checkbox("checkbox_key", {
					details: {
						label: copy("admin:bricks.testing.fields.checkbox_key.label"),
						true: copy("admin:bricks.testing.fields.checkbox_key.trueLabel"),
						false: copy("admin:bricks.testing.fields.checkbox_key.falseLabel"),
					},
				}),
				field.select("select_key", {
					options: [
						{
							label: copy(
								"admin:bricks.testing.fields.select_key.options.option-1.label",
							),
							value: "option-1",
						},
						{
							label: copy(
								"admin:bricks.testing.fields.select_key.options.option-2.label",
							),
							value: "option-2",
						},
						{
							label: copy(
								"admin:bricks.testing.fields.select_key.options.option-3.label",
							),
							value: "option-3",
						},
					],
					validation: {
						required: true,
					},
				}),
				field.textarea("textarea_key", {
					details: {
						label: copy("admin:bricks.testing.fields.textarea_key.label"),
						placeholder: copy(
							"admin:bricks.testing.fields.textarea_key.placeholder",
						),
						description: copy(
							"admin:bricks.testing.fields.textarea_key.summary",
						),
					},
				}),
			],
		}),
		field.tab("advanced_tab", {
			details: {
				label: copy("admin:bricks.testing.tabs.advanced_tab.label"),
			},
			fields: [
				field.json("json_key"),
				field.code("code_key", {
					details: {
						label: copy("admin:bricks.testing.fields.code_key.label"),
						description: copy("admin:bricks.testing.fields.code_key.summary"),
						placeholder: copy(
							"admin:bricks.testing.fields.code_key.placeholder",
						),
					},
				}),
				field.code("code_key_restricted", {
					languages: ["javascript", "typescript", "css"],
					validation: {
						required: true,
					},
				}),
				field.color("color_key", {
					presets: ["#000000", "#ffffff"],
				}),
				field.datetime("datetime_key"),
				field.link("link_key"),
			],
		}),
	],
});

export default TestingBrick;
