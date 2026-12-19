import {stringToKey} from '../shared.js';

const STARTING_OBJECT = {description: "",
                         index:       -1,
                         key:         "",
                         name:        "",
                         stats:      {charisma:     "+0",
                                      constitution: "+0",
                                      dexterity:    "+0",
                                      intelligence: "+0",
                                      strength:     "+0",
                                      wisdom:       "+0"},
                         unique:     false};

const STAT_ATTRIBUTES   = ["charisma", "constitution", "dexterity", "intelligence", "strength", "wisdom"];
const STAT_BONUS_VALUES = ["+3", "+2", "+1", "+0", "-1", "-2", "-3"];


export default class BackgroundDialog extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2) {
    static DEFAULT_OPTIONS = {
        classes:  ["app", "window-app", "dialog", "bsh-background-dialog"],
        position: {width: 575, height: 600},
        tag:      "div",
        window:   {resizable: true}
    };

    static PARTS = {
        main: {template: "systems/black-sword-hack-mod/templates/dialogs/background.html"}
    };

    constructor({background = {}, originId = null, newOrigin = false, title = "Background"} = {}) {
        super({window: {title: title}});

        this._background = foundry.utils.mergeObject(foundry.utils.mergeObject({}, STARTING_OBJECT), background);
        this._newOrigin  = (newOrigin === true);
        this._originId   = originId;
    }

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);

        context.object      = this._background;
        context.statBonuses = this._statBonuses();

        return(context);
    }

    /** @override */
    _attachPartListeners(partId, htmlElement, options) {
        super._attachPartListeners(partId, htmlElement, options);

        let form       = htmlElement.matches("form") ? htmlElement : htmlElement.querySelector("form");
        let keyField   = form.querySelector('input[name="key"]');
        let nameField  = form.querySelector('input[name="name"]');
        let saveButton = form.querySelector(".save-button");

        form.querySelector(".close-button").addEventListener("click", this._onCloseClicked.bind(this));
        saveButton.addEventListener("click", this._onSaveClicked.bind(this));
        form.addEventListener("submit", this._onSaveClicked.bind(this));

        nameField.addEventListener("input", this._onNameChanged.bind(this));
        saveButton.disabled = (nameField.value.trim() === "");

        if(this.isNewOrigin) {
            nameField.addEventListener("input", () => {
                this._updateKey(nameField, keyField);
            });
        }

        if(keyField.value.trim() === "") {
            this._background.key = keyField.value = stringToKey(nameField.value);
        }
    }

    get background() {
        let object = this._background;

        return({description: object.description,
                index:       parseInt(object.index),
                key:         object.key,
                name:        object.name,
                stats:       foundry.utils.mergeObject({}, object.stats),
                unique:      object.unique});
    }

    get isNewOrigin() {
        return(this._newOrigin);
    }

    get origin() {
        let origin = game.items.find((a) => a.id === this._originId);

        if(!origin) {
            throw(`Unable to locate an origin with the id '${this._originId}'.`);
        }

        return(origin);
    }

    get originId() {
        return(this._originId);
    }

    _statBonuses() {
        let bonuses = {};

        STAT_ATTRIBUTES.forEach((attribute) => {
            let current = `${(this._background.stats ? this._background.stats[attribute] : "")}`.trim();

            if(current === "0" || !STAT_BONUS_VALUES.includes(current)) {
                current = "+0";
            }

            bonuses[attribute] = STAT_BONUS_VALUES.map((value) => {
                return({label:    (value === "+0" ? "0" : value),
                        selected: (value === current),
                        value:    value});
            });
        });

        return(bonuses);
    }

    _readForm() {
        let form   = this.element.querySelector("form");
        let fields = form.elements;

        this._background.name        = fields.name.value;
        this._background.key         = fields.key.value;
        this._background.unique      = fields.unique.checked;
        this._background.description = fields.description.value;

        STAT_ATTRIBUTES.forEach((attribute) => {
            this._background.stats[attribute] = fields[attribute].value;
        });
    }

    _onCloseClicked(event) {
        event.preventDefault();
        this.close();
    }

    _onNameChanged(event) {
        let button = this.element.querySelector('.save-button');
        let field  = this.element.querySelector('input[name="name"]')

        button.disabled = (field.value.trim() === "");
    }

    _onSaveClicked(event) {
        event.preventDefault();
        this._readForm();
        this._saveBackground();
        this.close();
    }


    _saveBackground() {
        let origin      = this.origin;
        let background  = this.background;
        let backgrounds = origin.system.backgrounds.map((entry) => JSON.parse(entry));

        if(this.isNewOrigin) {
            backgrounds.push(background);
        } else {
            let index = backgrounds.findIndex((entry) => entry.key === background.key);

            if(index === -1) {
                console.error(`Background key '${background.key}' not found for origin id '${origin.id}'.`);
                return;
            }

            backgrounds[index] = background;
        }

        backgrounds.forEach((entry, index) => entry.index = index);

        origin.update({system: {backgrounds: backgrounds.map((entry) => JSON.stringify(entry))}}, {diff: true});
    }

    _updateKey(nameField, keyField) {
        keyField.value = `${this.originId}-${stringToKey(nameField.value)}`;
    }

    static async buildForOrigin(element, background) {
        let origin = game.items.find((a) => a.id === element.dataset.origin);

        if(origin) {
            return(new BackgroundDialog({background:  background,
                                         originId:    origin.id,
                                         newOrigin:   false,
                                         title:       game.i18n.localize(`bsh.dialogs.titles.background`)}));
        } else {
            console.error(`Unable to locate origin id '${element.dataset.origin}'.`);
        }
    }

    static async buildForNewOrigin(element, options) {
        let origin = game.items.find((a) => a.id === element.dataset.origin);

        if(origin) {
            return(new BackgroundDialog({background:  {},
                                         originId:    origin.id,
                                         newOrigin:   true,
                                         title:       game.i18n.localize(`bsh.dialogs.titles.background`)}));
        } else {
            console.error(`Unable to locate origin id '${element.dataset.origin}'.`);
        }
    }
}
