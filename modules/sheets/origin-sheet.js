import BackgroundDialog from "../dialogs/background_dialog.js";

export default class OriginSheet extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.sheets.ItemSheetV2) {
    /** @override */
    get title() {
        return(this.document.name || this.document.id);
    }

    static DEFAULT_OPTIONS = {
        classes:  ["app", "window-app", "sheet", "bsh", "bsh-sheet", "bsh-origin"],
        form:     {closeOnSubmit: false,
                   submitOnChange: true},
        position: {width: 700, height: 600},
        tag:      "form",
        window:   {resizable: true}
    };

    static PARTS = {
        main: {template: "systems/black-sword-hack-mod/templates/sheets/origin-sheet.html"}
    };

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);

        context.item              = this.item;
        context.data              = this.item;
        context.cssClass          = "sheet bsh bsh-sheet bsh-origin";
        context.configuration     = CONFIG.configuration;
        context.backgroundObjects = this.item.system.backgrounds.map((definition) => JSON.parse(definition));

        return(context);
    }

    /** @override */
    _attachPartListeners(partId, htmlElement, options) {
        super._attachPartListeners(partId, htmlElement, options);

        const bind = (selector, handler) => {
            htmlElement.querySelectorAll(selector).forEach((element) => element.addEventListener("click", handler.bind(this)));
        };

        bind(".bsh-new-background-icon", this._onNewBackgroundClicked);
        bind(".bsh-background-column", this._onEditBackgroundClicked);
        bind(".bsh-background-checkbox", this._onBackgroundSelectionClicked);
        bind(".bsh-delete-background-icon", this._onDeleteBackgroundClicked);

        htmlElement.querySelectorAll(".bsh-background-column").forEach((row) => row.dataset.origin = this.item.id);

        if(!game.settings.get("black-sword-hack-mod", "customOrigins")) {
            ui.notifications.error(game.i18n.localize("bsh.errors.origins.custom.inactive"));
        }
    }

    _findRootElement(element) {
        let root = element;

        while(!root.classList.contains("bsh-origin-sheet-body")) {
            root = root.parentElement;
        }

        return(root);
    }

    _onBackgroundSelectionClicked(event) {
        let sheetBody  = this._findRootElement(event.currentTarget);
        let checkboxes = sheetBody.querySelectorAll('input[type="checkbox"]:checked');
        let icon       = sheetBody.querySelector('.bsh-delete-background-icon');

        if(checkboxes.length === 0) {
            icon.classList.add("bsh-greyed-out");
        } else {
            icon.classList.remove("bsh-greyed-out");
        }
    }

    _onDeleteBackgroundClicked(event) {
        let sheetBody = this._findRootElement(event.currentTarget);
        let icon      = sheetBody.querySelector('.bsh-delete-background-icon');

        if(!icon.classList.contains("bsh-greyed-out")) {
            let checkboxes  = sheetBody.querySelectorAll('input[type="checkbox"]:checked');
            let keys        = Array.from(checkboxes).map((c) => c.dataset.key);
            let backgrounds = this.item.system.backgrounds.map((e) => JSON.parse(e));

            console.log("KEYS:", keys);
            backgrounds = backgrounds.filter((e) => !keys.includes(e.key));
            console.log("BACKGROUNDS:", backgrounds);
            backgrounds = backgrounds.map((e) => JSON.stringify(e));
            this.item.update({system: {backgrounds: backgrounds}}, {diff: true})
        }        
    }

    _onEditBackgroundClicked(event) {
        let origin     = this.item;
        let key        = event.currentTarget.dataset.key;
        let background = origin.system.backgrounds.find((entry) => JSON.parse(entry).key === key);

        event.preventDefault();
        if(background) {
            BackgroundDialog.buildForOrigin(event.currentTarget, JSON.parse(background), {}).then((dialog) => dialog.render({force: true}));
        } else {
            console.error(`Background key '${key}' not found for origin id '${origin.id}'.`);
        }
    }

    _onNewBackgroundClicked(event) {
        event.preventDefault();
        BackgroundDialog.buildForNewOrigin(event.currentTarget, {}).then((dialog) => dialog.render({force: true}));
    }
}
