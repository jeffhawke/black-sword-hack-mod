import {onInfoIconClicked} from "../shared.js";

export default class CreatureSheet extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2) {
    /** @override */
    get title() {
        return(this.document.name || this.document.id);
    }

    static DEFAULT_OPTIONS = {
        classes:  ["app", "window-app", "sheet", "bsh", "bsh-sheet", "bsh-character"],
        form:     {closeOnSubmit: false,
                   submitOnChange: true},
        position: {width: 700,
                   height: 750},
        tag:      "form",
        window:   {resizable: true}
    };

    static PARTS = {
        main: {template: "systems/black-sword-hack-mod/templates/sheets/creature-sheet.html"}
    };

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);

        context.actor         = this.actor;
        context.object        = this.actor;
        context.items         = this.actor.items.contents;
        context.owner         = this.actor.isOwner;
        context.editable      = this.isEditable;
        context.configuration = CONFIG.configuration;
        context.actions       = this._prepareActions(context);

        return(context);
    }

    /** @override */
    _attachPartListeners(partId, htmlElement, options) {
        super._attachPartListeners(partId, htmlElement, options);

        htmlElement.querySelectorAll('input[type="number"]').forEach((element) => {
            element.dataset.value = element.value;
            element.addEventListener("change", this._onNumericInputChanged.bind(this));
        });
        htmlElement.querySelectorAll(".bsh-delete-action").forEach((element) => {
            element.addEventListener("click", this._onDeleteActionClicked.bind(this));
        });
        htmlElement.querySelectorAll(".bsh-info-icon").forEach((element) => {
            element.addEventListener("click", onInfoIconClicked);
        });
    }

    _onDeleteActionClicked(event) {
        let actionId = event.currentTarget.dataset.id;

        if(actionId) {
            this.actor.deleteEmbeddedDocuments("Item", [actionId], {render: true});
        } else {
            console.error("Delete action clicked but clicked icon has no action id data attribute.");
        }
    }

    _onNumericInputChanged(event) {
        let field = event.currentTarget;

        if(!field.checkValidity() || field.value === "") {
            field.value = field.dataset.value;
        } else {
            field.dataset.value = field.value;
        }
    }

    _prepareActions(context) {
        let actions = [];

        context.items.forEach((item) => {
            if(item.type === "creature_action") {
                let attributes = [];

                Object.keys(item.system.attributes).forEach((attribute) => {
                    if(item.system.attributes[attribute]) {
                        attributes.push(attribute);
                    }
                });

                if(attributes.length > 0) {
                    let names = attributes.map((n) => game.i18n.localize(`bsh.attributes.${n}.short`));
                    item.testAttribute = names.join(" / ");
                } else {
                    item.testAttribute = game.i18n.localize("bsh.none");
                }
                actions.push(item);
            }
        });

        actions.sort((lhs, rhs) => {
            if(lhs.name < rhs.name) {
                return(-1);
            } else if(lhs.name > rhs.name) {
                return(1);
            } else {
                return(0);
            }
        });

        return(actions);
    }
}
