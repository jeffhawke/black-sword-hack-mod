import {scheduleCoinItemMigration} from '../shared.js';

function choiceField() {
    const fields = foundry.data.fields;

    return(new fields.SchemaField({choice: new fields.StringField({required: true, initial: "none"})}));
}

function storySchema(index) {
    const fields = foundry.data.fields;
    let attributes = {};

    if(index === 0 || index === 2 || index === 4 || index === 6) {
        attributes.first  = choiceField();
        attributes.granted = new fields.BooleanField({required: true, initial: true});

        if(index === 2 || index === 6) {
            attributes.second = choiceField();
        }
    } else {
        attributes.granted = new fields.BooleanField({required: true, initial: false});
    }

    let improvements = {attributes: new fields.SchemaField(attributes)};

    if(index === 8) {
        improvements.doomDie = new fields.StringField({required: true, initial: "d8"});
    }

    let gift = {};
    if(index % 2 === 1) {
        gift.choice = new fields.StringField({required: true, initial: "none"});
    }
    gift.granted = new fields.BooleanField({required: true, initial: index % 2 === 1});

    improvements.gift     = new fields.SchemaField(gift);
    improvements.hitPoints = new fields.NumberField({required: true, initial: 1});
    improvements.level     = new fields.StringField({required: true, initial: `bsh.levels.names.${index + 2}`});

    return(new fields.SchemaField({
        improvements:        new fields.SchemaField(improvements),
        level:               new fields.NumberField({required: true, initial: index + 1}),
        title:               new fields.StringField({required: true, initial: ""}),
        trueTitle:           new fields.StringField({required: true, initial: ""}),
        sessions:            new fields.NumberField({required: true, initial: 0}),
        requiredForNextLevel: new fields.NumberField({required: true, initial: index + 1})
    }));
}

export default class CharacterData extends foundry.abstract.TypeDataModel {
    /**
     * Convert data stored under the legacy character data model.
     */
    static migrateData(source) {
        if(source.coins && typeof source.coins === "object") {
            let types   = ["first", "second", "third", "fourth", "fifth"];
            let amounts = types.map((type) => `${source.coins[type] ?? 0}`.trim() || "0");
            let line    = `${game.i18n.localize("bsh.headers.coins")}: ${amounts.join(", ")}`;
            let notes   = `${source.equipmentNotes ?? ""}`;

            if(!notes.startsWith(line)) {
                source.equipmentNotes = notes === "" ? line : `${line}\n${notes}`;
            }

            let amount = Number.parseInt(amounts[0], 10);
            scheduleCoinItemMigration(source, Number.isNaN(amount) ? 0 : amount);

            delete source.coins;
        }

        for(let key of ["gifts", "languages"]) {
            if(Array.isArray(source[key])) {
                source[key] = source[key].filter((entry) => `${entry}`.trim() !== "");
            }
        }

        if(`${source.languageNotes ?? ""}` !== "") {
            let lines = `${source.languageNotes}`.split(/\r?\n/)
                                                     .map((line) => line.trim())
                                                     .filter((line) => line !== "");

            if(lines.length > 0) {
                if(!Array.isArray(source.languages)) {
                    source.languages = [];
                }
                source.languages = source.languages.concat(lines);
            }

            source.languageNotes = "";
        }

        if(Array.isArray(source.drives)) {
            source.drives = source.drives.filter((drive) => typeof drive === "string" && drive.trim() !== "");
        }

        return super.migrateData(source);
    }

    static defineSchema() {
        const fields = foundry.data.fields;
        let stories = {};

        for(let index = 0; index < 9; index++) {
            stories[`${index}`.padStart(2, "0")] = storySchema(index);
        }

        return({
            armour: new fields.SchemaField({
                description: new fields.StringField({required: true, initial: ""}),
                type:        new fields.StringField({required: true, initial: "none"}),
                shield:      new fields.StringField({required: true, initial: "no"})
            }),
            attributes: new fields.SchemaField({
                strength:     new fields.NumberField({required: true, initial: 10}),
                dexterity:    new fields.NumberField({required: true, initial: 10}),
                constitution: new fields.NumberField({required: true, initial: 10}),
                intelligence: new fields.NumberField({required: true, initial: 10}),
                wisdom:       new fields.NumberField({required: true, initial: 10}),
                charisma:     new fields.NumberField({required: true, initial: 10})
            }),
            backgrounds: new fields.SchemaField({
                first:  new fields.StringField({required: true, initial: ""}),
                second: new fields.StringField({required: true, initial: ""}),
                third:  new fields.StringField({required: true, initial: ""})
            }),
            birth: new fields.StringField({required: true, initial: ""}),
            currentHitPoints: new fields.NumberField({required: true, initial: 0}),
            maximumHitPoints: new fields.NumberField({required: true, initial: 0}),
            description: new fields.StringField({required: true, initial: ""}),
            damageDice: new fields.SchemaField({
                armed:   new fields.StringField({required: true, initial: "d6"}),
                unarmed: new fields.StringField({required: true, initial: "d4"})
            }),
            doom: new fields.StringField({required: true, initial: "d6"}),
            drives: new fields.ArrayField(new fields.StringField(),
                                          {required: true, initial: []}),
            equipmentNotes: new fields.StringField({required: true, initial: ""}),
            gifts: new fields.ArrayField(new fields.StringField(),
                                          {required: true, initial: []}),
            languages: new fields.ArrayField(new fields.StringField(),
                                              {required: true, initial: []}),
            languageNotes: new fields.StringField({required: true, initial: ""}),
            level: new fields.NumberField({required: true, initial: 1}),
            origin: new fields.StringField({required: true, initial: "barbarian"}),
            playerName: new fields.StringField({required: true, initial: ""}),
            stories: new fields.SchemaField(stories),
            summoning: new fields.SchemaField({
                demon:  new fields.StringField({required: true, initial: "unused"}),
                spirit: new fields.StringField({required: true, initial: "unused"})
            })
        });
    }
}
