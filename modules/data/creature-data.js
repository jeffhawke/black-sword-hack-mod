export default class CreatureData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            description:     new fields.HTMLField({required: true, initial: ""}),
            level:           new fields.NumberField({required: true, initial: 1}),
            hitPoints:       new fields.NumberField({required: true, initial: 5}),
            resistances:     new fields.StringField({required: true, initial: ""}),
            vulnerabilities: new fields.StringField({required: true, initial: ""})
        });
    }
}
