export class CoinData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            description: new fields.HTMLField({required: true, initial: ""}),
            priority:    new fields.NumberField({required: true, initial: 10}),
            amount:      new fields.NumberField({required: true, initial: 0})
        });
    }
}

export class ConsumableData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            description: new fields.HTMLField({required: true, initial: ""}),
            quantity:    new fields.NumberField({required: true, initial: 1}),
            rarity:      new fields.StringField({required: true, initial: "common"}),
            usageDie: new fields.SchemaField({
                current: new fields.StringField({required: true, initial: "^"}),
                maximum: new fields.StringField({required: true, initial: "d4"})
            })
        });
    }
}

export class CreatureActionData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            attributes: new fields.SchemaField({
                strength:     new fields.BooleanField({required: true, initial: false}),
                dexterity:    new fields.BooleanField({required: true, initial: false}),
                constitution: new fields.BooleanField({required: true, initial: false}),
                intelligence: new fields.BooleanField({required: true, initial: false}),
                wisdom:       new fields.BooleanField({required: true, initial: false}),
                charisma:     new fields.BooleanField({required: true, initial: false})
            }),
            damage:      new fields.StringField({required: true, initial: ""}),
            description: new fields.HTMLField({required: true, initial: ""})
        });
    }
}

export class DemonData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            description: new fields.HTMLField({required: true, initial: ""})
        });
    }
}

export class EquipmentData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            description: new fields.HTMLField({required: true, initial: ""}),
            rarity:      new fields.StringField({required: true, initial: "common"})
        });
    }
}

export class GiftData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            description: new fields.HTMLField({required: true, initial: ""}),
            power:       new fields.StringField({required: true, initial: "balance"})
        });
    }
}

export class OriginData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            backgrounds: new fields.ArrayField(new fields.StringField(), {required: true, initial: []})
        });
    }
}

export class SpellData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            description: new fields.HTMLField({required: true, initial: ""}),
            state:       new fields.StringField({required: true, initial: "available"})
        });
    }
}

export class SpiritData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            description: new fields.HTMLField({required: true, initial: ""})
        });
    }
}

export class WeaponData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;

        return({
            description: new fields.HTMLField({required: true, initial: ""}),
            hands:       new fields.NumberField({required: true, initial: 1}),
            rarity:      new fields.StringField({required: true, initial: "common"}),
            type:        new fields.StringField({required: true, initial: "melee"})
        });
    }
}
